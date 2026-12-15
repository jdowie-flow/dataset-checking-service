/*
 * The queue that checks wait on.
 * - JobQueue is the interface: one method, enqueue.
 * - InProcessJobQueue is the only implementation: a list of ids held in memory.
 * - Jobs run one at a time, after the request that added them has finished.
 * - A real queue, such as SQS, would be another class with the same method.
 */

import { setTimeout as wait } from 'node:timers/promises'

export type JobHandler = (checkId: string) => Promise<void>
export type JobErrorHandler = (error: unknown, checkId: string) => void

// What the rest of the service needs from a queue: somewhere to put the id of a check.
// The message is only the id. The check itself lives in the repository.
export interface JobQueue {
  enqueue (checkId: string): Promise<void>
}

export class InProcessJobQueue implements JobQueue {
  readonly #handler: JobHandler
  readonly #onError: JobErrorHandler
  readonly #delayMs: number
  readonly #waiting: string[] = []
  readonly #idleListeners: Array<() => void> = []
  #started = false
  #draining = false

  constructor (handler: JobHandler, onError: JobErrorHandler, delayMs = 0) {
    this.#handler = handler
    this.#onError = onError
    this.#delayMs = delayMs
  }

  async enqueue (checkId: string): Promise<void> {
    this.#waiting.push(checkId)
    this.#scheduleDrain()
  }

  start (): void {
    this.#started = true
    this.#scheduleDrain()
  }

  // Resolves when nothing is waiting or running. Tests and shutdown use it instead of sleeping.
  onIdle (): Promise<void> {
    if (this.#isIdle()) return Promise.resolve()
    return new Promise((resolve) => { this.#idleListeners.push(resolve) })
  }

  #isIdle (): boolean {
    return this.#waiting.length === 0 && !this.#draining
  }

  #scheduleDrain (): void {
    // One drain at a time means one job at a time.
    if (!this.#started || this.#draining) return
    this.#draining = true
    // setImmediate lets the caller finish first, so a job never runs inside the request that added it.
    setImmediate(() => { this.#drain() })
  }

  async #drain (): Promise<void> {
    for (let checkId = this.#waiting.shift(); checkId !== undefined; checkId = this.#waiting.shift()) {
      if (this.#delayMs > 0) await wait(this.#delayMs)
      await this.#run(checkId)
    }
    this.#draining = false
    for (const resolve of this.#idleListeners.splice(0)) resolve()
  }

  async #run (checkId: string): Promise<void> {
    try {
      await this.#handler(checkId)
    } catch (error) {
      // A job that throws must not stop the queue or crash the process.
      this.#onError(error, checkId)
    }
  }
}

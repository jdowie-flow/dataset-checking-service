/*
 * The way in to the check lifecycle, for the API and the pages alike.
 * - submit saves a new pending check, then puts its id on the queue.
 * - get looks a check up by its id.
 * - It depends on the store and the queue as interfaces, so either can be replaced.
 */

import { randomUUID } from 'node:crypto'
import type { Check, WaitingCheck } from './check.ts'
import type { CheckRepository } from './check-repository.ts'
import type { JobQueue } from './job-queue.ts'

export type Upload = {
  filename: string
  bytes: Uint8Array
}

// The only thing the web layer calls. It stores and queues; it never checks a file itself.
export class CheckService {
  readonly #repository: CheckRepository
  readonly #queue: JobQueue
  readonly #dataset: string

  constructor (repository: CheckRepository, queue: JobQueue, dataset: string) {
    this.#repository = repository
    this.#queue = queue
    this.#dataset = dataset
  }

  async submit (upload: Upload): Promise<WaitingCheck> {
    const check: WaitingCheck = {
      // There is no sign-in, so an id that cannot be guessed is all that protects a result.
      id: randomUUID(),
      dataset: this.#dataset,
      filename: upload.filename,
      createdAt: new Date(),
      status: 'pending',
      upload: upload.bytes,
    }

    // Save before queueing, so the worker can never be handed an id that is not stored yet.
    await this.#repository.save(check)
    await this.#queue.enqueue(check.id)
    return check
  }

  async get (id: string): Promise<Check | undefined> {
    return this.#repository.get(id)
  }
}

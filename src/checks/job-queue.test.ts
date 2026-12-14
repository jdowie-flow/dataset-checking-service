import { describe, expect, it, vi } from 'vitest'
import { InProcessJobQueue } from './job-queue.ts'

function ignoreErrors () {}

describe('InProcessJobQueue', () => {
  it('runs each job, in the order they were added', async () => {
    const handled: string[] = []
    const queue = new InProcessJobQueue(async (checkId) => { handled.push(checkId) }, ignoreErrors)
    queue.start()

    await queue.enqueue('a')
    await queue.enqueue('b')
    await queue.enqueue('c')
    await queue.onIdle()

    expect(handled).toEqual(['a', 'b', 'c'])
  })

  it('does not run the job inside the call that adds it', async () => {
    const handler = vi.fn(async () => {})
    const queue = new InProcessJobQueue(handler, ignoreErrors)
    queue.start()

    await queue.enqueue('a')

    expect(handler).not.toHaveBeenCalled()
    await queue.onIdle()
    expect(handler).toHaveBeenCalledWith('a')
  })

  it('holds jobs until it is started', async () => {
    const handler = vi.fn(async () => {})
    const queue = new InProcessJobQueue(handler, ignoreErrors)

    await queue.enqueue('a')
    await new Promise((resolve) => setImmediate(resolve))
    expect(handler).not.toHaveBeenCalled()

    queue.start()
    await queue.onIdle()
    expect(handler).toHaveBeenCalledWith('a')
  })

  it('runs one job at a time', async () => {
    const events: string[] = []
    const queue = new InProcessJobQueue(async (checkId) => {
      events.push(`start ${checkId}`)
      await new Promise((resolve) => setImmediate(resolve))
      events.push(`end ${checkId}`)
    }, ignoreErrors)
    queue.start()

    await queue.enqueue('a')
    await queue.enqueue('b')
    await queue.onIdle()

    expect(events).toEqual(['start a', 'end a', 'start b', 'end b'])
  })

  it('reports a job that throws, and carries on with the next one', async () => {
    const failure = new Error('handler broke')
    const onError = vi.fn()
    const handled: string[] = []
    const queue = new InProcessJobQueue(async (checkId) => {
      if (checkId === 'bad') throw failure
      handled.push(checkId)
    }, onError)
    queue.start()

    await queue.enqueue('bad')
    await queue.enqueue('good')
    await queue.onIdle()

    expect(onError).toHaveBeenCalledWith(failure, 'bad')
    expect(handled).toEqual(['good'])
  })

  it('is idle straight away when it has nothing to do', async () => {
    const queue = new InProcessJobQueue(async () => {}, ignoreErrors)
    queue.start()

    await expect(queue.onIdle()).resolves.toBeUndefined()
  })

  it('waits before each job when given a delay', async () => {
    const queue = new InProcessJobQueue(async () => {}, ignoreErrors, 30)
    queue.start()
    const startedAt = performance.now()

    await queue.enqueue('a')
    await queue.onIdle()

    expect(performance.now() - startedAt).toBeGreaterThanOrEqual(25)
  })
})

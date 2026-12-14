import { describe, expect, it, vi } from 'vitest'
import { conservationArea } from '../checker/specs/conservation-area.ts'
import { InMemoryCheckRepository } from './check-repository.ts'
import { CheckService } from './check-service.ts'
import { InProcessJobQueue } from './job-queue.ts'
import { createWorker } from './worker.ts'

const upload = {
  filename: 'areas.csv',
  bytes: new TextEncoder().encode('reference,name,organisation,geometry\n'),
}

function createService () {
  const repository = new InMemoryCheckRepository()
  const logger = { info: vi.fn(), error: vi.fn() }
  const worker = createWorker({ repository, spec: conservationArea, logger })
  const queue = new InProcessJobQueue(worker, vi.fn())
  const service = new CheckService(repository, queue, conservationArea.dataset)

  return { service, queue, repository }
}

describe('CheckService', () => {
  it('stores a submitted file as a pending check and returns it', async () => {
    const { service, repository } = createService()

    const check = await service.submit(upload)

    expect(check).toMatchObject({
      dataset: 'conservation-area',
      filename: 'areas.csv',
      status: 'pending',
      upload: upload.bytes,
    })
    expect(check.createdAt).toBeInstanceOf(Date)
    expect(await repository.get(check.id)).toEqual(check)
  })

  it('gives every check a different id that cannot be guessed', async () => {
    const { service } = createService()

    const first = await service.submit(upload)
    const second = await service.submit(upload)

    expect(first.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(second.id).not.toBe(first.id)
  })

  it('puts the id of the check on the queue', async () => {
    const repository = new InMemoryCheckRepository()
    const queue = { enqueue: vi.fn(async () => {}) }
    const service = new CheckService(repository, queue, 'conservation-area')

    const check = await service.submit(upload)

    expect(queue.enqueue).toHaveBeenCalledWith(check.id)
  })

  it('does not check the file when it is submitted: the check stays pending until the queue runs', async () => {
    const { service, queue } = createService()

    const submitted = await service.submit(upload)
    expect((await service.get(submitted.id))?.status).toBe('pending')

    queue.start()
    await queue.onIdle()
    expect(await service.get(submitted.id)).toMatchObject({
      status: 'complete',
      result: { summary: { rows: 0, passed: true } },
    })
  })

  it('returns undefined for an id it does not know', async () => {
    const { service } = createService()

    expect(await service.get('no-such-check')).toBeUndefined()
  })
})

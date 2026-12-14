import { describe, expect, it } from 'vitest'
import type { Check } from './check.ts'
import { InMemoryCheckRepository } from './check-repository.ts'

const pendingCheck: Check = {
  id: 'check-1',
  dataset: 'conservation-area',
  filename: 'areas.csv',
  createdAt: new Date('2026-12-14T15:00:00Z'),
  status: 'pending',
  upload: new TextEncoder().encode('reference,name\n'),
}

describe('InMemoryCheckRepository', () => {
  it('returns a check that was saved', async () => {
    const repository = new InMemoryCheckRepository()

    await repository.save(pendingCheck)

    expect(await repository.get('check-1')).toEqual(pendingCheck)
  })

  it('returns undefined for an id it does not know', async () => {
    const repository = new InMemoryCheckRepository()

    expect(await repository.get('no-such-check')).toBeUndefined()
  })

  it('replaces a check when one with the same id is saved again', async () => {
    const repository = new InMemoryCheckRepository()
    await repository.save(pendingCheck)

    await repository.save({ ...pendingCheck, status: 'processing' })

    expect((await repository.get('check-1'))?.status).toBe('processing')
  })
})

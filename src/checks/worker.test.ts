import { describe, expect, it, vi } from 'vitest'
import { conservationArea } from '../checker/specs/conservation-area.ts'
import type { DatasetSpec } from '../checker/types.ts'
import type { Check } from './check.ts'
import { InMemoryCheckRepository } from './check-repository.ts'
import { createWorker } from './worker.ts'

const validCsv = [
  'reference,name,organisation,geometry',
  'CA01,Market Square,local-authority:DEMO,"POLYGON((-1.10 52.60,-1.09 52.60,-1.09 52.61,-1.10 52.60))"',
].join('\n')

function pendingCheck (upload: Uint8Array): Check {
  return {
    id: 'check-1',
    dataset: 'conservation-area',
    filename: 'areas.csv',
    createdAt: new Date('2026-12-14T15:00:00Z'),
    status: 'pending',
    upload,
  }
}

async function process (upload: Uint8Array, spec: DatasetSpec = conservationArea) {
  const repository = new InMemoryCheckRepository()
  const logger = { info: vi.fn(), error: vi.fn() }
  await repository.save(pendingCheck(upload))

  await createWorker({ repository, spec, logger })('check-1')

  return { check: await repository.get('check-1'), repository, logger }
}

describe('worker', () => {
  it('checks a pending file and saves the result as complete', async () => {
    const { check } = await process(new TextEncoder().encode(validCsv))

    expect(check).toMatchObject({
      id: 'check-1',
      status: 'complete',
      result: { summary: { rows: 1, errors: 0, passed: true }, issues: [] },
    })
    expect(check).toHaveProperty('completedAt', expect.any(Date))
  })

  it('completes a check whose file has errors: the check worked, the file did not pass', async () => {
    const { check } = await process(new TextEncoder().encode('reference,name\nCA01,Market Square\n'))

    expect(check).toMatchObject({ status: 'complete', result: { summary: { passed: false } } })
  })

  it('does not keep the uploaded file once the check is finished', async () => {
    const { check } = await process(new TextEncoder().encode(validCsv))

    expect(check).not.toHaveProperty('upload')
  })

  it('marks the check as processing before it starts', async () => {
    const repository = new InMemoryCheckRepository()
    const save = vi.spyOn(repository, 'save')
    await repository.save(pendingCheck(new TextEncoder().encode(validCsv)))

    await createWorker({ repository, spec: conservationArea, logger: { info: vi.fn(), error: vi.fn() } })('check-1')

    expect(save.mock.calls.map(([check]) => check.status)).toEqual(['pending', 'processing', 'complete'])
  })

  it('fails a file that is not UTF-8 text, and says how to fix it', async () => {
    const { check } = await process(new Uint8Array([0x72, 0x65, 0x66, 0xff, 0xfe]))

    expect(check).toMatchObject({
      status: 'failed',
      reason: 'The file is not UTF-8 text. Save it as CSV UTF-8 and upload it again.',
    })
  })

  it('fails a file that cannot be read as CSV', async () => {
    const { check } = await process(new TextEncoder().encode('reference,name\n"CA01,Market Square\n'))

    expect(check).toMatchObject({
      status: 'failed',
      reason: 'The file could not be read as a CSV. Check that every opening quote has a closing quote.',
    })
  })

  it('fails the check with a safe message when the checker throws, and logs the real error', async () => {
    const broken = new Error('secret internal detail')
    const brokenSpec: DatasetSpec = {
      dataset: 'conservation-area',
      fields: [{ name: 'reference', required: true, rules: [() => { throw broken }] }],
    }

    const { check, logger } = await process(new TextEncoder().encode('reference\nCA01\n'), brokenSpec)

    expect(check).toMatchObject({
      status: 'failed',
      reason: 'Something went wrong while checking the file. Try again.',
    })
    expect(check).not.toHaveProperty('upload')
    expect(logger.error).toHaveBeenCalledWith({ checkId: 'check-1', err: broken }, 'Check failed')
  })

  it('logs the outcome with the check id, and nothing from the file', async () => {
    const { logger } = await process(new TextEncoder().encode(validCsv))

    expect(logger.info).toHaveBeenCalledWith(
      { checkId: 'check-1', rows: 1, errors: 0, warnings: 0 },
      'Check complete'
    )
  })

  it('ignores an id it does not know', async () => {
    const repository = new InMemoryCheckRepository()
    const worker = createWorker({ repository, spec: conservationArea, logger: { info: vi.fn(), error: vi.fn() } })

    await expect(worker('no-such-check')).resolves.toBeUndefined()
  })

  it('does not check a file twice if the same job arrives again', async () => {
    const { repository, check: firstResult } = await process(new TextEncoder().encode(validCsv))
    const save = vi.spyOn(repository, 'save')

    await createWorker({ repository, spec: conservationArea, logger: { info: vi.fn(), error: vi.fn() } })('check-1')

    expect(save).not.toHaveBeenCalled()
    expect(await repository.get('check-1')).toBe(firstResult)
  })
})

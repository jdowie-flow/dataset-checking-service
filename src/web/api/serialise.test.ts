import { describe, expect, it } from 'vitest'
import type { Check } from '../../checks/check.ts'
import { serialiseCheck } from './serialise.ts'

const details = {
  id: '7c1f0b52-0000-4000-8000-000000000000',
  dataset: 'conservation-area',
  filename: 'areas.csv',
  createdAt: new Date('2026-12-14T15:02:11Z'),
}

describe('serialiseCheck', () => {
  it.each(['pending', 'processing'] as const)('gives only the basic details of a %s check, and never the upload', (status) => {
    const check: Check = { ...details, status, upload: new Uint8Array([1, 2, 3]) }

    expect(serialiseCheck(check)).toEqual({
      id: '7c1f0b52-0000-4000-8000-000000000000',
      status,
      dataset: 'conservation-area',
      filename: 'areas.csv',
      'created-at': '2026-12-14T15:02:11.000Z',
    })
  })

  it('gives the summary and issues of a complete check, with kebab-case keys', () => {
    const check: Check = {
      ...details,
      status: 'complete',
      completedAt: new Date('2026-12-14T15:02:12Z'),
      result: {
        summary: { rows: 12, errors: 1, warnings: 0, rowsWithErrors: 1, passed: false },
        issues: [{ rowNumber: 4, field: 'geometry', issueType: 'invalid WKT', severity: 'error', message: 'geometry must be in WKT format.' }],
      },
    }

    expect(serialiseCheck(check)).toEqual({
      id: '7c1f0b52-0000-4000-8000-000000000000',
      status: 'complete',
      dataset: 'conservation-area',
      filename: 'areas.csv',
      'created-at': '2026-12-14T15:02:11.000Z',
      'completed-at': '2026-12-14T15:02:12.000Z',
      summary: { rows: 12, errors: 1, warnings: 0, 'rows-with-errors': 1, passed: false },
      issues: [{ 'row-number': 4, field: 'geometry', 'issue-type': 'invalid WKT', severity: 'error', message: 'geometry must be in WKT format.' }],
    })
  })

  it('gives the reason a failed check could not be done', () => {
    const check: Check = {
      ...details,
      status: 'failed',
      completedAt: new Date('2026-12-14T15:02:12Z'),
      reason: 'The file is not UTF-8 text.',
    }

    expect(serialiseCheck(check)).toEqual({
      id: '7c1f0b52-0000-4000-8000-000000000000',
      status: 'failed',
      dataset: 'conservation-area',
      filename: 'areas.csv',
      'created-at': '2026-12-14T15:02:11.000Z',
      'completed-at': '2026-12-14T15:02:12.000Z',
      error: { message: 'The file is not UTF-8 text.' },
    })
  })
})

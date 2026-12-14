import { describe, expect, it } from 'vitest'
import { missingValue } from './required.ts'

describe('missingValue', () => {
  it('reports the row and field it was given, as an error', () => {
    const issue = missingValue({ rowNumber: 5, field: 'reference', row: {} })

    expect(issue).toEqual({
      rowNumber: 5,
      field: 'reference',
      issueType: 'missing value',
      severity: 'error',
      message: 'reference is missing. Every row must have a value for reference.',
    })
  })
})

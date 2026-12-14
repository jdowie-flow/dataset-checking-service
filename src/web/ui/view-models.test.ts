import { describe, expect, it } from 'vitest'
import type { Issue } from '../../checker/types.ts'
import type { CompleteCheck } from '../../checks/check.ts'
import { checkingView, failedView, megabytes, resultsView, uploadView } from './view-models.ts'

const fiveMegabytes = 5 * 1024 * 1024

describe('megabytes', () => {
  it.each([
    [5 * 1024 * 1024, '5MB'],
    [1024 * 1024, '1MB'],
  ])('writes %d bytes as %s', (bytes, expected) => {
    expect(megabytes(bytes)).toBe(expected)
  })
})

describe('uploadView', () => {
  it('has no error message when nothing is wrong', () => {
    expect(uploadView(fiveMegabytes)).toEqual({
      pageTitle: 'Check your conservation area data',
      maxSize: '5MB',
    })
  })

  // The wording is the Design System's own, from the file upload component's guidance.
  it.each([
    ['no-file', 'Select a CSV file'],
    ['not-csv', 'The selected file must be a CSV'],
    ['empty', 'The selected file is empty'],
    ['too-large', 'The selected file must be smaller than 5MB'],
    ['unreadable', 'The selected file could not be uploaded – try again'],
  ] as const)('gives the message for %s', (error, message) => {
    expect(uploadView(fiveMegabytes, error).errorMessage).toBe(message)
  })
})

const details = {
  id: '7c1f0b52-0000-4000-8000-000000000000',
  dataset: 'conservation-area',
  filename: 'areas.csv',
  createdAt: new Date('2026-12-14T15:02:11Z'),
}

function completeCheck (rows: number, issues: Issue[]): CompleteCheck {
  const errors = issues.filter((issue) => issue.severity === 'error').length
  return {
    ...details,
    status: 'complete',
    completedAt: new Date('2026-12-14T15:02:12Z'),
    result: {
      summary: { rows, errors, warnings: issues.length - errors, rowsWithErrors: errors, passed: errors === 0 },
      issues,
    },
  }
}

const invalidDate: Issue = { rowNumber: 8, field: 'start-date', issueType: 'invalid date', severity: 'error', message: 'start-date must be a real date.' }
const anotherInvalidDate: Issue = { ...invalidDate, rowNumber: 9 }
const missingValue: Issue = { rowNumber: 5, field: 'reference', issueType: 'missing value', severity: 'error', message: 'reference is missing.' }
const unexpectedColumn: Issue = { rowNumber: 1, field: 'ward', issueType: 'unexpected column', severity: 'warning', message: 'ward is not in the specification.' }

describe('resultsView', () => {
  it('says the file has errors, and counts them in a sentence', () => {
    const view = resultsView(completeCheck(12, [unexpectedColumn, missingValue, invalidDate, anotherInvalidDate]))

    expect(view.pageTitle).toBe('Your file has errors')
    expect(view.passed).toBe(false)
    expect(view.filename).toBe('areas.csv')
    expect(view.summary).toBe('3 errors and 1 warning in 12 rows')
  })

  it.each([
    [1, [missingValue], '1 error and 0 warnings in 1 row'],
    [2, [unexpectedColumn, unexpectedColumn], '0 errors and 2 warnings in 2 rows'],
    [0, [], '0 errors and 0 warnings in 0 rows'],
  ])('uses the singular for exactly one: %d rows', (rows, issues, expected) => {
    expect(resultsView(completeCheck(rows, issues)).summary).toBe(expected)
  })

  it('says no errors were found when there are none, even if there are warnings', () => {
    const view = resultsView(completeCheck(12, [unexpectedColumn]))

    expect(view.pageTitle).toBe('No errors found')
    expect(view.passed).toBe(true)
  })

  it('counts the issues of each type, in the order each type first appears', () => {
    const view = resultsView(completeCheck(12, [unexpectedColumn, invalidDate, missingValue, anotherInvalidDate]))

    expect(view.countsByType).toEqual([
      { issueType: 'unexpected column', count: 1 },
      { issueType: 'invalid date', count: 2 },
      { issueType: 'missing value', count: 1 },
    ])
  })

  it('gives each issue a severity in words and a tag colour, so colour is never the only signal', () => {
    const view = resultsView(completeCheck(12, [unexpectedColumn, missingValue]))

    expect(view.issues).toEqual([
      { rowNumber: 1, field: 'ward', issueType: 'unexpected column', severity: 'Warning', tagClass: 'govuk-tag--yellow', message: 'ward is not in the specification.' },
      { rowNumber: 5, field: 'reference', issueType: 'missing value', severity: 'Error', tagClass: 'govuk-tag--red', message: 'reference is missing.' },
    ])
  })
})

describe('checkingView', () => {
  it('says where the browser script can ask for the status', () => {
    const view = checkingView({ ...details, status: 'pending', upload: new Uint8Array() })

    expect(view).toEqual({
      pageTitle: 'Checking your file',
      filename: 'areas.csv',
      statusUrl: '/checks/7c1f0b52-0000-4000-8000-000000000000',
      resultsUrl: '/results/7c1f0b52-0000-4000-8000-000000000000',
    })
  })
})

describe('failedView', () => {
  it('gives the reason the file could not be checked', () => {
    const view = failedView({ ...details, status: 'failed', completedAt: new Date(), reason: 'The file is not UTF-8 text.' })

    expect(view).toEqual({
      pageTitle: 'We could not check this file',
      filename: 'areas.csv',
      reason: 'The file is not UTF-8 text.',
    })
  })
})

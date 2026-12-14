import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { checkCsv } from './check-csv.ts'
import { conservationArea } from './specs/conservation-area.ts'

const sampleFile = new URL('../../test/fixtures/conservation-area-sample.csv', import.meta.url)
const result = checkCsv(readFileSync(sampleFile, 'utf8'), conservationArea)

describe('the sample file from the brief', () => {
  it('has exactly these issues', () => {
    const issues = result.issues.map((issue) => [issue.rowNumber, issue.field, issue.issueType, issue.severity])

    expect(issues).toEqual([
      [1, 'ward', 'unexpected column', 'warning'],
      [4, 'geometry', 'WGS84 out of bounds of England', 'error'],
      [5, 'reference', 'missing value', 'error'],
      [6, 'reference', 'reference values are not unique', 'error'],
      [7, 'geometry', 'invalid geometry', 'error'],
      [8, 'start-date', 'invalid date', 'error'],
      [9, 'start-date', 'invalid date', 'error'],
      [10, 'end-date', 'end-date before start-date', 'error'],
      [11, 'documentation-url', 'invalid URI', 'error'],
      [12, 'name', 'missing value', 'error'],
      [12, 'organisation', 'invalid organisation', 'error'],
    ])
  })

  it('has 12 rows, 10 errors and 1 warning, and does not pass', () => {
    expect(result.summary).toEqual({ rows: 12, errors: 10, warnings: 1, rowsWithErrors: 9, passed: false })
  })

  it('tells the publisher on row 4 that longitude and latitude look swapped', () => {
    const issue = result.issues.find((candidate) => candidate.rowNumber === 4)

    expect(issue?.message).toBe('geometry must be inside England. Check that longitude comes before latitude in each point.')
  })

  it('points the duplicate reference on row 6 back to row 3', () => {
    const issue = result.issues.find((candidate) => candidate.rowNumber === 6)

    expect(issue?.message).toBe('reference CA02 is already used on row 3. Each reference must be unique.')
  })
})

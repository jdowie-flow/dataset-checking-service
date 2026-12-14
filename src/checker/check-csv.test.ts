import { describe, expect, it } from 'vitest'
import { checkCsv } from './check-csv.ts'
import { conservationArea } from './specs/conservation-area.ts'

const header = 'reference,name,organisation,geometry,start-date,end-date,documentation-url'
const polygon = '"POLYGON((-1.10 52.60,-1.09 52.60,-1.09 52.61,-1.10 52.61,-1.10 52.60))"'

function check (...lines: string[]) {
  return checkCsv(lines.join('\n'), conservationArea)
}

describe('checkCsv', () => {
  it('passes a file where every row is valid', () => {
    const result = check(
      header,
      `CA01,Market Square,local-authority:DEMO,${polygon},1975-04-01,1999-12-31,https://example.gov.uk/ca`,
      `CA02,Riverside,local-authority:DEMO,${polygon},,,`
    )

    expect(result).toEqual({
      summary: { rows: 2, errors: 0, warnings: 0, rowsWithErrors: 0, passed: true },
      issues: [],
    })
  })

  it('passes a file that has a header and no rows', () => {
    expect(check(header).summary).toEqual({ rows: 0, errors: 0, warnings: 0, rowsWithErrors: 0, passed: true })
  })

  it('passes a file that leaves out the optional columns', () => {
    const result = check('reference,name,organisation,geometry', `CA01,Market Square,local-authority:DEMO,${polygon}`)

    expect(result.summary.passed).toBe(true)
  })

  it('fails the file when a required column is missing, and does not check the rows', () => {
    const result = check('reference,organisation,start-date', 'CA01,not-an-organisation,not-a-date')

    expect(result.issues).toEqual([
      {
        rowNumber: 1,
        field: 'name',
        issueType: 'missing column',
        severity: 'error',
        message: 'The file has no name column. Add a column called name.',
      },
      {
        rowNumber: 1,
        field: 'geometry',
        issueType: 'missing column',
        severity: 'error',
        message: 'The file has no geometry column. Add a column called geometry.',
      },
    ])
    expect(result.summary).toEqual({ rows: 1, errors: 2, warnings: 0, rowsWithErrors: 0, passed: false })
  })

  it('fails the file when a column in the specification appears twice, and does not check the rows', () => {
    const result = check(`${header},name`, `CA01,Market Square,not-an-organisation,${polygon},,,,Other name`)

    expect(result.issues).toEqual([
      {
        rowNumber: 1,
        field: 'name',
        issueType: 'duplicate column',
        severity: 'error',
        message: 'The file has more than one name column. Remove or rename the extra one.',
      },
    ])
    expect(result.summary).toEqual({ rows: 1, errors: 1, warnings: 0, rowsWithErrors: 0, passed: false })
  })

  it('warns once about a column that is not in the specification, and still passes', () => {
    const result = check(
      `${header},ward`,
      `CA01,Market Square,local-authority:DEMO,${polygon},,,,Central`,
      `CA02,Riverside,local-authority:DEMO,${polygon},,,,North`
    )

    expect(result.issues).toEqual([
      {
        rowNumber: 1,
        field: 'ward',
        issueType: 'unexpected column',
        severity: 'warning',
        message: 'ward is not in the conservation-area specification, so it was not checked. Check the column name is spelled correctly.',
      },
    ])
    expect(result.summary).toEqual({ rows: 2, errors: 0, warnings: 1, rowsWithErrors: 0, passed: true })
  })

  it('reports a blank required value as missing, and a blank optional value as nothing', () => {
    const result = check(header, `CA01,,local-authority:DEMO,${polygon},,,`)

    expect(result.issues.map((issue) => [issue.rowNumber, issue.field, issue.issueType])).toEqual([
      [2, 'name', 'missing value'],
    ])
  })

  it('flags the second and later uses of a reference, naming the row of the first', () => {
    const result = check(
      header,
      `CA01,Market Square,local-authority:DEMO,${polygon},,,`,
      `CA02,Riverside,local-authority:DEMO,${polygon},,,`,
      `CA01,Mill Lane,local-authority:DEMO,${polygon},,,`,
      `CA01,Hilltop,local-authority:DEMO,${polygon},,,`
    )

    expect(result.issues).toEqual([
      {
        rowNumber: 4,
        field: 'reference',
        issueType: 'reference values are not unique',
        severity: 'error',
        message: 'reference CA01 is already used on row 2. Each reference must be unique.',
      },
      {
        rowNumber: 5,
        field: 'reference',
        issueType: 'reference values are not unique',
        severity: 'error',
        message: 'reference CA01 is already used on row 2. Each reference must be unique.',
      },
    ])
  })

  it('does not treat two blank references as duplicates of each other', () => {
    const result = check(header, `,Market Square,local-authority:DEMO,${polygon},,,`, `,Riverside,local-authority:DEMO,${polygon},,,`)

    expect(result.issues.map((issue) => issue.issueType)).toEqual(['missing value', 'missing value'])
  })

  it('reports two invalid dates without also saying they are in the wrong order', () => {
    const result = check(header, `CA01,Market Square,local-authority:DEMO,${polygon},31/03/1985,01/01/1980,`)

    expect(result.issues.map((issue) => [issue.field, issue.issueType])).toEqual([
      ['start-date', 'invalid date'],
      ['end-date', 'invalid date'],
    ])
  })

  it('counts a row with several errors once in rows with errors', () => {
    const result = check(
      header,
      `CA01,,DEMO,${polygon},,,not-a-url`,
      `CA02,Riverside,local-authority:DEMO,${polygon},,,`
    )

    expect(result.summary).toEqual({ rows: 2, errors: 3, warnings: 0, rowsWithErrors: 1, passed: false })
  })

  it('reports every required column as missing when the text is empty', () => {
    const result = checkCsv('', conservationArea)

    expect(result.issues.map((issue) => issue.field)).toEqual(['reference', 'name', 'organisation', 'geometry'])
    expect(result.summary.passed).toBe(false)
  })
})

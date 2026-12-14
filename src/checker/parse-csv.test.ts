import { describe, expect, it } from 'vitest'
import { isCsvSyntaxError, parseCsv } from './parse-csv.ts'

describe('parseCsv', () => {
  it('returns the header, and each row keyed by column name', () => {
    const table = parseCsv('reference,name\nCA01,Market Square\nCA02,Riverside\n')

    expect(table.header).toEqual(['reference', 'name'])
    expect(table.rows).toEqual([
      { rowNumber: 2, values: { reference: 'CA01', name: 'Market Square' } },
      { rowNumber: 3, values: { reference: 'CA02', name: 'Riverside' } },
    ])
  })

  it('numbers rows as a spreadsheet does, so a blank line is skipped but still counted', () => {
    const table = parseCsv('reference,name\nCA01,Market Square\n\n,\nCA02,Riverside\n')

    expect(table.rows.map((row) => row.rowNumber)).toEqual([2, 5])
  })

  it('keeps a quoted value that contains a comma or a line break as one cell', () => {
    const table = parseCsv('reference,name\nCA01,"Market Square, north"\nCA02,"River\nside"\nCA03,Mill Lane\n')

    expect(table.rows.map((row) => row.values.name)).toEqual(['Market Square, north', 'River\nside', 'Mill Lane'])
    expect(table.rows.map((row) => row.rowNumber)).toEqual([2, 3, 4])
  })

  it('reads a file saved by Excel: a byte order mark and Windows line endings', () => {
    const table = parseCsv('﻿reference,name\r\nCA01,Market Square\r\n')

    expect(table.header).toEqual(['reference', 'name'])
    expect(table.rows).toEqual([{ rowNumber: 2, values: { reference: 'CA01', name: 'Market Square' } }])
  })

  it('trims spaces around column names and values', () => {
    const table = parseCsv(' reference , name\n CA01 ,  Market Square \n')

    expect(table.header).toEqual(['reference', 'name'])
    expect(table.rows[0]?.values).toEqual({ reference: 'CA01', name: 'Market Square' })
  })

  it('treats cells missing from the end of a row as blank, and ignores cells beyond the header', () => {
    const table = parseCsv('reference,name\nCA01\nCA02,Riverside,extra\n')

    expect(table.rows.map((row) => row.values)).toEqual([
      { reference: 'CA01', name: '' },
      { reference: 'CA02', name: 'Riverside' },
    ])
  })

  it('returns no header and no rows for empty text', () => {
    expect(parseCsv('')).toEqual({ header: [], rows: [] })
  })

  it('throws when the text cannot be read as CSV', () => {
    expect(() => parseCsv('reference,name\n"CA01,Market Square\n')).toThrow()
  })
})

describe('isCsvSyntaxError', () => {
  it('recognises the error thrown for text that cannot be read as CSV', () => {
    const thrown = (() => {
      try {
        return parseCsv('reference,name\n"CA01,Market Square\n')
      } catch (error) {
        return error
      }
    })()

    expect(isCsvSyntaxError(thrown)).toBe(true)
  })

  it('does not recognise any other error', () => {
    expect(isCsvSyntaxError(new Error('something else'))).toBe(false)
  })
})

import { CsvError, parse } from 'csv-parse/sync'
import type { Row } from './types.ts'

export type NumberedRow = {
  rowNumber: number
  values: Row
}

export type Table = {
  header: string[]
  rows: NumberedRow[]
}

// Rows are numbered as a spreadsheet shows them: the header is row 1.
const firstDataRow = 2

function trimCells (cells: string[]): string[] {
  return cells.map((cell) => cell.trim())
}

function isBlank (cells: string[]): boolean {
  return cells.every((cell) => cell === '')
}

function toRow (header: string[], cells: string[]): Row {
  return Object.fromEntries(header.map((column, index) => [column, cells[index] ?? '']))
}

export function parseCsv (text: string): Table {
  // relax_column_count: a row with too few or too many cells is still read, not rejected.
  const records = parse(text, { bom: true, relax_column_count: true })
  const [header = [], ...dataRecords] = records.map(trimCells)

  // Number the rows before dropping blank ones, so the numbers still match the file.
  const rows = dataRecords
    .map((cells, index) => ({ rowNumber: index + firstDataRow, cells }))
    .filter(({ cells }) => !isBlank(cells))
    .map(({ rowNumber, cells }) => ({ rowNumber, values: toRow(header, cells) }))

  return { header, rows }
}

// Lets a caller tell "this is not a CSV" from any other error, without knowing which parser is used.
export function isCsvSyntaxError (error: unknown): boolean {
  return error instanceof CsvError
}

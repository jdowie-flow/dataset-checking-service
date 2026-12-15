/*
 * Checks a whole CSV file against a specification. The entry point is checkCsv, at the bottom.
 * - The header is checked first. A missing or duplicated column stops the check there.
 * - Then each row, field by field: an empty value, then a duplicate, then each rule in turn.
 * - A field reports at most one issue per row.
 * - Pure: text in, result out. No files, no clock, no logging.
 */

import { parseCsv } from './parse-csv.ts'
import type { NumberedRow } from './parse-csv.ts'
import { errorFor } from './rules/issue.ts'
import { missingValue } from './rules/required.ts'
import type { CheckResult, DatasetSpec, FieldSpec, Issue, RuleContext, Summary } from './types.ts'

// Issues about a column, not a value, are reported against the header row.
const headerRow = 1

// For each unique field, the row on which each value was first used.
type FirstRows = Map<string, number>

function missingColumn (column: string): Issue {
  return {
    rowNumber: headerRow,
    field: column,
    issueType: 'missing column',
    severity: 'error',
    message: `The file has no ${column} column. Add a column called ${column}.`,
  }
}

function duplicateColumn (column: string): Issue {
  return {
    rowNumber: headerRow,
    field: column,
    issueType: 'duplicate column',
    severity: 'error',
    message: `The file has more than one ${column} column. Remove or rename the extra one.`,
  }
}

function unexpectedColumn (column: string, dataset: string): Issue {
  return {
    rowNumber: headerRow,
    field: column,
    issueType: 'unexpected column',
    severity: 'warning',
    message: `${column} is not in the ${dataset} specification, so it was not checked. Check the column name is spelled correctly.`,
  }
}

function checkHeader (header: string[], spec: DatasetSpec): Issue[] {
  const specified = spec.fields.map((field) => field.name)

  const missing = spec.fields
    .filter((field) => field.required && !header.includes(field.name))
    .map((field) => missingColumn(field.name))
  // With two columns of the same name, there is no telling which one the publisher meant.
  const duplicated = specified
    .filter((name) => header.filter((column) => column === name).length > 1)
    .map((name) => duplicateColumn(name))
  const unexpected = header
    .filter((column) => !specified.includes(column))
    .map((column) => unexpectedColumn(column, spec.dataset))

  return [...missing, ...duplicated, ...unexpected]
}

function duplicateValue (value: string, context: RuleContext, firstRows: FirstRows): Issue | undefined {
  const { field, rowNumber } = context
  // The field name is part of the key so that two unique fields could never clash.
  const key = `${field}=${value}`
  const firstRow = firstRows.get(key)

  if (firstRow === undefined) {
    firstRows.set(key, rowNumber)
    return undefined
  }
  return errorFor(context, `${field} values are not unique`, `${field} ${value} is already used on row ${firstRow}. Each ${field} must be unique.`)
}

function checkValue (field: FieldSpec, value: string, context: RuleContext, firstRows: FirstRows): Issue | undefined {
  if (value === '') return field.required ? missingValue(context) : undefined

  if (field.unique) {
    const duplicate = duplicateValue(value, context, firstRows)
    if (duplicate) return duplicate
  }

  // At most one issue per field per row: the first rule that fails is the one reported.
  for (const rule of field.rules) {
    const issue = rule(value, context)
    if (issue) return issue
  }
  return undefined
}

function checkRow (row: NumberedRow, spec: DatasetSpec, firstRows: FirstRows): Issue[] {
  const issues: Issue[] = []

  for (const field of spec.fields) {
    const context = { rowNumber: row.rowNumber, field: field.name, row: row.values }
    const issue = checkValue(field, row.values[field.name] ?? '', context, firstRows)
    if (issue) issues.push(issue)
  }
  return issues
}

function checkRows (rows: NumberedRow[], spec: DatasetSpec): Issue[] {
  const firstRows: FirstRows = new Map()
  return rows.flatMap((row) => checkRow(row, spec, firstRows))
}

function summarise (rows: number, issues: Issue[]): Summary {
  const errors = issues.filter((issue) => issue.severity === 'error')
  const rowsWithErrors = new Set(errors.map((issue) => issue.rowNumber).filter((rowNumber) => rowNumber !== headerRow))

  return {
    rows,
    errors: errors.length,
    warnings: issues.length - errors.length,
    rowsWithErrors: rowsWithErrors.size,
    passed: errors.length === 0,
  }
}

export function checkCsv (text: string, spec: DatasetSpec): CheckResult {
  const { header, rows } = parseCsv(text)

  const headerIssues = checkHeader(header, spec)
  // A missing or duplicated column fails the whole file. Checking the rows would only repeat it on every row.
  const hasHeaderError = headerIssues.some((issue) => issue.severity === 'error')
  const rowIssues = hasHeaderError ? [] : checkRows(rows, spec)

  const issues = [...headerIssues, ...rowIssues]
  return { summary: summarise(rows.length, issues), issues }
}

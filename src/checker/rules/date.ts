/*
 * The rules for date fields.
 * - Every rule has the same shape: it takes a value and returns an issue, or undefined if the value is fine.
 * - realDate checks the format, and that the date exists.
 * - notBefore builds a rule that compares this field with another field in the same row.
 */

import type { Issue, Rule, RuleContext } from '../types.ts'
import { errorFor } from './issue.ts'

const isoDateFormat = /^\d{4}-\d{2}-\d{2}$/

export function isRealDate (value: string): boolean {
  if (!isoDateFormat.test(value)) return false

  const date = new Date(`${value}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return false

  // JavaScript turns 2001-02-30 into 2 March. A real date comes back unchanged.
  return date.toISOString().slice(0, 10) === value
}

export function realDate (value: string, context: RuleContext): Issue | undefined {
  if (isRealDate(value)) return undefined

  return errorFor(
    context,
    'invalid date',
    `${context.field} must be a real date in YYYY-MM-DD format, for example 1985-03-31.`
  )
}

export function notBefore (otherField: string): Rule {
  return function notBeforeOtherField (value, context) {
    const other = context.row[otherField] ?? ''

    // An invalid date is reported by realDate. Comparing it here would add a second, misleading issue.
    if (!isRealDate(value) || !isRealDate(other)) return undefined

    // Dates in YYYY-MM-DD format sort in date order when compared as text.
    if (value >= other) return undefined

    return errorFor(
      context,
      `${context.field} before ${otherField}`,
      `${context.field} must be the same as or after ${otherField}.`
    )
  }
}

import type { Issue, RuleContext } from '../types.ts'
import { errorFor } from './issue.ts'

export function missingValue (context: RuleContext): Issue {
  const { field } = context
  return errorFor(context, 'missing value', `${field} is missing. Every row must have a value for ${field}.`)
}

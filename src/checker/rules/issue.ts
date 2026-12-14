import type { Issue, RuleContext } from '../types.ts'

export function errorFor (context: RuleContext, issueType: string, message: string): Issue {
  return {
    rowNumber: context.rowNumber,
    field: context.field,
    issueType,
    severity: 'error',
    message,
  }
}

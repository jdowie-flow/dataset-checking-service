import type { Issue, Summary } from '../../checker/types.ts'
import type { Check } from '../../checks/check.ts'

// The one place that turns the domain model into the wire format.
// Keys are kebab-case on the wire, as in the Planning Data platform's own data.

function serialiseSummary (summary: Summary) {
  return {
    rows: summary.rows,
    errors: summary.errors,
    warnings: summary.warnings,
    'rows-with-errors': summary.rowsWithErrors,
    passed: summary.passed,
  }
}

function serialiseIssue (issue: Issue) {
  return {
    'row-number': issue.rowNumber,
    field: issue.field,
    'issue-type': issue.issueType,
    severity: issue.severity,
    message: issue.message,
  }
}

export function serialiseCheck (check: Check) {
  // Built field by field, so nothing new on a check (and never the upload) reaches a client by accident.
  const details = {
    id: check.id,
    status: check.status,
    dataset: check.dataset,
    filename: check.filename,
    'created-at': check.createdAt.toISOString(),
  }

  if (check.status === 'complete') {
    return {
      ...details,
      'completed-at': check.completedAt.toISOString(),
      summary: serialiseSummary(check.result.summary),
      issues: check.result.issues.map(serialiseIssue),
    }
  }
  if (check.status === 'failed') {
    return {
      ...details,
      'completed-at': check.completedAt.toISOString(),
      error: { message: check.reason },
    }
  }
  return details
}

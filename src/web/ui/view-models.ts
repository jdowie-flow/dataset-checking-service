import type { Issue } from '../../checker/types.ts'
import type { CompleteCheck, FailedCheck, WaitingCheck } from '../../checks/check.ts'
import type { UploadError } from '../middleware/upload.ts'

// View models turn domain values into exactly what a template needs to show.
// They are pure functions, so the wording and the counts can be unit tested without rendering HTML.

export type UploadView = {
  pageTitle: string
  maxSize: string
  errorMessage?: string
}

export function megabytes (bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))}MB`
}

// The wording is the Design System's own, from the file upload component's guidance.
function uploadErrorMessage (error: UploadError, maxSize: string): string {
  switch (error) {
    case 'no-file': return 'Select a CSV file'
    case 'not-csv': return 'The selected file must be a CSV'
    case 'empty': return 'The selected file is empty'
    case 'too-large': return `The selected file must be smaller than ${maxSize}`
    case 'unreadable': return 'The selected file could not be uploaded – try again'
  }
}

export function uploadView (maxUploadBytes: number, error?: UploadError): UploadView {
  const view = {
    pageTitle: 'Check your conservation area data',
    maxSize: megabytes(maxUploadBytes),
  }

  return error === undefined ? view : { ...view, errorMessage: uploadErrorMessage(error, view.maxSize) }
}

export type IssueRow = {
  rowNumber: number
  field: string
  issueType: string
  severity: 'Error' | 'Warning'
  tagClass: string
  message: string
}

export type ResultsView = {
  pageTitle: string
  passed: boolean
  filename: string
  summary: string
  countsByType: Array<{ issueType: string, count: number }>
  issues: IssueRow[]
}

function count (number: number, noun: string): string {
  return number === 1 ? `1 ${noun}` : `${number} ${noun}s`
}

function countByType (issues: Issue[]): Array<{ issueType: string, count: number }> {
  // A Map keeps its keys in the order they were added, so types stay in the order they first appear.
  const counts = new Map<string, number>()
  for (const issue of issues) {
    counts.set(issue.issueType, (counts.get(issue.issueType) ?? 0) + 1)
  }
  return Array.from(counts, ([issueType, count]) => ({ issueType, count }))
}

function issueRow (issue: Issue): IssueRow {
  const isError = issue.severity === 'error'
  return {
    rowNumber: issue.rowNumber,
    field: issue.field,
    issueType: issue.issueType,
    // The tag has a word as well as a colour, so severity is never shown by colour alone.
    severity: isError ? 'Error' : 'Warning',
    tagClass: isError ? 'govuk-tag--red' : 'govuk-tag--yellow',
    message: issue.message,
  }
}

export function resultsView (check: CompleteCheck): ResultsView {
  const { summary, issues } = check.result
  return {
    pageTitle: summary.passed ? 'No errors found' : 'Your file has errors',
    passed: summary.passed,
    filename: check.filename,
    summary: `${count(summary.errors, 'error')} and ${count(summary.warnings, 'warning')} in ${count(summary.rows, 'row')}`,
    countsByType: countByType(issues),
    issues: issues.map(issueRow),
  }
}

export type CheckingView = {
  pageTitle: string
  filename: string
  statusUrl: string
  resultsUrl: string
}

export function checkingView (check: WaitingCheck): CheckingView {
  return {
    pageTitle: 'Checking your file',
    filename: check.filename,
    statusUrl: `/checks/${check.id}`,
    resultsUrl: `/results/${check.id}`,
  }
}

export type FailedView = {
  pageTitle: string
  filename: string
  reason: string
}

export function failedView (check: FailedCheck): FailedView {
  return {
    pageTitle: 'We could not check this file',
    filename: check.filename,
    reason: check.reason,
  }
}

export const pageNotFoundView = { pageTitle: 'Page not found' }
export const problemWithServiceView = { pageTitle: 'Sorry, there is a problem with the service' }

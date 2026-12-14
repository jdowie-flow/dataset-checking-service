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
  }
}

export function uploadView (maxUploadBytes: number, error?: UploadError): UploadView {
  const view = {
    pageTitle: 'Check your conservation area data',
    maxSize: megabytes(maxUploadBytes),
  }

  return error === undefined ? view : { ...view, errorMessage: uploadErrorMessage(error, view.maxSize) }
}

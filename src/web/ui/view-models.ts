// View models turn domain values into exactly what a template needs to show.
// They are pure functions, so the wording and the counts can be unit tested without rendering HTML.

export type UploadView = {
  pageTitle: string
  maxSize: string
}

export function megabytes (bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))}MB`
}

export function uploadView (maxUploadBytes: number): UploadView {
  return {
    pageTitle: 'Check your conservation area data',
    maxSize: megabytes(maxUploadBytes),
  }
}

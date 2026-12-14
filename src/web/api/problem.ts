import type { Response } from 'express'
import type { UploadError } from '../middleware/upload.ts'

// Errors from the API are "problem details" (RFC 9457): one JSON shape for every error.
export type Problem = {
  status: number
  title: string
  detail: string
}

export const checkNotFound: Problem = { status: 404, title: 'Check not found', detail: 'There is no check with this id.' }
export const notFound: Problem = { status: 404, title: 'Not found', detail: 'There is nothing at this path.' }
export const internalError: Problem = { status: 500, title: 'Internal server error', detail: 'Something went wrong. Try again.' }

export const uploadProblems: Record<UploadError, Problem> = {
  'no-file': { status: 400, title: 'No file uploaded', detail: 'Send a CSV file as multipart/form-data, in a field called file.' },
  empty: { status: 400, title: 'The file is empty', detail: 'Send a CSV file that has a header row.' },
  'too-large': { status: 413, title: 'The file is too large', detail: 'Send a smaller file.' },
  'not-csv': { status: 415, title: 'The file is not a CSV', detail: 'Send a file with a name ending in .csv, or with the media type text/csv.' },
  unreadable: { status: 400, title: 'The upload could not be read', detail: 'Send the file again as multipart/form-data, in a field called file.' },
}

export function sendProblem (res: Response, problem: Problem): void {
  res.status(problem.status).type('application/problem+json').json({ type: 'about:blank', ...problem })
}

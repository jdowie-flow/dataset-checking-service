import type { CheckResult } from '../checker/types.ts'

type CheckDetails = {
  id: string
  dataset: string
  filename: string
  createdAt: Date
}

// A check that has not been done yet still holds the uploaded file.
export type WaitingCheck = CheckDetails & {
  status: 'pending' | 'processing'
  upload: Uint8Array
}

// The file was checked. Whether it passed is in the result, not the status.
export type CompleteCheck = CheckDetails & {
  status: 'complete'
  completedAt: Date
  result: CheckResult
}

// The service could not check the file at all.
export type FailedCheck = CheckDetails & {
  status: 'failed'
  completedAt: Date
  reason: string
}

export type Check = WaitingCheck | CompleteCheck | FailedCheck

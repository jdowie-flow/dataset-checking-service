/*
 * The worker: takes a check id from the queue and does the check.
 * - Picks up a check only if it is still pending, and marks it as processing.
 * - Decodes the file as UTF-8 and runs the checker.
 * - Saves the check as complete, with its result, or as failed, with a fixed reason.
 * - The uploaded file is dropped once the check is finished.
 */

import { checkCsv } from '../checker/check-csv.ts'
import { isCsvSyntaxError } from '../checker/parse-csv.ts'
import type { CheckResult, DatasetSpec } from '../checker/types.ts'
import type { Logger } from '../logger.ts'
import type { CheckRepository } from './check-repository.ts'
import type { JobHandler } from './job-queue.ts'

export type WorkerDependencies = {
  repository: CheckRepository
  spec: DatasetSpec
  logger: Logger
}

type Outcome = { result: CheckResult } | { reason: string }

// Reasons are shown to the user, so they are fixed text and never include an error's own message.
const notUtf8 = 'The file is not UTF-8 text. Save it as CSV UTF-8 and upload it again.'
const notCsv = 'The file could not be read as a CSV. Check that every opening quote has a closing quote.'
const unexpected = 'Something went wrong while checking the file. Try again.'

const utf8 = new TextDecoder('utf-8', { fatal: true })

function decodeUtf8 (bytes: Uint8Array): string | undefined {
  try {
    return utf8.decode(bytes)
  } catch {
    return undefined
  }
}

export function createWorker ({ repository, spec, logger }: WorkerDependencies): JobHandler {
  function attempt (checkId: string, upload: Uint8Array): Outcome {
    const text = decodeUtf8(upload)
    if (text === undefined) return { reason: notUtf8 }

    try {
      return { result: checkCsv(text, spec) }
    } catch (error) {
      if (isCsvSyntaxError(error)) return { reason: notCsv }

      logger.error({ checkId, err: error }, 'Check failed')
      return { reason: unexpected }
    }
  }

  return async function processCheck (checkId) {
    const check = await repository.get(checkId)
    // A queue can deliver the same message twice. Only a pending check is picked up.
    if (check?.status !== 'pending') return

    await repository.save({ ...check, status: 'processing' })

    // Leaving upload out of what is saved next is what drops the file once the check is finished.
    const { upload, ...details } = check
    const outcome = attempt(checkId, upload)
    const completedAt = new Date()

    if ('result' in outcome) {
      const { rows, errors, warnings } = outcome.result.summary
      await repository.save({ ...details, status: 'complete', completedAt, result: outcome.result })
      logger.info({ checkId, rows, errors, warnings }, 'Check complete')
    } else {
      await repository.save({ ...details, status: 'failed', completedAt, reason: outcome.reason })
      logger.info({ checkId, reason: outcome.reason }, 'Check could not be done')
    }
  }
}

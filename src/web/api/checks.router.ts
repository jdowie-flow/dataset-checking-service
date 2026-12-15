/*
 * The JSON API for checks.
 * - POST /checks takes an upload and answers 202 before the file has been checked.
 * - GET /checks/:id returns the check, or a 404 problem.
 * - Each route reads the request, calls CheckService and writes the response. Nothing else.
 */

import { Router } from 'express'
import type { CheckService } from '../../checks/check-service.ts'
import type { UploadReader } from '../middleware/upload.ts'
import { checkNotFound, sendProblem, uploadProblems } from './problem.ts'
import { serialiseCheck } from './serialise.ts'

export function createChecksRouter (service: CheckService, readUpload: UploadReader): Router {
  const router = Router()

  router.post('/checks', async function submitCheck (req, res) {
    const outcome = await readUpload(req, res)
    if ('error' in outcome) {
      sendProblem(res, uploadProblems[outcome.error])
      return
    }

    const check = await service.submit(outcome.upload)
    // 202 Accepted: the file has been taken, but not checked yet. Location says where the result will be.
    res.status(202).location(`/checks/${check.id}`).json({ id: check.id, status: check.status })
  })

  router.get('/checks/:id', async function getCheck (req, res) {
    const check = await service.get(req.params.id)
    if (check === undefined) {
      sendProblem(res, checkNotFound)
      return
    }

    res.json(serialiseCheck(check))
  })

  return router
}

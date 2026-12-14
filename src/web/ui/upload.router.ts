import { Router } from 'express'
import type { CheckService } from '../../checks/check-service.ts'
import type { UploadReader } from '../middleware/upload.ts'
import { uploadView } from './view-models.ts'

export function createUploadRouter (service: CheckService, readUpload: UploadReader, maxUploadBytes: number): Router {
  const router = Router()

  router.get('/', function showUploadPage (req, res) {
    res.render('upload', uploadView(maxUploadBytes))
  })

  router.post('/', async function submitUpload (req, res) {
    const outcome = await readUpload(req, res)
    if ('error' in outcome) {
      res.status(400).render('upload', uploadView(maxUploadBytes, outcome.error))
      return
    }

    const check = await service.submit(outcome.upload)
    // 303 See Other: the browser follows with a GET, so refreshing the results page cannot upload the file again.
    res.redirect(303, `/results/${check.id}`)
  })

  return router
}

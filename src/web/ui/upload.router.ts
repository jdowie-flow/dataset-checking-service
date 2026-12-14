import { Router } from 'express'
import { uploadView } from './view-models.ts'

export function createUploadRouter (maxUploadBytes: number): Router {
  const router = Router()

  router.get('/', function showUploadPage (req, res) {
    res.render('upload', uploadView(maxUploadBytes))
  })

  return router
}

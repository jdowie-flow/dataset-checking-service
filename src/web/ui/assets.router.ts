import { join } from 'node:path'
import express, { Router } from 'express'
import type { Request, Response } from 'express'

const root = join(import.meta.dirname, '../../..')
const govukFrontendScript = join(root, 'node_modules/govuk-frontend/dist/govuk/govuk-frontend.min.js')

function sendGovukFrontendScript (req: Request, res: Response): void {
  res.sendFile(govukFrontendScript)
}

export function createAssetsRouter (): Router {
  const router = Router()

  // The stylesheet built by `npm run build:css`.
  router.use(express.static(join(root, 'public/assets')))
  // Our own files for the browser.
  router.use(express.static(join(root, 'src/web/assets')))
  // GOV.UK Frontend's script and nothing else from its folder, which also holds the crown and the GOV.UK font.
  router.get('/govuk-frontend.min.js', sendGovukFrontendScript)

  return router
}

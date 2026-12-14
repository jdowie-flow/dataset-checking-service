import express from 'express'
import type { Express, Request, Response } from 'express'
import type { CheckService } from './checks/check-service.ts'
import type { Logger } from './logger.ts'
import { createChecksRouter } from './web/api/checks.router.ts'
import { createErrorHandler, handleNotFound } from './web/middleware/errors.ts'
import { createUploadReader } from './web/middleware/upload.ts'

export type AppDependencies = {
  service: CheckService
  logger: Logger
  maxUploadBytes: number
}

function health (req: Request, res: Response): void {
  res.json({ status: 'ok' })
}

// Builds the app without listening, so tests can call it directly.
export function createApp ({ service, logger, maxUploadBytes }: AppDependencies): Express {
  const app = express()
  app.disable('x-powered-by')

  app.get('/health', health)
  app.use(createChecksRouter(service, createUploadReader(maxUploadBytes)))

  app.use(handleNotFound)
  app.use(createErrorHandler(logger))
  return app
}

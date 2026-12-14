import type { ErrorRequestHandler, Request, Response } from 'express'
import type { Logger } from '../../logger.ts'
import { internalError, notFound, sendProblem } from '../api/problem.ts'

export function handleNotFound (req: Request, res: Response): void {
  sendProblem(res, notFound)
}

export function createErrorHandler (logger: Logger): ErrorRequestHandler {
  // Express only treats a function with four parameters as an error handler.
  return function handleError (error, req, res, next) {
    logger.error({ err: error, method: req.method, path: req.path }, 'Request failed')

    if (res.headersSent) {
      next(error)
      return
    }
    // The real error is in the log. The client gets fixed text.
    sendProblem(res, internalError)
  }
}

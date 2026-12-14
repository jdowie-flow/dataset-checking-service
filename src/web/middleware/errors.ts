import type { ErrorRequestHandler, Request, Response } from 'express'
import type { Logger } from '../../logger.ts'
import { internalError, notFound, sendProblem } from '../api/problem.ts'
import { pageNotFoundView, problemWithServiceView } from '../ui/view-models.ts'

// The API answers in JSON and the pages in HTML, so errors do the same.
function isApiPath (req: Request): boolean {
  return req.path.startsWith('/checks')
}

export function handleNotFound (req: Request, res: Response): void {
  if (isApiPath(req)) {
    sendProblem(res, notFound)
  } else {
    res.status(404).render('404', pageNotFoundView)
  }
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
    if (isApiPath(req)) {
      sendProblem(res, internalError)
    } else {
      res.status(500).render('500', problemWithServiceView)
    }
  }
}

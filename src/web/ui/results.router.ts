import { Router } from 'express'
import type { CheckService } from '../../checks/check-service.ts'
import { checkingView, failedView, pageNotFoundView, resultsView } from './view-models.ts'

export function createResultsRouter (service: CheckService): Router {
  const router = Router()

  // One address for a check, whatever state it is in. The status picks the template.
  router.get('/results/:id', async function showResults (req, res) {
    const check = await service.get(req.params.id)

    if (check === undefined) {
      res.status(404).render('404', pageNotFoundView)
    } else if (check.status === 'complete') {
      res.render('results', resultsView(check))
    } else if (check.status === 'failed') {
      res.render('check-failed', failedView(check))
    } else {
      res.render('checking', checkingView(check))
    }
  })

  return router
}

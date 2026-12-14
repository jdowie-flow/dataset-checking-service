import { join } from 'node:path'
import type { Express } from 'express'
import nunjucks from 'nunjucks'

const root = join(import.meta.dirname, '../../..')

export function configureViews (app: Express): void {
  // Templates are looked up in our views first, then in GOV.UK Frontend,
  // so "govuk/components/button/macro.njk" finds the installed component.
  const searchPaths = [
    join(root, 'src/web/views'),
    join(root, 'node_modules/govuk-frontend/dist'),
  ]

  // Autoescape is what makes it safe to show values from an uploaded file.
  nunjucks.configure(searchPaths, { autoescape: true, express: app })
  app.set('view engine', 'njk')
}

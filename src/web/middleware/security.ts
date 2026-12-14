import type { RequestHandler } from 'express'
import helmet from 'helmet'

// GOV.UK Frontend's page template has one inline script, which marks the page as having JavaScript.
// The policy allows that script by the hash of its text, as GOV.UK Frontend's own guidance suggests.
// A test recalculates the hash from the page, so a new version of the script cannot go unnoticed.
const govukInlineScript = "'sha256-GUQ5ad8JK5KmEWmROf3LZd9ge94daqNvd8xy9YS1iDw='"

export function createSecurityHeaders (): RequestHandler {
  return helmet({
    contentSecurityPolicy: {
      // Our own short policy, not helmet's default, which allows inline styles and any https font.
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", govukInlineScript],
        styleSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    xFrameOptions: { action: 'deny' },
  })
}

import type { Issue, RuleContext } from '../types.ts'
import { errorFor } from './issue.ts'

// The brief gives the format as local-authority:<CODE> without defining CODE.
// Capital letters and digits covers its example and real ONS codes such as E09000033.
const organisationFormat = /^local-authority:[A-Z0-9]+$/

export function organisation (value: string, context: RuleContext): Issue | undefined {
  if (organisationFormat.test(value)) return undefined

  return errorFor(
    context,
    'invalid organisation',
    `${context.field} must be in the format local-authority:CODE, for example local-authority:DEMO.`
  )
}

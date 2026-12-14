import type { Issue, RuleContext } from '../types.ts'
import { errorFor } from './issue.ts'

function isHttpUrl (value: string): boolean {
  if (!URL.canParse(value)) return false

  const { protocol } = new URL(value)
  return protocol === 'http:' || protocol === 'https:'
}

export function httpUrl (value: string, context: RuleContext): Issue | undefined {
  if (isHttpUrl(value)) return undefined

  return errorFor(
    context,
    'invalid URI',
    `${context.field} must be a full web address starting with http:// or https://, for example https://www.example.com/conservation-areas.`
  )
}

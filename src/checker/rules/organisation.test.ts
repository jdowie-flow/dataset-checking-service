import { describe, expect, it } from 'vitest'
import { organisation } from './organisation.ts'

const context = { rowNumber: 2, field: 'organisation', row: {} }

describe('organisation', () => {
  it.each([
    'local-authority:DEMO',
    'local-authority:E09000033',
  ])('accepts %s', (value) => {
    expect(organisation(value, context)).toBeUndefined()
  })

  it.each([
    'DEMO',
    'local-authority:',
    'local-authority:demo',
    'local-authority: DEMO',
    'local-authority:DEMO extra',
    'national-park:DEMO',
  ])('rejects %s', (value) => {
    expect(organisation(value, context)).toMatchObject({
      rowNumber: 2,
      field: 'organisation',
      issueType: 'invalid organisation',
      severity: 'error',
    })
  })

  it('says what format is expected', () => {
    expect(organisation('DEMO', context)?.message).toBe(
      'organisation must be in the format local-authority:CODE, for example local-authority:DEMO.'
    )
  })
})

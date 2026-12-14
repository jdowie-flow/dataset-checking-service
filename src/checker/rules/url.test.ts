import { describe, expect, it } from 'vitest'
import { httpUrl } from './url.ts'

const context = { rowNumber: 11, field: 'documentation-url', row: {} }

describe('httpUrl', () => {
  it.each([
    'https://example.gov.uk/ca/market-square',
    'http://example.gov.uk',
    'https://example.gov.uk/search?q=conservation+area#results',
  ])('accepts %s', (value) => {
    expect(httpUrl(value, context)).toBeUndefined()
  })

  it.each([
    'not-a-url',
    'example.gov.uk/ca',
    'www.example.gov.uk',
    'ftp://example.gov.uk/ca.pdf',
    'mailto:planning@example.gov.uk',
    'javascript:alert(1)',
    'https://',
  ])('rejects %s', (value) => {
    expect(httpUrl(value, context)).toEqual({
      rowNumber: 11,
      field: 'documentation-url',
      issueType: 'invalid URI',
      severity: 'error',
      message: 'documentation-url must be a full web address starting with http:// or https://, for example https://www.example.com/conservation-areas.',
    })
  })
})

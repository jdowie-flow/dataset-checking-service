import { describe, expect, it } from 'vitest'
import { megabytes, uploadView } from './view-models.ts'

const fiveMegabytes = 5 * 1024 * 1024

describe('megabytes', () => {
  it.each([
    [5 * 1024 * 1024, '5MB'],
    [1024 * 1024, '1MB'],
  ])('writes %d bytes as %s', (bytes, expected) => {
    expect(megabytes(bytes)).toBe(expected)
  })
})

describe('uploadView', () => {
  it('has no error message when nothing is wrong', () => {
    expect(uploadView(fiveMegabytes)).toEqual({
      pageTitle: 'Check your conservation area data',
      maxSize: '5MB',
    })
  })

  // The wording is the Design System's own, from the file upload component's guidance.
  it.each([
    ['no-file', 'Select a CSV file'],
    ['not-csv', 'The selected file must be a CSV'],
    ['empty', 'The selected file is empty'],
    ['too-large', 'The selected file must be smaller than 5MB'],
  ] as const)('gives the message for %s', (error, message) => {
    expect(uploadView(fiveMegabytes, error).errorMessage).toBe(message)
  })
})

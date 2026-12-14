import { describe, expect, it } from 'vitest'
import { notBefore, realDate } from './date.ts'

describe('realDate', () => {
  const context = { rowNumber: 2, field: 'start-date', row: {} }

  it.each([
    '1985-03-31',
    '2024-02-29',
    '2000-01-01',
  ])('accepts %s', (value) => {
    expect(realDate(value, context)).toBeUndefined()
  })

  it.each([
    ['31/03/1985', 'the wrong format'],
    ['1985-3-31', 'a month without a leading zero'],
    ['2001-02-30', 'a day that does not exist'],
    ['2023-02-29', '29 February in a year that is not a leap year'],
    ['2001-13-01', 'a month that does not exist'],
    ['1985-03-31T00:00:00Z', 'a date with a time'],
    ['soon', 'not a date'],
  ])('rejects %s (%s)', (value) => {
    expect(realDate(value, context)).toMatchObject({
      rowNumber: 2,
      field: 'start-date',
      issueType: 'invalid date',
      severity: 'error',
      message: 'start-date must be a real date in YYYY-MM-DD format, for example 1985-03-31.',
    })
  })
})

describe('notBefore', () => {
  const endDateNotBeforeStartDate = notBefore('start-date')

  function contextWithStartDate (startDate: string) {
    return { rowNumber: 10, field: 'end-date', row: { 'start-date': startDate } }
  }

  it.each([
    ['2010-05-02', '2010-05-01', 'after'],
    ['2010-05-01', '2010-05-01', 'the same day'],
  ])('accepts an end-date of %s with a start-date of %s (%s)', (endDate, startDate) => {
    expect(endDateNotBeforeStartDate(endDate, contextWithStartDate(startDate))).toBeUndefined()
  })

  it('rejects an end-date before the start-date', () => {
    expect(endDateNotBeforeStartDate('2005-01-01', contextWithStartDate('2010-05-01'))).toEqual({
      rowNumber: 10,
      field: 'end-date',
      issueType: 'end-date before start-date',
      severity: 'error',
      message: 'end-date must be the same as or after start-date.',
    })
  })

  it.each([
    ['2005-01-01', '', 'the start-date is blank'],
    ['2005-01-01', '31/03/1985', 'the start-date is not a real date'],
    ['not-a-date', '2010-05-01', 'the end-date is not a real date'],
  ])('says nothing about %s and %s, because %s', (endDate, startDate) => {
    expect(endDateNotBeforeStartDate(endDate, contextWithStartDate(startDate))).toBeUndefined()
  })

  it('says nothing when the file has no start-date column', () => {
    const context = { rowNumber: 10, field: 'end-date', row: {} }

    expect(endDateNotBeforeStartDate('2005-01-01', context)).toBeUndefined()
  })
})

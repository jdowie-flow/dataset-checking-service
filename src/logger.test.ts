import { describe, expect, it } from 'vitest'
import { createLogger } from './logger.ts'

function captureLines () {
  const lines: string[] = []
  const destination = { write (line: string) { lines.push(line) } }
  return { lines, destination }
}

describe('createLogger', () => {
  it('writes one line of JSON for each event, with the details it was given', () => {
    const { lines, destination } = captureLines()
    const logger = createLogger('info', destination)

    logger.info({ checkId: 'check-1', rows: 12 }, 'Check complete')

    expect(lines).toHaveLength(1)
    expect(JSON.parse(lines[0] ?? '')).toMatchObject({ msg: 'Check complete', checkId: 'check-1', rows: 12 })
  })

  it('writes the message and stack of an error', () => {
    const { lines, destination } = captureLines()
    const logger = createLogger('info', destination)

    logger.error({ checkId: 'check-1', err: new Error('it broke') }, 'Check failed')

    expect(JSON.parse(lines[0] ?? '')).toMatchObject({
      msg: 'Check failed',
      checkId: 'check-1',
      err: { message: 'it broke', stack: expect.stringContaining('Error: it broke') },
    })
  })

  it('writes nothing below the level it was given', () => {
    const { lines, destination } = captureLines()
    const logger = createLogger('error', destination)

    logger.info({}, 'Listening')

    expect(lines).toHaveLength(0)
  })
})

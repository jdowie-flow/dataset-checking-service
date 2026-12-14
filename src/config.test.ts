import { describe, expect, it } from 'vitest'
import { loadConfig } from './config.ts'

describe('loadConfig', () => {
  it('uses the defaults when nothing is set', () => {
    expect(loadConfig({})).toEqual({
      port: 3000,
      maxUploadBytes: 5 * 1024 * 1024,
      checkDelayMs: 0,
      logLevel: 'info',
    })
  })

  it('reads each setting from its environment variable', () => {
    const config = loadConfig({ PORT: '8080', MAX_UPLOAD_BYTES: '1024', CHECK_DELAY_MS: '1500', LOG_LEVEL: 'debug' })

    expect(config).toEqual({ port: 8080, maxUploadBytes: 1024, checkDelayMs: 1500, logLevel: 'debug' })
  })

  it.each(['abc', '-1', '1.5'])('refuses to start when a setting is %s, and names the variable', (value) => {
    expect(() => loadConfig({ PORT: value })).toThrow('PORT must be a whole number that is 0 or more')
  })
})

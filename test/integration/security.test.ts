import { createHash } from 'node:crypto'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createTestApp } from './create-test-app.ts'

describe('security headers', () => {
  it('sends a content security policy that only allows our own files', async () => {
    const { app } = createTestApp()

    const response = await request(app).get('/')
    const policy = response.headers['content-security-policy'] ?? ''

    expect(policy).toContain("default-src 'self'")
    expect(policy).toContain("style-src 'self'")
    expect(policy).toContain("object-src 'none'")
    expect(policy).toContain("base-uri 'self'")
    expect(policy).toContain("form-action 'self'")
    expect(policy).toContain("frame-ancestors 'none'")
    expect(policy).not.toContain('unsafe-inline')
    expect(policy).not.toContain('unsafe-eval')
  })

  it('allows the one inline script on the page, and no other, by its hash', async () => {
    const { app } = createTestApp()

    const response = await request(app).get('/')
    const inlineScripts = Array.from(response.text.matchAll(/<script>([^<]*)<\/script>/g), (match) => match[1] ?? '')
    const policy = response.headers['content-security-policy'] ?? ''

    // If GOV.UK Frontend changes its inline script in a later version, this fails
    // here, and not silently in the browser.
    expect(inlineScripts).toHaveLength(1)
    const hash = createHash('sha256').update(inlineScripts[0] ?? '').digest('base64')
    expect(policy).toContain(`script-src 'self' 'sha256-${hash}'`)
  })

  it('sends the same headers from the API', async () => {
    const { app } = createTestApp()

    const response = await request(app).get('/health')

    expect(response.headers).toHaveProperty('content-security-policy')
    expect(response.headers['x-content-type-options']).toBe('nosniff')
    expect(response.headers).not.toHaveProperty('x-powered-by')
  })

  it('tells browsers not to guess the type of a file, and not to show the page in a frame', async () => {
    const { app } = createTestApp()

    const response = await request(app).get('/')

    expect(response.headers['x-content-type-options']).toBe('nosniff')
    expect(response.headers['x-frame-options']).toBe('DENY')
    expect(response.headers['referrer-policy']).toBe('no-referrer')
  })
})

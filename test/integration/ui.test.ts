import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createTestApp } from './create-test-app.ts'

describe('every page', () => {
  it('is HTML in English, with the service name in the title and the header', async () => {
    const { app } = createTestApp()

    const response = await request(app).get('/')

    expect(response.status).toBe(200)
    expect(response.headers['content-type']).toMatch(/^text\/html/)
    expect(response.text).toContain('<html lang="en"')
    expect(response.text).toContain('<title>Check your conservation area data – Dataset checking service</title>')
    expect(response.text).toMatch(/govuk-generic-header__homepage-link">\s*Dataset checking service/)
  })

  it('says it is a candidate\'s exercise and not a government service', async () => {
    const { app } = createTestApp()

    const response = await request(app).get('/')

    expect(response.text).toContain('govuk-phase-banner')
    expect(response.text).toContain('This is a candidate&#39;s technical exercise. It is not a government service.')
  })

  it('has no GOV.UK branding: no GOV.UK header, crown, logotype, crown copyright or GOV.UK icons', async () => {
    const { app } = createTestApp()

    const response = await request(app).get('/')

    expect(response.text).not.toContain('govuk-header')
    expect(response.text).not.toContain('govuk-logo')
    expect(response.text).not.toContain('govuk-footer__crown')
    expect(response.text).not.toContain('Crown copyright')
    expect(response.text).not.toContain('Open Government Licence')
    expect(response.text).not.toContain('govuk-icon')
    expect(response.text).not.toContain('GOV.UK')
  })

  it('has a skip link and a main landmark', async () => {
    const { app } = createTestApp()

    const response = await request(app).get('/')

    expect(response.text).toContain('href="#main-content"')
    expect(response.text).toContain('<main class="govuk-main-wrapper" id="main-content"')
  })
})

describe('the upload page', () => {
  it('has a form that posts a file, with a label, a hint and a button', async () => {
    const { app } = createTestApp()

    const response = await request(app).get('/')

    expect(response.text).toContain('<h1 class="govuk-heading-l">Check your conservation area data</h1>')
    expect(response.text).toContain('<form method="post" action="/" enctype="multipart/form-data" novalidate>')
    expect(response.text).toMatch(/<label class="govuk-label[^"]*" for="file">\s*Upload a CSV file/)
    expect(response.text).toContain('The file must be a CSV and smaller than 5MB')
    expect(response.text).toMatch(/<input class="govuk-file-upload" id="file" name="file" type="file" aria-describedby="file-hint"/)
    expect(response.text).toContain('accept=".csv,text/csv"')
    expect(response.text).toMatch(/<button[^>]*class="govuk-button"[^>]*>\s*Check file/)
  })
})

describe('the assets', () => {
  it('serves our own browser files, and GOV.UK Frontend\'s script', async () => {
    const { app } = createTestApp()

    expect((await request(app).get('/assets/init.js')).status).toBe(200)
    expect((await request(app).get('/assets/favicon.svg')).status).toBe(200)
    expect((await request(app).get('/assets/govuk-frontend.min.js')).status).toBe(200)
  })

  it('does not serve the GOV.UK font or the crown', async () => {
    const { app } = createTestApp()

    expect((await request(app).get('/assets/fonts/bold-b542beb274-v2.woff2')).status).toBe(404)
    expect((await request(app).get('/assets/images/govuk-crest.svg')).status).toBe(404)
  })
})

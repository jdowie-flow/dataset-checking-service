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

describe('uploading a file', () => {
  it('redirects to the results page for the new check', async () => {
    const { app } = createTestApp()

    const response = await request(app).post('/')
      .attach('file', Buffer.from('reference,name\n'), { filename: 'areas.csv', contentType: 'text/csv' })

    expect(response.status).toBe(303)
    expect(response.headers.location).toMatch(/^\/results\/[0-9a-f-]{36}$/)
  })

  it.each([
    ['no file is selected, as a browser sends it', { filename: '', contentType: 'application/octet-stream', content: '' }, 'Select a CSV file'],
    ['the file is not a CSV', { filename: 'notes.txt', contentType: 'text/plain', content: 'hello' }, 'The selected file must be a CSV'],
    ['the file is empty', { filename: 'empty.csv', contentType: 'text/csv', content: '' }, 'The selected file is empty'],
    ['the file is too large', { filename: 'big.csv', contentType: 'text/csv', content: 'a'.repeat(1024 * 1024 + 1) }, 'The selected file must be smaller than 1MB'],
  ])('shows the upload page again with an error when %s', async (_description, file, message) => {
    const { app } = createTestApp({ maxUploadBytes: 1024 * 1024 })

    const response = await request(app).post('/')
      .attach('file', Buffer.from(file.content), { filename: file.filename, contentType: file.contentType })

    expect(response.status).toBe(400)
    expect(response.text).toContain('<title>Error: Check your conservation area data – Dataset checking service</title>')
    // The error summary at the top, linking to the input.
    expect(response.text).toMatch(/govuk-error-summary__title">\s*There is a problem/)
    expect(response.text).toContain(`<a href="#file">${message}</a>`)
    // The same message next to the input.
    expect(response.text).toMatch(new RegExp(`<p id="file-error" class="govuk-error-message">\\s*<span class="govuk-visually-hidden">Error:</span> ${message}`))
    expect(response.text).toContain('aria-describedby="file-hint file-error"')
  })

  it('shows the error when the form is posted with no file at all', async () => {
    const { app } = createTestApp()

    const response = await request(app).post('/')

    expect(response.status).toBe(400)
    expect(response.text).toContain('<a href="#file">Select a CSV file</a>')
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

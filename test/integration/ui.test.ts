import { readFileSync } from 'node:fs'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createTestApp } from './create-test-app.ts'

const sampleFile = readFileSync(new URL('../fixtures/conservation-area-sample.csv', import.meta.url))
const polygon = '"POLYGON((-1.10 52.60,-1.09 52.60,-1.09 52.61,-1.10 52.60))"'

// Uploads through the page, as a browser would, and returns the path of the results page.
async function upload (app: ReturnType<typeof createTestApp>['app'], content: string | Buffer, filename = 'areas.csv') {
  const response = await request(app).post('/')
    .attach('file', Buffer.from(content), { filename, contentType: 'text/csv' })

  return response.headers.location ?? ''
}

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

describe('the results page', () => {
  it('says the file is being checked while the check is waiting, with a way to refresh', async () => {
    const { app } = createTestApp()

    const resultsPath = await upload(app, 'reference,name\n')
    const response = await request(app).get(resultsPath)

    expect(response.status).toBe(200)
    expect(response.text).toContain('<title>Checking your file – Dataset checking service</title>')
    expect(response.text).toContain('<h1 class="govuk-heading-l">Checking your file</h1>')
    expect(response.text).toContain(`<a class="govuk-link" href="${resultsPath}">Refresh this page</a>`)
    // For the browser script: where to ask for the status, and where to announce it.
    expect(response.text).toContain(`aria-live="polite" data-status-url="${resultsPath.replace('/results/', '/checks/')}"`)
    expect(response.text).toContain('<script type="module" src="/assets/poll.js"></script>')
    expect(response.text).not.toContain('http-equiv="refresh"')
  })

  it('lists every issue in a table when the file has errors', async () => {
    const { app, queue } = createTestApp()
    queue.start()

    const resultsPath = await upload(app, sampleFile, 'conservation-area-sample.csv')
    await queue.onIdle()
    const response = await request(app).get(resultsPath)

    expect(response.status).toBe(200)
    expect(response.text).toContain('<title>Your file has errors – Dataset checking service</title>')
    expect(response.text).toContain('<h1 class="govuk-heading-l">Your file has errors</h1>')
    expect(response.text).toContain('conservation-area-sample.csv has 10 errors and 1 warning in 12 rows.')
    expect(response.text).toMatch(/<li>invalid date: 2<\/li>/)
    expect(response.text).toMatch(/<caption class="govuk-table__caption govuk-table__caption--m">Issues found<\/caption>/)
    for (const heading of ['Row', 'Field', 'Issue', 'Severity', 'What to do']) {
      expect(response.text).toMatch(new RegExp(`<th scope="col" class="govuk-table__header[^"]*">${heading}</th>`))
    }
    expect(response.text.match(/<tr class="govuk-table__row">/g)).toHaveLength(12)
    expect(response.text).toContain('geometry must be inside England. Check that longitude comes before latitude in each point.')
    expect(response.text).toMatch(/<strong class="govuk-tag govuk-tag--red">\s*Error\s*<\/strong>/)
    expect(response.text).toMatch(/<strong class="govuk-tag govuk-tag--yellow">\s*Warning\s*<\/strong>/)
    expect(response.text).toContain('<a class="govuk-link" href="/">Check another file</a>')
  })

  it('says no errors were found, and still lists a warning', async () => {
    const { app, queue } = createTestApp()
    queue.start()

    const resultsPath = await upload(app, `reference,name,organisation,geometry,ward\nCA01,Market Square,local-authority:DEMO,${polygon},Central\n`)
    await queue.onIdle()
    const response = await request(app).get(resultsPath)

    expect(response.text).toContain('<title>No errors found – Dataset checking service</title>')
    expect(response.text).toMatch(/<h1 class="govuk-panel__title">\s*No errors found\s*<\/h1>/)
    expect(response.text).toContain('areas.csv has 0 errors and 1 warning in 1 row.')
    expect(response.text).toMatch(/<strong class="govuk-tag govuk-tag--yellow">\s*Warning\s*<\/strong>/)
  })

  it('shows no table when there are no issues at all', async () => {
    const { app, queue } = createTestApp()
    queue.start()

    const resultsPath = await upload(app, `reference,name,organisation,geometry\nCA01,Market Square,local-authority:DEMO,${polygon}\n`)
    await queue.onIdle()
    const response = await request(app).get(resultsPath)

    expect(response.text).toMatch(/<h1 class="govuk-panel__title">\s*No errors found\s*<\/h1>/)
    expect(response.text).not.toContain('govuk-table')
  })

  it('says why, when the file could not be checked', async () => {
    const { app, queue } = createTestApp()
    queue.start()

    const resultsPath = await upload(app, Buffer.from([0x72, 0x65, 0x66, 0xff, 0xfe]))
    await queue.onIdle()
    const response = await request(app).get(resultsPath)

    expect(response.status).toBe(200)
    expect(response.text).toContain('<title>We could not check this file – Dataset checking service</title>')
    expect(response.text).toContain('<h1 class="govuk-heading-l">We could not check this file</h1>')
    expect(response.text).toContain('The file is not UTF-8 text. Save it as CSV UTF-8 and upload it again.')
    expect(response.text).toContain('<a class="govuk-link" href="/">Check another file</a>')
  })

  it('escapes everything that came from the uploaded file', async () => {
    const { app, queue } = createTestApp()
    queue.start()

    const csv = [
      'reference,name,organisation,geometry,<script>alert(1)</script>',
      `<b>CA01</b>,Market Square,local-authority:DEMO,${polygon},x`,
      `<b>CA01</b>,Riverside,local-authority:DEMO,${polygon},x`,
    ].join('\n')
    const resultsPath = await upload(app, csv, '<img src=x onerror=alert(1)>.csv')
    await queue.onIdle()
    const response = await request(app).get(resultsPath)

    expect(response.text).not.toContain('<script>alert(1)</script>')
    expect(response.text).not.toContain('<b>CA01</b>')
    expect(response.text).not.toContain('<img src=x')
    expect(response.text).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(response.text).toContain('&lt;b&gt;CA01&lt;/b&gt;')
    expect(response.text).toContain('&lt;img src=x onerror=alert(1)&gt;.csv')
  })

  it('shows the page not found page for a check that does not exist', async () => {
    const { app } = createTestApp()

    const response = await request(app).get('/results/7c1f0b52-0000-4000-8000-000000000000')

    expect(response.status).toBe(404)
    expect(response.headers['content-type']).toMatch(/^text\/html/)
    expect(response.text).toContain('<title>Page not found – Dataset checking service</title>')
    expect(response.text).toContain('<h1 class="govuk-heading-l">Page not found</h1>')
  })
})

describe('a path that does not exist', () => {
  it('gets the page not found page', async () => {
    const { app } = createTestApp()

    const response = await request(app).get('/no-such-page')

    expect(response.status).toBe(404)
    expect(response.text).toContain('<h1 class="govuk-heading-l">Page not found</h1>')
  })

  it('gets a JSON problem when it is under the API', async () => {
    const { app } = createTestApp()

    const response = await request(app).get('/checks/a/b')

    expect(response.status).toBe(404)
    expect(response.headers['content-type']).toMatch(/^application\/problem\+json/)
  })
})

describe('when something unexpected breaks', () => {
  const failure = new Error('secret internal detail')
  const brokenRepository = {
    save: async () => { throw failure },
    get: async () => { throw failure },
  }

  it('shows the problem with the service page, with nothing from the error on it', async () => {
    const { app } = createTestApp({ repository: brokenRepository })

    const response = await request(app).get('/results/7c1f0b52-0000-4000-8000-000000000000')

    expect(response.status).toBe(500)
    expect(response.headers['content-type']).toMatch(/^text\/html/)
    expect(response.text).toContain('<title>Sorry, there is a problem with the service – Dataset checking service</title>')
    expect(response.text).toContain('<h1 class="govuk-heading-l">Sorry, there is a problem with the service</h1>')
    expect(response.text).not.toContain('secret internal detail')
    expect(response.text).not.toContain('node_modules')
  })

  it('logs the real error', async () => {
    const { app, logger } = createTestApp({ repository: brokenRepository })

    await request(app).get('/results/7c1f0b52-0000-4000-8000-000000000000')

    expect(logger.error).toHaveBeenCalledWith(
      { err: failure, method: 'GET', path: '/results/7c1f0b52-0000-4000-8000-000000000000' },
      'Request failed'
    )
  })
})

describe('the assets', () => {
  it('serves our own browser files, and GOV.UK Frontend\'s script', async () => {
    const { app } = createTestApp()

    expect((await request(app).get('/assets/init.js')).status).toBe(200)
    expect((await request(app).get('/assets/poll.js')).status).toBe(200)
    expect((await request(app).get('/assets/favicon.svg')).status).toBe(200)
    expect((await request(app).get('/assets/govuk-frontend.min.js')).status).toBe(200)
  })

  it('does not serve the GOV.UK font or the crown', async () => {
    const { app } = createTestApp()

    expect((await request(app).get('/assets/fonts/bold-b542beb274-v2.woff2')).status).toBe(404)
    expect((await request(app).get('/assets/images/govuk-crest.svg')).status).toBe(404)
  })
})

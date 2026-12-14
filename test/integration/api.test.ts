import { fileURLToPath } from 'node:url'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import type { DatasetSpec } from '../../src/checker/types.ts'
import { createTestApp } from './create-test-app.ts'

const sampleFile = fileURLToPath(new URL('../fixtures/conservation-area-sample.csv', import.meta.url))
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const problemJson = /^application\/problem\+json/

describe('POST /checks', () => {
  it('accepts a CSV and returns the id of a pending check straight away', async () => {
    const { app } = createTestApp()

    const response = await request(app).post('/checks').attach('file', sampleFile)

    expect(response.status).toBe(202)
    expect(response.body).toEqual({ id: expect.stringMatching(uuid), status: 'pending' })
    expect(response.headers.location).toBe(`/checks/${response.body.id}`)
  })

  it('does not check the file inside the request: while the queue is held, the check stays pending', async () => {
    const { app, queue } = createTestApp()

    const created = await request(app).post('/checks').attach('file', sampleFile)
    const before = await request(app).get(created.headers.location ?? '')

    expect(before.status).toBe(200)
    expect(before.body).toEqual({
      id: created.body.id,
      status: 'pending',
      dataset: 'conservation-area',
      filename: 'conservation-area-sample.csv',
      'created-at': expect.any(String),
    })

    queue.start()
    await queue.onIdle()
    const after = await request(app).get(created.headers.location ?? '')

    expect(after.body.status).toBe('complete')
  })

  it.each([
    ['a .csv name with the media type Excel on Windows sends', 'areas.csv', 'application/vnd.ms-excel'],
    ['a .CSV name in capitals', 'AREAS.CSV', 'application/octet-stream'],
    ['the media type text/csv with another name', 'areas.data', 'text/csv'],
  ])('accepts %s', async (_description, filename, contentType) => {
    const { app } = createTestApp()

    const response = await request(app).post('/checks')
      .attach('file', Buffer.from('reference,name\n'), { filename, contentType })

    expect(response.status).toBe(202)
  })

  it('returns 400 when no file is sent', async () => {
    const { app } = createTestApp()

    const response = await request(app).post('/checks')

    expect(response.status).toBe(400)
    expect(response.headers['content-type']).toMatch(problemJson)
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'No file uploaded',
      status: 400,
      detail: 'Send a CSV file as multipart/form-data, in a field called file.',
    })
  })

  it('returns 400 when the file is sent in a field with another name', async () => {
    const { app } = createTestApp()

    const response = await request(app).post('/checks').attach('upload', sampleFile)

    expect(response.status).toBe(400)
    expect(response.body.title).toBe('No file uploaded')
  })

  it('returns 400 when the file is empty', async () => {
    const { app } = createTestApp()

    const response = await request(app).post('/checks')
      .attach('file', Buffer.alloc(0), { filename: 'empty.csv', contentType: 'text/csv' })

    expect(response.status).toBe(400)
    expect(response.headers['content-type']).toMatch(problemJson)
    expect(response.body.title).toBe('The file is empty')
  })

  it('returns 400, not 500, when the upload is cut off and cannot be read', async () => {
    const { app } = createTestApp()

    const response = await request(app).post('/checks')
      .set('Content-Type', 'multipart/form-data; boundary=x')
      .send('--x\r\nContent-Disposition: form-data; name="file"; filename="areas.csv"\r\n\r\nreference')

    expect(response.status).toBe(400)
    expect(response.headers['content-type']).toMatch(problemJson)
    expect(response.body.title).toBe('The upload could not be read')
  })

  it('returns 413 when the file is larger than the limit', async () => {
    const { app } = createTestApp({ maxUploadBytes: 100 })

    const response = await request(app).post('/checks')
      .attach('file', Buffer.alloc(101, 'a'), { filename: 'big.csv', contentType: 'text/csv' })

    expect(response.status).toBe(413)
    expect(response.headers['content-type']).toMatch(problemJson)
    expect(response.body.title).toBe('The file is too large')
  })

  it('returns 415 when the file is not a CSV', async () => {
    const { app } = createTestApp()

    const response = await request(app).post('/checks')
      .attach('file', Buffer.from('hello'), { filename: 'notes.txt', contentType: 'text/plain' })

    expect(response.status).toBe(415)
    expect(response.headers['content-type']).toMatch(problemJson)
    expect(response.body.title).toBe('The file is not a CSV')
  })
})

describe('GET /checks/:id', () => {
  it('returns the summary and the issues once the check is complete', async () => {
    const { app, queue } = createTestApp()
    queue.start()

    const created = await request(app).post('/checks').attach('file', sampleFile)
    await queue.onIdle()
    const response = await request(app).get(`/checks/${created.body.id}`)

    expect(response.status).toBe(200)
    expect(response.headers['content-type']).toMatch(/^application\/json/)
    expect(response.body).toMatchObject({
      id: created.body.id,
      status: 'complete',
      dataset: 'conservation-area',
      filename: 'conservation-area-sample.csv',
      'completed-at': expect.any(String),
      summary: { rows: 12, errors: 10, warnings: 1, 'rows-with-errors': 9, passed: false },
    })
    expect(response.body.issues).toHaveLength(11)
    expect(response.body.issues[1]).toEqual({
      'row-number': 4,
      field: 'geometry',
      'issue-type': 'WGS84 out of bounds of England',
      severity: 'error',
      message: 'geometry must be inside England. Check that longitude comes before latitude in each point.',
    })
  })

  it('returns failed, with a reason, for a file the service could not read', async () => {
    const { app, queue } = createTestApp()
    queue.start()

    const created = await request(app).post('/checks')
      .attach('file', Buffer.from([0x72, 0x65, 0x66, 0xff, 0xfe]), { filename: 'latin1.csv', contentType: 'text/csv' })
    await queue.onIdle()
    const response = await request(app).get(`/checks/${created.body.id}`)

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({
      status: 'failed',
      error: { message: 'The file is not UTF-8 text. Save it as CSV UTF-8 and upload it again.' },
    })
    expect(response.body).not.toHaveProperty('summary')
  })

  it('returns failed when the checker throws, and the service carries on', async () => {
    const brokenSpec: DatasetSpec = {
      dataset: 'conservation-area',
      fields: [{ name: 'reference', required: true, rules: [() => { throw new Error('secret internal detail') }] }],
    }
    const { app, queue } = createTestApp({ spec: brokenSpec })
    queue.start()

    const created = await request(app).post('/checks')
      .attach('file', Buffer.from('reference\nCA01\n'), { filename: 'areas.csv', contentType: 'text/csv' })
    await queue.onIdle()
    const response = await request(app).get(`/checks/${created.body.id}`)

    expect(response.body).toMatchObject({
      status: 'failed',
      error: { message: 'Something went wrong while checking the file. Try again.' },
    })
    expect(JSON.stringify(response.body)).not.toContain('secret internal detail')
    expect((await request(app).get('/health')).status).toBe(200)
  })

  it('returns 404 for an id that does not exist', async () => {
    const { app } = createTestApp()

    const response = await request(app).get('/checks/7c1f0b52-0000-4000-8000-000000000000')

    expect(response.status).toBe(404)
    expect(response.headers['content-type']).toMatch(problemJson)
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Check not found',
      status: 404,
      detail: 'There is no check with this id.',
    })
  })
})

describe('the rest of the API', () => {
  it('says it is healthy', async () => {
    const { app } = createTestApp()

    const response = await request(app).get('/health')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ status: 'ok' })
  })

  it('returns 500 without internal detail when something unexpected breaks, and logs it', async () => {
    const failure = new Error('secret internal detail')
    const brokenRepository = {
      save: async () => { throw failure },
      get: async () => { throw failure },
    }
    const { app, logger } = createTestApp({ repository: brokenRepository })

    const response = await request(app).get('/checks/7c1f0b52-0000-4000-8000-000000000000')

    expect(response.status).toBe(500)
    expect(response.headers['content-type']).toMatch(problemJson)
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Internal server error',
      status: 500,
      detail: 'Something went wrong. Try again.',
    })
    expect(logger.error).toHaveBeenCalledWith(
      { err: failure, method: 'GET', path: '/checks/7c1f0b52-0000-4000-8000-000000000000' },
      'Request failed'
    )
  })

  it('passes every request to the request logger', async () => {
    const { app, requestLogger } = createTestApp()

    await request(app).get('/health')
    await request(app).get('/')

    expect(requestLogger).toHaveBeenCalledTimes(2)
  })

  it('does not say which framework it runs on', async () => {
    const { app } = createTestApp()

    const response = await request(app).get('/health')

    expect(response.headers).not.toHaveProperty('x-powered-by')
  })
})

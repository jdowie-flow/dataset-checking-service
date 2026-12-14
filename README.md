# Dataset checking service

A small service that checks a CSV file of conservation areas against a specification. A user uploads a file, the service checks it in the background, and the user sees a report of the issues found.

This is a candidate's technical exercise. It is not a government service.

## Run it

You need Node.js 24.12 or later. If you use nvm, run `nvm use` in this folder.

```sh
npm ci
npm start
```

Then open http://localhost:3000. `npm start` builds the stylesheet and then runs the server. Nothing is kept when it stops: checks are held in memory.

If another program is already using port 3000, choose another: `PORT=3210 npm start`, then open http://localhost:3210.

To see the "Checking your file" page for longer than a moment, add a delay: `CHECK_DELAY_MS=3000 npm start`.

Or, with Docker:

```sh
docker compose up --build
```

| Setting | Default | What it does |
|---|---|---|
| `PORT` | `3000` | The port to listen on |
| `MAX_UPLOAD_BYTES` | `5242880` (5MB) | The largest file accepted |
| `CHECK_DELAY_MS` | `0` | A wait before each check, so the pending state can be seen in a demo |
| `LOG_LEVEL` | `info` | How much is logged: `debug`, `info`, `warn`, `error` or `silent` |

## Test it

```sh
npm run check
```

`npm run check` runs the linter, the type checker, and the unit and integration tests with coverage. It takes a few seconds and is run before every commit.

```sh
npx playwright install chromium
npm run test:e2e
```

`npm run test:e2e` starts the service and drives Chromium through it, with accessibility checks. The first command downloads the browser and is only needed once.

### Testing approach

| Level | Where | What it proves |
|---|---|---|
| Unit | Next to the code, in `src/**/*.test.ts` | Each rule, the checker, the queue, the worker, the view models. Most tests are here, because most of the logic is in pure functions. One test pins the whole report for the sample file from the brief. |
| Integration | `test/integration/` | The real app, queue, worker and store together, called over HTTP: status codes, the JSON, the HTML, the security headers. One test holds the queue to show a file is not checked inside the upload request. |
| End to end | `test/e2e/` | The two journeys in a real browser: the page updates itself when a check finishes, focus moves to the error summary, nothing is blocked by the content security policy, and axe finds no WCAG 2.2 AA violations. |

Coverage is reported for everything, but only the checker has a threshold (95%). A target for the whole repository would mostly measure glue code.

### What is not tested, and why

- GOV.UK Frontend's own components, and the parsers for CSV and WKT beyond the behaviour relied on here. They have their own tests.
- Accessibility with real assistive technology. axe finds only some problems; a real service needs manual testing with screen readers and an audit.
- Browsers other than Chromium, visual regression, and load or performance.
- The queue with more than one job at a time. It only ever runs one.
- The Dockerfile on a developer machine. It is built and run in CI on every pull request.
- `src/server.ts`, the entry point, has no unit tests. The end to end tests and the container job both start it for real.

## Continuous integration

`.github/workflows/ci.yml` runs on every pull request and on pushes to `main`:

- **Verify**, on Node 24 and Node 26: install with `npm ci`, lint, type check, tests with coverage, and `npm audit`.
- **End to end**: the Playwright journeys in Chromium.
- **Container**: build the image, start it with compose, wait for its health check, and upload the sample file to it.

The workflow has read-only permissions, and actions are pinned to a commit. Dependabot proposes updates to npm packages and actions each week.

## Use the API

Upload a file. The response comes back straight away, before the file has been checked:

```sh
curl -i -F "file=@test/fixtures/conservation-area-sample.csv" http://localhost:3000/checks
```

```
HTTP/1.1 202 Accepted
Location: /checks/93f3e05e-b51c-499f-821f-b885a361d398

{"id":"93f3e05e-b51c-499f-821f-b885a361d398","status":"pending"}
```

Then ask for the result, using the path in the `Location` header:

```sh
curl http://localhost:3000/checks/93f3e05e-b51c-499f-821f-b885a361d398
```

The status is `pending`, `processing`, `complete` or `failed`. A complete check has a `summary` and a list of `issues`. A failed check has an `error` with a `message`.

Errors are returned as problem details (`application/problem+json`): `400` for no file or an empty file, `413` for a file that is too large, `415` for a file that is not a CSV, and `404` for a check that does not exist.

There is no sign-in. A check's id is random and cannot be guessed, and that is all that protects a result.

## How the checker works

Everything in `src/checker/` is pure: text in, a result out. It does not read files, use the clock or know about the web server.

- `specs/conservation-area.ts` is the specification, written as data: each field, whether it is required, and the rules for its values.
- `rules/` has one small file per kind of rule (dates, geometry, organisation, URL), each with its tests beside it.
- `parse-csv.ts` turns the text into a header and numbered rows.
- `check-csv.ts` checks the header, then each row, then counts the result.

Each issue has a row number, a field, an issue type, a severity and a message. Where the Planning Data platform already has a name for an issue type, such as "missing value" or "invalid WKT", the checker uses it.

## How a check is processed

`src/checks/` is the lifecycle of a check: `pending`, then `processing`, then `complete` or `failed`.

- `check-service.ts` is the only thing the web layer calls. `submit()` saves the upload as a pending check and puts its id on the queue. It never checks the file itself.
- `job-queue.ts` is the queue: an interface with one method, and an in-process implementation that runs one job at a time, after the caller has returned.
- `worker.ts` takes a check id from the queue, runs the checker, and saves the result or the reason it failed. It then drops the uploaded file.
- `check-repository.ts` is the store: an interface, and an in-memory implementation.

Nothing is kept if the process stops. The queue and the store are interfaces so that a real queue and a database can replace them without changing the code that calls them.

## How the web layer works

`src/web/api/` is the JSON API. Its routes do three things: read the request, call `CheckService`, and write the response. `serialise.ts` is the one place that turns a check into the JSON a client sees, and `problem.ts` holds every error the API can return.

`src/web/ui/` is the web pages. They are a second client of the same `CheckService`, not a client of the API.

- `upload.router.ts` shows the upload page, and on a post either shows it again with an error or redirects to the results.
- `results.router.ts` has one address for a check, `/results/{id}`, and picks the page from the check's status: being checked, complete, or could not be checked.
- `view-models.ts` turns a check into exactly what a template shows: the heading, the sentence that counts errors and warnings, and the table rows. They are pure functions with unit tests.
- `src/web/views/` has the Nunjucks templates. Every page extends `layout.njk`, which extends GOV.UK Frontend's page template.
- `src/web/assets/poll.js` asks the API once a second whether a check has finished and reloads the page when it has. Without JavaScript, the page has a link to refresh it.

The pages use GOV.UK Frontend's components and patterns but not GOV.UK's branding: there is no crown, logotype or GDS Transport font, and every page says it is a candidate's exercise. Values from an uploaded file are only ever shown through Nunjucks autoescaping.

`src/app.ts` builds the Express app without listening, so the tests call it directly. `src/server.ts` is the entry point: it chooses the store and the queue, wires everything together and listens.

## Security, logging and stopping

- Every response has security headers from helmet, including a content security policy that only allows files from this service. The one inline script on a page, from GOV.UK Frontend's template, is allowed by its hash.
- Uploads are limited in size, held in memory only until the check finishes, and never written to disk.
- Everything read from an uploaded file is treated as untrusted. It is only shown through Nunjucks autoescaping, and it is never logged.
- Logs are one line of JSON per event. Each request is logged with its method, path, status and duration, and each check with its id and counts.
- An unexpected error is logged in full. The user sees fixed text: a JSON problem from the API, or the "problem with the service" page.
- On SIGTERM or Ctrl+C the server stops taking requests, finishes the checks it has already accepted, and exits.

## Assumptions

- A file is treated as a CSV if its name ends in `.csv` or its media type is `text/csv`. Only that, its size and whether it is empty are checked in the upload request. The contents are checked in the background.

- Status describes the check, not the data. A file with errors, including a missing required column, is `complete` with `passed: false`. `failed` means the service could not check the file: it is not UTF-8, it cannot be read as a CSV, or something unexpected went wrong.
- Row numbers are the rows a spreadsheet shows. The header is row 1 and the first data row is row 2. A blank line is skipped but still counted.
- A missing required column is reported once, against row 1, and the rows are not checked. A column that is not in the specification is a warning against row 1.
- When a reference is used more than once, the second and later rows are flagged, and the message names the row that used it first.
- Each field reports at most one issue per row. A badly formatted `end-date` is reported as an invalid date, not also as being before `start-date`.
- The brief does not define `<CODE>` in `local-authority:<CODE>`. The checker accepts capital letters and digits.
- Column names must match the specification exactly. Spaces around names and values are removed.
- A file with a header and no rows passes.
- Geometry is checked for structure (a closed ring of at least 4 points, inside the bounding box), not for topology. A polygon that crosses itself passes.

## Design decisions

Each decision is recorded in [docs/decisions](docs/decisions).

- [1. Record architecture decisions](docs/decisions/0001-record-architecture-decisions.md)
- [2. TypeScript run directly by Node, checked with TypeScript 6](docs/decisions/0002-typescript-run-directly-by-node.md)
- [3. An in-process queue behind an interface](docs/decisions/0003-an-in-process-queue-behind-an-interface.md)
- [4. The specification as data, checked by a pure function](docs/decisions/0004-the-specification-as-data.md)
- [5. Check status is separate from whether the file passed](docs/decisions/0005-check-status-is-separate-from-whether-the-file-passed.md)
- [6. GOV.UK Frontend without GOV.UK branding](docs/decisions/0006-govuk-frontend-without-govuk-branding.md)

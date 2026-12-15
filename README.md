# Dataset checking service

A small service that checks a CSV file of conservation areas against a specification. A user uploads a file, the service checks it in the background, and the user sees a report of the issues found.

This is a candidate's technical exercise. It is not a government service.

## Run it

You need Node.js 24.12 or later. If you use nvm, run `nvm use` in this folder.

```sh
npm ci
npm start
```

Then open http://localhost:3000. `npm start` builds the stylesheet and then runs the server. A sample file with deliberate problems is in `test/fixtures/conservation-area-sample.csv`.

Nothing is kept when the server stops: checks are held in memory.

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

`npm run check` runs the linter, the type checker, and the unit and integration tests with coverage. It takes a few seconds and is run before every commit. `npm test` runs the tests on their own.

```sh
npx playwright install chromium
npm run test:e2e
```

`npm run test:e2e` starts the service and drives Chromium through it, with accessibility checks. The first command downloads the browser and is only needed once.

## Use the API

Upload a file. The response comes back straight away, before the file has been checked:

```sh
curl -i -F "file=@test/fixtures/conservation-area-sample.csv" http://localhost:3000/checks
```

```
HTTP/1.1 202 Accepted
Location: /checks/74a33d89-b617-4f75-84e8-c868c4eddc43

{"id":"74a33d89-b617-4f75-84e8-c868c4eddc43","status":"pending"}
```

Then ask for the result, using the path in the `Location` header:

```sh
curl http://localhost:3000/checks/74a33d89-b617-4f75-84e8-c868c4eddc43
```

```json
{
  "id": "74a33d89-b617-4f75-84e8-c868c4eddc43",
  "status": "complete",
  "dataset": "conservation-area",
  "filename": "conservation-area-sample.csv",
  "created-at": "2026-12-14T21:48:41.772Z",
  "completed-at": "2026-12-14T21:48:41.778Z",
  "summary": { "rows": 12, "errors": 10, "warnings": 1, "rows-with-errors": 9, "passed": false },
  "issues": [
    {
      "row-number": 4,
      "field": "geometry",
      "issue-type": "WGS84 out of bounds of England",
      "severity": "error",
      "message": "geometry must be inside England. Check that longitude comes before latitude in each point."
    }
  ]
}
```

That is one of the 11 issues the sample file has. The status is `pending`, `processing`, `complete` or `failed`. A complete check has a `summary` and a list of `issues`. A failed check has an `error` with a `message`.

Errors are returned as problem details (`application/problem+json`): `400` for no file, an empty file or an upload that could not be read, `413` for a file that is too large, `415` for a file that is not a CSV, and `404` for a check that does not exist.

`GET /health` returns `{"status":"ok"}`.

There is no sign-in. A check's id is random and cannot be guessed, and that is all that protects a result.

## How it works

```
            ┌────────────── web ───────────────┐
 browser ──▶│ ui routers (HTML)                │
 API client▶│ api router (JSON)                │
            └───────────────┬──────────────────┘
                            ▼
                     CheckService                 the only thing routes call
                submit(file) · get(id)
                    │               │
                    ▼               ▼
            CheckRepository      JobQueue  ──▶  worker ──▶ checkCsv(text, spec)
            (interface)          (interface)               pure, no I/O
            InMemory…            InProcess…
```

Three rules shape the code:

1. **The checker is pure.** `checkCsv(text, spec)` takes text and a specification and returns a result. It does not read files, use the clock or know about the web server. Most of the tests are here.
2. **Routes contain no logic.** They read the request, call `CheckService`, and write the response. The JSON API and the web pages are two clients of the same service.
3. **The queue and the store are interfaces.** The in-memory versions are the only ones. A real queue or a database would be a new class and a changed line in `server.ts`.

### The checker, `src/checker/`

- `specs/conservation-area.ts` is the specification, written as data: each field, whether it is required, and the rules for its values.
- `rules/` has one small file per kind of rule (dates, geometry, organisation, URL), each with its tests beside it.
- `parse-csv.ts` turns the text into a header and numbered rows.
- `check-csv.ts` checks the header, then each row, then counts the result.

Each issue has a row number, a field, an issue type, a severity and a message that says what is wrong and how to fix it. Where the Planning Data platform already has a name for an issue type, such as "missing value" or "invalid WKT", the checker uses it.

### The lifecycle of a check, `src/checks/`

A check is `pending`, then `processing`, then `complete` or `failed`.

- `check-service.ts` is the only thing the web layer calls. `submit()` saves the upload as a pending check and puts its id on the queue. It never checks the file itself.
- `job-queue.ts` is the queue: an interface with one method, and an in-process version that runs one job at a time, after the caller has returned.
- `worker.ts` takes a check id from the queue, runs the checker, and saves the result or the reason it failed. It then drops the uploaded file.
- `check-repository.ts` is the store: an interface, and an in-memory version.

### The web layer, `src/web/`

- `api/` is the JSON API. `serialise.ts` is the one place that turns a check into the JSON a client sees, and `problem.ts` holds every error the API can return.
- `ui/` is the web pages. `results.router.ts` has one address for a check, `/results/{id}`, and picks the page from the check's status. `view-models.ts` turns a check into exactly what a template shows.
- `views/` has the Nunjucks templates. Every page extends `layout.njk`, which extends GOV.UK Frontend's page template.
- `middleware/` reads the upload, sets the security headers and handles errors.
- `assets/poll.js` asks the API once a second whether a check has finished and reloads the page when it has. Without JavaScript, the page has a link to refresh it.

The pages use GOV.UK Frontend's components and patterns but not GOV.UK's branding: there is no crown, logotype or GDS Transport font, and every page says it is a candidate's exercise.

`src/app.ts` builds the Express app without listening, so the tests call it directly. `src/server.ts` is the entry point: it chooses the store and the queue, wires everything together, listens, and shuts down cleanly.

### Security, logging and stopping

- Every response has security headers from helmet, including a content security policy that only allows files from this service. The one inline script on a page, from GOV.UK Frontend's template, is allowed by its hash.
- Uploads are limited in size, held in memory only until the check finishes, and never written to disk.
- Everything read from an uploaded file is treated as untrusted. It is only shown through Nunjucks autoescaping, and it is never logged.
- Logs are one line of JSON per event. Each request is logged with its method, path, status and duration, and each check with its id and counts.
- An unexpected error is logged in full. The user sees fixed text: a JSON problem from the API, or the "problem with the service" page.
- On SIGTERM or Ctrl+C the server stops taking requests, finishes the checks it has already accepted, and exits.

## Design decisions and trade-offs

Each decision has a short record in [docs/decisions](docs/decisions) with its context and consequences.

| Decision | The trade-off |
|---|---|
| [1. Record architecture decisions](docs/decisions/0001-record-architecture-decisions.md) | A few minutes each, for reasons that would otherwise be lost. |
| [2. TypeScript run directly by Node, checked with TypeScript 6](docs/decisions/0002-typescript-run-directly-by-node.md) | Types without a build step, but only syntax that can be erased, and Node 24.12 or later. |
| [3. An in-process queue behind an interface](docs/decisions/0003-an-in-process-queue-behind-an-interface.md) | Runs with one command, but queued checks are lost if the process crashes. |
| [4. The specification as data, checked by a pure function](docs/decisions/0004-the-specification-as-data.md) | Easy to test and change, but the whole file is held in memory. |
| [5. Check status is separate from whether the file passed](docs/decisions/0005-check-status-is-separate-from-whether-the-file-passed.md) | "Fix your data" and "we could not check it" are different answers, but a missing column is `complete`, not `failed`. |
| [6. GOV.UK Frontend without GOV.UK branding](docs/decisions/0006-govuk-frontend-without-govuk-branding.md) | The patterns of a GOV.UK service without claiming to be one, at the cost of a hand-written footer. |

Smaller trade-offs, without a record of their own:

- **Structure, not topology, for geometry.** A ring must be closed, have at least 4 points and sit inside the bounding box. A polygon that crosses itself passes. Checking that needs a geometry library.
- **The WKT parser, `wellknown`, was last released in 2016.** It is small and does the one thing needed, but it is lenient: it ignores text after a valid polygon. A maintained parser would be worth a look before production.
- **The standard file input, not GOV.UK Frontend's improved one.** The automated accessibility check reports a violation on the improved version's button in version 6.6.
- **One job at a time.** That bounds memory and CPU, but a slow file holds up the ones behind it.
- **The pages poll the API once a second.** It is simple and works everywhere. It would not suit checks that take minutes.

## Assumptions

- Status describes the check, not the data. A file with errors, including a missing required column, is `complete` with `passed: false`. `failed` means the service could not check the file: it is not UTF-8, it cannot be read as a CSV, or something unexpected went wrong.
- Row numbers are the rows a spreadsheet shows. The header is row 1 and the first data row is row 2. A blank line is skipped but still counted.
- A missing required column is reported once, against row 1, and the rows are not checked. The same goes for a column in the specification that appears twice: there is no telling which one was meant. A column that is not in the specification is a warning against row 1.
- When a reference is used more than once, the second and later rows are flagged, and the message names the row that used it first.
- Each field reports at most one issue per row. A badly formatted `end-date` is reported as an invalid date, not also as being before `start-date`.
- The brief does not define `<CODE>` in `local-authority:<CODE>`. The checker accepts capital letters and digits.
- Column names must match the specification exactly. Spaces around names and values are removed.
- A file with a header and no rows passes.
- The file must be UTF-8. A byte order mark at the start is accepted.
- A file is treated as a CSV if its name ends in `.csv` or its media type is `text/csv`. Only that, its size and whether it is empty are checked in the upload request. The contents are checked in the background.
- The service is built for Node.js 24, a long-term support version. CI also runs it on Node.js 26.

## Testing approach

| Level | Where | What it proves |
|---|---|---|
| Unit | Next to the code, in `src/**/*.test.ts` | Each rule, the checker, the queue, the worker, the view models. Most tests are here, because most of the logic is in pure functions. One test pins the whole report for the sample file from the brief. |
| Integration | `test/integration/` | The real app, queue, worker and store together, called over HTTP: status codes, the JSON, the HTML, the security headers. One test holds the queue to show a file is not checked inside the upload request. |
| End to end | `test/e2e/` | The two journeys in a real browser: the page updates itself when a check finishes, focus moves to the error summary, nothing is blocked by the content security policy, and axe finds no WCAG 2.2 AA violations. |

Checker code was written test first. Coverage is reported for everything, but only the checker has a threshold (95%). A target for the whole repository would mostly measure glue code.

### What is not tested, and why

- GOV.UK Frontend's own components, and the parsers for CSV and WKT beyond the behaviour relied on here. They have their own tests.
- Accessibility with real assistive technology. axe finds only some problems; a real service needs manual testing with screen readers and an audit.
- Browsers other than Chromium, visual regression, and load or performance.
- The queue with more than one job at a time. It only ever runs one.
- The Dockerfile on a developer machine. It is built and run in CI on every pull request.
- `src/server.ts`, the entry point, has no unit tests. The end to end tests and the container job both start it for real. The clean shutdown was checked by hand.

### Continuous integration

`.github/workflows/ci.yml` runs on every pull request and on pushes to `main`:

- **Verify**, on Node 24 and Node 26: install with `npm ci`, lint, type check, tests with coverage, and `npm audit`.
- **End to end**: the Playwright journeys in Chromium.
- **Container**: build the image, start it with compose, wait for its health check, and upload the sample file to it.

The workflow has read-only permissions, and actions are pinned to a commit. Dependabot proposes updates to npm packages and actions each week.

[CONTRIBUTING.md](CONTRIBUTING.md) has the rules for changing this code: tests first for the checker, the check before every commit, and a decision record for each design decision.

## Before production

This is a prototype. Before real publishers used it, it would need:

- **Durability.** A database and a real queue, so a restart loses nothing. Retries with a limit, and a dead-letter queue with an alarm for checks that keep failing. Results and uploads that expire.
- **Security.** Virus scanning of uploads. CSRF protection on the form. Rate limiting. Sign-in, if results are sensitive. Scanning of dependencies, secrets and the container image, and a threat model.
- **Operability.** Metrics for queue depth, check duration and failure rate. Error reporting. A readiness check as well as the health check. A runbook.
- **Users.** Research with the people in local authorities who publish this data. Content design of every message. An accessibility audit against WCAG 2.2 AA and an accessibility statement.
- **Correctness.** Real geometry validation. Coordinate systems other than WGS84. Dates with only a year, or a year and month.

## How this scales

Each step is taken when it is needed, not before.

1. **Survive restarts.** Replace the two in-memory classes with a database and file storage.
2. **Scale out.** Run the worker as its own process reading from a shared queue. The web tier then holds no state.
3. **Large files.** Read the CSV as a stream. Store issues as rows. Add paging to the API and the table.
4. **More datasets and formats.** Load specifications from one shared place. Add readers for other formats that feed the same checker.
5. **One source of truth for rules.** The Planning Data platform already has these checks in its own pipeline. Past a prototype, the worker should call that pipeline and not keep a second copy of the rules in another language.

The shape is the same as the Planning Data team's own "Check and provide planning data" service, as its public repositories describe it:

| This repository | What it stands in for |
|---|---|
| `POST /checks`, `GET /checks/{id}` | The request API: `POST /requests`, `GET /requests/{id}` |
| `InProcessJobQueue` | An SQS queue, with a dead-letter queue |
| `worker.ts` | The request processor |
| `InMemoryCheckRepository` | Postgres |
| The upload held in memory | An object in S3; the message carries its key |
| `src/checker/specs/` | The `specification` repository and the data pipeline |
| `src/web/ui/` | The "Check and provide" front end |

## How this was built

The brief allows AI tools for preparing a submission, and asks that the candidate understands and can explain every part of it.

This service was built with Claude Code, an AI coding assistant, working through a written plan one milestone at a time, with stops for review along the way. The plan set the structure, the stack and the rules for the code, for example that the checker is pure and that checker code is written test first. Every commit carries a `Co-Authored-By` line that says so.

[docs/journal.md](docs/journal.md) is the build journal: one short entry per milestone, with what was decided, what was rejected and what was surprising. The commit history shows the work in the order it happened.

## Licence

The code is available under the [MIT licence](LICENCE).

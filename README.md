# Dataset checking service

Upload a CSV file of conservation areas and get a report of what is wrong with it: the row, the field, the problem and how to fix it. The file is checked in the background, so the upload returns straight away.

This is a candidate's technical exercise. It is not a government service.

## Run it

You need Node.js 24.12 or later.

```sh
npm ci
npm start
```

Open http://localhost:3000 and upload `test/fixtures/conservation-area-sample.csv`, a sample file with deliberate problems.

Or, with Docker: `docker compose up --build`.

| Setting | Default | What it does |
|---|---|---|
| `PORT` | `3000` | The port to listen on |
| `MAX_UPLOAD_BYTES` | `5242880` (5MB) | The largest file accepted |
| `CHECK_DELAY_MS` | `0` | A wait before each check, so the "Checking your file" page can be seen |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error` or `silent` |

For example, if port 3000 is taken: `PORT=3210 npm start`.

Checks are held in memory, so nothing is kept when the server stops.

## Test it

| Command | What it runs |
|---|---|
| `npm run check` | The linter, the type checker, and the unit and integration tests with coverage |
| `npm run test:e2e` | Two journeys in Chromium, with accessibility checks. Run `npx playwright install chromium` once first. |

## Use the API

Upload a file. The response comes back before the file has been checked:

```sh
curl -i -F "file=@test/fixtures/conservation-area-sample.csv" http://localhost:3000/checks
```

```
HTTP/1.1 202 Accepted
Location: /checks/74a33d89-b617-4f75-84e8-c868c4eddc43

{"id":"74a33d89-b617-4f75-84e8-c868c4eddc43","status":"pending"}
```

Then ask for the result at the path in the `Location` header. A shortened response:

```json
{
  "id": "74a33d89-b617-4f75-84e8-c868c4eddc43",
  "status": "complete",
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

- The status is `pending`, `processing`, `complete` or `failed`. A failed check has an `error` with a `message`.
- Errors are problem details (`application/problem+json`): `400` for no file, an empty file or an upload that could not be read, `413` for a file that is too large, `415` for a file that is not a CSV, and `404` for a check that does not exist.
- `GET /health` returns `{"status":"ok"}`.
- There is no sign-in. A check's id is random, and that is all that protects a result.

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

1. **The checker is pure.** `checkCsv(text, spec)` takes text and a specification and returns a result. Most of the tests are here.
2. **Routes contain no logic.** The JSON API and the web pages are two clients of the same `CheckService`.
3. **The queue and the store are interfaces.** A real queue or a database would be a new class and a changed line in `server.ts`.

| Folder | What is in it |
|---|---|
| `src/checker/` | The specification as data, one file per kind of rule, and `checkCsv` |
| `src/checks/` | The lifecycle of a check: the service, the queue, the worker and the store |
| `src/web/` | The JSON API, the pages, and the middleware for uploads, security headers and errors |
| `test/` | Integration tests, browser tests, and the sample file. Unit tests sit beside the code. |

The shape is the same as the Planning Data team's own "Check and provide planning data" service, as its public repositories describe it:

| This repository | What it stands in for |
|---|---|
| `POST /checks`, `GET /checks/{id}` | The request API: `POST /requests`, `GET /requests/{id}` |
| `InProcessJobQueue` | An SQS queue, with a dead-letter queue |
| `worker.ts` | The request processor |
| `InMemoryCheckRepository` | Postgres |
| The upload held in memory | An object in S3 |
| `src/checker/specs/` | The `specification` repository and the data pipeline |

[How it works, in more detail](docs/how-it-works.md) covers each layer, security and logging.

## Design decisions and trade-offs

Each decision has a short record in [docs/decisions](docs/decisions).

| Decision | The trade-off |
|---|---|
| [1. Record architecture decisions](docs/decisions/0001-record-architecture-decisions.md) | A few minutes each, for reasons that would otherwise be lost. |
| [2. TypeScript run directly by Node](docs/decisions/0002-typescript-run-directly-by-node.md) | Types without a build step, but only syntax that can be erased. |
| [3. An in-process queue behind an interface](docs/decisions/0003-an-in-process-queue-behind-an-interface.md) | Runs with one command, but queued checks are lost if the process crashes. |
| [4. The specification as data](docs/decisions/0004-the-specification-as-data.md) | Quick to test and change, but the whole file is held in memory. |
| [5. Check status is separate from whether the file passed](docs/decisions/0005-check-status-is-separate-from-whether-the-file-passed.md) | "Fix your data" and "we could not check it" are different answers. |
| [6. GOV.UK Frontend without GOV.UK branding](docs/decisions/0006-govuk-frontend-without-govuk-branding.md) | The patterns of a GOV.UK service without claiming to be one. |

Smaller trade-offs:

- **Geometry is checked for structure, not validity.** A polygon that crosses itself passes.
- **The WKT parser was last released in 2016** and is lenient. Worth replacing before production.
- **One job runs at a time.** That bounds memory, but a slow file holds up the ones behind it.
- **The pages poll once a second.** It would not suit checks that take minutes.

## Assumptions

- **Status describes the check, not the data.** A file with errors is `complete` with `passed: false`. `failed` means the service could not check it: it is not UTF-8, not a CSV, or something went wrong.
- **Row numbers match a spreadsheet.** The header is row 1. Blank lines are skipped but still counted.
- **A missing or duplicated column stops the row checks.** It is reported once, against row 1. A column that is not in the specification is only a warning.
- **A duplicate reference is flagged on the second and later rows,** and the message names the first.
- **Each field reports at most one issue per row.**
- **`<CODE>` in `local-authority:<CODE>` is capital letters and digits.** The brief does not define it.
- **Column names must match exactly.** Spaces around names and values are removed.
- **The file must be UTF-8.** A file with a header and no rows passes.
- **Only the name, size and emptiness of a file are checked in the upload request.** The contents are checked in the background.

## Testing approach

| Level | Where | What it proves |
|---|---|---|
| Unit | Beside the code, `src/**/*.test.ts` | Each rule, the checker, the queue, the worker and the view models. One test pins the whole report for the sample file. |
| Integration | `test/integration/` | The real app, queue, worker and store over HTTP. One test shows a file is not checked inside the upload request. |
| End to end | `test/e2e/` | Both journeys in a real browser, with no WCAG 2.2 AA violations that axe can find. |

- Checker code was written test first. Only the checker has a coverage threshold (95%).
- Not tested: real assistive technology, browsers other than Chromium, and load. [The full list, with reasons](docs/how-it-works.md#what-is-not-tested-and-why).
- CI runs on every pull request: lint, types and tests on Node 24 and 26, the browser tests, and a container that is built, started and sent a file.
- [CONTRIBUTING.md](CONTRIBUTING.md) has the rules for changing this code.

## What comes next

This is a prototype. The first step would be a database and a real queue, so that a restart loses nothing. [Before production, and how this scales](docs/next-steps.md) has the full list.

## How this was built

The brief allows AI tools for preparing a submission, and asks that the candidate understands and can explain every part of it.

This service was built with Claude Code, an AI coding assistant, working through a written plan one milestone at a time, with stops for review along the way. Every commit carries a `Co-Authored-By` line that says so. [docs/journal.md](docs/journal.md) is the build journal.

## Licence

The code is available under the [MIT licence](LICENCE).

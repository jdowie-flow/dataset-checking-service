# Dataset checking service

A small service that checks a CSV file of conservation areas against a specification. A user uploads a file, the service checks it in the background, and the user sees a report of the issues found.

This is a candidate's technical exercise. It is not a government service.

## Status

The service is being built. This README is updated at the end of each milestone, so it only describes what works today.

So far: the checker, which takes the text of a CSV file and returns a summary and a list of issues, and the check lifecycle, which stores an upload, queues it and checks it in the background. There is no web server yet, so there is nothing to run.

## Before you start

You need Node.js 24.12 or later. If you use nvm, run `nvm use` in this folder.

## Check the code

```sh
npm ci
npm run check
```

`npm run check` runs the linter, the type checker and the tests. It is the same gate that runs on every pull request.

## How the checker works

Everything in `src/checker/` is pure: text in, a result out. It does not read files, use the clock or know about the web server.

- `specs/conservation-area.ts` is the specification, written as data: each field, whether it is required, and the rules for its values.
- `rules/` has one small file per kind of rule (dates, geometry, organisation, URL), each with its tests beside it.
- `parse-csv.ts` turns the text into a header and numbered rows.
- `check-csv.ts` checks the header, then each row, then counts the result.

Each issue has a row number, a field, an issue type, a severity and a message. Where the Planning Data platform already has a name for an issue type, such as "missing value" or "invalid WKT", the checker uses it.

## How a check is processed

`src/checks/` is the lifecycle of a check: `pending`, then `processing`, then `complete` or `failed`.

- `check-service.ts` is the only thing the web layer will call. `submit()` saves the upload as a pending check and puts its id on the queue. It never checks the file itself.
- `job-queue.ts` is the queue: an interface with one method, and an in-process implementation that runs one job at a time, after the caller has returned.
- `worker.ts` takes a check id from the queue, runs the checker, and saves the result or the reason it failed. It then drops the uploaded file.
- `check-repository.ts` is the store: an interface, and an in-memory implementation.

Nothing is kept if the process stops. The queue and the store are interfaces so that a real queue and a database can replace them without changing the code that calls them.

## Assumptions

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

# How it works, in more detail

The [README](../README.md) has the diagram and the three rules that shape the code. This page goes one level down.

## The checker, `src/checker/`

- `specs/conservation-area.ts` is the specification, written as data: each field, whether it is required, and the rules for its values.
- `rules/` has one small file per kind of rule (dates, geometry, organisation, URL), each with its tests beside it.
- `parse-csv.ts` turns the text into a header and numbered rows.
- `check-csv.ts` checks the header, then each row, then counts the result.

Each issue has a row number, a field, an issue type, a severity and a message that says what is wrong and how to fix it. Where the Planning Data platform already has a name for an issue type, such as "missing value" or "invalid WKT", the checker uses it.

## The lifecycle of a check, `src/checks/`

A check is `pending`, then `processing`, then `complete` or `failed`.

- `check-service.ts` is the only thing the web layer calls. `submit()` saves the upload as a pending check and puts its id on the queue. It never checks the file itself.
- `job-queue.ts` is the queue: an interface with one method, and an in-process version that runs one job at a time, after the caller has returned.
- `worker.ts` takes a check id from the queue, runs the checker, and saves the result or the reason it failed. It then drops the uploaded file.
- `check-repository.ts` is the store: an interface, and an in-memory version.

## The web layer, `src/web/`

- `api/` is the JSON API. `serialise.ts` is the one place that turns a check into the JSON a client sees, and `problem.ts` holds every error the API can return.
- `ui/` is the web pages. `results.router.ts` has one address for a check, `/results/{id}`, and picks the page from the check's status. `view-models.ts` turns a check into exactly what a template shows.
- `views/` has the Nunjucks templates. Every page extends `layout.njk`, which extends GOV.UK Frontend's page template.
- `middleware/` reads the upload, sets the security headers and handles errors.
- `assets/poll.js` asks the API once a second whether a check has finished and reloads the page when it has. Without JavaScript, the page has a link to refresh it.

The pages use GOV.UK Frontend's components and patterns but not GOV.UK's branding: there is no crown, logotype or GDS Transport font, and every page says it is a candidate's exercise.

`src/app.ts` builds the Express app without listening, so the tests call it directly. `src/server.ts` is the entry point: it chooses the store and the queue, wires everything together, listens, and shuts down cleanly.

## Security, logging and stopping

- Every response has security headers from helmet, including a content security policy that only allows files from this service. The one inline script on a page, from GOV.UK Frontend's template, is allowed by its hash.
- Uploads are limited in size, held in memory only until the check finishes, and never written to disk.
- Everything read from an uploaded file is treated as untrusted. It is only shown through Nunjucks autoescaping, and it is never logged.
- Logs are one line of JSON per event. Each request is logged with its method, path, status and duration, and each check with its id and counts.
- An unexpected error is logged in full. The user sees fixed text: a JSON problem from the API, or the "problem with the service" page.
- On SIGTERM or Ctrl+C the server stops taking requests, finishes the checks it has already accepted, and exits.

## What is not tested, and why

- GOV.UK Frontend's own components, and the parsers for CSV and WKT beyond the behaviour relied on here. They have their own tests.
- Accessibility with real assistive technology. axe finds only some problems; a real service needs manual testing with screen readers and an audit.
- Browsers other than Chromium, visual regression, and load or performance.
- The queue with more than one job at a time. It only ever runs one.
- The Dockerfile on a developer machine. It is built and run in CI on every pull request.
- `src/server.ts`, the entry point, has no unit tests. The end to end tests and the container job both start it for real. The clean shutdown was checked by hand.

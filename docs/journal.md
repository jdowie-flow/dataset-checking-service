# Build journal

One entry per milestone, written as the work happened. Each entry was drafted with AI assistance at the end of its milestone.

## 00 · Research and scaffold · 14 Dec 20:30 · f2055bf..58c7888

**Did** Read the team's public repositories and the GDS Way before writing any code. Then set up the project: Node 24, TypeScript, neostandard, Vitest, a CI workflow and the first two decision records.

**Decided** The task is a cut-down version of the team's own Check and provide service: a request API, a queue, a processor, and a client that polls for the result. I will keep that shape and name things so the mapping is obvious, reuse the platform's issue types ("missing value", "invalid WKT") where one exists, and use the same families of tools as `digital-land/submit`. TypeScript runs directly in Node, so there is no build step.

**Rejected** TypeScript 7: the linter cannot read it yet. The GOV.UK crown and typeface: they are for services on GOV.UK. A real broker or database: the brief says it earns nothing on its own.

**Surprised me** neostandard 0.14 no longer treats its `ignores` option as a global ignore. Skipping everything in `.gitignore` now needs ESLint's own `globalIgnores`.

**Ask me about** Why TypeScript, when the team's front end is JavaScript and the GDS Way says to stick to JavaScript.

## 01 · The checker · 14 Dec 20:55 · 25b3268..2da05ca

**Did** The checker, test first: types, five rule families, a CSV parser that numbers rows, `checkCsv`, the conservation-area specification, and one test that pins the whole report for the sample file. 79 tests.

**Decided** The specification is data and `checkCsv` is a pure function, so most tests are plain function calls with no server. Each field reports at most one issue per row. Uniqueness is a flag on the field, not a rule, because a rule only sees one row.

**Rejected** Checking polygon topology: it needs a geometry library, and structure plus the bounding box is what the brief asks for. Counting only non-blank lines for row numbers: the numbers would stop matching the spreadsheet.

**Surprised me** JavaScript reads 2001-02-30 as 2 March instead of rejecting it, so a date has to survive a round trip to count as real. The WKT parser accepts a ring with 3 points, and ignores text after a valid polygon.

**Ask me about** Why a missing column stops the row checks. What the geometry check misses.

## 02 · The check lifecycle · 14 Dec 21:02 · 4d69b38..0666f70

**Did** The check record, an in-memory repository, an in-process queue, the worker and the check service, each test first. 106 tests in total.

**Decided** Status describes the check, not the data: a file with errors is `complete` with `passed: false`, and `failed` means the service could not check it. The queue message is only the check id. The queue does not run until it is started, which is how a test proves that submitting a file does not check it.

**Rejected** A `pause()` method on the queue that only tests would call. Passing the real error message to the user when a check fails: it could leak internals, so the reason is fixed text. A custom error class to mark "safe" errors: the worker returns a reason instead of throwing one.

**Surprised me** TypeScript accepts a waiting check spread into a complete one, which would quietly keep the uploaded bytes on it. The worker has to take `upload` out by name, and a test checks it is gone.

**Ask me about** What happens if the process dies mid-check. Why the worker ignores a check that is not pending.

## 03 · The API · 14 Dec 21:12 · 0066969..ebd9af2

**Did** `POST /checks`, `GET /checks/{id}` and `GET /health`, with problem responses, settings from the environment, the server entry point and `npm start`. 18 integration tests run the real app, queue and store. 133 tests in total.

**Decided** The upload request stores and queues; it never parses. An integration test holds the queue and shows the check is still pending after the 202. The wire format is kebab-case and built in one file, field by field. Every API error is a problem detail with fixed text.

**Rejected** Putting the upload outcome on `res.locals`: it is untyped, so the router asks an upload reader for a typed result instead. Returning the framework's own error text to the client.

**Surprised me** multer reports an oversized file as an error, not as a status code, and reports a file in the wrong form field the same way. Both are mapped to an upload outcome in one place.

**Ask me about** Why 202 with a Location header and not 201. Why the request only checks the file's name, size and emptiness.

## 04 · The front end · 14 Dec 21:28 · 0b34f25..4bbe994

**Did** The upload page with its error states, and one results address that shows a check being checked, complete or failed. A layout without GOV.UK branding, view models, a polling script, and 37 more tests. 170 tests in total.

**Decided** The pages are a second client of `CheckService`, not a client of the API. Everything a template shows comes from a view model, which is a pure function. The layout follows the Design System's guidance for services that are not on GOV.UK: the Generic header, another font, another brand colour, no crown. The page works without JavaScript; polling is an extra.

**Rejected** The footer component: it always draws the crown, so the footer is the one piece of markup written by hand. A meta refresh: it can disorient people, and a link plus a small script does the job. The notification banner for "No errors found": it puts a second-level heading above the page's main heading, so the confirmation panel is used instead.

**Surprised me** The file upload component is rendered by the server as a plain file input with the id `file`; its JavaScript rebuilds it in the browser. So the error summary link `#file` works with and without JavaScript. A browser that submits the form with no file chosen sends an empty file with no name, and multer treats that as no file.

**Ask me about** Why there is no crown or GOV.UK header. How I know values from an uploaded file cannot inject HTML.

## 05 · Hardening · 14 Dec 21:37 · 73a8b57..640cf26

**Did** Security headers with a content security policy, the "problem with the service" page, pino logging with a line per request, a clean shutdown, and a fix for a server that could not listen. 180 tests in total.

**Decided** The content security policy allows GOV.UK Frontend's one inline script by its hash, and a test recalculates that hash from the rendered page. The app is given its request logger, so tests stay quiet. On SIGTERM the server finishes the checks it has accepted before it exits.

**Rejected** A nonce for the inline script: it needs a new random value passed into every render, and the hash needs nothing. helmet's default policy: it allows inline styles and fonts from any https site, which this service does not need.

**Surprised me** Another program on my laptop was already on port 3000 over IPv4. This service started on the same port over IPv6 without an error, and the browser went to the other program. Separately, Express 5 passes a listen error to the callback, and the callback was ignoring it.

**Ask me about** What the content security policy allows and why. What happens to a check that is running when the service is stopped.

## 06 · Container, CI and browser tests · 14 Dec 21:42 · 78aed94..0c3038b

**Did** Two Playwright journeys with axe checks, a Dockerfile and compose file, and two more CI jobs: one runs the browser tests, the other builds and runs the container. A pull request template. CI is green on all four jobs.

**Decided** The browser tests start the real service with `npm start` and fail on any browser error, so a content security policy mistake cannot hide. They stay out of `npm run check` so that stays fast. The container is verified in CI, by starting it and uploading a file, because Docker is not installed on my laptop.

**Rejected** The improved file upload component: axe reports a serious violation on the button it builds, so the page uses the standard file input. Silencing that axe rule instead. A CI job that only builds the image: building proves less than running it.

**Surprised me** The first run of the browser tests failed twice, and both were worth finding: the axe violation above, and that focus goes to the error summary's outer element, not the one with the alert role. Until then I had not seen the pages in a browser at all.

**Ask me about** What axe does and does not prove. Why the container job uploads a file and does not stop at a build.

## 07 · README and rehearsal · 14 Dec 21:50 · bb5bfa7..bd545d8

**Did** The MIT licence. The README rewritten in the order a new reader needs, with the diagram, a trade-off for each decision, "Before production" and "How this scales". One decision record brought up to date. A rehearsal from a fresh clone: install, the full check, `npm start`, an upload through the form, and the browser tests. All passed.

**Decided** The README says plainly how AI was used, and every commit carries a line that says so. The API example in the README is real output, not typed by hand. The rehearsal cloned from GitHub, not from the working folder, so it tested what a reviewer will get.

**Rejected** Keeping a README section per milestone: it told the story of the build, which is the journal's job, not what a reader needs first. Building anything from "Before production": each item is a sentence to say, not a feature to half finish.

**Surprised me** The decision record for the queue had gone out of date in one evening. It said jobs are lost when the process stops, which stopped being true when the clean shutdown was added.

**Ask me about** Which step of "How this scales" I would take first, and what would make me take it. What I would cut if I had half the time.

## 08 · Two fixes after a review · 14 Dec 22:42 · 978e2fa..a223862

**Did** A read-through of the finished code found two gaps. A column in the specification that appears twice in the header is now an error against row 1, and the rows are not checked. An upload that is cut off part way now gets a 400 problem, not a 500. Each fix came with its tests. 183 tests in total.

**Decided** A duplicated column is treated like a missing one: the file is `complete` with `passed: false`, because there is no telling which of the two columns was meant. An upload that cannot be read is the client's mistake, so it is a 400 with fixed text, and the page uses the GOV.UK wording for a file that could not be uploaded.

**Rejected** Checking the rows anyway using one of the two columns: the report would be about a column the publisher may not have meant.

**Surprised me** The second fix has a cost. The error used to reach the error handler, which logged it. Now it is turned into a 400 and not logged, so a fault inside the upload library would look like a bad request.

**Ask me about** How I would get that log line back. Why a duplicated column stops the row checks.

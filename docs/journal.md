# Build journal

One entry per milestone, written as the work happened. Each entry was drafted with AI assistance at the end of its milestone.

## 00 · Research and scaffold · 14 Dec 20:30 · f2055bf..58c7888

**Did** Read the team's public repos and the GDS Way before writing any code. Then set up Node 24, TypeScript, linting, tests and CI.

**Decided** Same shape as the team's own service, so an API, a queue, a worker and a client that polls. TypeScript runs straight in Node with no build step.

**Rejected** TypeScript 7, because the linter can't read it yet. GOV.UK branding, and a real broker or database.

**Surprised me** neostandard 0.14 changed how its ignores work, so skipping what's in `.gitignore` needed ESLint's `globalIgnores`.

**Ask me about** Why TypeScript when the GDS Way prefers JavaScript.

## 01 · The checker · 14 Dec 20:55 · 25b3268..2da05ca

**Did** Built the checker test first. Rules, a CSV parser, `checkCsv`, the spec, and one test that pins the whole report for the sample file.

**Decided** The spec is plain data and the checker is a pure function, which keeps most tests as simple function calls. A field only ever reports one issue per row.

**Rejected** Checking polygon topology. It needs a geometry library and the brief doesn't ask for it.

**Surprised me** JavaScript happily turns 2001-02-30 into 2 March. The WKT parser also lets a 3-point ring through.

**Ask me about** Why a missing column stops the row checks, and what the geometry check misses.

## 02 · The check lifecycle · 14 Dec 21:02 · 4d69b38..0666f70

**Did** The check record, an in-memory store, the in-process queue, the worker and the check service.

**Decided** Status is about the check and says nothing about the data, so a file full of errors is still `complete`. The queue only carries the check id.

**Rejected** Passing the real error message back to the user, since it could leak internals.

**Surprised me** TypeScript was fine with a finished check still carrying the uploaded bytes. The worker now strips them out by name.

**Ask me about** What happens if the process dies halfway through a check.

## 03 · The API · 14 Dec 21:12 · 0066969..ebd9af2

**Did** `POST /checks`, `GET /checks/{id}` and `GET /health`, plus settings from the environment and `npm start`.

**Decided** The upload request only stores the file and queues it. Errors come back as problem details with fixed wording.

**Rejected** Letting the framework's own error text reach the client.

**Surprised me** multer hands back an oversized file as an error to catch, so it has to be mapped to a 413 by hand.

**Ask me about** Why 202 with a Location header and not 201.

## 04 · The front end · 14 Dec 21:28 · 0b34f25..4bbe994

**Did** The upload page, the results pages, a layout with no GOV.UK branding, and a small polling script.

**Decided** The pages talk to `CheckService` directly and don't go through the API. Everything works with JavaScript off.

**Rejected** The footer component, because it always draws the crown. Also a meta refresh for the waiting page.

**Surprised me** Submitting the form with no file chosen still sends a file. It's empty and has no name.

**Ask me about** Why there's no crown, and how I know an uploaded value can't inject HTML.

## 05 · Hardening · 14 Dec 21:37 · 73a8b57..640cf26

**Did** Security headers, a proper error page, pino logging, a clean shutdown, and a fix so the server reports it and exits when it can't listen.

**Decided** GOV.UK Frontend's one inline script is allowed by its hash. On shutdown the server finishes any checks it has already accepted.

**Rejected** A nonce for that script, and helmet's default policy.

**Surprised me** Something else on my laptop already had port 3000 on IPv4. This service started on the same port over IPv6 and never complained.

**Ask me about** What the content security policy lets through, and what happens to a running check when the service stops.

## 06 · Container, CI and browser tests · 14 Dec 21:42 · 78aed94..0c3038b

**Did** Two browser journeys with axe checks, a Dockerfile, and CI jobs for both.

**Decided** The browser tests run against the real service and fail on any browser error. CI actually starts the container and uploads a file to it.

**Rejected** The improved file upload component, after axe flagged a violation on it.

**Surprised me** The browser tests failed twice on their first run and both failures were real problems.

**Ask me about** What axe proves and what it doesn't.

## 07 · README and rehearsal · 14 Dec 21:50 · bb5bfa7..bd545d8

**Did** Added the licence, rewrote the README, and rehearsed from a fresh clone.

**Decided** The README is upfront about how AI was used.

**Rejected** Keeping a README section per milestone. That story belongs here.

**Surprised me** The decision record for the queue was already out of date by the end of the evening.

**Ask me about** Which step of "How this scales" I'd take first.

## 08 · Two fixes after a review · 14 Dec 22:42 · 978e2fa..a223862

**Did** Two fixes from a read-through. A duplicated column is now an error, and a cut-off upload gets a 400 where it used to get a 500.

**Decided** A duplicated column gets the same treatment as a missing one.

**Rejected** Checking the rows anyway using one of the two columns.

**Surprised me** The second fix has a cost, which is that the error no longer gets logged.

**Ask me about** How I'd get that log line back.

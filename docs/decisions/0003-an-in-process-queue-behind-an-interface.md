# 3. An in-process queue behind an interface

Date: 2026-12-14

## Context

The brief says a file must not be checked inside the upload request, and that checks run "as they would on a message queue". It also says an in-process queue is fine and that a real broker earns no extra marks on its own. The team's real service puts a message on SQS and a separate processor does the work.

## Decision

The service depends on a `JobQueue` interface with one method, `enqueue(checkId)`. The only implementation is `InProcessJobQueue`: an array of check ids, drained one at a time on a later turn of the event loop. The message is only the id; the check and its file live in the repository. The queue does not start until `start()` is called, and `onIdle()` resolves when nothing is waiting or running.

## Consequences

- No broker to install, so the service runs with one command.
- Jobs are lost if the process crashes, and the queue cannot be shared between processes. Both are acceptable for a prototype and are the first things to change before production. On a normal stop the server waits for `onIdle()`, so every accepted check is finished first. The results still go when the process exits, because the store is in memory too.
- Replacing it with SQS is a new class that implements `enqueue`, plus a consumer that calls the same worker function. Nothing that calls the queue changes.
- Because a job never runs inside `enqueue`, the upload request returns before any checking starts. A test proves this by adding a job to a queue that has not been started.
- Tests wait on `onIdle()`, not on timers, so they are fast and do not flake.
- One job runs at a time. That bounds memory and CPU use, at the cost of a slow file holding up the ones behind it.

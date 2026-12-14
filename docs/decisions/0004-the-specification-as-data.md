# 4. The specification as data, checked by a pure function

Date: 2026-12-14

## Context

The brief gives the conservation-area specification as a table: a field, whether it is required, and a rule. Specifications change, and the platform has many datasets. The checker is also where most of the logic lives, so it has to be the easiest part to test.

## Decision

Write the specification as data in `src/checker/specs/`: a list of fields, each with `required`, an optional `unique`, and a list of rule functions. A rule takes one value and its context and returns an issue or nothing. `checkCsv(text, spec)` is a pure function: text and a specification in, a result out. Nothing in `src/checker/` reads a file, uses the clock, logs, or knows about Express or the queue.

## Consequences

- The specification file reads like the table in the brief. Adding a field, or a rule to a field, is a change to that file and a unit test.
- Tests need no server, queue or mocks. Most of the tests in the repository are plain calls to a function.
- The same checker can be called from a worker, a command line tool or a test without change.
- A rule sees one row at a time. A check across rows, such as uniqueness, is done by the checker itself, which is why `unique` is a flag on the field and not a rule.
- The whole file is held in memory as text. That is fine under the upload limit; a large file would need a streaming checker.

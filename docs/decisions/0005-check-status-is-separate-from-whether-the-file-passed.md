# 5. Check status is separate from whether the file passed

Date: 2026-12-14

## Context

The brief says `GET /checks/{id}` returns a status, "for example pending, complete or failed". It also says that if a required column is missing, "the whole file fails". That could mean the check's status becomes `failed`. But there are two different things that can go wrong: the publisher's data can be wrong, or the service can be unable to check the file at all.

## Decision

Status describes the check, not the data: `pending`, `processing`, `complete` or `failed`. A check is `complete` whenever the checker ran, and its summary has `passed: true` or `passed: false`. A file with a missing required column is `complete` with `passed: false`, one "missing column" error for each missing column, and no row checks. `failed` is kept for a file the service could not check: not UTF-8, not readable as CSV, or an unexpected error.

## Consequences

- A client can tell "fix your data" from "try again or tell us" by looking at one field.
- A missing column is reported in the same list, with the same shape, as every other issue, so the results page needs no special case for it.
- `failed` carries a reason written by the service. It never includes the text of an internal error.
- A reader who expects "the whole file fails" to mean `status: failed` will be surprised, so the README says this under assumptions.
- In code, the three shapes of a check are separate types, so a result cannot be read from a check that does not have one.

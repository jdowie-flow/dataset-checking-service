# 1. Record architecture decisions

Date: 2026-12-14

## Context

This service is small, but the brief asks for its design decisions and trade-offs, and each one has to be explained at interview. Reasons are easy to lose: a commit message says what changed, and the code shows what was chosen, but neither shows what was rejected.

## Decision

Record each significant decision as an Architecture Decision Record in `docs/decisions/`, using Michael Nygard's format: context, decision, consequences. Follow the GDS Way guidance: the record lives in the repository it affects, it is written in the commit that makes the decision, and it has no "proposed" or "accepted" status because a record on `main` is accepted.

## Consequences

The README lists each decision in one line and links here for the reasoning. Each record is about ten lines, so writing one takes minutes. A decision that is later reversed gets a new record, and the old one is marked "Status: superseded" under its heading and otherwise left alone.

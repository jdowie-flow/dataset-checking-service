# Before production, and how this scales

This is a prototype. This page lists what it would need before real publishers used it, and the order in which it would grow.

## Before production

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

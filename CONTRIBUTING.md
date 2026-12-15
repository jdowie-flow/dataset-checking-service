# Working on this code

This is a candidate's technical exercise, so it is not looking for contributions. This file records how the code is worked on, so that anyone who changes it does so in the same way.

## Set up

You need Node.js 24.12 or later.

```sh
npm ci
npm run check
```

## Making a change

1. For anything in `src/checker/`, write the failing test first, then the rule.
2. Run `npm run check` before every commit. It runs the linter, the type checker and the tests. Do not commit if it fails.
3. Run `npm run test:e2e` as well if a page or its behaviour changed.
4. Keep each commit small. Use [Conventional Commits](https://www.conventionalcommits.org/) for the subject, and say why in the body when the reason is not obvious.
5. Open a pull request. The template asks what changed, why, and how it was tested. CI runs the same checks, the browser tests, and builds and runs the container.

## Rules the code follows

- `src/checker/` is pure: no I/O, no web framework, no clock, no logging. Functions in, values out.
- Route handlers call `CheckService` and nothing else. No checking logic or queue calls in a route.
- TypeScript that Node can run directly: no enums, parameter properties or namespaces. Relative imports end in `.ts`.
- No `any` and no non-null assertions.
- Everything read from an uploaded file is untrusted. It is only shown through Nunjucks autoescaping, and it is never logged.
- Pages use GOV.UK Frontend's components, without GOV.UK branding. See [decision 6](docs/decisions/0006-govuk-frontend-without-govuk-branding.md).
- Comments say why, not what.

## Decisions and dependencies

- A change that makes a design decision adds a record to [docs/decisions](docs/decisions) in the same commit: the context, the decision and its consequences.
- A new runtime dependency needs a reason in the pull request. There are nine, and each one is something this service should not write itself.

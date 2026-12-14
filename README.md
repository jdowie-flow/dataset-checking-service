# Dataset checking service

A small service that checks a CSV file of conservation areas against a specification. A user uploads a file, the service checks it in the background, and the user sees a report of the issues found.

This is a candidate's technical exercise. It is not a government service.

## Status

The service is being built. This README is updated at the end of each milestone, so it only describes what works today.

So far: the project scaffold. There is nothing to run yet.

## Before you start

You need Node.js 24.12 or later. If you use nvm, run `nvm use` in this folder.

## Check the code

```sh
npm ci
npm run check
```

`npm run check` runs the linter, the type checker and the tests. It is the same gate that runs on every pull request.

## Design decisions

Each decision is recorded in [docs/decisions](docs/decisions).

- [1. Record architecture decisions](docs/decisions/0001-record-architecture-decisions.md)
- [2. TypeScript run directly by Node, checked with TypeScript 6](docs/decisions/0002-typescript-run-directly-by-node.md)

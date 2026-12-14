# 2. TypeScript run directly by Node, checked with TypeScript 6

Date: 2026-12-14

## Context

The checker passes structured values (issues, specifications, results) between layers, and static types catch mistakes in those shapes before a test does. The GDS Way Node.js guidance allows TypeScript for static typing but warns that the source can then no longer be run uncompiled. Since Node 24.12, type stripping is stable: Node runs a `.ts` file by removing the types, with no build step. TypeScript 7 is the current release, but typescript-eslint, which the linter needs to read TypeScript, supports versions below 6.1 only.

## Decision

Write TypeScript using only syntax that can be erased, and run it with `node src/server.ts`. There is no build step and no `dist/` folder. Check types separately with `tsc --noEmit` using TypeScript 6.0, as part of `npm run check`.

## Consequences

- The code that runs is the code in the repository, which answers the GDS Way concern.
- No enums, parameter properties or namespaces. Relative imports end in `.ts`, and type imports use `import type`. The compiler options `erasableSyntaxOnly` and `verbatimModuleSyntax` enforce this.
- Node does not check types when it runs a file. A type error is only caught by `npm run typecheck`, so that command is in the gate and in CI.
- Node 24.12 or later is required, and `engines` in `package.json` says so.
- TypeScript 6 is slower than 7. On a service this size that does not matter; working lint does. Moving to 7 is a one-line change once typescript-eslint supports it.

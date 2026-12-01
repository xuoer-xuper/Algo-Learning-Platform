# A6b Site Toggle/Delete Core Implementation

2026-12-01. Parent implementation GO follows the exact compiled/native-reviewed
candidate and governing project/drizzle-site-toggle-delete.md. This report is a
core-worker handoff, not final independent/native/full or integration acceptance.

## Owned Changes

- electron/db/repositories/site/toggle-delete.ts: exact frozen public Drizzle
  helper declarations, with only production-relative import paths adjusted.
- electron/db/repositories/site/crud.ts: exactly the approved helper import and
  two prepare/run expression substitutions. Both service tails and all other
  functions remain unchanged.
- tests/db/site-toggle-delete-oracle.ts: independently frozen original SQL and
  complete original service bodies from fc34a52, no production value imports.
  Exports oldToggleSiteRow, oldDeleteCustomSiteRow and createOldSiteMutations for
  the dedicated native suite as well as focused tests.
- tests/db/site-toggle-delete-writes.test.ts:93 behavioral regressions over
  production helpers/services and the independent originals.
- This implementation report only. Parent owns runner/config/docs/spec/task,
  native/global acceptance and Git; the other worker owns new native/IPC suites.

No existing A6a/notes/native/IPC test is edited, no source-text assertion or
allowlist relaxation is added, and all frozen feasibility artifacts stay exact.
No original D, retained incident, real user data, dependency or ABI mutation.

## Preserved Behavior

Toggle passes exactly flag/now/id and retains both SET targets with raw named
placeholders. Boolean truthiness stays after prepare; service clock stays before
it. Delete binds only ID with literal zero in the builtin predicate. Each helper
returns the unmodified native RunResult and wraps only its supplied handle.

Services keep getDb acquisition, two changes reads, conditional sites event and
synchronous booleans/errors. No prelookup, JSON parse, builtin toggle guard,
Date encoder, cached changes, early NULL return, transaction or compensation.
Physical credential cascade remains native and emits no credential topic.

The focused suite compares full rows/storage classes/tables/audits/counters and
topics, original argument reference/order and exact observed generated SQL. It
covers matched literal/empty/NUL/surrogate/astral IDs, null/undefined/missing
predicates, same-value/tombstone/malformed JSON, SQL builtin0 versus flags1/2/-1/
REAL/TEXT/BLOB, raw times, result identity/descriptors, target-specific triggers,
IGNORE/FAIL/ABORT, query_only, deferred-FK COMMIT for both mutations, caught nested
savepoint, partial autocommit, listener isolation/reentrancy and replaced handles.
Native malformed binding containers, safe-integer mode and actual readonly files
remain dedicated actual-Electron suite coverage, not claims inferred from Vitest.

Controlled getter tests explicitly preserve first/second changes reads and error
identity before/after the event. Acquisition/clock/prepare/run sentinels preserve
their stages. Two explicit unsafe controls reject extra builtin binding and
omitted undefined SET; exact SQL/bind/event assertions also pin remaining unsafe
variants. The dedicated native suite retains its separate negative controls.

## Checks And Test Authoring Notes

All executable commands use pinned Node22.23.2 and existing installed tools.
No actual Electron/native launch is performed by this worker.

- First complete production and test TypeScript programs: PASS.
- First scoped ESLint: PASS, zero warnings.
- First focused suite:93/93 PASS.
- Before freeze, two new-test improvements: remove a default parameter that
  masked explicit undefined enabled; capture reentrant observed state and assert
  after the guarded listener, so assertion errors cannot be swallowed. Product,
  original oracle and frozen feasibility code are unchanged. No failed test or
  compiler run is hidden by these authoring improvements.
- Final complete production TypeScript: PASS at
  tmp/a6b-site-toggle-delete-feasibility/core-production-final.log/.exit0.
- Final complete tests TypeScript: PASS at core-tests-final.log/.exit0.
- Final scoped ESLint on four owned code/test files: PASS at
  core-lint-final.log/.exit0.
- Final regression set:5files212tests PASS at core-regressions-final.log/.exit0;
  includes93 new tests, unchanged A6a reads57/callers17/IPC34 and dataEvents11.
- Prettier check passes all four owned code/test paths; crud formatting unchanged.
- Parent exact original854 verifier passes after implementation; only its
  precisely approved crud/runner/config deltas are permitted. No broader edit.

## Frozen Handoff

Core-owned helper/crud/oracle/focused suite are frozen for independent review.
Parent and native/IPC worker may use the agreed oracle API. Independent complete
diff review, dedicated actual-native tests, full original suites, global/UI/build,
ordinary hooks and hosted integration remain required before final acceptance.
No broad site-domain completion, phase archive or release follows from this work.

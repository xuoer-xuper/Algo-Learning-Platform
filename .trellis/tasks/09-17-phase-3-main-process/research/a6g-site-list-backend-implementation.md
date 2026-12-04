# A6g Site List Backend Implementation

Date: 2026-12-04 (Asia/Shanghai).

## Boundary and implementation

This worker implements the backend/read-contract portion of the accepted
[site-list design](./a6g-site-list-design.md) and
[executable contract](../../../spec/project/drizzle-site-lists.md). The parent
owns shared Git integration, runner registrations, protected-source accounting,
serial native/full/UI/build gates and task acceptance. The frontend worker owns
the renderer consumers. No child Git operations, recursive delegation, native
execution, UI execution or full gate were performed.

Production paths below are relative to `algo-electron/`:

- `electron/db/repositories/site/lists.ts` adds two public Drizzle SELECT helpers
  on the supplied native handle. The schema-derived full16 return type includes
  nullable IDs; raw SQL overrides bypass all three timestamp decoders. Both
  helpers use one prepare/all and zero native arguments. The enabled predicate
  retains literal `1`; all-site and enabled-site ordering are unchanged.
- `site/crud.ts` acquires the current handle once for each list and maps only
  after all rows have materialized. Its detail and mutation bodies are unchanged.
- `site/types.ts`, `siteRepository.ts`, `src/shared/types/sites.ts` and
  `src/preload/index.ts` expose a nullable read schema/type while retaining
  string detail/create/import/conflict contracts. The original mapper body is
  unchanged; two overloads describe string and nullable row callers. Export's
  sites array uses the read DTO without changing its implementation or format.
- `electron/credentials/autofill/autofillPolicy.ts` accepts nullable identities
  internally. `autofillServiceCore.ts` stops null matching after generation and
  no-target handling, preserving filled keys. `CredentialCaptureService.ts`
  stops immediately before Vault.list, after generation and window lookup.
  Both preserve the first matching site and never fall through to later sites
  or transform null into undefined. Pending, selection, prompt and fill IDs
  remain strings; other strings still reach existing Vault validation.
- `electron/parsers/enabledSites.ts` describes the actual nullable read ID.
  `registry.ts` guards direct null adapter lookups while preserving explicit
  adapters and runtime URL fallback in both entry points. Only the final
  config-pattern branch suppresses null identities; empty strings retain their
  previous parsing behavior.
- `electron/scripts/UserScriptService.ts` only changes read dependency/cache
  types. Enabled filtering, cache lifecycle and strict string binding equality
  are unchanged, including old stored empty-string bindings.

## Independent regression files

- `tests/db/site-list-oracle.ts`: freezes the original two queries and mapper
  from `5c8b548`, unchanged in the accepted `fe63cc4` product baseline. It imports
  no production mapper/query/schema/read DTO. Parent independently preserved
  baseline provenance; this file is not validated through source-text assertions.
- `tests/db/site-list-reads.test.ts`: 45 focused tests cover raw16/DTO13 own
  fields/descriptors, repeated null/empty/literal IDs, native order/ties and
  tombstones, flags/safe integers, all JSON fields and error order, all three raw
  timestamps, zero binds, one acquisition/prepare/all, materialization before
  parsing, sentinel identity, readonly/query_only/transaction/savepoint/close
  behavior, absent writes/events/clocks, damaged-DDL qualifications, export and
  v1/v2 import behavior, and unsafe Date/bind/filter controls.
- `tests/db/site-list-native.test.ts`: 10 actual-Electron-only cases exercise
  the same candidate with freshly initialized frozen030 indexed databases,
  real SQLite errors and safe-integer behavior. The suite requires Electron
  RUN_AS_NODE, creates a contained fresh run directory after link checks, never
  opens retained fixtures and retains evidence after closing handles.
- `tests/security/site-list-credentials.test.ts`: 11 cases cover first-null and
  valid-first order, URL/selectors, absent Vault/secret/prompt/fill actions,
  preserved filled keys, invalidated pending selection/secret/capture requests,
  retained window lookup, non-null string validation delegation, successful
  valid capture/save and later navigation revalidation.
- `tests/parsers/site-list-consumers.test.ts`: 9 cases cover first-match order,
  null config suppression, empty/whitespace/literal IDs, explicit custom
  adapters, known runtime URL fallback and no later-site fallback.
- `tests/scripts/site-list-runtime.test.ts`: 2 cases cover null nonmatching,
  strict string IDs including empty/whitespace/long values, enabled filtering,
  domains and refresh/cache behavior.
- `tests/ipc/sites-list-ipc.test.ts`: 6 cases cover direct list/preload identity,
  exact rejected errors, read-only null schema widening, strict input rejection,
  absence of refresh/write/events and exported file row count/content.

Existing tests, assertions and frozen oracles were preserved.

## Worker verification

All logs below are ignored local evidence under `algo-electron/tmp/a6g-backend/`.

1. First focused DB run: **45/45 pass**, `db-first.log`.
2. First consumer run: **27/28 pass**, `consumers-first.log`. The export IPC test
   failed because its new trusted-sender module double omitted
   `getShellWindowOwner`; the real handler caught that missing export as IO.
   The fixture now explicitly supplies `getShellWindowOwner: () => null`.
   Product code, assertion strength and production sender policy were unchanged.
3. Scoped ESLint and formatting: **pass** for all 19 owned production/test files,
   `lint-first.log`. No suppressions or configuration changes were added.
4. New suites plus existing detail, credential, parser, scripts and site IPC
   regressions: **18 files / 433 tests pass**, `focused.log`.
5. Scoped tracked production `git diff --check`: **pass**.

## Parent native failure and bounded fixture correction

The parent ran the new native suite using Electron43.4.0 / Node24.18.1 /
modules148 / SQLite3.53.4. First result: **9/10 pass**. Evidence:

- `algo-electron/tmp/a6g-site-lists-2026-12-04/native-first.log`.
- Retained fresh fixture `algo-electron/tmp/site-list-native/case-Zp3sR6`.

The failed damaged-DDL case called `new Database(db.serialize())` on a serialized
live WAL database, then failed at `DROP TABLE site_configs` with
`SQLITE_CANTOPEN` before the candidate query ran. The file-backed original and
other nine native cases passed. This is not a candidate-query failure or native
acceptance of the entire suite.

The fixture now writes the serialized snapshot to a unique per-target file in
the newly created run directory using exclusive `wx`, then opens that file for
the deliberate schema mutation. All damaged-DDL queries and assertions remain
unchanged. Previously retained databases were not opened or modified. Scoped
ESLint and Prettier checks passed after this correction. The parent's corrected
actual Electron run passed **10/10**, recorded in
`algo-electron/tmp/a6g-site-lists-2026-12-04/native-corrected.log` with fresh retained
fixture `algo-electron/tmp/site-list-native/case-SrqQnO`. The first failure and
its fixture remain preserved. This focused native pass does not replace final
whole-slice acceptance.

## Limits and remaining gates

- Explicit full16 projection promises frozen030 compatibility. A missing
  discarded timestamp can fail preparation where the old SELECT-star mapper
  could succeed. Tests disclose this limitation rather than hiding it.
- Null rows still export in version2 and are skipped by existing v1/v2 import
  parsing. No lossless import claim, fabricated ID or cleanup is introduced.
- Parser suppression of null config-only platform identity is an explicitly
  accepted correction, separate from query equivalence.
- Both complete TypeScript programs, full lint, independent whole-slice review,
  serial all/build gates and normal Git/CI
  integration remain parent/reviewer acceptance responsibilities. No release or
  whole-phase completion is claimed here.

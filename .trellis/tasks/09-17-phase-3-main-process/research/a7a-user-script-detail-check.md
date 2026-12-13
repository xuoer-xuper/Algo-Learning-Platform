# A7a User-Script Point Read Implementation Review

Date: 2026-12-04 (Asia/Shanghai).

## Decision

**GO to the parent-owned full verification and integration gates.** No blocking
implementation or regression-test issue was found in the reviewed candidate.
The reviewer made no production, test, runner, configuration or spec changes.
This review does not mark the slice integrated or the phase complete.

Review base: `bd64aa4a36cdfbf0d875575230c6be9ba7686d8d`, branch
`codex/drizzle-user-script-detail`, in the managed release-2-0-1 worktree. The
accepted boundary is [the A7a contract](../../../spec/project/drizzle-user-script-detail.md)
and [independent design review](./a7a-user-script-detail-design-review.md), with
the current task PRD/design/implementation context and the
[implementation report](./a7a-user-script-detail-implementation.md).

## Findings (fixed)

None. No mechanical correction was needed during this independent review.

The implementer's initial two list-map inference failures are documented in the
implementation report. Both were already corrected with the expressly permitted
`rows.map<UserScript>(normalizeUserScriptRow)` before this review. This preserves
the existing list signatures without a cast, widened list result, changed SQL or
changed mapper behavior. The reviewer independently verified both complete
TypeScript programs after that correction.

## Findings (not fixed)

None within the accepted A7a boundary. The existing list-ID type limitation and
the later nullable-ID consumer policy are explicitly deferred by the accepted
design; this review does not claim their closure. The separate A7b research does
not widen this candidate's scope.

## Behavior and scope inspection

All product and test paths in this section are relative to `algo-electron/`.

- `electron/db/repositories/userScript/detail.ts` selects the complete frozen030
  27-column schema in its existing order. All three timestamp projections bypass
  the Date decoder. The row type derives from the schema with only the three
  accepted raw timestamp annotations. The code uses the public Drizzle API on
  the caller's native handle.
- Each point read retains one current-handle acquisition, one prepare and one
  get. The predicates, exact `namespace === null` branch and native 1/1/2 bind
  sequence are preserved. Bare named placeholders keep diagnostic native
  arguments, including an explicitly present undefined value, unencoded. There
  is no added LIMIT, order, projected-ID parameter, cache, clock, transaction,
  write, connection lifecycle operation or notification.
- By-ID lookup returns the stored native ID. Its null check rejects only the
  impossible null result, using the required message before mapping. It does
  not substitute the JavaScript argument or use truthiness. Identity and legacy
  reads preserve matched null IDs, and the legacy wrapper delegates directly.
- `UserScriptRead` and `UserScriptReadRow` truthfully expose the internal identity
  result while preserving existing string-ID and write contracts. Mapper
  overload declarations change; the destructure/rest/strict-three-flag body is
  unchanged. The raw timestamps and all other columns remain in mapped results.
- Both list queries and their runtime behavior are unchanged. Shared inputs,
  preload/renderer, runtime services, writes, frozen schema/history and existing
  test bodies/assertions are unchanged. The package diff consists of nine
  approved existing files and five new files.
- `tests/verify.mjs` registers the new focused suites and actual Electron native
  suite in the existing DB/all flow; it also includes the existing identity
  suites. Vitest excludes only the new actual-Electron test. Repository/test
  READMEs and the A7a spec describe the implemented behavior and limitations.

## Oracle and regression assessment

The reviewer directly compared the three baseline SQL statements, original
wrapper behavior and original mapper from Git with
`tests/db/user-script-detail-oracle.ts`. The oracle imports only the native
database type; it does not reuse production queries, schema, DTOs or mapper.
Its three SQL statements and independent mapper reproduce the historical
baseline. The parent also retains one-time Git/AST provenance in
`tmp/a7a-user-script-detail-2026-12-04/oracle-provenance.json`. No source-text
assertion was added as a regression test.

The new 50-case focused suite, 9-case caller suite and 12-case native suite were
inspected in full. They cover complete raw/mapped shape and ordering, native
binding identity/count/order, stored-ID behavior, exact namespace distinctions,
legal nullable identities and partial uniqueness, active/tombstone filtering,
unparsed JSON, strict flag mapping, raw timestamps, error identity/order and
read-only/transaction/lifecycle behavior. Caller checks exercise the actual
repository behind code/editor/delete IPC and update-service boundaries,
including source privacy, managed-file decisions, shared-file references and
unchanged invalid-input rejection.

Negative controls detect the important accidental transformations: Date or
Boolean conversion, a second ID binding, caller-ID substitution, namespace
conflation and null-row loss. Actual queries always exclude non-null
`deleted_at`. The non-null deleted timestamp decoder and impossible by-ID null
invariant use separately labeled controlled materialization seams; neither is
presented as a reachable active row.

Damaged-DDL cases disclose the explicit projection's boundary. Extra properties,
missing non-predicate columns and external schema order changes are outside the
frozen030 shape promise. Native diagnostic clones use fresh exclusively created
contained files before mutation. Fresh fixtures are retained; the suites do not
reopen old evidence or modify a retained fixture.

## Verification

The reviewer independently ran the following complete or focused checks using
Node 22.23.2. Log paths are relative to `algo-electron/` under
`tmp/a7a-user-script-detail-2026-12-04/`.

| Gate | Result | Log |
| --- | --- | --- |
| Complete application TypeScript program | Pass | `review-typecheck.log` |
| Complete test TypeScript program | Pass | `review-typecheck-tests.log` |
| Full repository ESLint, zero warnings | Pass | `review-lint.log` |
| UTC focused regression, 12 files / 121 tests | Pass | `review-focused-utc.log` |
| Working-tree diff whitespace check | Pass | `git diff --check` |

The focused run includes both new suites and existing identity repository and
migration, runtime repository and migration, data-change notifications, scripts
IPC, import, service, runtime and update-service tests. No failure, skip or
assertion change was involved in this independent run.

The reviewer inspected the parent's actual Electron evidence in
`native-first-node.log`: **12/12 pass**, zero failures/skips, Electron 43.4.0,
embedded Node 24.18.1, modules 148, SQLite 3.53.4. The fresh fixture is
`tmp/user-script-detail-native/case-48Wymi`. The initial direct PowerShell GUI
invocation produced an empty log and is not counted as execution; the logged
Node-spawned execution is the first actual native run. The reviewer did not
rerun native/Electron/UI suites in parallel with the parent.

All 14 changed/new package files, including the 11 code/test/runner/config files,
are recorded with SHA-256 in
`tmp/a7a-user-script-detail-2026-12-04/review-source-snapshot.json`. This snapshot
identifies the reviewed source; later product/test changes require reassessment.

The parent still owns serial `test:all`, build, final protected-source
accounting, normal commit/push hooks, feature CI, squash-tree comparison and
exact integration CI. No broad test gate or hosted result is inferred from the
focused and native evidence above.

# Drizzle Transactional User-Script Legacy Claim

## 1. Scope and Activation

Permanent implementation activated on2026-12-07 after independent source,
static, pre-native and actual-evidence IMPLEMENTATION_GO reviews. The parent
accepts the measured bounded import-path cost under standing continuation
authorization. Final repository, feature and integration gates remain required.
Predecessor A7f is accepted at PR59/squashb845385 with tested treeaa89b130 and
exact PR8 CI47756294340. Phase3 stays in progress and PR8 stays draft.

This contract covers only the two ordinary UPDATE statements inside
`updateScriptWithLegacyClaim`. The standalone `claimLegacyScriptIdentity`
UPDATE OR IGNORE remains the explicit native exception in
drizzle-user-script-legacy-claim.md. Preserve ordinary updateScript, creation,
deletion, reads, child repositories, installer/IPC/update-service product code,
public inputs, schema/history/recovery, dependency/runtime/ABI and version.

## 2. Public Signature and Private Query Boundaries

```ts
updateScriptWithLegacyClaim(
  id: string,
  namespace: string,
  data: UserScriptUpdateInput,
): boolean

prepareLegacyUserScriptClaim(db: Database.Database): {
  run(namespace: string, now: number, id: string): Database.RunResult
}
updateClaimedUserScriptContent(
  db: Database.Database,
  columns: readonly LegacyUserScriptContentColumn[],
  rawValues: readonly (string | number | null)[],
  namespace: string,
): Database.RunResult
```

A dedicated explicit-handle module owns two query helpers. The claim helper
eagerly prepares on the supplied native connection before returning its run
method. A public single-row Drizzle CTE carries bare placeholders in the original
namespace, clock1, ID order. SET contains only namespace and updated_at; WHERE
retains bound-ID equality, namespace IS NULL and deleted_at IS NULL.

The content helper accepts the original selected column/value arrays and original
namespace. Its selected-only CTE carries selected values, clock2, ID, namespace
in that order. SET contains only selected content fields and updated_at, read
through CTE scalar subqueries. WHERE retains original-ID equality, active-row
filter and original-namespace equality. Native parameter occurrences remain
exactly3 for claim and4..20 for content.

Use the real schema and public with/select/update/set/where/prepare/run APIs.
Keep native raw references, present undefined bindings and original run results.
No Date encoder, raw UPDATE escape, fabricated table, private query mutation,
schema reordering, RETURNING, conflict replacement, extra query, caching or
preselect. Helpers own no getDb, clock, event, validation, catch, transaction,
connection opening or closing. Do not broaden the ordinary A7e helper by adding
a mode or change its selection behavior to accommodate this contract.

## 3. Wrapper Order and Error Policy

The original namespace startsWith('local:') check precedes DB access. A local
namespace returns false; receiver/property/method errors still escape. getDb
and native db.transaction(callback) construction remain outside the catch. They
must not turn into false, and no input getter or clock precedes them.

Inside the callback, prepare claim before reading clock1 and run original
namespace/clock1/ID. Read claim.changes exactly once and keep strict !==1.
Only numeric1 allows content reads. Preserve the original identity-unavailable
error and never substitute >0, truthiness, coercion or a cached common policy.

Preserve the17 explicit non-undefined checks and selected second reads in order:
description, version, match_urls_json, include_rules_json, exclude_rules_json,
exclude_match_rules_json, grant_json, connect_json, noframes, run_at, update_url,
download_url, last_install_url, antifeature_json, icon_url, code, file_path.
noframes keeps second-read truthiness conversion. Known inherited/nonenumerable
fields remain observable; unknown keys are not enumerated. No input copy,
spread, getter caching, patch-selection abstraction or value normalization.

The accepted input keys name/site_ids_json/enabled/auto_update_enabled are
ignored and never read here. A patch containing only those keys is empty for
this function. Empty/unknown-only/ignored-only/all-undefined content throws the
original no-content error and rolls back claim. It does not read clock2,
prepare content or emit. This is different from ordinary updateScript's no-op.

For nonempty content append updated_at, read clock2, append ID, then prepare
content and run selected values/clock2/ID/original namespace. Keep two separate
clock calls and the original prepare ordering. A selected second read yielding
undefined remains an explicitly present native binding.

Read content.changes exactly once with strict !==1, preserving the existing
update-failed error. Emit scripts after both checks inside the native callback.
No lastInsertRowid read, extra result copy or post-write existence check.
withDataChangeTransaction wraps actual transaction invocation through COMMIT or
SAVEPOINT RELEASE. Success returns true; invocation/callback/COMMIT errors are
caught and return false. Keep constructor/getDb errors outside this catch.

## 4. Native and Caller Transactions

Both statements retain ordinary UPDATE/ABORT semantics. Frozen030 permits a
legacy row and a canonical row sharing identity_name before claim; a canonical
UNIQUE conflict must be tested directly. Standalone OR IGNORE evidence does not
authorize changing this transactional function's conflict policy.

An AFTER-claim diagnostic trigger may change namespace so content no longer
matches the original argument. The content result then fails the strict gate
and both writes roll back. Preserve selected UPDATE OF trigger targets; assigning
unselected fields to themselves is observable. An AFTER-content mutation or
deletion does not justify a new final existence check.

Top-level callback success followed by a real deferred-FK COMMIT failure returns
false and discards rows/topics. In the actual installer, the inner transaction
is a savepoint; its success does not certify the later outer COMMIT. Resource,
state, outer callback and outer COMMIT failures still roll back the whole
installer operation. Caught inner rollback followed by a sites-only outer
success must not leak scripts topics. Capture listener observations and assert
outside the guarded subscriber boundary that swallows listener exceptions.

Actual installer legacy updates retain display name, identity_name, enabled,
auto-update settings and site bindings. It writes parent, resources, then update
state. sourceUrl !==undefined controls last_install_url selection; sourceUrl
truthiness controls validators. Absent/null/empty URL still writes state on this
update path. New-destination failure cleanup and reused-destination preservation
remain distinct. Selected source, same path, unmanaged paths and surviving
references retain their existing protection.

Registered local import preserves legacy matching/confirmation/update, copy and
cancel behavior, source protection and refresh after persistence. Registered
remote import preserves revalidation, reusable failed stage/registry, lock
release and successful consumption. UserScriptUpdateService is a third actual
route and must exercise real legacy persistence. Its before/after status writes
are separate existing operations and are not all rolled back with the installer.
Mocked network/dialog/trusted sender is not real-window/security acceptance.

## 5. Evidence Qualification

The first actual run native-first-run-wg3hoR passed55 native groups,32
controlled seams,8 causal controls,4 plan groups and3 direct helper-cost groups.
The actual old/candidate installer comparison passed14 behavior cases and6
cost samples each. All176 handles closed and418 frozen inputs stayed stable.
Runtime: Electron43.4.0, embedded Node24.18.1, ABI148, SQLite3.53.4 and
better-sqlite3 13.0.3. Complete strict programs included all original entries
plus4 proof TS files; typed lint and actual injected-module production strict
passed. The first static bundle check rejected esbuild local-variable renaming;
its original diagnostic and the corrected check are preserved. Native passed
on the first run without a rerun or candidate change.

Actual WAL/NORMAL installer samples, three each without dedicated warmup,
were old4.742..7.820ms versus candidate5.494..6.654ms for64-byte payloads,
and old58.847..73.459ms versus candidate62.312..77.666ms for4MiB payloads.
They include file/child writes, subscriber delivery and callback observation
reads, but exclude fixture initialization and assertions. Direct DELETE/FULL
autocommit helper samples are separate evidence. All inspected plans retain
3/4/20 parameter counts and have no OpenEphemeral; candidate coroutine opcodes
increase. These few observations do not establish universal performance parity
or memory bounds. Full evidence and independent qualification live in
../../tasks/09-17-phase-3-main-process/research/a7g-transactional-legacy-feasibility.md
and its adjacent -review.md report.

Only frozen030 and explicitly labelled diagnostic DDL are covered. Compare all
27 parent columns and four populated child families, native results/errors,
raw vectors, stage traces and notifications. Keep the complete original wrapper
and exact SQL bytes independent from candidate selection and predicates.

The finite matrix covers each17 field, sparse/full selection, ignored4, getters,
raw clocks/bindings, target predicates, actual constraints, meaningful triggers,
readonly/closed behavior, top-level and nested real COMMIT. Negative controls
must distinguish wrong empty success, premature input reads, merged clocks,
loose changes checks, dropped namespace filtering, all-column SET and changed
parameter order where both statements otherwise succeed.

Inspect a few exact claim/single/full plans and bounded small/representative
large samples. Include an actual WAL installer transaction with the candidate
queries; timing the unchanged current installer alone is baseline evidence.
Record pragmas, warmups and event conditions. No universal performance parity,
throughput, memory bound, arbitrary size cap or added cache follows from this.

## 6. Permanent Gates

Independent exact-source/static review precedes parent-run serialized native
proof; independent actual evidence review precedes product activation. Then
keep the dedicated helper, original-wrapper minimal replacements and independent
oracle/focused/native/real-caller tests within the reviewed file scope.

Preserve all old assertions. Register exact new focused/native files in DB/all
and exact native exclusions in Vitest. Complete both type programs, lint,
appropriate existing regressions, independent whole-slice review, serial actual
native/all/UI/build, normal commit/immediate full-hook push, exact feature CI,
tested squash-tree equality and exact integration CI before final acceptance.

## 7. Examples and Failure Matrix

| Boundary | Required result |
| --- | --- |
| local namespace | false before getDb/clock/data |
| getDb or transaction construction throws | exception escapes |
| claim result is0/2/string1/bigint1 | false after rollback, no content reads |
| patch has only ignored settings | false after claim rollback; ignored getters unread |
| selected second getter is undefined | pass present undefined to native statement |
| claim trigger changes namespace | content fails original namespace equality; rollback |
| callback completes but actual COMMIT fails | false, no retained rows/topics |
| inner succeeds but installer outer COMMIT fails | original installer error/cleanup, full rollback |

Good: keep prepareLegacyClaim(db).run(namespace, nowMillis(), id), so the claim
prepares before its clock. Bad: capture clock1 before calling the eager factory,
defer preparation inside run, collapse both clocks or move construction inside
the catch. Good: retain every explicit input check; bad: reuse the ordinary
21-field patch selector and accidentally read ignored fields.

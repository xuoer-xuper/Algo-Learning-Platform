# Drizzle User-Script Update

## 1. Scope / Activation

Independent exact-candidate/native/cost review grants bounded IMPLEMENTATION
GO on2026-12-06. Parent accepts the disclosed non-hot-path costs and activates
this contract under the maintainer standing authorization. Final acceptance
completed at PR58/squash52eccfa with tested tree3c86222a and exact
PR8 CI47633338384. Full4675/UI23/build and normal hooks/push pass;
phase3 remains in progress.

A7e concerns only ordinary updateScript and a dedicated explicit-handle helper.
Predecessor A7d is accepted at PR57/squashc86143d with exactPR8CI47527343796.
Preserve create/delete/read helpers, public input/output types, toggle delegation,
both legacy identity-claim functions, child repositories, installer/IPC/UI,
schema/history/recovery, dependency/runtime/ABI and version. No SQL-budget change.

## 2. Candidate Shape

```ts
updateScript(id: string, data: UserScriptUpdateInput): boolean
toggleScript(id: string, enabled: boolean): boolean
updateUserScriptRow(
  db: Database.Database,
  columns: readonly UserScriptUpdateColumn[],
  rawValues: readonly (string | number | null)[],
): Database.RunResult
```

The private helper receives the supplied connection, an ordered finite column
list and original raw value array. The column list contains only selected fields
followed by updated_at; the final value after those columns is the original ID.
The helper returns Database.RunResult directly. Public updateScript and
toggleScript signatures remain unchanged.

Use the actual userScripts schema with public Drizzle with/update/set/where/
prepare/run. A single-row user_script_update_values CTE holds SQL-wrapped bare
placeholders in original order, selected values first, then clock and ID.
The SET object includes only selected target columns plus updated_at, each read
through a scalar subquery from that CTE. WHERE retains bound-ID equality and
deleted_at IS NULL. Construction must preserve 3..23 native argument occurrences,
raw references, present undefined and native container/error behavior.

No Date encoder, direct schema-ordered parameter SET, raw UPDATE escape, invented
table, schema reordering, private query API, conflict substitution, RETURNING,
cache, added query/transaction/pragma, existence reselect or NULL-ID shortcut.
The helper owns no getDb, clock, event, catch, connection lifecycle or validation.

## 3. Wrapper Contracts

getDb runs before nowMillis, including an empty patch. These failures precede
all input reads. Keep the 21 explicit non-undefined checks and their order:

name, description, version, match_urls_json, include_rules_json,
exclude_rules_json, exclude_match_rules_json, grant_json, connect_json,
noframes, run_at, update_url, download_url, last_install_url,
antifeature_json, icon_url, code, file_path, site_ids_json, enabled,
auto_update_enabled.

Each check reads the field once; a selected field is read again after the local
column push. Preserve changing/throwing getters and a second read yielding
undefined. Inherited/nonenumerable known fields are observable; unknown keys
are never enumerated. Preserve the three flags' truthiness conversion on the
second read. Keep other values raw, including nullable paths/JSON fields; do not
copy/spread/normalize the public input or share a patch-selection utility.

Empty/unknown-only/all-undefined patches return true after getDb and clock but
before prepare, binding, event or target lookup. Nonempty patches append the
captured clock and original ID after all selected field reads. No prepare occurs
before the final getter. Invalid inputs preserve original JavaScript errors.

After native run, evaluate info.changes > 0 for the scripts notification and
independently read info.changes > 0 again for the returned boolean. Never cache,
clone, coerce or replace the result; do not inspect lastInsertRowid. A controlled
changes getter can observe the intervening event/reentrancy, even though ordinary
native results use data properties. Event errors retain their original stage.

Missing/tombstone/NULL-equality nonempty updates return false without scripts
notification. Same-value writes follow native changes. Diagnostic IGNORE0 also
returns false without notification; A7d creation's ignored-result exception does
not apply. A successful run whose AFTER trigger changes/deletes the row follows
native result semantics without post-write existence checks.

toggleScript remains exactly return updateScript(id, { enabled }); it does not
gain a separate query or skip the normal connection/clock sequence.

## 4. Caller / Transaction Boundaries

Keep existing withDataChangeTransaction around actual transaction invocation,
including COMMIT. Failed commit/savepoint scopes discard their topics; previous
autocommit successes survive later failures. Tests distinguish callback failure
from callback-success/COMMIT-failure and caught nested rollback from a successful
outer scripts write that could hide a leaked notification. Guarded listener
callbacks capture observations; assert them outside the swallowed-error boundary.

Registered SAVE requires name and site_ids_json and passes both after existing
validation/normalization. It cannot express an empty repository patch. False
throws the existing failure; true refreshes after the write/event. TOGGLE always
passes enabled, refreshes only on true, and preserves false and refresh-failure
behavior. Do not relax strict IPC schemas or simulate unreachable empty SAVE.

Ordinary installer update preserves existing title, identity, enabled,
auto-update and site bindings while updating its fixed content fields. It writes
resources then update state within the existing transaction. sourceUrl !==
undefined controls last_install_url selection; sourceUrl truthiness controls
validators. Even absent/null/empty URL ordinary updates write state with null
validators. Parent false and child/actual-COMMIT errors retain original new-file,
reused-file, selected-source and replaced-file policies. No new file compensation
or transaction is introduced. Legacy-claim installer paths remain separate.

## 5. Evidence Qualification

First actual Electron43.4.0/Node24.18.1/ABI148/SQLite3.53.4 proof passes85native,
38controlled,10negative and3qualifiedDDL in192.758s, with237handles closed,
zero close errors, unchanged10proof files and1237package/repository sources.
Fresh sample run-r5SrSn and first bundler warning are retained; no native rerun.
The result-copy negative control deliberately compares a new object to the
original and only demonstrates identity replacement. Meaningful helper result
identity is checked separately in every controlled sample; do not infer more.

Do not reuse fixed site-update measurements as proof of dynamic subset behavior.
Only frozen030 physical schema is supported. Ordinary patches cannot directly
conflict with id/namespace/identity_name uniqueness because these are not selected
fields. Such cases require explicitly labelled trigger-induced or changed-DDL
diagnostics; isolate constraint paths and assert their specific native codes.

An UPDATE OF trigger must see exactly the selected fields plus updated_at.
Assigning an unselected field to itself is observable and forbidden. SQL target
assignment order may follow schema order only if the CTE preserves all original
native argument positions and selected-target behavior.

In the three limited changed-DDL cases, missing a selected icon column fails
both prepares, missing an unselected icon column permits both updates, and an
extra default column stays untouched in both. This is not a universal damaged
schema or native-error-text promise; startup/schema recovery guards stay intact.

All12 captured plans retain indexed target equality. No OpenEphemeral is emitted
in those samples. Toggle/sparse/full candidates emit6/12/46 InitCoroutine and
3/6/23 Once instructions; no-trigger opcodes grow50to94/61to150/122to466.
These are emitted opcodes, not counts of runtime executions or memory bounds.

The parent accepts measured construction overhead for bounded save/toggle/install
operations: candidate small medians0.174–0.254ms toggle,0.183–0.341ms sparse,
0.582–0.887ms full, versus old0.008–0.063ms over the captured shapes/triggers.
Small full-wrapper medians span old7.17–9.11ms/candidate7.19–10.84ms. Full8MiB
no-trigger medians are30.2312/33.3654ms; both-trigger32.1507/31.3098ms is not a
speedup claim. Three sequential samples are finite local diagnostics, not a
production latency SLA. Preserve the recorded warmups/pragmas/no-op callback
conditions and disclose them with these measurements. No new cache or cap.

Record none/BEFORE/AFTER/both EXPLAIN observations and finite single/sparse/full
shape measurements with small/4MiB/8MiB code where relevant. Emitted opcodes do
not prove every runtime path executes. Disclose actual pragmas, transaction and
event conditions; DELETE-journal/autocommit/no-op event timings do not measure
production WAL installer transactions or peak memory. No arbitrary size cap,
cache or performance parity claim follows from bounded evidence.

## 6. Permanent Verification

Preserve an independent frozen original dynamic SQL and full wrapper oracle;
do not share candidate selection/predicate builders. Verify each field, full and
sparse subsets, all27 stored columns, unselected values and child preservation.
Cover exact raw vectors, second-read undefined, clock0/fraction/native values,
ID and container diagnostics, lifecycle/error/getter order, selected UPDATE OF,
constraints/triggers/readonly, native result identity and real transaction scopes.
Negative controls must distinguish both-success parameter-order changes and the
getter/no-op/result/selected-column mistakes, not merely a bind-count failure.

Actual registered SAVE/TOGGLE and real ordinary installer regressions cover
sourceURL variants, replacement of resources/state, new/reused destination
failure cleanup at parent/child/COMMIT, source/shared-file protection, refresh
ordering and remote stage/registry policy where exercised. Mocked trusted sender,
dialog or network is not real-window/security acceptance. Existing A7a/b/c/d,
identity/runtime/import tests and assertions remain intact.

Exact DB/native registration and Vitest exclusion, complete production/test
types, lint, relevant regressions, independent full review, serial actualnative/
all/UI/build, normal commit/immediate push, exact featureCI/tested squash tree/
exact integrationCI are required before final acceptance. Phase3 stays open.

## 7. Validation Matrix and Examples

| Boundary | Observable result |
| --- | --- |
| Empty, unknown-only or all-undefined patch | getDb and clock run; true without prepare or event |
| Nonempty patch targeting missing, tombstone or NULL equality | native run completes with zero changes; false without event |
| Same-value update | follow native changes, including the scripts event |
| Selected field's second read is undefined | bind the present undefined; preserve native NULL/constraint behavior |
| Prepare/run/getter failure | propagate the original failure at its original stage |
| Callback succeeds but COMMIT fails | caller transaction rolls back rows and discards queued topics |
| Registered SAVE/TOGGLE refresh fails after commit | committed row and emitted event remain; refresh error propagates |

Good: preserve the original column-selection checks and pass their raw ordered
values into the single-row CTE. Base: normal strings matching is necessary but
does not prove container bindings, getter order or selected-only triggers. Bad:
cache getters, omit present undefined, assign unselected columns to themselves,
or cache changes across the event.

```ts
// Wrong: one getter read changes the existing two-read contract.
const name = data.name
if (name !== undefined) values.push(name)

// Correct: retain the original selection and second read.
if (data.name !== undefined) {
  sets.push('name')
  values.push(data.name)
}
```

When extracting an oracle into a dependency-injected factory, keep SQL template
literal bytes intact; indentation of the surrounding function must not indent
the SQL text. A strict Date-encoder negative control uses the public
`sql.param(17, userScripts.updated_at)` to exercise the encoder explicitly;
do not add a cast to make a numeric placeholder fit a Date-typed field. These
test-authoring corrections do not relax the production raw-clock contract.

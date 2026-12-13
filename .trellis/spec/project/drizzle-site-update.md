# Drizzle Site Update

## 1. Scope / Trigger

A6d replaces only updateSite's native UPDATE constructor at integrated476444a.
Parent accepts bounded implementation GO2026-12-01 after both complete strict
programs, Git provenance, actual-native255differentials/36controlled seams/
17unsafe controls/6qualified DDL cases and independent final design review.
The first probe failed a native-TEXT expectation in a negative control; retain
that failed554-entry fixture and the separate corrected614-entry passing run.
No candidate code changed to obtain this pass. This is implementation approval,
not permanent/full-product/hosted/release acceptance.

Subsequent local implementation acceptance passes143focused/47IPC/native16,
independent strict2/full lint/UTC682, first DB1916/full246files4036 with no
skips, original native93/10/15/15/app48, UI18 and build:check. The first permanent
native15/16 failure is test readback contaminating its own call trace; retain
448closed entries, the exact assertion-order correction and separate457-entry
16/16 pass. No product/oracle/old-test change follows. Normal hooks/immediate
push for work4347ba2 and PR48CI46655560818 pass; squashb64134e retains tested
tree315c33c2 exactly, followed by PR8CI46657156617 PASS. This slice is accepted;
phase3 and the remaining site queries are not complete.

Approved product scope is new electron/db/repositories/site/update.ts and one
import/prepare-run expression in crud.ts. Two lists, two seed constructors,
A6a/b/c helpers, mapper/types, import policy, credential/cookie/security,
shared/IPC/preload/UI, schema/history/recovery/layout/version stay unchanged.
Four native site constructors remain afterward. No SQL-budget or old-test
observer exception is approved. The stale shared undefined-skipping comment is
not authority to change full-spread behavior or edit protected shared source.

## 2. Signatures

```ts
type UpdateSiteValues = {
  name: string | undefined
  domainsJson: string | undefined
  homeUrl: string | undefined
  enabled: number
  problemUrlPatternsJson: string | null | undefined
  submitUrlPatternsJson: string | null | undefined
  loginUrlPatternsJson: string | null | undefined
  loginUsernameSelectorsJson: string | null | undefined
  loginPasswordSelectorsJson: string | null | undefined
  cookiePolicy: string | null
  adapter: string | null
  now: number
  id: string
}
prepareSiteUpdate(db: Database.Database): {
  run(values: UpdateSiteValues): Database.RunResult
}
updateSite(id: string, data: Partial<SiteConfigData>): boolean
```

The payload is internal and every key is required, including present undefined.
Partial spread can overwrite name/homeUrl with undefined; JSON.stringify can
also produce undefined. Public signatures and supported inputs do not widen.
Malformed native values in tests are diagnostic, not a new API contract.

## 3. Contracts

- Wrap only the supplied handle through createDrizzleClient. The public
  site_update_values CTE selects thirteen SQL-wrapped raw placeholders from
  constant `(select 1)` in original name/domainsJSON/homeURL/enabled/problemJSON/
  submitJSON/loginURLJSON/usernameJSON/passwordJSON/cookie/adapter/now/id order.
- Public with/update/set uses scalar SELECTs from that carrier for exactly
  twelve original targets; WHERE id equals the final original-ID carrier value.
  Do not SET id/is_builtin/created_at/deleted_at. No extra binding/predicate,
  Date encoder, raw UPDATE, fabricated table, private API, schema reorder,
  UPDATE-FROM substitution, cache, extra driver query, RETURNING or transaction.
- Prepare eagerly in the factory and return the exact native result untouched.
  The helper owns no clock/connection lifecycle/mapping/validation/event/catch.
  Schema-order SET construction must not change the raw native argument vector;
  merely reordering an ordinary .set object does not solve that problem.
- Keep service getDb(A) -> one clock -> getSiteById(id), independently getDb(B)
  with accepted A6a raw16 projection/invariant/mapper -> missing false OR full
  `{ ...existing, ...data }` -> prepare on A -> original thirteen left-to-right
  argument expressions -> native run -> sites event -> true. Do not reuse B or
  the import guard's DTO. Original input id, never merged.id, is the target.
- Missing returns before any patch access; malformed stored JSON throws before
  a patch could repair it. Empty patches still rewrite all targets and can
  canonicalize mapped JSON/booleans. Native spread includes every enumerable
  own string/symbol key, including ignored id/isBuiltin/extras and __proto__ as
  data. Preserve proxy traps, throwing/mutating getters and explicit undefined.
  Inherited/nonenumerable properties stay ignored. No whitelist, Object.assign,
  undefined skipping, deep clone, empty-patch shortcut or changed-only SET.
- Source getters run once during spread. Repeated optional reads afterward are
  copied properties; nested JSON hooks/getters and shallow shared references
  remain observable. Prepare follows the whole spread but precedes all JSON.
  Late serialization errors can win over earlier invalid native bindings.
- Ignore the entire RunResult, even undefined or throwing property sentinels.
  Successful IGNORE0 or post-lookup disappearance still emits sites/returns true.
  Thrown prepare/JSON/run errors produce no later success event. Native FAIL
  can preserve trigger writes; ABORT rolls the statement back. No compensation.
- Existing notification scope surrounds actual transaction invocation/COMMIT.
  Failed COMMIT/rollback discards scoped topics; nested success/rollback and
  synchronous guarded listener reentrancy remain unchanged. Assert listener
  observations outside guarded callbacks in tests, not inside swallowed errors.
- Import retains includes/site.id reads, its independent stored-builtin guard,
  second detail read inside update and counter order. Successful overwrite
  normally has three getDb acquisitions/two details. Overwrite errors stay
  outside the create-only catch; no create fallback or new batch transaction.
  Earlier autocommit successes and notifications survive later item failure.
- Confirm-import IPC remains importer -> script refresh -> legacy notify ->
  success, with its existing catch/envelope and late committed-error behavior.
  Even zero counts refresh/notify. Direct sites:update remains absent; do not
  widen strict schemas, credential domains, trusted-sender or preload policy.

### Physical Schema And Cost Qualification

Frozen030 is the supported schema. This UPDATE introduces no omitted INSERT
default change: altered deleted_at default73 stays untouched in both versions.
Missing write columns fail both prepares. Missing created_at permits the helper
but fails both full services at A6a's explicit projection. A full INSTEAD OF view
matches in the diagnostic. None of this proves arbitrary damaged-DDL parity,
per-write schema validation or universal native error wording. Startup guards,
legacy history and recovery remain unchanged.

All captured none/BEFORE/AFTER/both plans retain indexed target equality. Old/
candidate opcode counts are49/243,91/285,85/279,110/304. Candidate has thirteen
scalar constant-row coroutine paths/Once groups; neither plan has OpenEphemeral
in these captures. No future-plan or peak-memory conclusion follows, and A6c's
INSERT trigger spool result is not an UPDATE result.

Parent explicitly accepts material construction overhead for this bounded
configuration import path, not equal performance or a new caching design.
Sequential DELETE-journal samples measure ordinary preparation92/673us none
and102/651us AFTER; full service9.31/9.45ms none and9.02/9.54ms AFTER. Maximum
schema-valid astral payload577772bytes has full15.36/15.22ms none and14.61/16.33ms
AFTER. Fifty-item full imports measure460/497ms ordinary none,463/475ms ordinary
AFTER,882/993ms maximum none and939/993ms maximum AFTER. The maximum no-trigger
batch regression is about111ms; disclose it rather than hide it in disk cost.
Three-round raw construction/prepared/helper/service/import measurements and
larger ASCII/CJK diagnostics are retained. Timing covers none/AFTER only, plans
all four states. No production-WAL, all-trigger timing, throughput, latency or
memory guarantee; oversized direct diagnostics are not supported IPC inputs.

## 4. Validation And Error Matrix

| Condition | Required outcome |
| --- | --- |
| Missing detail / malformed mapped JSON | false before patch / original parse error before patch |
| Empty patch / explicit undefined | Full rewrite / preserve present-undefined native behavior |
| Enumerable ignored getter or proxy throws | Same stage/identity, no prepare/run/event afterward |
| Nested toJSON throws after earlier invalid field | Serialization error before native binding |
| Outer A differs from B or closes during lookup | Original A still owns prepare/write and its failure |
| IGNORE0 / disappearance / unreadable result | Unconditional sites event/true, no result inspection |
| FAIL / ABORT / readonly / query_only | Original state, native error/stage and event absence |
| Actual deferred COMMIT fails | Rollback and discard scoped topics |
| Import builtin / missing / overwrite failure | Stored guard / no create fallback / outside create catch |
| Refresh or notify fails after write | Existing IO envelope, already committed effects retained |
| Removed projection-only column | Full service retains A6a failure even if helper could run |

## 5. Good / Base / Bad Cases

- Good: a normal custom overwrite updates twelve columns and emits sites once,
  preserving id/builtin/created/deleted and unrelated credential/script rows.
- Base: an empty patch still canonicalizes filtered JSON and captures the clock;
  builtin direct service diagnostics stay distinct from import's stored guard.
- Bad: schema-order placeholders change real array-container binding outcomes,
  merged.id redirects a write, or a changes gate silently removes IGNORE0 events.
- Bad: treating JS Number-to-string as SQLite TEXT conversion gives a false
  negative-control expectation. Installed native Number uses bind_double and
  real TEXT may include `.0`; assert actual native witnesses, not JS coercion.

## 6. Required Tests And Ownership

Core owns helper/crud and new site-update-oracle.ts/site-update-writes.test.ts.
The oracle independently preserves original UPDATE, full current service,
accepted A6a detail/invariant/mapper and import body from Git476444a. Permanent
runtime tests use behavioral comparisons, not production-source text checks.
Separate worker owns new site-update-native.test.ts/sites-update-ipc.test.ts.
Parent owns DB/native registration, exact native Vitest exclusion, docs/spec/
task/protected accounting, all actual native/serial full gates and Git.

Cover raw thirteen values/references/count/results/descriptors/errors, all16
stored cells/types and unrelated state, all12 UPDATE OF targets/no4 excluded,
full16 OLD/NEW trigger observations, containers/first-invalid sentinel identity,
spread/proxies/symbols/ignored keys/undefined/shared references/JSON, prepare
timing, A/B lifecycle, actual COMMIT/savepoints/reentrancy, import guard/catch/
count/partial success and actual registered IPC ordering/schema/error envelopes.
Native cases must use actual product helpers/services as well as independent
oracles. Controlled seams/mocked registration are not real transport/vault/login.
Unsafe controls must distinguish intended witnesses, never generic equal errors
or unrelated return/clock differences. AssertionErrors must escape operation
captures. Preserve first failures and closed fixtures, with no blind rerun.
Throw-only diagnostic getters need explicit native return annotations, such as
`get changes(): number`, so strict TypeScript does not infer void. Derive damaged
DDL storage snapshots from actual fixture columns rather than querying a column
the test just removed. Comparison callbacks return observed values or void, not
Chai assertion objects. Check runner file counts: a nonexistent Vitest selector
can silently select no suite even while other supplied files pass.
Assert the operation's exact native trace before any test-only readback through
the observed handle. A state assertion using SELECT/get is itself observable;
including it in the operation trace creates a false extra-detail failure. Move
the unchanged readback after the exact trace assertion, not into the expected
call list, and retain both assertions plus old/new complete-state comparison.

All old tests/oracles/assertions stay byte-identical. Keep prior native93+10+15+
15 and app48 suites. Fresh contained fixtures only; no retained SQLite opening,
original D changes, install/rebuild/ABI operations or generic runner changes.
Both complete strict programs, full lint, independent final implementation
review, serial DB/native/actual pnpm test:all/UI/build, normal hooks/immediate
push and feature/integration CI precede acceptance. Cap3total/no recursion.
Do not merge PR8 to dev/master, release/tag/bump or archive phase3 here.

## 7. Wrong Versus Correct

```ts
// Wrong: skips ignored enumerable getters and can serialize before prepare.
updateRow(db, { name: data.name, domainsJson: JSON.stringify(data.domains) })

// Correct: retain the original lookup/full spread, then prepare before payload.
const merged = { ...existing, ...data }
prepareSiteUpdate(db).run({
  name: merged.name,
  domainsJson: JSON.stringify(merged.domains),
  // Remaining original expressions stay in their original order; id is original.
  id,
})
```

Wrong: return or notify based on result.changes, or skip an empty patch.
Correct: ignore the whole native result and retain the original event/true tail.

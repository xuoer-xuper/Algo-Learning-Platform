# Drizzle Site Creation

## 1. Scope / Trigger

A6c replaces only createSite's native INSERT constructor after integrated
1d9b093. Parent accepts bounded implementation GO2026-12-01 following both
complete strict programs, actual installed native219differentials/56controlled
seams/11unsafe controls/6qualified DDL cases and independent design review.
That original design decision accepted the exact candidate and disclosed
cost/DDL qualifications, not permanent/full-product/hosted/release acceptance.
Subsequent integrated acceptance is recorded next.

Integrated acceptance2026-12-01: permanent111focused/112IPC/native15,
independent strict2/fullLint/UTC503, first DB1773/full3846without skips/app48/
UI18/build and normal hooks pass on864stable sources. Work818ed99 passes
PR46CI46621173352; squash458840c preserves testedtree80e80abe, followed by
green PR8CI46623007913. This accepts only the bounded create conversion, not
the remaining site queries, phase completion or a release.

Approved product scope is new electron/db/repositories/site/create.ts and one
prepare/run expression substitution/import in crud.ts. Both lists, update, two
seed prepares, A6a/A6b, mapper/types, import policy, credential/cookie/security,
shared/IPC/preload/UI, schema/history/recovery/layout/version remain unchanged.
Five site native prepares remain after this slice. No SQL-budget change.

## 2. Signatures

```ts
type CreateSiteValues = {
  id: string
  name: string
  domainsJson: string | undefined
  homeUrl: string
  enabled: number
  problemUrlPatternsJson: string | null | undefined
  submitUrlPatternsJson: string | null | undefined
  loginUrlPatternsJson: string | null | undefined
  loginUsernameSelectorsJson: string | null | undefined
  loginPasswordSelectorsJson: string | null | undefined
  cookiePolicy: string | null
  adapter: string | null
  now: number
}
prepareCreateSiteInsert(db: Database.Database): {
  run(values: CreateSiteValues): Database.RunResult
}
createSite(data: Omit<SiteConfigData, 'isBuiltin'>): string
```

The internal serialized payload truthfully permits JSON.stringify undefined.
Do not widen the public create or IPC inputs to include diagnostic malformed
values. The factory prepares eagerly on the supplied existing native handle;
the narrow facade returns the original RunResult without observing/copying it.

## 3. Contracts

- Wrap only the supplied connection with createDrizzleClient. No hidden open,
  migration, cache, lifecycle, validation, clock, event, lookup, catch, retry,
  transaction, RETURNING, conflict policy or compensation belongs in the helper.
- Public site_create_values CTE selects14 SQL-wrapped placeholder occurrences
  from constant `(select 1)`, in original id/name/domainsJSON/homeURL/flag/
  problemJSON/submitJSON/loginURLJSON/usernameJSON/passwordJSON/cookie/adapter/
  now/now order. Both now occurrences retain the captured value/reference.
- Public with/insert/select projects16 keys in existing schema order. is_builtin
  is aliased SQL literal0; deleted_at is aliased SQL literalNULL. Neither adds a
  binding. Do not use Date encoding, private API, fabricated schema, raw INSERT,
  untyped SELECT, schema reorder or ordinary values() bind-order substitution.
- Preserve service getDb -> one nowMillis -> one data.id read with conditional
  crypto.randomUUID via `||` -> eager prepare -> original left-to-right getters/
  JSON -> native run -> unconditional sites event -> captured id. The receiver
  factory must prepare before evaluating the run payload. No destructuring,
  pre-serialization, optional-getter caching, new fallback or normalized JSON.
- Domains is read once. Each of five optional arrays keeps its truthiness read
  and second read only when truthy; empty arrays remain truthy. JSON.stringify
  may invoke hooks, throw or return undefined. Include every payload key even
  when explicitly undefined; do not replace it with NULL/default or omit it.
  Late serialization errors can precede earlier invalid native argument errors.
- Name/homeURL/enabled/cookie/adapter remain single reads in their old positions.
  Enabled keeps truthiness; cookie/adapter keep `?? null`. Malformed diagnostics
  are not a new validation policy. The service never reads data.isBuiltin.
- Ignore the entire RunResult: no changes/rowid read or success condition.
  Successful diagnostic IGNORE0 still emits sites and returns the captured ID.
  That JS value is not a selected stored ID; native affinity/UTF8 can differ.
  There is no input access after the event, even if a listener mutates input.
- Preserve native binding containers, first-invalid priority, raw values,
  result identity/descriptors, errors/stages, constraints and trigger effects.
  FAIL may retain trigger writes; ABORT rolls back the statement. No success
  event after a thrown run. No compensation of earlier autocommit effects.
- Existing caller notification scope surrounds the actual transaction/COMMIT.
  Failed COMMIT/rollback discards scoped topics; successful nested scopes merge
  into the caller. Guarded listeners stay isolated; reentrant observers see the
  original synchronous write/event point. Only the sites topic is emitted.
- Import's overwriteIds.includes(site.id) stays outside the create catch.
  Non-overwrite catches only create/increment and counts IGNORE0 as imported;
  duplicate/builtin collisions do not upsert. Stored-builtin overwrite guard,
  update path, previous partial successes and their catch boundaries stay exact.
- Actual create IPC refresh follows any successful service return, including
  IGNORE0. Service failure skips refresh; refresh can throw after committed write.
  Confirm-import refresh then notify and its error envelope stay unchanged.
  Keep strict bounded schemas, structure/sender checks and absent sites:update.

### Physical Schema And Cost Qualification

Equivalence is bounded to frozen030: deleted_at is nullable without a default.
Old15target SQL omits it; new16target SQL explicitly inserts NULL. Actual altered
DEFAULT73 gives old73/newNULL. Missing deleted_at and views without it allow old
insertion but reject new preparation. Missing name/login URL fields fail in both
with retained exact native messages. A full-field INSTEAD OF view matches in
the diagnostic, not a universal view guarantee. Startup guards remain unchanged;
live handles are not per-write schema validated. Reassess future schema changes.

Parent explicitly accepts measured construction/trigger overhead, not equal
performance. Actual no-trigger plans have no ephemeral source; BEFORE/AFTER/both
trigger candidate plans have a16-column OpenEphemeral spool absent from old SQL.
No-trigger opcode counts are45old/78candidate; candidate EQP additionally shows
an indexed site_credentials FK search, with FkIfZero skipping that work when the
counter is zero. One application prepare/run does not promise identical SQLite
internal work or a constant-only plan.
Frozen baseline has no site trigger. Bounded sequential file-backed/defaultDELETE
samples measure old8-10us/new140-191us small construction and small full about
7.71/7.89ms without trigger,7.84/8.24ms with AFTER. Maximum schema-valid astral
payload576924bytes has full9.73/9.86ms without and9.29/9.85ms with AFTER.
Synthetic4MiB ASCII AFTER full15.40/18.03ms and4M CJK-code-unit AFTER39.50/46.42ms
disclose larger spool costs. These include filesystem commit costs, not actual
production-WAL latency, peak-memory, future-plan or broad throughput guarantees.
Do not add a cache, schema mutation or unproven alternate query to hide the cost.

## 4. Validation And Error Matrix

| Condition | Required outcome |
| --- | --- |
| getDb/clock/id/UUID fails | Preserve original stage and thrown identity |
| Prepare fails | No later field getter or JSON evaluation |
| Optional first falsey / second changes | No second read / serialize second value |
| JSON undefined or late throw | Explicit raw undefined / no native run |
| Duplicate or builtin collision | Original native error, no replace/lookup/event |
| IGNORE0 or unreadable result getters | Sites event and captured ID, no result read |
| Native FAIL / ABORT | Preserve audit partial effects / statement rollback |
| Readonly/query_only/closed/replaced DB | Native behavior, no cached connection |
| Actual deferred-FK COMMIT failure | Throw, rollback rows and discard scoped topics |
| Import outer id/includes fails | Outside create catch, no catch-all loop |
| IPC service / refresh throws | No refresh / committed effects can precede throw |
| Changed omitted default/column/view | Retain explicit qualified divergence |

## 5. Good / Base / Bad Cases

- Good: eager factory preserves fourteen raw arguments and original getter order
  while using typed public INSERT SELECT; all schema fields retain native values.
- Base: a valid custom create inserts builtin0, emits sites and returns captured
  ID. Incoming import isBuiltin never changes the literal or authorizes overwrite.
- Bad: a changes gate silently removes IGNORE0 events, a nullish ID fallback
  suppresses existing UUID generation, or a selected ID changes the return value.
- Bad: adding bound builtin0 appears harmless for scalar values but shifts real
  native array-container writes; both old/unsafe can succeed with different rows.

## 6. Required Tests And Ownership

Core owns helper/crud plus independent old INSERT/full-create/import oracle and
new focused behavioral suite. Separate worker owns new dedicated actual-native
and actual-registration mocked IPC suites. Parent owns one DB/native registration,
exact native Vitest exclusion, docs/spec/artifacts/protection, serial gates/Git.
All existing tests remain byte-identical; no observer exception is approved.

Permanent tests cover full rows/storage/types/results/errors/identity/order,
all five optional double reads, all stages and JSON hooks/errors/undefined,
captured ID/UUID/truthiness, real raw vector/reference/container cases, constraints,
NEW values, native trigger modes, IGNORE0 event, lifecycle/readonly, actual COMMIT,
import catch/count/builtin boundaries and unchanged IPC schema/refresh/envelopes.
Negative controls must detect the specific bad behavior, not unrelated failures.
Never turn caught harness assertions into equal operation outcomes. Observe
guarded listeners then assert outside; invocation defaults must not mask undefined.
Use review evidence for Git/oracle provenance, not source-text unit assertions.

Actual native suites use fresh contained synthetic fixtures under installed
Electron/better-sqlite3. Close and retain proof artifacts, never touch original
forensic databases or original D work. No install/rebuild/ABI/generic-runner change.
Synthetic credentials/mocked IPC do not establish real vault/login/trusted sender
or installer acceptance. Both complete strict programs, full lint, independent
final review, serial native/DB/actual pnpm test:all/UI/build and ordinary hooks/
feature/integration CI precede final acceptance. Maximum3agents, no recursion.

## 7. Wrong Versus Correct

```ts
// Wrong: field getters/JSON run before SQL preparation.
insertSiteRow(db, { name: data.name, domainsJson: JSON.stringify(data.domains) })
// Correct: prepare first; evaluate the unchanged payload at the old run site.
prepareCreateSiteInsert(db).run({
  id, name: data.name, domainsJson: JSON.stringify(data.domains),
  // Other original expressions stay in their original order.
  now,
})
```

Wrong: `if (result.changes) emitDataChanged(['sites'])` or return a SELECTed ID.
Correct: ignore the result, emit the original topic and return the captured ID.

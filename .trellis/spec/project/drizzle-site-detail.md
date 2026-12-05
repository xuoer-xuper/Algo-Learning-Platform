# Drizzle Site Detail

## 1. Scope / Trigger

A6a replaces only getSiteById's native SELECT and row assertion. Parent accepts
the exact candidate after both complete strict programs, actual-native438
differential operations/9controls/3qualified DDL cases and independent design
review on2026-11-29. Final local implementation acceptance now passes both strict
programs/lint, independent UTC254, actual native10 and full3473/UI18/build gates.
Hosted integration is tracked in the task verification record. This does not
approve list/output nullability, credentials, imports or broader site conversion.

Keep both lists, mapper/types, writes/seeding/import code, shared/IPC/preload,
renderer and credential/cookie/script/parser policies unchanged. Existing
connection ownership, frozen001-030/baseline/schema and recovery are unchanged.

## 2. Signatures

```ts
// Internal helper in electron/db/repositories/site/detail.ts.
type SiteDetailDatabaseRow = Omit<
  typeof siteConfigs.$inferSelect,
  'created_at' | 'updated_at' | 'deleted_at'
> & {
  created_at: number
  updated_at: number
  deleted_at: number | null
}
findSiteDetailRow(db: Database.Database, id: string): SiteDetailDatabaseRow | undefined
// Existing public synchronous service signature stays unchanged.
getSiteById(id: string): SiteConfigData | null
```

The helper retains string|null stored ID inference. Raw timestamp types describe
supported data; diagnostic SQLite TEXT/BLOB/bigint values must pass unchanged,
not become new supported IPC inputs or trigger a decoder/validation policy.

## 3. Contracts

- Wrap only the supplied handle using createDrizzleClient. Use public
  getTableColumns(siteConfigs) plus raw sql projections for **all three** time
  columns; no Date decoder may run even for discarded values. Do not change
  column/schema order or boolean/JSON mapping modes.
- Full16 projection order is id, name, domains_json, home_url, enabled,
  problem_url_patterns_json, submit_url_patterns_json, cookie_policy, adapter,
  is_builtin, created_at, updated_at, deleted_at, login_url_patterns_json,
  login_username_selectors_json, login_password_selectors_json.
- Preserve where(eq(siteConfigs.id, sql.placeholder('id'))).prepare().get({ id }).
  Exactly one native get argument, with original value/reference, including an
  explicit diagnostic undefined. No extra projected binding, early NULL return,
  IS NULL, input coercion, additional query, order, limit, filtering or caching.
- Service acquires getDb at its old position. Missing row returns null.
  Otherwise capture const storedId = row.id; only storedId === null throws
  Error('Site detail equality query returned a null id'). Then call the unchanged
  rowToSite({ ...row, id: storedId }). The guard is a control-flow proof for SQL
  equality, not input validation. It must precede JSON parsing for fake NULL rows.
- No cast, non-null assertion, sql<string> nullable-column fiction, genericized
  mapper or JS input-ID substitution. Stored native Unicode/affinity results win.
  No helper lifetime/transaction/event/clock/PRAGMA/ID generation responsibility.
- Preserve the mapper's13 own keys and order: id, name, domains, homeUrl, enabled,
  problemUrlPatterns, submitUrlPatterns, loginUrlPatterns,
  loginUsernameSelectors, loginPasswordSelectors, cookiePolicy, adapter,
  isBuiltin. Optional undefined keys remain present. No timestamp/secret leak.
- enabled/isBuiltin are numeric ===1, not truthiness or Number(value)===1.
  Required domains always passes JSON.parse; optional JSON uses raw truthiness.
  String filtering retains duplicates/blanks/order; valid nonarrays become[].
  Malformed nonempty JSON throws in original left-to-right order. cookiePolicy
  and adapter use nullish handling and preserve empty text.
- Full explicit projection promises frozen030 behavior, not arbitrary changed
  DDL. Missing discarded columns can let SELECT-star succeed while the explicit
  query fails at prepare. Preserve startup validation and document this limit.
- updateSite remains getDb -> nowMillis -> getSiteById -> merge -> write ->
  event; missing stops before merge/write and errors propagate at the old stage.
  confirmImportSites retains its stored isBuiltin recheck before the separate
  updateSite lookup. Preview is not authorization. sites:update remains absent.
- Never map a nullable site ID to undefined as a workaround: the latter means
  unfiltered CredentialVault.list. List safety requires a separate design.

## 4. Validation And Error Matrix

| Condition | Required result |
| --- | --- |
| Missing or native NULL/undefined predicate | Run native equality, helper undefined, service null |
| Empty/literal/encoded matching ID | Return stored identity and exact mapper result |
| Invalid native binding/container | Preserve one raw argument and original synchronous error/stage |
| Malformed JSON | Same first failing parse; never catch-to-null |
| Fake found row with NULL ID | Agreed new invariant before mapper, separately tested as unreachable natively |
| Prepare/step sentinel | Same thrown object and stage, no clocks/events/writes |
| Missing table/predicate column | Native preparation failure; qualified identifier wording need not match |
| Removed projection-only column | Explicitly disclose non-equivalence, no schema repair |
| query_only/readonly/transaction | Same data visibility; no state or connection ownership change |
| Forged built-in overwrite | Stored guard refuses it; no credential-domain redirect or event |

## 5. Good / Base / Bad Cases

- Good: ordinary custom site preserves domains, optional own keys and raw stored
  ID; import preview still classifies new/conflicting/built-in records correctly.
- Base: empty ID matches if stored; NULL input does not match NULL-PK rows;
  duplicate NULL list rows remain untouched by this detail-only scope.
- Bad: corrupt JSON remains an error, not a missing site that permits creation.
  Safe-integer1n booleans remain false; discarded bigint time does not throw.
- Bad: a forged renderer import cannot overwrite a built-in login domain even
  if preview was bypassed. This refactor does not repair legacy bigint boolean
  semantics or permit credential-input widening.

## 6. Required Tests And Ownership

Use an independent frozen original SQL/mapper oracle. Focused reads compare raw16
and DTO13 keys/order/values/descriptors/errors, exactly one native argument, all time storage
classes, strict booleans, each and combined malformed JSON, native binding
containers, sentinel identity, query_only/readonly, transaction/savepoint and
close/reinitialization. Controlled fake-row tests pin only the approved NULL
invariant. Negative controls reject Date/Boolean decoding, input-ID substitution
and extra binding. Explicit undefined must not be hidden by default parameters.

Keep provenance/AST checks against the original Git source in review evidence,
not a new production-source-text unit test. The architecture guard requires
behavioral assertions. Do not evade its source-read recognizer with dynamic
paths or widen its allowlist; independent-oracle runtime comparisons are the
permanent gate, while reviewed original-source hashes establish provenance.

Caller tests pin acquisition/clock/detail/merge/write/event ordering, malformed
detail no-write behavior, import preview and forged built-in overwrite refusal.
Sites IPC tests retain string schemas, exact result/error forwarding, strict
create/confirm input and absent sites:update. Run unchanged cookie/credential/
tracking/submission/preconnect/security suites; no secrets enter diagnostics.

A separate site-detail-native.test.ts runs under the existing actual Electron
runner against synthetic frozen030 data. Keep the old repositories.test.ts
byte-identical, including its7seed/reseed/evil.test security group. Register the
new native suite in DB/all and exclude only it from Vitest; retain every old
registration/assertion and no new generic runner or SQL-budget exception.

Parent owns exact runner/config changes, docs/spec/task, protected accounting,
serialized native/DB/full/UI/build and Git gates. Workers have disjoint helper/
focused/native/IPC ownership; total concurrency at most3, no recursive agents.
Both strict types/lint, independent full-scope review, pnpm test:all and
pnpm build:check precede normal hooks, immediate push, feature CI/squash and
integration CI. No release, installer or whole-phase completion claim follows.

## 7. Wrong Versus Correct

```ts
// Wrong: fake non-null inference or substitute the input after native decoding.
// id: sql<string>`${siteConfigs.id}`
// rowToSite({ ...row, id: input })

// Correct: prove only equality's NULL exclusion, retaining the stored value.
const storedId = row.id
if (storedId === null) throw new Error('Site detail equality query returned a null id')
return rowToSite({ ...row, id: storedId })
```

Wrong: skip discarded timestamp overrides, booleanize with truthiness, omit
undefined DTO keys, or weaken old test observers to accept arbitrary SELECTs.
Correct: preserve raw projection, unchanged mapper and exact independent native
observations. Keep remaining list/type/security work explicitly separate.

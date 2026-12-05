# A7e independent source design review: dynamic user-script update

2026-12-05, Asia/Shanghai. **GO to bounded feasibility only. No exact-candidate,
implementation or production GO.** The proposed scope is coherent and the
installed public API provides a plausible CTE construction. There is no compiled
dynamic candidate, native equivalence evidence or measured dynamic plan/cost yet.
Those gates and exact A7d integration must pass before production activation.

Reviewed parent draft `research/a7e-user-script-update-design.md`, SHA256
`be17b839c1fb40cca9aebee8d459f3163e414d560d345103e9a8483da156fded`.
Parent accepted the source clarifications below and owns amending that draft.
This report records the reviewed draft version, rather than silently treating a
later amendment as already read. Work stayed in the managed C worktree; reviewer
wrote only this design report and the separately requested A7d review appendix.
No A7e prototype, product mutation, compiler/native run, retained-database access,
runtime/ABI installation or UI/window interaction occurred.

## Source findings and required clarifications

### 1. Empty updates are a repository contract, not an accepted SAVE payload

`mutations.ts:48` obtains the connection and clock before inspecting any field.
An empty/unknown-only/all-undefined patch returns true before SQL or ID binding,
even when that ID is missing or invalid at runtime. This behavior must remain.

The draft's phrase about no-op true versus missing false having different IPC
effects is too broad for current actual callers. `src/shared/types/ipc/scripts.ts`
defines strict SAVE data with required `name` and `site_ids_json`.
`registerScriptsIpc.ts:503` always returns both after parsing, checking and
canonicalizing the site-list JSON. TOGGLE always supplies `enabled`. Neither
current registered route can issue the repository's empty patch.

Keep direct repository empty-patch/getDb/clock/no-SQL assertions. Test real SAVE
as a two-field update, including JSON normalization, failed validation before
repository access, missing/tombstone failure, event/refresh ordering and refresh
failure after successful persistence. Test TOGGLE as the one-field delegation,
including no refresh on false. Do not invent an empty IPC payload, relax its
schema, or present a stub returning true as actual empty-patch acceptance.

### 2. A normal direct patch cannot create a frozen-schema UNIQUE collision

Physical schema and migrations agree: the primary key is `id`; partial unique
indexes cover `(namespace, identity_name)` for canonical active rows and
`identity_name` for legacy active rows. None of `id`, `namespace`,
`identity_name` or `deleted_at` is a selected update field. `name` is not unique.

Consequently, the draft's ordinary UNIQUE-conflict item is unreachable by a
normal direct patch against valid frozen schema. NOT NULL and JSON/flag CHECK
failures are reachable and should be tested directly. If UNIQUE is useful as an
error/rollback diagnostic, explicitly induce it through a finite trigger or
changed-DDL fixture and label that source. Such evidence does not broaden the
supported physical schema or authorize migration of either legacy claim path.
Keep complete parent/child preservation assertions; do not arrange simultaneous
unrelated constraint failures and infer which one was exercised.

### 3. Ordinary installer updates always write update state

`UserScriptInstaller.ts:36` prepares the import file and opens the existing
transaction scope. It persists the parent, replaces resources, then upserts
update state. A truthy `sourceUrl` uses the supplied validators; when it is absent,
null or empty, an ordinary `decision.action === 'update' && decision.existing`
still upserts state with null validators and status `current`.

This is material for rollback/COMMIT coverage. Do not model a local ordinary
update as parent+resources only. Preserve the separate meanings of source URL:
`sourceUrl !== undefined` selects whether `last_install_url` enters the parent
patch, while truthiness selects the validator branch. The ordinary update keeps
the existing title, namespace/identity, enabled, auto-update and site bindings;
its fixed content fields and optional last-install URL retain current defaults.

Parent accepted these clarifications by message. They are research corrections,
not defects in the unchanged product code, and were not fixed by editing product
or parent-owned design files.

## Verified wrapper boundary

The proposed scope should stay exactly `updateScript` plus a private query helper;
`toggleScript` remains `return updateScript(id, { enabled })`. Existing A7d create,
A7a/b/c reads/delete, public types/facade, mapper, installer/IPC/UI, schema,
migrations, child repositories, transaction helper and legacy claims stay intact.

The actual wrapper has 21 explicit non-undefined checks in this order:

`name, description, version, match_urls_json, include_rules_json,
exclude_rules_json, exclude_match_rules_json, grant_json, connect_json, noframes,
run_at, update_url, download_url, last_install_url, antifeature_json, icon_url,
code, file_path, site_ids_json, enabled, auto_update_enabled`.

Each check reads its known property once. A selected property is read a second
time after the local column push. The second read may change, return undefined
or throw. The three flags convert that second value by truthiness. Known inherited
or nonenumerable properties remain observable; unrelated keys are not enumerated
or read. Keep these explicit branches and expressions rather than constructing a
new patch object, spreading inputs, caching getter values or filtering entries.

After all getters, the wrapper appends `updated_at`, the initially captured raw
clock value, and finally raw ID. With N selected fields there are N+2 original
parameter occurrences:3 through23. Unlike creation, all input reads finish before
the first prepare. Only nonempty patches prepare/run. The predicate remains
bound ID equality plus `deleted_at IS NULL`; do not pre-read active state, convert
null ID into IS NULL, normalize IDs, or reselect the result.

The helper must return the actual native RunResult object. The wrapper observes
`info.changes > 0` before notification and independently again afterward. Do not
cache, clone, compare strictly to1, or replace that result. Preserve eventthrow,
reentrant observation and existing outer transaction behavior. A diagnostic
trigger IGNORE zero-change result means false with no scripts notification here;
creation's unconditional post-run notification is not transferable.

`updateScriptWithLegacyClaim` has its own claim/content UPDATE, transaction,
catch and clocks; it does not call this wrapper. `claimLegacyScriptIdentity` uses
UPDATE OR IGNORE. Neither becomes covered by proving ordinary dynamic UPDATE.

## Public API candidate assessment

Installed Drizzle0.45.4 `utils.js:83` enumerates update objects, drops undefined
entries and wraps ordinary values in column Params. `sqlite-core/dialect.js:65`
builds SET by physical schema key order. Direct `.set(data)` therefore does not
preserve the required getter/binding/undefined behavior. The user-script schema
has timestamp-ms columns and no onUpdateFn; raw input must not encounter Date
column encoders or automatic omitted-column assignments.

The accepted `site/update.ts` demonstrates a public single-row CTE with bare
placeholder selections and scalar subqueries used as SQL SET values. The installed
dialect emits WITH before SET/WHERE. These are sound reasons to investigate a
dynamic version, but the fixed-shape site helper is not evidence that arbitrary
selected-subset types, native parameter sequences, error precedence or costs
already match.

For the proposed exact candidate:

- Keep the original values array and a finite typed column list. Replace only
  the local SQL fragment pushes with column-key pushes and the final query call.
  Include `updated_at` last in the CTE's value selection and ID after it.
- The CTE must contain just the selected fields, clock and ID. Each occurs once
  in original order. Build only selected target assignments, each using a public
  SQL scalar subquery, plus the original WHERE predicates. An unselected column
  must not appear in SET, even when assigning it its old value would look harmless.
- Assign a defined SQL expression for each selected target, including when its
  second getter yielded undefined. Preserve raw runtime values when creating the
  placeholder binding object; do not omit undefined properties, flatten arrays,
  coerce objects/Buffer/bigint, supply replacement nulls or call Date encoders.
- If an honest private parameter type needs undefined, adjust that private type
  only. The public input type remains unchanged. Do not insert product checks for
  diagnostic values or force dynamic types through casts/private query config.
- Use public SQL.Aliased/indexed access and the actual table only if both complete
  strict programs compile. No fabricated table, reordered schema, raw UPDATE,
  fallback dual path or cross-domain generic CTE builder is authorized.
- Supplied handle ownership remains explicit; helper performs no global getDb,
  clock, event, transaction, pragma or lifecycle management. Construction/prepare
  remains synchronous and happens only after the wrapper's final value capture.

SQL assignment text may follow schema order while parameter occurrences live in
the preceding CTE. The observation to prove is exact original raw binding and
selected-column behavior, including native errors; merely printing superficially
similar SQL or proving a bind-count error is insufficient.

## Bounded feasibility evidence required

1. Preserve independent original dynamic SQL and complete update/toggle wrapper
   from a recorded Git blob. Record exact candidate/oracle/harness hashes and
   structural provenance of allowed wrapper substitutions; retain all other
   statements. Do not make the oracle import the candidate or share its dynamic
   selection builder. Complete production/test strict programs and full project
   lint must pass; retain the first authoring diagnostics.
2. Cover each of21 fields individually, all21, and a few sparse combinations that
   differ from schema order. Compare all27 stored parent columns plus relevant
   child state. Include same-value writes, selected nullable fields, selected
   second-read undefined, flags' truthiness, unknown/inherited/nonenumerable
   inputs and empty/all-undefined short circuits. Preserve getDb/clock/getter/
   prepare/run/event error ordering and both changes reads with controlled seams.
3. On the installed actual Electron/better-sqlite3 runtime, compare3..23 raw
   occurrences and original values, including raw clock0/fraction, a bounded set
   of bigint/Buffer/container/multiple-invalid cases and NULL/empty/Unicode/NUL/
   lone-surrogate IDs. Include a negative control where both SQLs succeed but an
   order change stores different data, not only a statement that fails to bind.
4. Compare active, tombstone, missing and nullable-ID rows; reachable constraints;
   selected-only UPDATE OF triggers; finite BEFORE/AFTER/combined triggers with
   IGNORE/FAIL/ABORT and after-modify/delete effects; readonly/query_only for both
   hit and miss. Mark changed-DDL and trigger-induced uniqueness separately.
5. Observe real callback-success/COMMIT-failure, a caught inner rollback without
   successful outer scripts writes masking stale notification, partial autocommit
   writes, and listener guards asserted outside swallowed callbacks. Preserve the
   existing transaction helper. Test supplied/closed/reopened connection behavior
   and raw-result identity with truthful separation of seams versus native facts.
6. Inspect emitted EXPLAIN paths for a finite single/sparse/full set under no,
   BEFORE, AFTER and combined triggers. Record actual spool/coroutine/index work
   and small/4MiB/one8MiB payload cost. Repeated CTE scalar subqueries must be
   measured on this candidate; A7d/site cost is not inherited proof. State fixture
   journal/pragma/event conditions and compare production WAL plus installer
   transaction conditions honestly. Do not generalize emitted plans to all SQLite
   versions or claim whole-application performance from a query microbenchmark.
7. Before permanent acceptance, cover actual registered SAVE/TOGGLE and real
   ordinary installer updates, including source URL branching, resource/state
   replacement, new/reused destination failures at parent/child/trueCOMMIT,
   selected-source and replaced-file policy, refresh/stage/registry/lock behavior
   where exercised. Keep all established A7a/b/c/d and identity/runtime/import
   assertions; future new suites must be registered in the existing verification
   runner and actual-native files excluded exactly from Vitest as appropriate.

Negative controls should catch schema-order direct SET, cached getters, omitted
selected undefined, all-column SET, early prepare, Date encoding, wrong no-op
return or skipped clock, changes caching and substituted result objects. This is
a finite matrix, not a request to cross every bad value with every trigger or
enumerate2^21 patches. If the public candidate cannot preserve a required contract,
report the evidence and review a bounded native-retention decision; do not weaken
the contract in implementation.

## Evidence anchors and remaining gates

Selected source SHA256 values at review:

| Source | SHA256 |
| --- | --- |
| `userScript/mutations.ts` before approved newline normalization | `3177dcd11fe6c172c516cede2becf6ed9f5b9b5536875423bbebc9dcd5509df4` |
| `userScript/types.ts` | `31d2f9ad6734ba94a3c3ae118f18db3ba4cde6fb579a6e2f7c4c6e5519035ee1` |
| `site/update.ts` | `7023ac74c9cd43ef057cc94b86affc3a1ef747692bb859273350188f89ef36e9` |
| `UserScriptInstaller.ts` | `a78a16eb670f8aa43622d70e1f5ee44111081b397818dfac6b32613897eaf947` |
| `registerScriptsIpc.ts` | `f58f19fe4d9aa6789f0baaf7c2bc3b5ccd813c196045b6134acc452102785167` |
| `src/shared/types/ipc/scripts.ts` | `3d95a1545f126376edd71683f8adec0f45276533baf84b05e65eae0e6c93a8ac` |
| `src/main/db/schema.ts` | `b7d8bd0cff2ed9409f29685ee25ccd18c8e5808a867f8465c056caef7849165e` |

The approved A7d CRLF-to-LF-only preview for mutations has SHA256
`c19826a78d5dbb45c2e3416ec6b3c87087329e1839b4a1a5147dd3efe3f1b6fd`;
independent comparison proved identical normalized content. That transition does
not constitute an A7e product change or dynamic helper proof.

A7e lint/types/native/tests: **not run**, because this assignment is source-only
and no candidate exists. A7d's separate passing verification is not counted as
A7e feasibility. After exact feasibility evidence, independent review must decide
the cost/compatibility boundary and executable spec. Only after that decision and
A7d exact integration may permanent implementation start. Permanent acceptance
still requires focused/native/actual-caller/old regressions, complete types/lint,
serial all/UI/build, normal hooks/push, feature CI, tested merge tree and exact
integration CI. Phase3 remains open.

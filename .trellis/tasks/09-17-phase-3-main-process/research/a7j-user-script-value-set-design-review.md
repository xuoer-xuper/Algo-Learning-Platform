# A7j user-script value setter independent design review

Date: 2026-12-08 (Asia/Shanghai). Reviewer: `/root/a7i_design_check`.

Verdict: **DESIGN_GO / DRAFT_SPEC_GO** for the exact document hashes below.
This is source-only design approval. A7j implementation remains inactive until
the parent accepts the exact A7i squash integration CI. Product activation,
permanent tests, delivery checks and Git operations remain separate gates.

## Scope and evidence

Reviewed the candidate design, ignored specification draft, active task PRD,
design and implementation record, and all supplied `check.jsonl` context
(195 unique files recorded in `a7j-design-review-context.json`). Independently
read the current wrapper, schema/client, runtime, bridge, protocol, events,
transaction wrapper, affected callers, and installed Drizzle 0.45.4 sources.
No product, test, runner, configuration, dependency or protected D-workspace
file was changed by this review. No Git command or database was opened.

The supplied baseline map identifies A7h integration
`d76f8a1a57248333c0201f61d02376784f62fee1`. The saved repository has CRLF line
endings; normalizing only CRLF to LF reproduces Git blob
`584427372af6b247dbda2e9191aa60461bac5fbe` and the baseline map's SHA-256.
The full setter, `serializeJson` and `requireNonEmpty` match current source
exactly after this line-ending normalization. The current repository file also
contains A7i deletion changes; it is not asserted to equal the full A7h file.
The other 19 audited product/caller source files match the saved baseline map.
This checks supplied provenance and source stability without fetching a commit.

## Findings (fixed)

- Files: `research/a7j-user-script-value-set-design.md` and ignored
  `algo-electron/tmp/a7i-user-script-value-delete-2026-12-08/a7j-spec-draft.md`.
  Issue: the initial runtime wording described clone/cache update and unchanged
  generation too broadly. `UserScriptRuntime.ts:139` uses
  `valuesByScript.get(scriptId)?.set(key, structuredClone(value))`. A synchronous
  notification listener can call `refresh()`, remove that script's cache entry,
  and cause both clone and set to be skipped. `refresh()` can itself advance
  generation; the setter does not advance it.
  Fix: reported the precise path to the parent, who revised both documents.
  Re-read the final text and confirmed that the optional-chain guard, ordinary
  path qualification and ownership of generation changes are now explicit.
- Same files. Issue: a clone failure's earlier persistence/event effects needed
  qualification by transaction scope. Direct autocommit has already persisted
  and emitted, whereas an error escaping `runUserScriptTransaction` rolls back
  SQLite and discards buffered topics.
  Fix: the parent clarified both cases in both documents. The final draft's
  error matrix and the design's validation plan now agree with
  `userScript/mutations.ts:292` and `shared/dataEvents.ts:32`.

These are specification clarifications of unchanged product behavior. No
runtime compensation or new behavior was introduced.

## Findings (not fixed)

None. No remaining design blocker, missing product decision or required caller
change was found in the reviewed scope. The existing inaccurate `string` return
declaration is explicitly addressed by the proposed A7j change; correcting it
belongs to implementation after activation, not this source-only review.

## Query and ordering conclusions

| Operation | Required native bindings | Source-supported construction |
| --- | --- | --- |
| Identity SELECT | original script ID, original key | Select only `id`; two bare placeholders in equality conditions; `.get()` |
| UPDATE | serialized JSON, captured number timestamp, first `existing.id` | SQL-wrapped field placeholders, bare ID placeholder, eager `.prepare()` |
| INSERT | UUID, original script ID, original key, JSON, captured time, captured time | All six fields supplied as SQL-wrapped placeholders in schema order; ordinary INSERT |

`userScriptRuntimeRepository.ts:83` validates script ID then key, serializes once,
acquires the handle and captures time before lookup. The validation helper checks
trimmed length but returns the original string. The proposed wrapper keeps each
of these operations and preserves their exception/side-effect boundaries.

On a found row, JavaScript evaluates the original UPDATE preparation before
reading `existing.id` as a run argument. The proposed preparation factory can
preserve this: it must finish `.prepare()` before the wrapper constructs the
run argument. A closure must call the prepared object's `.run(...)`; moving
preparation inside that closure would read the ID too early. After the run,
the wrapper emits scripts and independently reads `existing.id` a second time.
Neither helper nor wrapper should collapse these two reads.

On a missing identity, UUID generation remains after lookup and before INSERT
preparation. Both branches discard the native result; neither `changes` nor
`lastInsertRowid` controls notification or return. Trigger IGNORE, a row
disappearing after lookup, or the NULL-ID no-op therefore retain their original
nonthrowing notification behavior. The plan correctly rejects upsert, result
gating, RETURNING, parent filtering and a new transaction.

`schema.ts:723` has exactly six fields in the original INSERT order, with no
defaults or update callbacks. The ID is nullable text with a table-level primary
key. Identity projection returns a truthy object for NULL or empty IDs. Bound
`id = NULL` does not match a row; it remains an attempted UPDATE, emits after a
nonthrowing run and returns null. Empty ID follows ordinary equality. Public
inputs remain strings; diagnostic ID-accessor seams do not expand that contract.

Installed-source checks establish the ordinary-builder path:

- `sqlite-core/dialect.js:65` builds UPDATE assignments in schema order;
  only `value_json` and `updated_at` are selected here. Its INSERT builder at
  line 336 enumerates the six schema fields. Supplying all six SQL values avoids
  the omitted-field/default branches.
- `utils.js:83` and `query-builders/insert.js:17` retain SQL expressions instead
  of applying column encoders. Bare comparison placeholders bypass `Param`
  wrapping in `sql/expressions/conditions.js:14`. `sql/sql.js:361` fills those
  placeholders with the original values. Timestamp columns therefore do not
  call the Date encoder in `sqlite-core/columns/integer.js:71`.
- UPDATE/INSERT `.prepare()` immediately enters `better-sqlite3/session.js:22`,
  which calls native `client.prepare`. Its `.run()` returns native `stmt.run`
  directly. The adapter types expose synchronous `Database.RunResult`.
- Selected `.get()` uses a raw array and maps only the requested ID. Null stays
  null; ordinary text uses the identity decoder. No JSON or timestamp decoder is
  selected. The public row type can be the schema ID-only Pick with undefined
  for no row; the original inaccurate `{ id: string }` cast is unnecessary.
- `src/main/db/client.ts:10` wraps the supplied connection. The existing
  `notes/title-type.ts` is a concrete ordinary UPDATE precedent using the same
  SQL-wrapped placeholders and native result return.

No concrete incompatibility warrants a broader feasibility/cost investigation.
Finite focused, native and caller tests remain necessary implementation evidence.

## Nullable return and caller impact

The proposed `string | null` return describes the existing nullable stored-ID
behavior. Source search covered repository symbols, module imports, namespace
imports and runtime calls across product and tests, excluding generated output.

- Product: `UserScriptRuntime.ts:28` derives its dependency type from the
  repository function; lines 136-139 call it and ignore the return. Its public
  method remains void. `userScriptRuntimeBridge.ts:443` validates active port and
  generation, parses the command, checks the allowed script and grants, then
  calls that void method at line 458. No response payload consumes a stored ID.
- Existing direct test callers are `userScriptRuntimeRepository.test.ts`,
  `dataChangeNotifications.test.ts`, `repositories.test.ts`,
  `user-script-list-runtime-smoke.test.ts`, `user-script-update-callers.test.ts`
  and `user-script-legacy-claim-callers.test.ts`. Only the repository test retains
  the result, for equality with a subsequent set; it does not require a string
  method or pass the value to a non-null string API. Transaction callbacks in
  the other tests may return the result through a generic wrapper without
  narrowing it. Runtime test dependencies remain compatible with a wider return.
- The namespace import in `user-script-list-import.test.ts` spies on resources
  and update-state functions, not this setter. Other product imports from the
  repository use resource, host-permission or update-state functions.

No additional product caller edit is indicated. Both full TypeScript programs
must still pass after the declaration is changed. Existing bridge tests and
`userScriptRuntimeProtocol.ts:186` JSON constraints remain authoritative; this
repository migration does not expand the bridge contract.

## Bounded implementation verification

The final documents require an independent frozen old wrapper/helpers/three-SQL
oracle; exact 2/3/6 bindings; prepare/get/UUID/run/event/return order; two ID
reads; native result identity and ignored result fields; whitespace and raw
timestamps; NULL/empty/tombstoned fixtures; finite constraints and ABORT/IGNORE;
readonly/query_only for both writes including NULL-ID no-op; transaction topic
commit/rollback; close/reopen; and actual runtime/cache behavior.

The runtime tests should observe direct notification before the ordinary cache
update, retain the reentrant optional-chain case, and distinguish clone failure
under direct autocommit from an escaping outer transaction. Assertions belong
outside guarded subscribers. Causal cases should reject the named behavioral
changes without creating a general mutation or benchmarking project. No new
product runtime fix is required by these tests.

## Verification

- Source/design/spec review: PASS; **DESIGN_GO / DRAFT_SPEC_GO**.
- Saved baseline blob and unchanged setter/helpers: PASS.
- Source/document hashes: captured; final stability check recorded separately.
- Lint: not run (source-only design review, no implementation changes).
- TypeCheck: not run (same scope; mandatory during A7j implementation review).
- Tests: not run (no database, native runtime or test process started).
- Commit/push/CI/merge: not performed or approved by this design-only result.

## Frozen hashes

| Artifact | SHA-256 |
| --- | --- |
| Final A7j design | `11e3e6c367e671c11fe5012a106f2cee355613adf3c38823da85b5b756d957ca` |
| Final ignored A7j draft spec | `638c16aa942508bb5a04f1d308b575d5f1d897a26deca108bbaf3ecd4097391f` |
| Saved A7h repository, LF | `5d36d2d17553f3b5bfed1187c62067291d1f299ed0fc7664872c69953a42c615` |
| Unchanged setter, LF without trailing newline | `e122a2055f36815502910b90926722acaf599496808a67eac78044d934783f29` |
| Unchanged serializeJson, same normalization | `19d24e9d28fa4b3d748eb449c85a1cf47151ff3f4660920c5be45a11ed221289` |
| Unchanged requireNonEmpty, same normalization | `0d3475c0997bf3149cde1355bb5c171a38bd568c02d51eccb4695fb2167f8461` |

Detailed 20-source/16-installed-file hashes, provenance and review limitations
are in ignored
`algo-electron/tmp/a7i-user-script-value-delete-2026-12-08/a7j-design-review-source-audit.json`.
The final receipt records this report's hash and the final stability comparison.

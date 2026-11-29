# A6a Site Reads Independent Precheck

2026-11-29. **NOT GO: future design research, not production approval.**
Read-only source inspection of a6a-site-reads.md, relevant task/spec contracts,
site SQL/schema/mapper, installed Drizzle implementation and actual consumers.
Only this report is written. No compiler, tests, SQLite/native process, Git,
cleanup, credentials or original D-drive/evidence access occurs.

Parent reports A5f PR40 merged after CI; its integration CI is separate ongoing
work. This report neither verifies nor modifies that accepted source. The
parent-announced local branch switch preserves the inspected site source.

## Independent Recommendation

Prefer **getSiteById only** as the next candidate. Keep both list SELECTs, their
current declarations and all mutations/seeding/import parsing/security/UI code
unchanged. This is a deliberately incomplete site conversion, not a claim that
the lists' already-reachable nullable IDs are repaired.

The inventory's three-SELECT/six-write-prepare count and sixteen-column physical
shape are consistent with source. Detail-only can retain its existing public
string-ID result because unchanged SQL equality cannot return a NULL ID. The
two lists have no such proof; converting them with honest nullable inference
requires a separate cross-layer policy, not just two more query substitutions.

Three conditions block implementation approval now:

1. No compiled exact candidate or actual installed Electron/better-sqlite3
   one-bind differential evidence exists for this site read.
2. The precise local nullability proof and its unreachable-error behavior need
   explicit accepted scope; do not silently introduce an assertion or row filter.
3. Any full-list/shared-type/credential-action policy expansion needs separate
   design and appropriate user scope confirmation before implementation.

## Smallest Truthful Detail Candidate

Current getSiteById at site/crud.ts:24 acquires the current handle, prepares
`SELECT * FROM site_configs WHERE id = ?`, supplies exactly one raw native
argument, returns null only for no row, otherwise calls rowToSite.

A feasible candidate for future type/native testing is:

- Derive a full row from typeof siteConfigs.$inferSelect, preserving nullable id,
  with raw overrides for created_at, updated_at and deleted_at.
- Select all sixteen columns with public getTableColumns plus those three raw
  projections. Select siteConfigs.id itself, not an SQL-generic string assertion.
- Keep `.where(eq(siteConfigs.id, sql.placeholder('id'))).prepare().get({ id })`
  over the current supplied handle. The property must exist even when its
  diagnostic value is explicitly undefined. No second parameter is projected.
- At the existing missing-row boundary return null only when no row exists.
  Then capture the **stored** `row.id` in a local. An explicit `=== null` branch
  may throw an agreed internal invariant error; the surviving local is narrowed
  by TypeScript. Pass `{ ...row, id: storedId }` to the unchanged rowToSite.

This last copy is not `id: input`: it retains the actual driver-returned value
after a control-flow proof. It should structurally satisfy the existing
SiteConfigRow input without rewriting its interface, genericizing rowToSite or
changing any shared output/input type. This is a proposed compile target, not a
claim that it has been typechecked. If it fails, report the actual diagnostic;
do not add a cast, non-null assertion, fake table or generic narrowing to hide it.

The proof is exact SQL `id = ?` null rejection on the frozen030 query, not
blanket storage string validation. Never use `if (!storedId)`, typeof filtering,
coercion, input validation or catch-to-null: empty IDs and nonstring native
diagnostic storage/binding behavior must not silently change. A fake result
containing NULL would hit a new invariant error; its branch/error order must be
explicitly approved and pinned separately, not mislabeled old-query parity.

The supported public contract remains string input/result with missing->null.
Raw Buffer/BigInt/other malformed-argument comparisons characterize preservation
without advertising those values as supported IPC types. A NULL predicate input
still executes native equality and returns no row; it is not changed to IS NULL.

## Comparable Patterns And Non-Transferable Shortcuts

- notes/reads.ts demonstrates public full-column selection, all-three raw time
  overrides and one-binding detail lookup over an explicit owned handle. Its
  nullable read type is appropriate there; importing that output policy into
  sites would widen more than this candidate.
- notes/file-path.ts demonstrates the placeholder-preserving one-argument path.
  Use public APIs only; no prepared-session internals or cached connection.
- problem/queries.ts getProblemDetail projects the input through SQL under its
  separately accepted equality proof. Copying that projection into site detail
  adds another native binding to the original one-bind query. It is not the
  smallest equivalent solution here.
- drizzle-adoption.md explicitly rejects `sql<string>` over a nullable ID column
  and post-query substitution of the JS input. Native text encoding/decoding can
  differ for lone surrogates; the stored ID must win.
- A single-bind CTE/carrier is possible research, not presently justified merely
  to avoid local narrowing. It would add query-shape/affinity/plan/binding proof
  obligations; do not introduce it without a separate reviewed reason.

## Projection And Mapper Requirements

siteConfigs has sixteen fields in physical order:
id, name, domains_json, home_url, enabled, problem_url_patterns_json,
submit_url_patterns_json, cookie_policy, adapter, is_builtin, created_at,
updated_at, deleted_at, login_url_patterns_json,
login_username_selectors_json, login_password_selectors_json.

All timestamps are currently read by SELECT-star even though rowToSite discards
them. Installed Drizzle timestamp_ms constructs Date; it can throw for BigInt or
otherwise transform diagnostic values before the mapper. Bypass all three
decoders, not only exposed fields. Plain text/integer columns stay plain; no
JSON-mode or boolean-mode schema change belongs here.

The unchanged mapper returns exactly thirteen own keys in this order:
id, name, domains, homeUrl, enabled, problemUrlPatterns, submitUrlPatterns,
loginUrlPatterns, loginUsernameSelectors, loginPasswordSelectors, cookiePolicy,
adapter, isBuiltin. Optional undefined keys are present, not omitted.

- enabled/isBuiltin remain strict numeric `=== 1`. Truthiness and Drizzle's
  boolean decoder are not equivalent: installed boolean decoding uses
  `Number(value) === 1`, which changes a safe-integer `1n` result.
- domains_json always reaches uncaught JSON.parse; only string array elements
  survive, preserving duplicates, blanks, whitespace and order. Scalar/object/
  null JSON yields an empty array, not an exception or new validation policy.
- Five optional JSON fields use raw truthiness before the same parser. NULL or
  empty text yields an own undefined field; text `[]` yields an empty array;
  malformed nonempty JSON throws at the original left-to-right field stage.
- Cookie policy/adapter use nullish handling, not truthiness or enum parsing.
- No additional columns, timestamps, records or secrets leak into the DTO.
- Do not reuse parseImportedSite: its required-domain validation, optional-array
  handling, enabled default and forced non-builtin semantics differ from reads.

Explicit projection is qualified to frozen030. Missing projection-only columns
can let old SELECT-star/mapper succeed but make the new query fail preparation.
Document this already-established explicit-projection limitation; do not repair
schema, change startup validation or claim arbitrary altered-DDL equivalence.

## Why All Three Reads Need A Separate Decision

getAllSites orders is_builtin DESC/name ASC; getEnabledSites uses literal
enabled = 1 then name ASC. Both execute with zero native arguments, include
tombstones, and can return multiple NULL primary keys. Map only after all rows
materialize; a JSON error aborts the whole call. No ID tie-break, row filter,
JS sort, NOCASE or Boolean-derived SQL predicate may be substituted.

The nullable list outputs flow into more than renderer keys:

- parsers/enabledSites.ts selects the first enabled domain match. Its string
  platform identity and catch behavior are separate policies.
- UserScriptService caches enabled sites and matches explicit string bindings.
- CredentialAutofillCoordinator resolves the first eligible target and calls
  listCredentials(target.siteId); CredentialCaptureService uses the matching
  site's ID for vault lookup, prompt and pending capture.
- credentialVaultCore.ts:127 validates every provided siteId, but undefined
  intentionally means an unfiltered credential list. Therefore changing a
  nullable site ID to undefined is especially unsafe as a typing workaround.
  Current NULL rejection is not authorization to widen or bypass that validator.
- CredentialsPage.tsx uses IDs for cookie-summary requests, a Map, credential
  association and React keys. SiteManagementPanel uses them for toggle/delete
  and keys. Duplicate NULL keys cannot be solved with an invented action ID.
- Shared SiteConfigRecord also defines create input and both sides of import
  conflicts/previews. Simply changing its id to nullable widens non-read contracts.

A full-read follow-up must explicitly separate stored read records from
create/import/action inputs and decide retained-row identity plus parser,
credential, script and UI behavior. Do not silently filter NULL rows, default IDs,
use rowid publicly, disable credential features or widen vault mutation inputs.
The notes action-policy precedent does not automatically authorize these choices.

## Security Boundaries Even Detail-Only Must Preserve

Detail already participates in updateSite, import preview, confirmImportSites,
CookieVault and tracking/session/realtime/preconnect callers. A one-query change
still needs their failure and security regressions.

- Keep the confirm-import **stored** isBuiltin recheck before overwrite.
  Preview is not authorization: renderer confirmation can differ. Preserve its
  strict mapper semantics and updateSite's subsequent separate detail read.
- Keep sites:update absent. registerSitesIpc.ts:42 documents how unrestricted
  built-in domains/login-pattern edits could redirect stored passwords.
- Preserve updateSite's getDb -> nowMillis -> detail -> missing/merge -> write ->
  event ordering. Detail errors must not become missing rows or successful writes.
- Keep strict string input schemas, trusted sender/structure validation, import
  bounds, no-create-isBuiltin rule and output pass-through unchanged.
- HTTPS/userinfo/host boundary, login pattern/selector rules, navigation-generation
  checks, OJ-session isolation and no automatic submit remain unchanged.
- Cookies/passwords stay main-only/encrypted/internal-channel data. No logging,
  export, diagnostics, AI context or renderer output gains secret material.

## Evidence Required Before GO

First authorize a narrowly owned future feasibility step, then review its exact
candidate/types/actual-runtime results before implementation. This precheck does
not authorize launching that step itself.

1. Compile both full type programs with the exact candidate: schema-derived
   full row remains nullable, stored-local narrowing is sufficient, public
   getSiteById stays SiteConfigData|null, mapper/lists/shared inputs remain exact.
2. Freeze independent original SQL and mapper in a test oracle; no production
   mapper/query import. Preserve original tests and security assertions.
3. Actual installed Electron/better-sqlite3 differential: missing/present/NULL/
   empty/whitespace/literal/Unicode/NUL/lone-surrogate IDs; exactly one native
   detail argument, including explicit undefined and malformed native containers.
   Compare returned stored identity, bind count/value, prepare/execution stage
   and errors. Do not default the helper parameter and mask undefined again.
4. Compare all sixteen raw columns before DTO mapping and exact thirteen keys/
   values/order afterward. Include zero/fractional/extreme/TEXT/BLOB/safe-integer
   timestamps and boolean fields; malformed required/each optional/combined JSON
   fields, valid nonarrays, blank/mixed arrays and nullish-vs-empty options.
5. Verify readonly/query_only, transaction visibility/rollback, close/reopen,
   missing table/qualified missing-column differences, no extra acquisition,
   clocks/events/writes/PRAGMA/schema/ledger effects, and synchronous errors.
6. Negative controls distinguish unsafe Date/Boolean decoding, JS input-ID
   substitution and extra binds. Pin the approved impossible NULL-result branch
   through a controlled test seam without claiming it is native reachable data.
7. Retain the complete existing native site group in repositories.test.ts,
   including seven seeds, disabled reseed behavior and malicious evil.test
   built-in overwrite rejection. Append detail/import/update/IPC regressions,
   and run unchanged cookie/credential/security and direct-caller tests.

Fresh isolated synthetic fixtures only; no real user DB, forensic recovery
fixture, alternate SQLite driver, ABI rebuild or cleanup-root expansion. Native
success supports design review, not final acceptance. After approved production
work, register new focused DB coverage in the existing runner, retain exact old
assertions, run types/lint/independent review and parent serial native/full/build
gates. There is no site BARE_SQL_BUDGET entry to weaken or decrement.

## Explicit Non-Goals And Handoff

No implementation or new nullable policy is approved. No schema/history/default/
index/seed change, migration/backup/recovery change, writes/import-parser rewrite,
generic mapper refactor, input/output parser, connection cache, directory move,
renderer redesign, credential policy, new IPC, version/release or phase closure.

Recommended next-session decision: accept detail-only as the scope for isolated
type/native feasibility, with the stored-local nullability proof reviewed
explicitly. If that proof is not accepted or cannot retain the one-bind/raw-value
contract, leave the read native and obtain a deliberate full-list/type/security
design instead. Two lists and all six write prepare sites remain open either way.

Verification in this turn: static/source inspection only. Lint/typecheck/tests/
native acceptance are **not run** and are not claimed.

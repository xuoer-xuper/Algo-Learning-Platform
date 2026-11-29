# A6a Site Read Inventory And Proposed Boundary

Date: 2026-11-29.

Status: **NOT GO - research only.** No site implementation, native feasibility,
test acceptance, schema change or new nullable-consumer policy is approved by
this report. Parent is finishing normal commit/push hooks for the already-frozen
A5f/cleanup work. This research neither changes nor re-verifies that work.

Only this report was written. Inspection used source text in the managed C:
worktree, including the installed Drizzle source. No runtime, compiler, tests,
SQLite/native probes, database fixtures, Git mutation, cleanup, credentials or
original D: worktree access was performed. Paths below are relative to
`algo-electron/` unless prefixed `.trellis/`.

## Recommendation And Decision Gate

Inventory all three site SELECTs, but prefer **detail-only `getSiteById` as the
first candidate for independent design review**. Its existing equality excludes
NULL IDs while both lists can return them. Preserving the three-read runtime
results while making all list types truthful is a larger security/caller/UI
contract change, not a simple three-query conversion.

Detail-only is still NOT GO. Its design must resolve truthful row typing without
changing the original single native binding or substituting the JavaScript input
for the database-returned ID. The bounded proposal is:

1. Select the stored nullable schema column, all other frozen030 columns and raw
   timestamp scalars. Keep the original bound equality and one argument.
2. Preserve the stored ID after an explicit, locally reviewed nullability proof
   at this equality-selected boundary. A control-flow null check followed by a
   narrowed property copy is a candidate, not an accepted implementation. Under
   the unchanged actual SQLite equality, a returned NULL ID is unreachable; do
   not extend that conclusion to unfiltered lists, fake rows or broader schemas.
   A reviewer must approve the exact unreachable branch and mapper signature.
3. Keep the two native lists and their known legacy string-only declarations
   explicitly deferred. Do not claim the list contract is repaired. Avoid
   broadening create/import or security action inputs just to make types pass.

Do **not** use `sql<string>` over `siteConfigs.id` to silence nullable inference.
The governing adoption spec prohibits that approach. A2f's approved *SQL-bound*
ID projection is not a drop-in answer: selecting a separately bound ID here
would turn the original one native bind into two, and a JS `id: input` replacement
can differ after native Unicode encoding/decoding. A public single-bind carrier
would require separate query-plan, storage-affinity and malformed-argument proof;
it is not recommended merely to avoid a local control-flow type proof.

If no independently accepted narrow proof is available, retain the native read
and review the complete read/create/type/consumer split instead. No unchecked
assertion, extra validation, silently discarded row, default ID or invented key
is a substitute for that decision.

## Native SQL Inventory

| Function/location | Existing SQL/native execution | Binds and result |
| --- | --- | --- |
| `site/crud.ts:8` `getAllSites` | `SELECT * FROM site_configs ORDER BY is_builtin DESC, name ASC`; one getDb/prepare/all | Zero args; materialize rows then map |
| `site/crud.ts:16` `getEnabledSites` | `SELECT * FROM site_configs WHERE enabled = 1 ORDER BY name ASC`; one getDb/prepare/all | Zero args; `1` is a SQL literal, not a bound value |
| `site/crud.ts:24` `getSiteById` | `SELECT * FROM site_configs WHERE id = ?`; one getDb/prepare/get | One raw native argument; absent -> null, present -> mapper |
| `site/crud.ts:31` `createSite` | One INSERT prepare | UUID fallback/clock/JSON serialization; forced non-builtin; sites event |
| `site/crud.ts:62` `updateSite` | One UPDATE prepare, plus call to getSiteById | Read/merge/write ordering and unconditional successful sites event |
| `site/crud.ts:99` `toggleSite` | One UPDATE prepare | Boolean/time/ID; two changes reads and conditional event |
| `site/crud.ts:109` `deleteSite` | One DELETE prepare | `id = ? AND is_builtin = 0`; two changes reads and conditional event |
| `site/builtins.ts:135` `seedBuiltinSites` | Two eager prepares: INSERT OR IGNORE and UPDATE | Reused for seven seeds; no SELECT |

Total: **nine prepare call sites, three SELECTs and six write prepares**.
`crud.ts` accounts for seven (three reads/four writes); `builtins.ts` accounts for
two write prepares. Runtime invocations are not the same as call-site counts:
`updateSite`, preview/confirm import and other callers execute the detail read.

The seed UPDATE fills optional pattern/selector/policy/adapter columns with
COALESCE and `WHERE id = @id AND is_builtin = 1`. It does not overwrite existing
enable state, name, domains or home URL. Each seed can emit when either statement
reports changes. Keep seeding and all mutation bodies outside the read slice.

There is no site entry to reduce in `BARE_SQL_BUDGET`:
`tests/architecture/check-architecture.mjs:390` excludes database-layer paths,
and `guards.mjs` recognizes both `electron/db/` and `src/main/db/`. Report the
actual site conversion count; do not invent a ratchet change or weaken the guard.

## Schema, Projection And Type Facts

`src/main/db/schema.ts:364` and `drizzle/0000_baseline.sql:243` describe 16 columns
in this physical order:

| Column | Frozen030 contract |
| --- | --- |
| id | TEXT primary key, nullable; table-level PK does not add NOT NULL |
| name | TEXT NOT NULL |
| domains_json | TEXT NOT NULL |
| home_url | TEXT NOT NULL |
| enabled | INTEGER NOT NULL DEFAULT 1; not Drizzle boolean mode |
| problem_url_patterns_json | Nullable TEXT |
| submit_url_patterns_json | Nullable TEXT |
| cookie_policy | Nullable TEXT |
| adapter | Nullable TEXT |
| is_builtin | INTEGER NOT NULL DEFAULT 0; not Drizzle boolean mode |
| created_at | INTEGER NOT NULL, Drizzle timestamp_ms |
| updated_at | INTEGER NOT NULL, Drizzle timestamp_ms |
| deleted_at | Nullable INTEGER, Drizzle timestamp_ms |
| login_url_patterns_json | Nullable TEXT |
| login_username_selectors_json | Nullable TEXT |
| login_password_selectors_json | Nullable TEXT |

There is one enabled index. There is no 0/1 CHECK, JSON validity check, non-null
ID check, domain normalization or read-side tombstone predicate. All three reads
include tombstoned rows. Multiple NULL TEXT primary keys are allowed by this
schema; lists must not collapse or manufacture identity for them.

`site/types.ts:18` declares only 13 selected fields and falsely says `id: string`.
The three timestamp columns are read by native SELECT * but discarded by
`rowToSite`. Plain Drizzle full-row selection would nevertheless decode them to
Date before that mapper. Raw SQL scalar projections must avoid Date/Number
decoders for **all three**, even though none appears in the returned DTO. This
matters for fractional/out-of-Date-range/TEXT/BLOB/BigInt diagnostic storage and
defaultSafeIntegers, not just displayed timestamps.

A proposed full row should derive from `typeof siteConfigs.$inferSelect` with
explicit raw timestamp overrides and truthful nullable ID. Deriving a row type
is not permission to change shared schema ownership or add validation. The
legacy mapper only needs its 13 consumed fields; a coherent generic/narrowed
input type may avoid changing its runtime body, but has not been compiled here.

Explicit 16-column selection is a frozen030 contract, not arbitrary DDL parity.
For example, removing a projection-only timestamp column can leave old SELECT *
plus the mapper successful while the new explicit projection fails preparation.
Record such diagnostic differences; do not hide them, strengthen startup schema
acceptance, or describe absent-column fixtures as supported user databases.

## Mapper Contracts That Must Not Drift

`site/types.ts:46` returns exactly these 13 own keys, in this order:

```text
id, name, domains, homeUrl, enabled, problemUrlPatterns,
submitUrlPatterns, loginUrlPatterns, loginUsernameSelectors,
loginPasswordSelectors, cookiePolicy, adapter, isBuiltin
```

- ID/name/home URL are returned from the stored row without trimming, repair or
  request-value replacement. Timestamps/deleted_at never leak into this DTO.
- `enabled` and `isBuiltin` use **strict `=== 1`**, not truthiness or boolean-mode
  decoding. Stored 2/-1 are false. A safe-integer native result `1n` is false even
  where SQLite's `enabled = 1` predicate selects it. Keep both SQL selection and
  mapper semantics rather than replacing either with the other.
- Required `domains_json` always goes through uncaught JSON.parse. Arrays retain
  only string elements, preserving string order, duplicates, empty strings and
  whitespace; valid non-array JSON becomes `[]`.
- Five optional JSON fields use raw truthiness: a NULL/empty string yields an own
  key whose value is undefined; the nonempty JSON text `[]` yields an empty array.
  Malformed nonempty JSON throws, not undefined/empty-array recovery.
- Cookie policy and adapter use nullish handling, preserving an empty string.
  No closed-enum conversion, defaulting, domain matching, login filtering,
  deduplication or sanitization belongs in this DB mapper.
- Both lists finish native `.all()` before mapping. One malformed row aborts the
  complete call; there is no partial list. Preserve left-to-right field evaluation
  and JSON-error provenance for rows containing more than one invalid field.
- Diagnostic BLOB/numeric JSON values must be compared with the original actual
  driver and JSON.parse coercion. These are not newly supported shared DTO types.

`parseImportedSite` is intentionally different: it validates object shape,
filters out domain strings whose trimmed length is zero without trimming retained
strings, rejects no-domain entries, defaults enabled unless explicitly false and
forces `isBuiltin: false`. Its optional array mapper can turn an empty array into
undefined. Do not reuse that parser for database reads or merge the two mappers.

## Query, Binding And Ordering Risks

The installed Drizzle better-sqlite3 session prepares a statement and selects in
native raw-array mode before field mapping. Its placeholder filler spreads the
resolved parameters into native `.get(...params)` / `.all(...params)`.
`sql.placeholder` is public and does not need a column encoder; SQL-wrapped raw
placeholders also avoid inserting Date/other encoders. This source inspection is
not a construction, typecheck or actual-native proof.

Proposed executable contracts for a future accepted boundary:

1. Current connection only, one acquisition/prepare/execution per read, synchronous
   return, no module-init DB access or cached adapter across close/reinitialization.
   Preserve native preparation before execution/parameter failures.
2. Detail keeps exactly one raw bound value, including an explicitly supplied
   undefined diagnostic value; do not omit the placeholder property. Preserve
   the native one-argument container semantics and errors. No trim, case fold,
   input prevalidation, LIKE, new limit, extra filter or catch-to-null.
3. Full list remains `is_builtin DESC, name ASC`; enabled list remains SQL literal
   `enabled = 1` and `name ASC`. A future `eq(enabled, 1)` would add a parameter;
   using an SQL literal expression avoids that. Do not sort mapped booleans or
   strings in JS, add NOCASE, add an ID tie-break, or assume insertion order.
4. NULL IDs and tombstones remain in lists. A missing detail alone returns null.
   Equality preserves empty/whitespace/quoted/percent/underscore/backslash/NUL/
   Unicode IDs as native literals, even when shell input schemas reject some of
   those strings. Keep native stored-value representation rather than JS input.
5. Reads perform no writes, events, clocks, transactions, schema/ledger/PRAGMA
   changes or filesystem operations. Native and JSON errors propagate. Preserve
   current-transaction visibility, rollback and closed/reopened connection behavior.

Sort order is behavior, not cosmetic: `parsers/enabledSites.ts:29` chooses the
first matching enabled site, credential services search the configured list,
and duplicate-domain configurations can make a different first match significant.
The old queries have no total tie-break; tests compare the same frozen schema and
indexes rather than promising a new universal tie order.

## Caller And Security Surface

| Surface | Current dependence / preservation requirement |
| --- | --- |
| `site/importExport.ts:8` export | Version 2, numeric exportedAt obtained before getAllSites; includes site configs, not cookies/passwords |
| `site/importExport.ts:16` preview | Accept v1/v2; call detail per parsed string ID; built-ins skipped, custom rows form conflicts |
| `site/importExport.ts:70` confirm | Re-check stored isBuiltin before overwrite; then updateSite calls detail again; retain both checks/order |
| `site/crud.ts:62` update | getDb -> nowMillis -> getSiteById -> missing false -> merge -> prepare/run -> event/true; a read error occurs before merge/write/event |
| `ipc/registerSitesIpc.ts:64` reads | Guarded handlers return repository objects directly; no output parser or field stripping |
| `src/preload/index.ts:367` reads | Promise assertions advertise string-ID SiteConfigRecord lists/detail, not runtime parsing |
| `src/shared/types/sites.ts:13` | Same string-ID schema is used for reads, create alias, import incoming/existing and previews; broad widening is not read-only |
| `app/mainServices.ts:26` | Seed before setup; pass getEnabledSites to parser fetcher |
| `parsers/enabledSites.ts` | Getter errors fall back to []; first enabled domain match supplies string platform identity |
| `scripts/UserScriptService.ts:61` | Enabled list then JS enabled filter; string site IDs drive script matching and cached definitions |
| `credentials/autofill/autofillPolicy.ts:24` | ID flows to CredentialAutofillTarget.siteId; HTTPS/hostname boundary/login-pattern/selector policies remain independent of row mapping |
| `credentials/CredentialCaptureService.ts:92` | First matching site ID feeds vault lookup, pending capture and masked prompt; not merely a React key |
| `credentials/autofill/CredentialAutofillService.ts` | Default provider is getAllSites; preserve existing credential eligibility and revalidation |
| `cookies/CookieVault.ts:28` | Detail domains control main-only cookie lookup and metadata; no cookie plaintext in site output |
| tracking/submission/session/preconnect | Detail result determines enabled state and adapter behavior; keep missing/disabled/error handling unchanged |
| `SiteManagementPanel.tsx:202` | List ID is React key and toggle/delete argument; existing input guards are string-only |
| `CredentialsPage.tsx:80` | List ID is cookie-summary input, credential association and key; current errors are caught, not a nullable policy |
| `ImportPreviewPanel.tsx` | Incoming/conflict IDs are string keys; detail-only does not require broadening them |

The old list declarations already hide physically reachable NULL IDs. A complete
three-read conversion must explicitly separate nullable stored read records from
create/import/action inputs, and resolve parser/user-script/credential/UI use.
Do not just put an assertion in preload or filter NULL rows at the repository.
Stable keys for multiple nullable site IDs also need a reviewed design: unlike
the problem platform-key tuple, no alternate unique site tuple is declared here.
This report does not approve disabling credential behavior, using rowid as public
identity, suppressing rows, or widening credential-vault mutation inputs.

### Security Rules That Stay Fixed

- Keep `sites:update` absent. `registerSitesIpc.ts:42` explains its removal: an
  unrestricted built-in domain/login-pattern update can redirect saved built-in
  passwords to an attacker-controlled site. A new site editor is separate work.
- Keep confirm-import's stored built-in guard, regardless of incoming isBuiltin
  and preview results. Preview is not authorization; renderer confirmation data
  need not equal it. Strict `isBuiltin === 1` read semantics must not drift.
- Keep sender/structure/per-channel schema checks. `src/shared/types/ipc/sites.ts`
  has string-only bounded IDs, strict create without isBuiltin, strict full import,
  at most 50 entries/overwrite IDs and explicit domain/pattern/selector limits.
  Do not replace the installed schema's length semantics with an assumed JS
  length rule or relax input acceptance for nullable list outputs.
- Keep HTTPS, URL userinfo rejection, exact/subdomain boundaries, same-origin
  absolute login patterns, selector limits/fallback and no automatic submit.
  No domain/policy normalization should be moved into this database conversion.
- Cookies/passwords remain main-only/encrypted/internal OJ-channel data. Site
  exports, logs, AI context, notifications and renderer outputs gain no secrets.
  OJ sandbox/session isolation and submission/contest protections remain intact.

## Existing Tests And Gaps

Inspected source tests, not executed:

- `tests/db/repositories.test.ts:1288` already covers seven seeds, built-in delete
  protection, disabled state surviving reseed, custom import/overwrite and forged
  built-in overwrite with `evil.test` being refused. Preserve that complete group.
- `tests/db/siteLoginAutofillMigration.test.ts` checks migration028 backfill and
  complete seven-site login configuration; history and seed data are not editable
  as part of this read conversion.
- `tests/db/dataChangeNotifications.test.ts` covers numeric/v1 export compatibility
  and sites topic behavior. Add read event absence without weakening write tests.
- `tests/ipc/ipcSchemas.test.ts:194` covers domain validation, optional arrays,
  strict extra-key rejection, create isBuiltin rejection and import limits;
  `:376` covers positional getById input. Output-shape tests cover export/import
  success/failure envelopes using a mocked site repository, not native read parity.
- Tracking/parser, user-script, recent-preconnect, OJ-session and realtime-hook
  tests cover representative callers. Credential policy/service/coordinator/
  capture/vault and credential-page tests cover security and renderer behavior.

No independently frozen site-read oracle or exhaustive raw-row/bind/JSON/ordering
suite was found. The generic settings read-error suite inspected concerns other
panels; do not count it as site-list nullable-action coverage. Existing mocked
callers and normal built-ins do not prove raw malformed-storage equivalence.

## Proposed Verification Plan (Not Executed)

After parent acceptance and independent design precheck, freeze original SQL and
the old mapper in an independent oracle with no production query/mapper imports.
Keep selected-scope coverage distinct from deferred-list characterization.

| Area | Required proof |
| --- | --- |
| Results | Empty/missing/present; exact 13 output keys and own undefined properties; full stored-row snapshots before/after |
| IDs | Empty/whitespace/case/quote/SQL-looking/Unicode/NUL/lone-surrogate inputs; nullable list rows including repeated NULLs; stored identity rather than input replacement |
| Raw binds | One native detail arg, zero list args; undefined/null/number/NaN/infinity/BigInt/Buffer/array/object invalid-container diagnostics compared to the original |
| Booleans | 0/1/non-1 integers and allowed affinity storage; safe-integer 1n; enabled SQL selection separate from strict mapper output |
| JSON | Arrays with mixed elements/duplicates/blank strings, scalar/object/null JSON, empty required versus empty optional, malformed required and each optional field, combined invalid fields/error order |
| Raw times | Zero/null where allowed/fractional/extreme/TEXT/BLOB/safeInteger, no Date decoding despite timestamps being absent from DTO |
| Lists if approved | Exact two orderings, name case/non-ASCII/ties, mixed builtin flags, enabled literal/no binds, overlapping domains and first-match callers |
| Errors/lifecycle | Native prepare/step failure, missing table/selected column qualification, JSON error identity/stage, query_only/readonly, caller transaction/rollback, close/reinitialize |
| Read side effects | No clocks/events/writes/PRAGMA changes; unchanged schema/data/ledgers, connection count and original prepare/execution order |
| Write callers | Existing update missing/malformed-found/success behavior, merge/getter ordering, preview built-in skip and confirm-import malicious overwrite guard; no mutation-body rewrite |
| IPC/security | Raw read pass-through and null-on-missing; unchanged strict inputs/output envelopes; protected built-in domains/login settings and no secret leakage |

Actual-native feasibility must use the project's installed Electron/better-sqlite3
ABI and a fresh contained synthetic database, not Node's alternate SQLite driver
or a mocked Drizzle result. No ABI rebuild or new general runner is warranted.
Include a distinguishable negative control for an unsafe candidate (e.g. extra
bind, boolean decoder, JS input ID substitution or Date decoding); the unchanged
old oracle is the reference, not expected values generated by the candidate.

Keep native execution serial with parent acceptance gates. The retained A5f
recovery fixtures, failed sync-control evidence, logs and current user data are
not test resources or cleanup targets. Follow the existing contained-path and
process-exit ownership rules; no child/shared fixture root deletion. Native probe
success would support design review, not replace permanent tests or acceptance.

Future accepted implementation needs both TypeScript programs, scoped lint,
independent review and focused original/caller regressions. Register any new DB
suite in `tests/verify.mjs`, then run parent-owned serial actual-native/full/UI/
build gates with a frozen source snapshot and normal hooks/CI. None is claimed
by this read-only report.

## Explicit Exclusions And Follow-Ups

No implementation approval; no shared-type/schema/DTO changes yet; no seed,
write, import parser/authorization, domain/adapter registry, credential policy,
cookie security, parser matching, user-script matching, UI redesign or output
sanitization changes. No migration/history/default/index modification, data
repair, directory move, private Drizzle API, connection cache, recovery cleanup,
release/tag/version or whole-phase completion.

Parent next steps: choose the narrow detail candidate versus a separately scoped
complete list/nullability contract; obtain independent precheck; authorize a
fresh isolated actual-native feasibility probe; record the accepted executable
spec and exact ownership before implementation. The remaining two list reads,
six write prepares, later domains and phase-3 layout/split work remain open.

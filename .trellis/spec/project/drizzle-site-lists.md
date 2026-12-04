# Drizzle Site Lists

## Scope / trigger and acceptance

A6g converts `getAllSites` and `getEnabledSites` together. The 2026-12-04 source
research and independent review support the following implementation boundary.
The maintainer authorized routine implementation, verification, commits, pushes,
reviewed merges and progression without repeated confirmation. Implementation
approval is not a claim that the verification below has already passed.

Keep schema/history, detail equality, all mutations, both native seed exceptions,
input validation, credential storage, import format and connection ownership.
Read outputs become truthful about existing NULL IDs. Bounded consumer changes
are explicit corrections, not claims of unchanged behavior for invalid IDs.

## Signatures

```ts
listAllSiteRows(db: Database.Database): SiteListDatabaseRow[]
listEnabledSiteRows(db: Database.Database): SiteListDatabaseRow[]
getAllSites(): SiteConfigReadData[]
getEnabledSites(): SiteConfigReadData[]
window.api.sites.getAll(): Promise<SiteConfigReadRecord[]>
isSiteId(value: unknown): value is string
siteListKey(id: string | null, index: number): string
```

`SiteListDatabaseRow` derives from `siteConfigs.$inferSelect`, overriding only
the three timestamp types with raw scalar annotations. `SiteConfigReadData`
aliases the shared nullable read record. No new environment keys, IPC routes or
parameters are introduced. This list-scoped read type/mapper overload supersedes
A6a's type freeze only within A6g; detail and write contracts remain string-only.

## Contracts: queries and mapping

`site/lists.ts` provides `listAllSiteRows(db)` and `listEnabledSiteRows(db)` using
the existing supplied native handle and the public Drizzle client. Select all
16 frozen030 columns using `getTableColumns(siteConfigs)` and raw SQL overrides
for created_at, updated_at and deleted_at. Even discarded timestamps must avoid
Date decoding. Infer nullable IDs from schema; do not assert them non-null.

- All sites: only `is_builtin DESC, name ASC`.
- Enabled sites: literal SQL `enabled = 1`, only `name ASC`.
- Exactly one prepare/all, zero native all arguments. `eq(enabled, 1)` adds a
  parameter and is unsuitable here. No extra predicate, tie-break, LIMIT, sort,
  deduplication, row filtering, clock, event, caching or additional connection.
- Materialize the full result before mapping, with original left-to-right JSON
  error precedence. Mapper body and all 13 own keys/optional undefined values,
  strict numeric `=== 1` flags, string-array filtering and nullish text remain.
- Retain string `SiteConfigRow`/`SiteConfigData` for detail/write contracts. Add
  nullable read types and two mapper overloads; no generic mapper or casts.
- Shared `siteConfigReadRecordSchema` derives from the string schema by changing
  only id to nullable. Lists/export/preload getAll use the read type; detail,
  create/update/import/conflicts stay string-only. Add no runtime output parser.
- Diagnostic TEXT/BLOB/bigint values stay raw; their probes do not widen normal
  IPC input contracts. Explicit columns preserve frozen030, not arbitrary DDL:
  missing discarded columns can fail where SELECT-star previously succeeded.

## Contracts: consumers

### Credentials

First enabled HTTPS/domain/login match stays selected, even when its ID is NULL.
Never filter invalid identities before matching or search a later matching site.
Allow null only in internal matching input/target types. Stop before the Vault
call after existing generation/window/lifecycle effects. Autofill NULL must not
take the no-target branch that clears the filled key. Pending capture, selection,
prompt and fill payload IDs stay strings. Preserve later revalidation.

Never map null to undefined: undefined means all credentials in Vault.list.
Do not add string validation here; existing Vault handling of empty, whitespace
and overlong strings remains. Renderer retains its one intentional no-argument
masked-summary fetch and strict site-ID association.

### Parser and scripts

Enabled-site first-match order is unchanged. In both adapter entry points keep
`site.adapter || site.id`; skip only direct registry lookup for null and retain
runtime URL fallback. A null-ID row can still use an explicit or URL adapter.
Only the final config-pattern branch returns null for a null site ID, preventing
a false string `ProblemIdentity.platform` from reaching coach/session consumers.
Existing string IDs, including empty strings, keep their parser behavior.

Runtime scripts retain enabled filtering, caches and strict string-binding
equality. Nullable rows never equal a string binding. Stored empty bindings and
the stricter save path remain distinct; no new data cleanup or row filtering.

### Three renderer views

Keep every row in SiteManagementPanel, CredentialsPage and UserScriptEditor.
Use tagged non-null ID keys and separately tagged ordinal keys for null rows;
anonymous keys distinguish rows within a render, not durable identity after sort.
Keys must never become IDs sent over IPC.

- Sites toggle/delete and cookie summary require the existing 1..200 Unicode
  code-point string rule. A pure site helper can implement this, tested against
  actual unchanged schemas, including astral and lone-surrogate strings. No
  trimming or control exclusion. Guard callbacks and confirmation as well as
  controls; show persistent accessible reasons for unavailable actions.
- Associate cookie results by row position, not a Map keyed by nullable ID.
  Invalid IDs issue no cookie call. Display unavailable state rather than a
  false assertion that no cookies exist. URL-only login navigation remains.
- Script binding selection requires only a nonempty string, matching its own
  save validator. Keep longer/whitespace strings eligible and preserve selected
  string IDs. Null/empty checkboxes are disabled with visible reasons; callbacks
  are guarded. Keep a preexisting selected empty-string binding checked but
  disabled: checked membership and action eligibility are separate predicates.
  Do not reuse the site's stricter 200-code-point rule for scripts.
- Keep layout/CSS changes limited to these states and explanatory text.

Export retains version2, clock-before-list, every row and exact count. Existing
v1/v2 parsing skips null-ID rows. This edge remains non-lossless; no fabricated
ID, format change, row suppression or new import policy is part of A6g.

## Validation and error matrix

| Condition | Required result / error |
| --- | --- |
| No matching rows | Empty array; one prepare/all and zero bindings |
| Stored NULL, empty or tombstoned identity | Preserve row and exact ID in list/export |
| Malformed stored JSON | Original first parse error after full materialization |
| Native prepare or step failure | Propagate original failure; no read effects |
| First credential site has NULL ID | Preserve match/lifecycle, stop before Vault |
| Sites/cookies ID outside1..200 code points | Keep UI row, explain unavailable action, issue no request |
| Null config-only parser ID | Return null after normal adapter attempts |
| Missing discarded timestamp in changed DDL | Candidate can fail where SELECT-star worked; outside frozen030 guarantee |

## Good / base / bad cases

- Base: an ordinary string-ID site has the same list, credential, parser and
  renderer behavior; detail/create/import accept their unchanged string inputs.
- Good diagnostic case: repeated NULL rows remain distinct visible rows; literal
  string `"null"` keeps its own actionable identity. An explicit adapter can
  still parse a NULL-ID site's URL. A200-code-point astral string remains a valid
  sites/cookies ID even when it occupies400 UTF-16 units.
- Bad: filtering NULL rows or replacing their IDs, skipping to a later credential
  site, decoding discarded timestamps, or applying the200-point rule to script
  bindings changes the required behavior.

## Tests required and ownership

Permanent independent original SQL/mapper oracles plus focused and actual native
tests prove the exact query candidate. No duplicate throwaway prototype is
required for the already-established public SELECT pattern. Freeze original Git
provenance in review evidence; do not add source-text matching tests.

Required observations: raw16/mapped13 keys and values; repeated null/empty/literal
IDs; native order/ties/tombstones; enabled flags and safe integers; each JSON
field and malformed row precedence; three discarded raw timestamps; zero binds;
one acquire/prepare/all; sentinel propagation; readonly/query_only, transaction
visibility and close/reopen; no writes/events/clocks; qualified damaged DDL.
Negative controls must distinguish extra binds, Date decoding and filtering.

Consumer tests cover first-null versus valid-first overlapping sites, no broader
Vault call/prompt/fill, lifecycle/revalidation, parser adapter fallback and invalid
config identity, script string matching, export/import boundaries, unchanged
input schemas, and all three views' keys/actions/keyboard/refresh associations.
Add real wide/narrow Electron UI verification for explanatory/disabled states.

Backend and frontend workers own disjoint code/tests. Parent owns specs/task,
runner registrations, source/protected accounting, serial native/full/UI/build
gates and Git; independent check reviews the full slice. Preserve old assertions
and frozen oracles. Both complete type programs, lint, meaningful focused tests,
test:all and build:check must pass, followed by normal hooks, feature CI and
integration CI. Total concurrency at most three; no recursive delegation.

## Wrong vs correct

```ts
// Wrong: undefined requests all credentials and changes a first-match failure.
vault.list(site.id ?? undefined)

// Correct: after existing matching, generation and window/no-target effects.
const siteId = site.id
if (siteId === null) return false
vault.list(siteId)
```

Keep script checked membership separate from action eligibility: an existing
empty-string selection stays checked, but cannot be toggled. Do not implement
checked as `selectable && selectedSiteIds.includes(id)`.

## Native fixture gotcha

In Electron43.4.0 / SQLite3.53.4, deserializing a live WAL database snapshot into
`new Database(buffer)` and then attempting damaged-DDL setup produced
`SQLITE_CANTOPEN` before the candidate query. For this probe, write the serialized
snapshot with exclusive `wx` to a unique file under the verified fresh run root,
then open it for the deliberate schema mutation. Preserve assertions, close all
handles, and retain the first failure evidence. Never reopen or modify retained
fixtures to turn an earlier result green.

# Drizzle User-Script Lists and Nullable Consumers

## Scope / activation

A7b migrates both remaining parent user-script lists and closes their nullable-ID
read consumers together. Source research and independent design review support
this boundary on 2026-12-04. A7a squash82d44df matches testedtree9378f5b, and
exact integration CI47302591057 passed; implementation is now GO on
codex/drizzle-user-script-lists. The maintainer's standing authorization covers
this reviewed sequence. This activation does not claim implementation acceptance.

Keep all rows in repository/service/list outputs and identity/file-reference
selection. The runtime omission, blocked update choices, skipped update results
and disabled UI operations below are explicit bounded corrections. Keep all
non-null string behavior at its existing main/runtime boundaries. No schema or
history change, ID repair, parent/child mutation migration, new IPC route/status,
release or generic validation framework belongs in this slice.

## Queries, mapping and types

```ts
getAllScripts(): UserScriptRead[]
getEnabledScripts(): UserScriptRead[]
isUserScriptId(value: unknown): value is string // IPC actions only
userScriptListKey(id: string | null, index: number): string
```

Use the current native handle/public client and A7a's schema-inferred raw27
projection pattern. All three timestamp columns bypass Date decoding. Retain
raw27 and mapped27 own property order/descriptors, the unchanged mapper body,
strict numeric `=== 1` flags, every other value, and unparsed JSON. Materialize
the entire native result before mapping. A shared projection is permissible only
with A7a's point contracts/tests unchanged; do not handwrite another row type.

| List | Exact predicate / order | Native execution |
| --- | --- | --- |
| All | deleted_at IS NULL; created_at ASC, id ASC | One getDb/prepare/all, zero arguments |
| Enabled | Literal enabled = 1 AND deleted_at IS NULL; same order | One getDb/prepare/all, zero arguments |

No ID filter, bound enabled1, extra tie-break, LIMIT, sort, dedup, clock, write,
event, transaction, connection or cache. Equal created_at/NULL-ID ties retain
native/index behavior. Missing/deleted rows, native provider/prepare/all errors,
readonly/query_only, savepoint visibility and lifecycle remain native.

All reachable active results have deleted_at null. Actual non-null deleted_at
diagnostics prove exclusion; a separately labeled materialization seam proves
the third decoder bypass. Frozen030's27-column shape/order is the compatibility
promise. Added/missing/renamed/reordered DDL can differ from SELECT-star plus
rest/spread; preserve the independent oracle and disclose that boundary.

- Reuse A7a `UserScriptRead` for lists, service definitions/cache/snapshots and
  metadata inputs. Keep `UserScript`, by-ID results and all mutation inputs string.
- `userScriptRecordSchema.id` becomes `z.string().nullable()`. Safe list output
  retains the same keys/order: id/name/enabled/site_ids_json/has_file. Align the
  local summary annotation with the shared output. Preload/API propagate the
  shared type with no extra invoke or new output parse.
- `ExistingUserScriptIdentity.id` becomes string|null; selected matches remain
  real rows. Successful install/code-view results stay string-ID contracts.
- `userScriptUpdateResultSchema.scriptId` becomes string|null. Production emits
  null only for skipped list rows; prove that invariant. Existing statuses and
  fields stay; no discriminated-schema redesign or new error field is required.
- Execution snapshots, maps, bridge authority, GM commands, child inputs and
  `checkScript(scriptId: string)` remain string. Narrow exact null explicitly,
  with no assertion cast or fabricated identity.

## Runtime correction

The existing main-world builder validates ID before its per-script try; null can
therefore fail a combined catalog containing valid siblings. Keep that compiler
boundary and all non-null validation unchanged.

1. Widen `UserScriptService` read types only. Preserve cache reset, site loading,
   rule/binding parsing, file reads/fallback, metadata and selection order. Null
   definitions remain cached/returned when otherwise admitted.
2. In `UserScriptRuntime.refresh`'s hydration loop, skip exactly `id === null`
   before child values/resources access or map insertion. Emit one scoped warning
   per admitted null row per refresh, using bounded metadata only: scriptName is
   a preview of at most 256 UTF-16 units, without changing the stored/read name.
   Keep generation changes and finally listeners even on failures.
3. At the start of `buildScriptSnapshot`, skip exactly null before resource
   materialization/revision. Do not log twice. Existing catalog metadata parsing
   and navigation noframes filtering still precede the builder as before.
4. Null never acquires snapshot/bootstrap/compiled/GM authority. Stored enabled
   remains unchanged. Empty/whitespace/overlong strings continue to their old
   validators; unrelated rule/file/metadata failures remain observable.

The corrected mixed-row case must prove valid sibling compilation/execution and
GM authority through service/runtime/catalog, not only a filter assertion.

## Identity matching and import

Retain first canonical match, then first legacy only when canonical is absent.
Canonical null beats any later/legacy string row. Never filter before matching,
relabel null as absent/create, or choose copy automatically. Copy retains fresh
local namespace/collision rules and disabled automatic update.

Use the blocked reason `同身份脚本缺少 ID，无法更新；请另存为本地副本。`.

### Local import

At the existing confirmation point, after source read/full identity selection
and before resource preparation, a selected null update offers only
`['另存为本地副本', '取消']`, default/cancel index1. Response0 invokes the existing
copy flow against the same identities, clearing claim intent. Every other
response cancels with null before resource fetch, managed-directory/file write,
DB/event/runtime effects. Preserve the live parent-owned dialog and all normal
string-ID version-dialog labels/defaults/response mapping.

### Remote preparation and confirmation

Preparation still fetches, matches, prepares resources and stages previews in
the same order. Existing `action === 'update' && existingScriptId === null`
already identifies the blocked case. Create/null remains installable; no new
preview flag is needed.

Renderer shows a persistent accessible reason, disables install and guards its
callback before busy/IPC effects; copy/cancel remain available. Keep metadata
visible and stage intact. Copy may be primary for this blocked case; ordinary
overwrite styling and flow remain.

Main confirmation keeps request/installer/in-flight/cancel/prepared checks,
full re-selection and **all stale checks first**. Then, before validator
calculation/persistence, reject exact selected null update. Retain prepared and
registry state for copy/cancel; the existing finally releases in-flight state.
Null-to-string or string-to-null fingerprint changes still return stale first.
Successful copy/create/string update consume stage and refresh as before.

### Direct installer and file references

Defend the existing update branch after content construction and before native
update/claim: capture the stored ID, reject only null, pass the narrowed string
to existing mutations. Preserve outer staging, collision errors, native
transaction and cleanup ordering, previous-path evaluation and false-update
failure. Direct null attempts still clean up newly written destinations and
retain identical reused destinations and original source. Do not move this guard
before file preparation just to simplify types.

File-reference checks always use every active list row, including null IDs.
Null survivors protect shared files during valid-row deletion/replacement.
Keep existing managed-path, artifact, symlink, source and cleanup-catch behavior.
Runtime/actionable subsets must never replace reference lists.

## Update scheduling and summary

At the top of each `checkAll` iteration, before shouldCheck, exact null appends
`toResult(script, 'skipped')` and continues. Preserve actual name/versions, null
ID, existing own fields, no error property, original order and one result per
row. No child/detail read, URL evaluation, fetch, state mark, clock, persistence
or onUpdated call occurs for this branch. Repeated null rows remain separate.

All string rows retain force/due/URL/validator/dedup/finally behavior. Counts
remain their original status filters; checked excludes skipped. The manual UI
summary includes skipped count without claiming all skipped rows lack IDs.

## Renderer identity and actions

IPC action validity follows unchanged `z.string().max(200).regex(/\S/)`:
1..200 Unicode code points with at least one non-whitespace character. Preserve
accepted surrounding whitespace/controls/lone surrogates. Use a small pure
shared helper and schema-parity tests, with no changed input declaration.

This differs from runtime UTF-16 limits and script-site nonempty-string rules.
Do not reuse the IPC predicate in runtime/import/update or change A6g site binding.

- Render all supplied rows in order; stored enabled drives checked state.
- Null reason: `脚本 ID 缺失，当前不会执行或检查更新，也无法配置、启停或移除；可重新导入并另存为本地副本。`
- Other rejected-ID reason: `脚本 ID 无效，无法配置、启停或移除。`
- Reasons persist in wrapping text outside name ellipsis, linked with
  aria-describedby to native controls. DOM description IDs use useId/ordinal,
  never raw record IDs. Checkbox/config/delete are disabled and callbacks guarded.
- Manager edit checks before changing editing/name/selection/code/request state.
  Save/open-editor recheck a captured editing ID. Toggle guards before mutation;
  delete request guards before pending state and confirmation guards before API.
  Keep normal request-order/stale-code suppression, editor and import behavior.
- Tagged keys use `JSON.stringify(['user-script-id', id])` for strings and
  `JSON.stringify(['anonymous-user-script', index])` for null. Keys never become
  operation IDs. Anonymous positional identity is not stable across reordering.
- Global import/folder/update actions remain available. Safe summaries/previews
  gain no script source, resources or absolute paths.

## Finite acceptance

Freeze independent original2 SQL plus mapper with Git provenance. Permanent
focused/native tests compare full values/keys/descriptors, zero binds, literal
enabled, active/order/ties, multiple nullable identities, raw scalar/strict flag
diagnostics, exact errors/no effects, readonly/transaction/lifecycle and qualified
DDL. Negative controls detect null filtering, decoding and bound enabled1.

Consumer tests prove service preservation, mixed runtime sibling execution,
first-match null precedence, local response mapping/cancel effects, remote
stale-before-null/stage retention/copy, direct installer cleanup, null file
references, nullable skipped outputs/counts and unchanged input/runtime schemas.
Renderer tests cover all five action schemas, code-point boundaries, keys,
disabled and forged callbacks, wrapping/accessibility, blocked remote previews
and skipped summary. Keep all existing assertions and A7a point proofs.

Independent implementation review, both complete types, full lint, actual
serialized native/wide-narrow UI/execution smoke, required all/build gates,
normal hooks/immediate push, feature CI, tested squash tree and exact integration
CI are required before advancement. Parent owns Git and serial native/full/UI.
No new environment keys, query parameters or route contracts.

## Validation and execution evidence

| Condition | Required outcome |
| --- | --- |
| Active null-ID row in a list | Keep it and its stored enabled value; never manufacture an ID. |
| Admitted null-ID runtime definition | Keep the service definition; one bounded warning per refresh, no child reads or execution authority. |
| Current remote null update | Finish stale checks first, reject before validators/persistence, keep preparation for explicit copy/cancel. |
| Changed remote identity fingerprint | Return stale before the null-specific rejection. |
| Null row in checkAll | One skipped result with its actual name/version, no state/clock/network/write work. |
| Invalid operation ID | Persistent described reason, disabled native controls and guarded callbacks; unchanged main validation still rejects. |

Good: mixed null and valid rows stay visible while the valid sibling executes and
persists its permitted GM value. Base: an empty list produces empty results and
unchanged zero counts. Bad: selecting a later valid identity after the first
null match updates the wrong row; dropping null references can delete a file
still in use. Permanent tests must distinguish these outcomes.

### Wrong versus correct

Do not filter lists with `rows.filter((row) => row.id !== null)` or use an
actionable subset for identity matching/file references. Keep the full read
array and narrow only at the specified execution/action/update boundary.

For actual execution evidence, a strict metadata match such as
`http://127.0.0.1/*` admits a loopback URL with an ephemeral port. A pattern
containing that `:port` fails the existing host grammar; changing the production
matcher to accommodate the fixture would invalidate the proof. The hidden smoke
must set new contained userData/session/log paths before application imports;
split ESM prevents indirect external imports from moving ahead of isolation.
Use the existing two preload variables and explicitly clear inherited
`ELECTRON_RUN_AS_NODE`; preserve initial failures separately from corrected runs.

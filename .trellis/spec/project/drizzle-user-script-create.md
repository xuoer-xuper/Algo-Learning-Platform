# Drizzle User-Script Creation

## 1. Scope / Trigger

A7d replaces only the native INSERT constructor in createScript after A7c
PR56/squash64a47e3/exact integrationCI47503619461. Independent exact-candidate/evidence review grants bounded implementation GO
on 2026-12-05. Parent accepts the measured non-hot-path costs and activates this
contract under the maintainer standing authorization. Permanent regressions and
all local/feature/integration gates passed: work8e7d0b1/PR57CI47525537148,
squashc86143d/testedtreec0478a6c and exactPR8CI47527343796. Acceptance was
completed on2026-12-05 and recorded on2026-12-06; Phase3 remains open.

Product scope is new electron/db/repositories/userScript/create.ts and one
import/prepare-run expression substitution in mutations.ts. Preserve all other
mutations, A7a/b/c, child repositories, mapper/types/facade, callers/IPC/UI,
schema/history/recovery, dependency/runtime/ABI and version. No SQL-budget change.

## 2. Signatures

```ts
type CreateUserScriptValues = {
  id: string
  name: string
  namespace: string | null | undefined
  identityName: string
  description: string | null
  version: string | null
  matchUrlsJson: string
  includeRulesJson: string
  excludeRulesJson: string
  excludeMatchRulesJson: string
  grantJson: string
  connectJson: string
  noframes: number
  runAt: string
  updateUrl: string | null
  downloadUrl: string | null
  lastInstallUrl: string | null
  antifeatureJson: string
  iconUrl: string | null
  code: string
  filePath: string | null
  siteIdsJson: string | null
  enabled: number
  autoUpdateEnabled: number
  now: number
}
prepareCreateUserScriptInsert(db: Database.Database): {
  run(values: CreateUserScriptValues): Database.RunResult
}
createScript(data: UserScriptWriteInput): string
```

The internal namespace includes undefined because the retained optional getter
may return a defined first value and undefined second value. Public input types
and schemas stay unchanged. Other malformed values are diagnostic test inputs.

## 3. Contracts

- Wrap the supplied handle using createDrizzleClient. Prepare eagerly before
  the run payload evaluates. The helper performs no connection/lifecycle,
  validation, lookup, clock/UUID, event, transaction, catch, retry or filesystem
  operation. No conflict policy, RETURNING, result copy or reselect.
- Use the public one-row user_script_create_values CTE from constant `(select 1)`.
  It selects26 SQL-wrapped bare placeholders in this original order:
  id, name, namespace, identityName, description, version, matchUrlsJson,
  includeRulesJson, excludeRulesJson, excludeMatchRulesJson, grantJson,
  connectJson, noframes, runAt, updateUrl, downloadUrl, lastInstallUrl,
  antifeatureJson, iconUrl, code, filePath, siteIdsJson, enabled,
  autoUpdateEnabled, now, now. Distinct createdAt/updatedAt CTE fields reuse
  the same captured raw now value/reference; no Date encoder is involved.
- Typed public WITH/INSERT/SELECT projects all27 keys in schema order:
  id, name, description, version, match_urls_json, code, enabled, created_at,
  updated_at, file_path, site_ids_json, deleted_at, namespace, identity_name,
  auto_update_enabled, include_rules_json, exclude_rules_json,
  exclude_match_rules_json, grant_json, connect_json, noframes, run_at,
  update_url, download_url, last_install_url, antifeature_json, icon_url.
  deleted_at is aliased literal SQL NULL, never an extra binding. All payload
  keys are present even for an explicit undefined. Do not use ordinary values,
  private API, fabricated schema, raw INSERT/SELECT escape or schema reordering.
- Keep the original wrapper prefix verbatim: getDb, one crypto.randomUUID,
  one nowMillis, namespace derivation, identity derivation, auto-update
  derivation, eager prepare. Acquisition/UUID/clock failures prevent all later
  effects at their original stage; nullish input fails only after the clock.
- Namespace expression stays exactly:
  ```ts
  data.namespace === undefined ? `local:${id}` : data.namespace
  ```
  A defined first value causes a second read; undefined first causes one read. Do not cache
  the first value or reapply the local default to a changed second value.
- Identity stays `data.identity_name ?? data.name`; only nullish identity
  reads the early name, while the display name is separately read after
  prepare. Auto-update stays `data.auto_update_enabled ??
  (namespace?.startsWith('local:') !== true)`. Preserve receiver/get/call,
  nullish skipping, non-nullish override bypass and exact true comparison.
- Post-prepare payload expressions keep their original left-to-right order.
  Optional JSON arrays use `?? '[]'`; runAt uses `?? 'document-idle'`; URL/icon
  fields use `?? null`; filePath/siteIdsJson alone use `|| null`; flags use
  truthiness to0/1. Required strings have no new default. JSON stays unparsed.
  All expressions finish before binding, so a late getter error can precede
  an earlier invalid native argument. No input reads occur after the event.
- The helper returns the exact native RunResult without observing it. The
  service ignores that result entirely, emits scripts unconditionally after
  every nonthrowing run (including diagnostic IGNORE0), then returns the
  captured JS UUID. Do not gate on changes or select an affinity/UTF8-stored ID.
- Preserve scalar/container binding order and first-invalid priority, raw
  native values, result identity/descriptors/safe integers, errors and stages.
  Ordinary duplicate INSERT retains parent and all children; never REPLACE or
  upsert. Native IGNORE/FAIL/ABORT and AFTER-trigger modification/deletion keep
  original effects. A thrown run emits none; earlier autocommit effects remain.
- Keep caller transaction scope around actual COMMIT. Successful nesting
  merges topics; a failed inner scope discards its scripts topic. Without
  a successful outer scripts write, no scripts event escapes; other successful
  outer topics can still publish. Actual deferred-COMMIT failure rolls back rows and topics.
  Reentrant synchronous listeners retain visibility; guarded listeners cannot
  change a successful result. The helper adds no notification scope.

### Installer and files

The real creation caller is persistUserScriptInstall. It prepares/reuses/renames
the managed file before the existing transaction. Inside that transaction it
builds content, creates the parent, replaces resources, optionally writes remote
state, then commits. Metadata evaluation and update routing stay unchanged.
Missing canonical namespace is explicitly empty; local-copy namespace UUID and
repository row UUID remain separate, with copies disabling auto-update.

On parent/child/COMMIT failure, existing cleanup removes only the destination
created this time, retains identical reused files and original source, and keeps
its existing cleanup-error replacement behavior. Successful replaced-file
cleanup uses the complete active list, including null-ID references. Local
refresh follows install; remote success consumes stage/registry before refresh,
with its existing finally behavior. Refresh failure may follow committed effects.

Preserve the existing IGNORE edge: no parent row can still yield an ID/event and
successful install with empty resources/no truthy source URL. A resource or
remote-state FK write instead fails, rolling back topics and invoking existing
file cleanup. Do not add an existence check, new compensation or repair policy.

### Physical schema and measured cost

Claims cover frozen030. Both original and candidate explicitly target all27
columns and deleted_at NULL. They matched under changed deleted_at DEFAULT73,
an added default column, missing icon_url preparation error, and a full-field
INSTEAD OF view. No omission-versus-NULL exception is inherited from site/notes,
and these diagnostics do not prove arbitrary damaged-schema equivalence.

Actual Electron43.4.0/Node24.18.1/ABI148/SQLite3.53.4 plans show old142/new207
opcodes with no trigger and no ephemeral table. Candidate has coroutine work
and additional guarded FkIfZero/index-search paths. EXPLAIN describes emitted
instructions, not proof that every path executes. BEFORE/AFTER/both trigger plans add a
27-column OpenEphemeral source spool to the candidate, absent from original;
opcode counts old243/240/314 versus new315/312/386. Frozen baseline has no
application creation trigger. One prepare/run does not mean identical DB work.

Sequential file-backed DELETE-journal/synchronousFULL measurements use small,
exact4MiB and8MiB UTF8 emoji source, fixed payload, reset outside each timing,
5warmup/40construction and2warmup/7run/full samples. Original construction
medians0.023–0.053ms versus candidate0.288–0.504ms. Complete-call medians
old/new: small no-trigger8.869/9.9722ms, both-trigger9.0568/9.55ms;
4MiB no-trigger22.5628/22.298ms, both20.3103/24.3464ms;
8MiB no-trigger33.3494/34.9858ms, both34.7593/40.1146ms. Full-call samples inject a no-op emitDataChanged callback;
no real event-bus or subscriber cost is timed; they are not production-WAL/UI/peak-memory or general
throughput measurements. Production connection.ts uses WAL and the installer
owns a transaction; this experiment does not measure that end-to-end path.
Both-trigger selection is a plan-size heuristic.

Parent and independent review accept this disclosed bounded overhead for
creation; this is not a claim of equal performance. Remote4MiB is a configurable default, not a
universal input cap; local reads remain uncapped. No new cap/cache/alternate
query/pragma or unsupported performance claim may be added to hide the cost.

## 4. Validation and Error Matrix

| Condition | Required behavior |
| --- | --- |
| getDb/UUID/clock/prefix/prepare fails | Original thrown identity and stage; no later effects |
| First/second namespace or early/late name differs | Preserve read counts, captured values and prepare boundary |
| Explicit undefined or raw native containers | Preserve all26 argument occurrences and native interpretation |
| Native result unreadable/undefined or IGNORE0 | Helper untouched result; service emits and returns captured ID |
| Duplicate/NOT NULL/CHECK/combined failure | Native error priority, existing rows/children retained, no event |
| FAIL/ABORT/AFTER mutation | Original partial/rollback/changed-row effects, no compensation |
| Actual COMMIT or inner savepoint failure | Callback/commit distinction; rollback and scoped topic discard |
| Installer resource/state/COMMIT failure | Original DB rollback and new/reused-file cleanup distinctions |
| Remote success then refresh failure | Prior committed files/DB and stage consumption remain |

## 5. Good / Base / Bad Cases

Good: creation inserts the complete original row with one captured UUID and
clock while forwarding26 raw native bindings through typed public Drizzle.
Base: omitted namespace creates a local identity and disabled auto-update;
canonical installer passes its explicit identity and existing defaults.
Bad: caching namespace/name changes getters, lazy prepare changes error order,
schema-order values changes native container storage, an extra bound NULL
shifts cells, or changes-gated notification removes the original IGNORE event.

## 6. Required Tests / Ownership

Core owns helper/wrapper, frozen independent old SQL/full-wrapper oracle and
focused tests. Native/caller worker owns dedicated actual-native and actual
installer/registered-IPC integration suites. Parent owns runner/docs/spec,
serial native/all/build and Git; independent reviewer owns final full scope.
Maximum3active agents; no recursion. Existing tests/assertions stay unchanged.

Transfer the accepted finite proof into permanent tests, reusing fixtures where
useful without sharing candidate predicates with the oracle. Cover all27 fields
and storage classes, full/minimal/defaults, getter/stage ordering, exact26
arguments/results, ignored result, native constraints/trigger/cascade/lifecycle,
actual COMMIT/nesting/events and both-success container negative controls.
Controlled seams must be labeled; never turn test assertion errors into equal
operation failures. Capture guarded-listener observations then assert outside.
Isolate duplicate-primary-key samples with a distinct namespace/identity so a
canonical unique constraint cannot win first. Assert PRIMARYKEY for that sample
and UNIQUE for canonical/legacy collisions; a generic failed-result check does
not establish each constraint path.

Caller tests use real installer/registration, native repositories and contained
synthetic files, including canonical/copy metadata/resources/state, unchanged
update route, collision before create, newly-created/reused destination cleanup
after parent/child/actual-COMMIT failure, both IGNORE outcomes, remote stage
consumption and refresh order. No invented direct create IPC or copied importer.
Mocked sender/dialog/network are not real BrowserWindow/security acceptance.

Actual-native permanent suite uses fresh contained stores with installed ABI,
retains first-failure evidence and closes handles. Register one DB/native entry
and one exact Vitest exclusion; no generic runner, driver, dependency or ABI
change. Complete strict programs, lint/relevant regression, independent review,
serial actualnative/all/UI/build, ordinary hooks/immediate push, exact feature
CI/tested squash-tree/exact integrationCI precede acceptance. No phase closure.

## 7. Wrong versus Correct

Wrong: evaluate input before prepare, flatten containers, pass Date values,
cache getters, add changes gating/ID reselect or declare zero-spool performance.
Correct: exact eager26raw CTE/27target projection, unchanged wrapper semantics,
native result ignored by service, original caller/file/transaction ownership
and explicit physical-schema/cost qualifications.

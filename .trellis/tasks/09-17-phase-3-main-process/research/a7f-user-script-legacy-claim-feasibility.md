# A7f standalone legacy identity claim: native feasibility

2026-12-06, Asia/Shanghai. **First bounded native experiment PASS. Recommend
retaining the existing standalone `UPDATE OR IGNORE`.** Independent final
evidence review and parent adoption remain separate from this author report.
A7e exact integration CI `47633338384` was still running at report creation;
formal A7f registration waits for that gate and execution-input reconciliation.

This ignored report records an unchanged original function and causal controls.
No Drizzle candidate was constructed, no product code was migrated, and no
permanent tests/config/schema/dependency/ABI/version was changed. Stage 3 remains
open. The distinct installer path `updateScriptWithLegacyClaim` and its two
ordinary UPDATE statements are outside this decision.

## What the evidence establishes

The installed Drizzle 0.45.4 public SQLite UPDATE API has no conflict action or
`orIgnore`; its dialect emits ordinary UPDATE. With frozen030's actual canonical
identity UNIQUE index, changing the original statement to ordinary UPDATE
changes false/zero-changes into an exception. Two small trigger diagnostics then
show why catch-to-false and prefiltering do not restore all observable effects.
This supports preserving the existing native statement without inventing a
replacement service, private builder access or a dependency change.

The production repository facade still exports `claimLegacyScriptIdentity`.
The reviewed caller inventory found direct callers in identity repository tests,
not production code. Production installer uses `updateScriptWithLegacyClaim`.
No caller/API deletion, new caller or consolidation is proposed here.

## Source identity and execution boundary

Historical Git source was copied from
`8e7d0b13a884251c53c2fd73b0a7c2e9105642bc`; A7e base was
`c86143db4d4ad6ec91834571beaf78de89adbd90`; the prepared work HEAD was
`a120e3c2514a25d4e72b56b6291ec67a412fe6af`. Parent subsequently reported PR58
squash `52eccfa988ab8e7dbfe862f41f947926eaff5c08`, with the same tested tree
`3c86222abc887def5c42d098e880025f9ddc76df`. The commit identity alone is not a
substitute for the final frozen-input comparison.

`check-provenance.mjs` checks exact historical/current standalone function text,
the frozen excerpt, original oracle AST body, and plain-control AST body after
only removing `OR IGNORE`. Full historical/current files and SQL literals are
retained. The plain control uses native SQL and identical three bindings; it is
not a Drizzle migration candidate. `source-provenance-check.json` is PASS.

The original function hash without a final LF (matching design review) is
`6e028df742379c77b8fdaf0e89d37cecb26cd109ed4d89d2e69d14cf234d3419`.
The preserved excerpt adds exactly one LF and hashes to
`2f960a0f0fe7f9100118c05bf5615339f615c92eba0aab157208f8e2871f91d3`.
This explains the two hashes; there is no standalone function change.

Original behavior remains:

1. `namespace.startsWith('local:')` runs before any DB access; true returns false.
2. getDb, prepare, then the middle clock argument of `.run(namespace, now, id)`.
3. SET only namespace/updated_at; WHERE bound-ID equality, namespace NULL and
   deleted_at NULL. There is no pre-read, normalization, catch or new transaction.
4. One changes read decides the scripts event; a second independent read decides
   the returned boolean. No lastInsertRowid property is consumed by the wrapper.

`worker-source-freeze.json` freezes **384 unique files**, including every one of
the **271 esbuild metafile inputs** even if tree-shaken, the runtime baseline SQL,
connection/migration/event dependencies, facade/schema/client source evidence,
driver JS and win32-x64 native addon, external logger JS, Electron executable
and selected runtime resources, and esbuild/actual preparation Node executables.
UPDATE d.ts/dialect are labelled source evidence; being parsed or bundled does
not mean standalone claim executes Drizzle. The report/A7g draft/native outputs
are intentionally not execution inputs.

Selected frozen SHA256 identities:

| Input | SHA256 |
| --- | --- |
| worker-source-freeze.json | `73b11cd55f62662ca06d44f633cd6270fdc88fb0235634e8acd9f6541ce7e857` |
| probe.mjs | `c66fb34da6f991f42d401b222ead76bc31c3a353779b7646813c7ca6145386cd` |
| run-native.mjs | `82259c56c8ed89467115dccf5451081e4f7e6c32971992c140d0d0ca41e8673f` |
| original oracle.ts | `59e8ff7ea018175797de63519bde2c91957bb8e2812dd560a7d1092e130fa9cf` |
| plain-control.ts | `af52beb233e9793a1153b51fb05a345ee557ea0ee64fc569e61b32d619e32a69` |
| mutations.ts | `2c235a65233982d43c9486f3eb27f12ddbd7d7a1367e170a35307b608eb86246` |
| connection.ts | `f66944f4083f6128d8cf0ec396b58a34543da4c1b167e6e79c7bdf78a6731a06` |
| dataEvents.ts | `140d7f79504bda9f9800d7e18407c4359e51cf388d198f2d56196944139728c4` |
| schema.ts | `b7d8bd0cff2ed9409f29685ee25ccd18c8e5808a867f8465c056caef7849165e` |
| 0000_baseline.sql | `b92f46f0e3cf2258b73dd4c1845c4646640b2f7d98309ef96d681bbf2bc20216` |
| better-sqlite3 prebuilds/win32-x64.node | `e21e5efd71fba66578e95b62554d9028064a80dafd7221bf8a8ef155de8d240a` |
| electron/dist/electron.exe | `bab31519ee1bc5b490caf7844e2b1dbcd4f7bb49a13039103952ab381c02ade4` |

## Static gates and independent preparation review

First production strict, test strict and explicitly scoped typed lint all exited
0; before/after hashes of three TS files and three configs are equal. Their
first logs are empty and preserved. Independent config parsing confirms all
original production entries **486→489**, test entries **355→358**, exactly the
three oracle/plain/type-contract additions, strict true and unchanged project
references. All three files are nonignored in typed ESLint with the actual
temporary project and no-floating-promises/no-explicit-any at error severity.

The first result records did not preserve executable/argv. The separate
`static-checks-summary.json` labels its equivalent reproducible invocations as
reconstructed; they are not claimed as fresh runs. No types/config changed after
those passes. Final `probe-syntax-final.json`, `runner-syntax-final.json` and
`javascript-lint-first.json` record actual executable/argv/cwd for the later
JS edits; each exited 0 with an empty log. JS syntax/lint is not called strict TS.
`static-first-result.json` records successful esbuild construction and all inputs.

Before native execution, independent reviewer verified all 384 hashes, complete
271-input coverage, actual TS/lint scope and final JS results, then issued
PRE_NATIVE_GO. Its `../a7f-legacy-claim-review/review-source-freeze.json` hash is
`1e32ca1036760afb3f66204bc3e27ea2fa317e89e189a9f08420e67f75f7dff2`.
No frozen input changed between this approval and the first native run.

## First actual native run

Parent ran from the package directory, with other local native/UI gates idle:

```text
node tmp/a7f-legacy-claim-feasibility/run-native.mjs native-first
```

The runner verified the manifest, bundled and launched the installed Electron
with `ELECTRON_RUN_AS_NODE=1`, hidden window and a 600-second bound. It exited
**0 in 15,684 ms**, without a signal or spawn error. This was the first actual
A7f native execution; no rerun replaced it. Its 961,307-byte bundle matches the
static bundle exactly. Actual runtime was:

| Runtime | Observed value |
| --- | --- |
| Electron | 43.4.0 |
| Node inside Electron | 24.18.1 |
| Node module ABI | 148 |
| SQLite | 3.53.4 |
| Installed better-sqlite3 / Drizzle | 13.0.3 / 0.45.4 |

Preparation's Node was 22.23.2; it is not confused with the Electron-embedded
Node version. No dependency installation, rebuild or ABI swap occurred.

Direct frozen-baseline DBs recorded foreign_keys **1**, journal_mode **delete**,
synchronous **2/FULL**. All three actual `initDbAtPath` transaction cases recorded
foreign_keys **1**, journal_mode **wal**, synchronous **1/NORMAL**. These are
distinct observed configurations; direct samples are not described as WAL.

Fresh synthetic evidence lives under
`algo-electron/tmp/a7f-legacy-claim-feasibility/run-cgrRSo/`. Probe checks ensure
resolved containment, realpath and no symlink ancestors. All **25 opened handles
are closed**, close errors are empty and remainingOpen is **0**. All **384**
before/after source hashes match, sourceHashErrors is empty, and the outer runner
also reports sourceStable true/sourceChanged empty. No old database, user
profile, mouse or application window was used. No sample/evidence was deleted.

## Observed bounded matrix

**11 normal cases, 3 policy groups containing 8 operations, 12 controlled seam
cases and 6 lifecycle cases passed.** This is 32 recorded group entries, not a
claim of 32 independent native DB tests; seams use controlled dependencies.

Normal cases return true with changes1 and one scripts event for nonempty/empty
namespace, empty stored ID, case-distinct canonical identity, clock0 and
clock1.25. Missing, tombstone0, already-claimed and NULL-ID binding return false
with changes0/no event; local-prefix returns false before SQL. The NULL-ID row
also has namespace NULL, so the result exercises bound-NULL equality rather than
an unrelated namespace mismatch. Each parent snapshot includes all 27 columns.
Success asserts only namespace/updated_at change; no-match state is unchanged.

The policy and actual-transaction fixtures seed one row in each of four child
tables: values, resources, host permissions and update state. Full child rows
remain unchanged. Normal fixtures retain empty child-table snapshots; they are
not described as seeded child coverage.

### Canonical UNIQUE and BEFORE audit

Original and plain controls use exactly `namespace, clock, id`. Both rows have
the same identity_name; one legacy row has namespace NULL and another canonical
row already has the desired namespace. This reaches the real baseline index.

| Sample / policy | Result | Native changes | BEFORE audit | scripts |
| --- | --- | ---: | ---: | ---: |
| Canonical conflict / IGNORE | false | 0 | absent | 0 |
| Canonical conflict / plain | SQLITE_CONSTRAINT_UNIQUE | throws | absent | 0 |
| Conflict plus BEFORE / IGNORE | false | 0 | 1 retained marker | 0 |
| Conflict plus BEFORE / plain | SQLITE_CONSTRAINT_UNIQUE | throws | 0 | 0 |
| Conflict plus BEFORE / catch-false | false | throws then caught | 0 | 0 |
| Conflict plus BEFORE / prefilter | false | 0 | 0 | 0 |

Every variant preserves both complete parent rows and all four children. The
plain error is exactly `UNIQUE constraint failed: user_scripts.namespace,
user_scripts.identity_name`. The catch control restores the false return but
cannot restore the audit row rolled back by ordinary UPDATE. The tested NOT
EXISTS prefilter avoids the BEFORE trigger and uses **four bindings**, explicitly
adding the desired namespace for its subquery. Its no-audit result differs from
IGNORE even though both return false/changes0. It is a diagnostic query, not an
approved alternative.

### AFTER internal NOTNULL

An independent AFTER trigger attempts `INSERT ... NULL` into a required column,
then inserts `after-marker` into audit. IGNORE returns true/changes1, changes
only the parent's namespace/updated_at, preserves all children and retains the
marker with one scripts event. The required table remains empty. Ordinary
UPDATE throws `SQLITE_CONSTRAINT_NOTNULL`, message `NOT NULL constraint failed:
proof_required.value`; the complete parent/audit/child state rolls back and no
scripts event occurs. Its required table is also empty.

This demonstrates a statement conflict policy affecting trigger-internal work;
post-hoc exception conversion cannot reproduce the observed successful update
and marker. These trigger tables are explicitly synthetic diagnostics, not
acceptance of arbitrary externally modified production schema. No CHECK/RAISE
cross-product or additional replacement was needed after these causal results.

### Original order and independent changes reads

The observed seam trace is getDb→prepare→clock→run→changes1→event→changes2.
Seven sentinel fault positions preserve exception identity and stop at their
respective stages; prepare failure precedes clock. Local namespace returns
without DB, while a numeric namespace throws TypeError before DB access.
Changes values [1,0] emit then return false; [0,1] omit the event then return true.
The fixture's lastInsertRowid getter is deliberately unread. These controlled
observations establish the wrapper's order, separate from native error behavior.

The native `raw` array records arguments/results only for successful `.run()`
returns. Failed runs have errors/codes and post-state but no full failed-bind
trace. The report does not infer such a trace from an empty raw array.

### Real caller transaction and lifecycle

These use the actual `runUserScriptTransaction`, standalone function, connection
and event module, with real `initDbAtPath` migration initialization:

- Success observes true and the canonical namespace inside the transaction;
  scripts is delivered once only after commit, with inTransaction false.
- Deferred FK records callbackFinished true, claimed true, inTransaction true
  and canonical namespace before COMMIT throws `SQLITE_CONSTRAINT_FOREIGNKEY`
  (`FOREIGN KEY constraint failed`). Parent/children/audit roll back and no topic
  escapes. This is an actual COMMIT failure after successful callback, not a
  simulated throw before commit. IGNORE does not suppress this FK failure.
- Caught inner rollback has a successful inner claim then throws; parent and
  children revert, outer returns `outer-success`, and only sites is delivered
  after the outer commit. No outer scripts write hides an inner-topic leak.

Query_only throws `SQLITE_READONLY` (`attempt to write a readonly database`),
leaving complete state unchanged and no scripts event. Reusing that closed
handle throws TypeError (`The database connection is not open`). Current-handle
case confirms getDb identity and successful real claim/parent state. The closed
and current-handle cases do **not** subscribe to event observations; they are not
claimed as complete event-assertion coverage for all six lifecycle cases.

## Evidence files and first diagnostics

All paths below are relative to ignored `tmp/a7f-legacy-claim-feasibility/`:

| Artifact | Bytes | SHA256 |
| --- | ---: | --- |
| native-first.log | 7425 | `ee44e86a200deb220865ea9ca3fdff1fb56ca0454d24e8ce0cf60462965f6b79` |
| native-first-result.json | 191 | `ac87048c42c9208ae90ebd6075a0260c1a055616985ea54b69d1e3ff150389a2` |
| native-first.bundle.mjs | 961307 | `19aa34ca42b8cd8b9d0258a3e91eada0a31e4f8da692def0c48287f933ee72c7` |
| run-cgrRSo/evidence.json | 227806 | `c03a9244b4e808c2a60e0c93237903ff22f0c1c926e72c68d6f52e051b86747a` |
| run-cgrRSo/completed.ndjson | 1393 | `364c4fe10ea262849a7273b702025a98f9486f5c818f2285130f3735a9d0dcbb` |
| static-first.metafile.json | 179690 | `267f8ff5f0fa02e42e8bd5ceedbf3f8140b77bb07a71bfafc6e210505f95661e` |
| static-checks-summary.json | 11620 | `7d118db6d16ef4f74e1c2c38fe6273897a2bf521be17e8e9ebb026aa54de85a7` |

Author read the complete native JSON, first log/result and static source
identities without reopening any DB or executing the probe again. The optional
`native-observation-summary.json` is a derived reading aid; original JSON remains
authoritative. There was no unexpected native failure or repaired native rerun.
Expected UNIQUE/NOTNULL/FK/readonly/closed and seam errors remain in first JSON.

Before execution, independent source review corrected two probe weaknesses:
NULL-ID fixture now has NULL namespace, and post-run hash read failures become
explicit source errors while evidence is still saved. Successful-row/child
assertions, actual transaction pragmas and runner evidence-before-error handling
were also strengthened before freeze. These were preparation changes, not
product fixes or evidence-replacing retries. The ignored-path Prettier CLI
initially found no files; formatting was then performed programmatically. That
did not change a test result or omit the later explicit checks.

## Remaining gate and recommended decision

Public API evidence plus actual canonical/trigger differences support a bounded
native-retention decision for this **single standalone statement**. Stop
alternative/performance expansion: no EXPLAIN, large payload, 21-field matrix,
INSERT/REPLACE workaround, dependency upgrade or permanent migration is needed
to answer the reviewed question.

Independent final evidence review must confirm this report against retained
sources/results. Parent then reconciles every relevant frozen input with A7e's
exact integrated tree and waits for its exact CI. Equal inputs may reuse this
run; changed inputs require an explained impact decision. Only after those gates
may parent record the executable native exception and migration/task status,
then complete ordinary hooks/push/feature and integration CI for that bounded
record. This report itself does not authorize or claim formal registration.

Transaction `updateScriptWithLegacyClaim` remains a separate next design,
including its two clocks, prepare order, strict changes===1, 17-field content
UPDATE, empty-content throw and outer catch false. None is completed by A7f.

# A7e dynamic user-script update: independent feasibility review

2026-12-06, Asia/Shanghai. **Recommend bounded IMPLEMENTATION GO for the exact
ordinary-update candidate reviewed here.** The first actual Electron run passes,
the strict programs and lint pass, and the disclosed finite construction/query
cost is acceptable for this save/toggle/install path. This does not accept a
permanent implementation, actual installer/IPC behavior, the whole user-script
domain or phase3. Those gates remain below.

A7d has independently completed its own feature/integration gates: PR57,
squash `c86143db4d4ad6ec91834571beaf78de89adbd90`, tested tree
`c0478a6c9ccd079fe0ec7b0001dfdde8f52e18b0`, exact PR8 CI47527343796.
The A7e branch starts with that same product tree. The original source for this
proof was captured at A7d work commit `8e7d0b13a884251c53c2fd73b0a7c2e9105642bc`;
the update/toggle source is identical after squash. No release is involved.

## Scope and evidence reviewed

Reviewed the corrected source design, prior independent source-design review,
current mutations/types/schema/client, installed Drizzle0.45.4 public APIs,
site-update precedent, actual data-event scope, installer and SAVE/TOGGLE routes.
The three prior design corrections are present and consistent with real callers:

- An empty patch is a direct repository contract. Registered SAVE requires name
  and site_ids_json and always passes both after validation/normalization;
  TOGGLE always passes enabled. Neither route accepts an empty patch.
- Ordinary update cannot directly change frozen-schema unique keys id,
  namespace or identity_name. A uniqueness-error diagnostic must be explicitly
  induced through a trigger or changed DDL; name itself is not unique.
- Ordinary installer update always writes update state, including absent/null/
  empty source URL. `sourceUrl !== undefined` selects last_install_url, while
  truthiness selects remote validators; these are different conditions.

The smallest product boundary remains a new userScript/update.ts helper, one
import, the updateScript column container/push literals, and its final query
initializer. All21 branch checks/value expressions, getDb/clock/no-op behavior,
two changes reads, event and toggle delegation remain. Do not convert the
separate legacy-claim functions, especially UPDATE OR IGNORE, from this proof.
Creation/deletion/reads/children, public types, installer/IPC/UI, schema/history,
connection/recovery/runtime/ABI and version remain outside implementation scope.

Ignored proof: `algo-electron/tmp/a7e-user-script-update-feasibility/`.
Parent execution evidence: `algo-electron/tmp/a7e-user-script-update-2026-12-05/`
(the directory name predates the actual12-06 continuation).
Independent review artifacts: `algo-electron/tmp/a7e-user-script-update-review/`.
Review involved source and JSON/log reads only, no retained SQLite reopening.

## Findings (fixed before native execution)

1. The first candidate typed lint reported six unbound-method errors in the two
   isolated dependency-injection types. The implementer changed method signatures
   to function properties; helper and wrapper bodies were unchanged. Both complete
   strict programs and typed lint subsequently passed on the adjusted source.
   First error logs remain available rather than being replaced by the pass.
2. Reviewer requested a true same-value native witness: original name plus the
   original clock, complete before/after equality, true return and one scripts
   event. The implementer added it and the first native run passed. A toggle
   retaining enabled while changing updated_at alone was insufficient for that
   particular claim.
3. Reviewer requested an observable first-invalid native binding witness. Two
   actual array element getters now throw distinct Error sentinels; both original
   and candidate preserve the first sentinel by identity and trace only its
   getter. This complements generic multi-invalid error comparisons.
4. Reachable constraint fixtures now assert exact NOTNULL or CHECK codes. The
   trigger-induced identity collision independently asserts UNIQUE. Each fixture
   isolates its intended constraint and preserves all parent/child state.
5. The probe now distinguishes an explicitly supplied null/undefined clock or
   undefined ID from an omitted option, so its fixture defaults do not hide those
   diagnostic bindings. Both nullish clocks fail native NOTNULL as expected;
   undefined ID executes the ordinary equality update and matches nothing.

No product fix was made by this reviewer. The fixes above belong to new isolated
proof source, before its final freeze and sole actual-native execution.

Other preserved preparation diagnostics are not product failures. An early
formatter expected probe.mjs before that file existed, after formatting its three
TS inputs. The independent provenance check first found one fewer trailing
separator newline in the extracted function text than the enclosing Git slice;
the checker now explicitly permits exactly that outer separator difference while
keeping complete function comparisons exact. The first read-only AST check used
the host Node26 executable; the corrected check used pinned Node22.23.2 and never
loaded native SQLite. The Electron proof below used the specified native runtime.

## Exact candidate and provenance

The helper takes only the supplied Database handle, a finite ordered column list
and the original values array. For N selected inputs, the wrapper appends
updated_at and the initially captured clock, followed by the original ID.
The helper constructs `user_script_update_values` through public
with/select/from APIs. Each selected key receives one SQL-wrapped bare placeholder
in wrapper order, followed by ID. A partial typed SET object contains only the
selected targets, each referring to the matching carrier alias through a scalar
subquery. WHERE remains bound-ID equality plus deleted_at IS NULL.

The typed SET object may be emitted in physical schema order, but that no longer
reorders the native argument vector: all parameter occurrences are in the
preceding CTE. The field names are fixed nonnumeric keys, so object insertion
order preserves their intended sequence. No extra bound NULL, unselected field,
Date encoder, RETURNING, raw UPDATE escape, fabricated table, schema reorder,
private API, fallback path or shared generic builder is used.

The helper synchronously prepares and runs after the wrapper finishes its input
reads. It returns the native RunResult reference directly and owns no connection
lifecycle, clock, event, catch, transaction, pragma, mapping or result inspection.
Its internal columns/values arrays are created by the wrapper; this proof is not
an expanded public API for arbitrary mismatched arrays or duplicate column keys.

Independent source verification establishes:

- Parent-provided original mutations text equals Git8e7d0b1 byte for byte.
- Complete original update/toggle bodies equal the independent oracle after only
  factory dependency binding, export visibility and uniform indentation changes.
  The old wrapper retains its own native SQL construction and does not call a
  candidate selection or predicate builder.
- Reversing only the candidate's column-array type,22 push literal substitutions
  and final info initializer yields the entire original updateScript text.
  toggleScript is unchanged. Getter expressions and all other statements match.
- The21 check/second-read pairs remain in the original order. Known inherited and
  nonenumerable properties are observed; unknown properties are not enumerated.
  Selected second-read undefined is retained, and the three flags use truthiness
  of that second read. Empty/unknown/all-undefined patches still getDb then clock,
  then return true without SQL, binding, event or target validation.
- The two `info.changes > 0` expressions remain separate with the conditional
  scripts event between them. They are not cached, copied or changed to ===1.

Important frozen SHA256 values:

| Artifact | SHA256 |
| --- | --- |
| Original mutations Git blob | `c19826a78d5dbb45c2e3416ec6b3c87087329e1839b4a1a5147dd3efe3f1b6fd` |
| Candidate | `510e90e4cf960fdcac6813899229f19d594a8d0049829a82bbd088dcf7c323ce` |
| Independent oracle | `ed1571f0b46471aee94a72b32bbdb68a3a9404d6614d2c7cab54c178d6a95988` |
| Type contract | `48fe8382fc76892e7fa2c89b2745b016c333226ef8b297d2d7e598431066f57d` |
| Complete first native probe | `fd10c207e7025af878f6b7f1522ae16bf832655e0c8e01b09010542cb190ecda` |
| Executed first bundle | `d9aa03f87f821daee5e62cea4d87c58041c9460e6886261a00986c55f1b0ab9b` |
| Actual evidence JSON | `f34cb085500685e6b8fa94b481dd0e39170748e71283aee779657d1cd6a6e56f` |

The ten-file worker freeze equals the independent pre-native source snapshot and
both sourceBefore/sourceAfter maps in actual evidence. Parent also verifies all
1237 tracked non-Trellis source files remained unchanged around execution.

## Actual verification

The parent executed one fresh `run-r5SrSn` with Electron43.4.0, embedded
Node24.18.1, ABI148 and SQLite3.53.4. The process returned0 after193694ms;
probe elapsed192758.4828ms. All237 registered handles are closed, zero close
errors and zero remaining open handles. Cleanup iterates handles before fallible
hashing/log/output operations. No native retry or database reopening was needed.

| Gate | Reviewed result |
| --- | --- |
| Complete production strict program plus exact candidate/oracle/type contract | PASS, final source hashes match |
| Complete test strict program plus exact candidate/oracle/type contract | PASS, final source hashes match |
| Production typed rules applied to the three isolated TS files | PASS after retained dependency-type diagnostics |
| Full unchanged project lint | PASS, separately recorded project-lint.log/json |
| JS probe syntax | PASS; JS probe is not claimed to be TypeScript-checked |
| Actual native differential cases |85 PASS |
| Controlled ordering/result seams |38 PASS |
| Deliberately unsafe controls |10 distinguished |
| Qualified altered-DDL cases |3 PASS within the stated diagnostics |
| Plan pairs |12, three shapes across four trigger states |
| Cost groups |32, each with the declared finite samples |

Reviewer independently recomputed all85 native,38 controlled and3 qualified
observation equalities from the JSON, all10 control inequalities, source-map
equality,3/6/23 placeholder counts, target-index observations, sample counts and
actual pragmas. This complements source review; it is not a second native run.

Native coverage includes each of21 fields separately with UPDATE OF audit,
all21 and sparse combinations, toggle shape, complete27-column state/storage
classes, and untouched related tables. It covers missing/null-ID/tombstones0/73,
empty/Unicode/NUL/lone-surrogate IDs, nullable selected fields, selected undefined,
raw0/fraction/bigint/Buffer clocks, nullish clocks, undefined ID, containers,
reachable constraints, trigger-induced uniqueness, BEFORE IGNORE/FAIL/ABORT,
BEFORE/AFTER/both audits, AFTER modification/deletion and child preservation or
cascade. Matched and missing writes still fail on query_only/readonly handles.
Supplied/closed/replaced/reopened handles retain the original behavior.

Controlled seams cover getDb/clock/getter/prepare/run/first-changes/event/second-
changes failures, exact getter order, changing getters, selected undefined,
truthiness, nonenumeration, inherited known fields, no-op order, invalid input,
toggle delegation, ignored lastInsertRowid access and exact result reference.
Positive/zero changes can differ across the two reads; event reentrancy remains
observable. These are deliberately controlled observations, not claims that a
native RunResult normally exposes changing accessors.

Transaction evidence is substantive: an actual deferred FK failure occurs only
after the callback records successful update, visible changed name and active
transaction. COMMIT then fails with FOREIGNKEY, rows roll back and no scripts
topic escapes. A caught inner rollback publishes only the successful outer sites
topic, with no outer scripts write masking leakage. Nested success, outer rollback,
earlier autocommit success and guarded reentrant/throwing listeners are covered.
Listener observations are asserted outside guarded callbacks.

## Negative controls and evidence limits

The schema-order counterexample succeeds in both versions but writes different
data. Original ordered containers produce icon_url='icon-first',code='code-second',
updated_at=17. Direct schema-order SET produces icon_url='code-second',code='17.0',
updated_at='icon-first'. That native TEXT conversion is observed, not predicted
through JavaScript String(number). The accepted candidate separately matches the
old container behavior and preserves first-invalid sentinel identity/order.

Other controls distinguish timestamp Date encoding, unselected UPDATE OF
activation, dropping selected undefined, cached getters, early prepare, false
empty-patch results, skipping the empty-patch clock, cached changes and copying
the result reference. Operation captures rethrow AssertionErrors rather than
turning assertion failures into equal error outcomes.

The result-copy control uses a new spread object, so esbuild emits its expected
equals-new-object warning. Its inequality is a simple intentional illustration.
The meaningful candidate check is the separate strict reference-equality
assertion on the helper result. Do not describe that simple control as proof of
all descriptor or getter behavior. No source was changed while the first run was
in flight, and the warning does not justify repeating an otherwise passing run.

The three changed-DDL fixtures cover missing selected icon_url (both SQL errors,
unchanged state), missing unselected icon_url (both updates succeed), and an extra
default column (retained). Error code/state equality is recorded without promising
identical quoting for damaged-schema messages. These do not establish parity for
arbitrary damaged schemas; frozen030 remains the supported physical baseline.

Normal snapshots compare complete source content. Trigger OLD/NEW audit payloads
summarize code byte length/type to avoid copying large source into every audit.
Large timing samples assert exact stored code outside each measured interval and
record its digest. This is bounded4MiB/8MiB correctness, not an unlimited-input or
all2^21-subsets claim. Native injection factories are not actual registered IPC
or actual installer acceptance; permanent callers are still required.

## Plans and bounded cost assessment

All12 captured old/candidate plan pairs retain indexed ID target lookup. Neither
side emits OpenEphemeral in these captures. Candidate constant-row scalar
subqueries add emitted coroutine/Once work:

| Shape | Native parameter count | None old/new opcodes | Both-trigger old/new opcodes | Candidate InitCoroutine / Once |
| --- | --- | --- | --- | --- |
| enabled toggle |3 |50 /94 |369 /413 |6 /3 |
| four-field sparse |6 |61 /150 |377 /466 |12 /6 |
| all21 fields |23 |122 /466 |421 /765 |46 /23 |

InitCoroutine counts emitted instructions, not independent executed queries or a
guarantee that every path runs. The plan has repeated scalar CTE references, not
an observed trigger source spool. This UPDATE result must not inherit A7d INSERT's
27-column spool conclusion or be generalized to future SQLite planners/memory.

Measurements use fresh file stores, foreign_keysON, journal_modeDELETE,
synchronous2/FULL and temp_store0. Small data covers all three shapes and
none/BEFORE/AFTER/both triggers;4MiB and8MiB cover all fields under none/both.
Each execution/complete group has one warmup and three samples; construction has
three warmups and15 samples. Reset/seed/audit clearing and stored-code checks are
outside timing. Runs are sequential, not interleaved statistical experiments.

The construction metric includes real prepare and payload processing with native
run intercepted, not mutation. The prepared metric is captured exact SQL prepared
once and native positional run, not the complete Drizzle binding wrapper. Complete
means the full injected service with fresh construction and a no-op event callback.

Small candidate construction medians are0.174–0.254ms for toggle,
0.183–0.341ms for sparse and0.582–0.887ms for all fields, versus original
0.008–0.063ms across these groups. This is real additional construction work;
do not hide it behind disk latency or claim equal performance.

Representative complete-call medians, milliseconds:

| Payload / shape / trigger | Original | Candidate |
| --- | ---: | ---: |
| Small toggle / none |8.0928 |7.1931 |
| Small toggle / both |7.7686 |9.5729 |
| Small sparse / none |7.5080 |8.9318 |
| Small sparse / both |9.1070 |9.0239 |
| Small all / none |8.0144 |9.2399 |
| Small all / BEFORE |7.8854 |10.8373 |
|4MiB all / none |20.0897 |21.4377 |
|4MiB all / both |18.9827 |20.5621 |
|8MiB all / none |30.2312 |33.3654 |
|8MiB all / both |32.1507 |31.3098 |

Lower candidate values in a few three-sample disk groups are not evidence of a
speedup. Full small medians range about7.17–9.11ms original and7.19–10.84ms
candidate. Source size affects real writes; the8MiB no-trigger group shows about
3.13ms additional complete-call median in this experiment.

Reviewer agrees with the parent's explicit acceptance of this disclosed bounded
overhead for the current user-driven save/toggle and installer update paths.
Production uses WAL and the installer owns a transaction; these DELETE-journal,
autocommit and no-op-event timings do not measure that end-to-end path, subscribers,
UI latency, peak memory, sustained throughput or concurrent-load behavior. No new
cache, input cap, alternate query or pragma change is justified by this evidence.

## Findings (not fixed) and required permanent gates

No unresolved blocker in the exact candidate/probe/evidence remains. The items
below are required subsequent work, outside this feasibility implementation:

1. Parent records accepted candidate/cost/frozen-schema boundaries in the governing
   spec and task artifacts. Product code must transfer the exact helper and only
   the proven wrapper substitutions; keep toggle and every legacy-claim statement.
2. Permanent independent old SQL/full-wrapper oracle, focused and actual-native
   suites must retain the meaningful finite witnesses. Keep result identity,
   two changes reads, no-op getDb/clock, selected-only UPDATE OF, native container
   success/order, explicit constraints, actual COMMIT/nested-topic and lifecycle
   tests. Runtime tests should assert behavior rather than source spelling;
   ignored source-provenance checks remain separate evidence.
3. Real registered SAVE/TOGGLE tests must preserve strict inputs, save JSON
   normalization, false/error/refresh order and committed refresh failure.
   Do not invent an empty SAVE route or use mock success as its acceptance.
4. Real ordinary installer tests must cover fixed content fields, sourceUrl
   absent/null/empty/truthy distinctions, replacement of resources and state,
   new/reused destination cleanup at parent/child/true COMMIT failure, selected
   source protection, nullable/shared old-file references and remote stage/refresh
   behavior where exercised. Keep creation and legacy claim routes unchanged.
   Mocked trusted sender/dialog/network are not real-window security evidence.
5. Preserve all old tests and assertions. Register the new DB/native suite and
   exact native Vitest exclusion through the existing runner. Complete both full
   type programs, lint, relevant regressions, independent full implementation
   review, serial actual-native/all/UI/build, normal commit/immediate push,
   feature CI, tested squash-tree equality and exact integration CI before final
   acceptance. No dependency/ABI changes, mouse/window manipulation, original D
   workspace edits, release/tag or phase3 archival follow from this GO.

## Verification conclusion

Lint: PASS (corrected candidate typed rules and separately full project).
TypeCheck: PASS (both complete strict programs plus exact candidate contracts).
Feasibility tests: PASS85native/38controlled/10controls/3qualifiedDDL on the first
actual Electron run, all237 handles closed and all10 proof sources unchanged.
Independent evidence comparison and cost/plan assessment: PASS with the explicit
limits above. Permanent implementation and product integration are still pending.

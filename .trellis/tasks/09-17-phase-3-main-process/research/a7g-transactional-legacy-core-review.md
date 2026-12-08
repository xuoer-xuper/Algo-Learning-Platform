# A7g exact core source/static review

2026-12-07, Asia/Shanghai. **CORE_STATIC_GO. No unresolved core-source
finding. This does not grant PRE_NATIVE_GO or product implementation GO.**
The author is still preparing probe and runner, whose causal cases, isolation,
closure, actual installer substitutions and executed-input freeze need a separate
review before the parent starts actual Electron.

Reviewed only in the managed C worktree. Core product files remain unchanged.
This review writes this report and two ignored reviewer evidence records;
it does not edit the author's candidate, oracle, probe, shared task/spec files,
product, Git state, databases, dependencies or UI. The independent check reads
the source Git blob but performs no Git mutation.

## Findings (fixed)

No candidate/core fix was necessary.

The reviewer's first narrow AST audit failed in its own printer-based comparison:
it inserted AST nodes from the original source into a candidate-source print,
which omitted SQL template contents and changed new literal quote style. This
was a checker defect before configuration/SQL checks, not a candidate compiler,
native or behavior failure. The first tool output is retained in the chat
(chunk44d1ad), with an explicit reconstruction of the diagnostic in
`core-review-static-first-diagnostic.txt`. That text is a diagnosis, not a saved
full stderr log. The corrected check compares recursive node kinds/decoded
literal values and declaration flags, while independently checking exact original
SQL template bytes. It passes without changing any candidate source.

## Source and provenance

Independent read-only `git show`/`git rev-parse` at parent-accepted baseline
`b84538507edfb830eb51d9072419ca83f65aafa5` confirms:

- Source `algo-electron/electron/db/repositories/userScript/mutations.ts` Git blob
  `0e9dcacc273d5114354e4e1ece5885fc468015ac`.
- Full source SHA256
  `2c235a65233982d43c9486f3eb27f12ddbd7d7a1367e170a35307b608eb86246` equals
  the current product and saved `original-mutations.git.txt` byte-for-byte.
- The oracle's entire function body equals the original body exactly, including
  both original SQL templates. The dependency-injected outer factory does not
  share candidate selection, helper, predicates or result handling.
- Original wrapper SHA256
  `3bb19e2c4d525286890ef04380d46a0b1a20accc23b9b278b0d7ab9b609fded6` and
  candidate wrapper SHA256
  `e400244991804b859c819b924a7e5f2134dda43eebdd9afe2e0e9b729b6a31e1`
  match the saved wrapper files and provenance JSON.
- Normalizing only the claim initializer, the sets type plus18 finite key
  literals, and the content initializer makes the candidate AST body equal the
  original. No other wrapper expression/statement changed.

The exact core source hashes also match all three first static results:

| File | SHA256 |
| --- | --- |
| `helpers.ts` | `b2490aae9a2a37a49bc4749086db4b5c9e3454d19447d6d762924e99895e395d` |
| `candidate.ts` | `8c48007ec576d8551da4f0770bc733906980c9fbb104f2c14c8f057ca6f3e945` |
| `oracle.ts` | `894cabf352ba6b52ca6023a44e288c637b3edbf5ac83ae1e063ccccccfd6ccce` |
| `type-contract.ts` | `4dd6a904b37022e7d742ecd728d3bd70391dc8e612d667f9cc6d932c107539fe` |

## Exact candidate assessment

`prepareLegacyUserScriptClaim` uses the real schema and supplied existing handle.
Public `$with/select/from/with/update/set/where/prepare` construct and prepare a
single statement before the factory returns. Its run method passes original
namespace/clock/ID to the already prepared statement and returns its native
result directly. The one-row CTE owns the three bare placeholder occurrences in
that order, despite physical schema-order target SET. The helper owns no clock,
getDb, transaction, event, connection lifecycle, catch or input normalization.

`updateClaimedUserScriptContent` constructs only selected17-possible columns plus
updated_at. It builds the CTE value selection in caller order, then original ID,
then original namespace; raw index values are assigned to a binding object even
when undefined. SET uses defined SQL scalar expressions for selected targets.
WHERE retains ID equality, active condition and original namespace equality.
No Date encoder, schema change, private API, conflict substitute, RETURNING,
new query or mode added to the A7e helper is present.

Wrapper source retains the original local guard, getDb and native transaction
construction outside catch, claim prepare before clock1, strict numeric1 gate,
all17 explicit double-read branches, noframes second-read truthiness, ignored4
unread, empty-content rollback before clock2, clock2 before content prepare,
second strict changes gate, inside-callback scripts event, and actual invocation
inside `withDataChangeTransaction` and the original catch. Both changes values
are read once; no rowid/existence read or getter cache was introduced.

These are exact source/static conclusions. No mock or source equivalence claim
substitutes for actual native transaction, trigger, binding-error or installer
evidence.

## Independently checked static scope and SQL

The author ran the pinned Node22.23.2 commands stored with actual argv in
`types-production-first.json`, `types-tests-first.json` and
`typed-lint-first.json`. Each exitCode is0, signal null and its log is empty.
Elapsed times are18,070ms/14,012ms/25,279ms respectively. This reviewer verified
their source hashes against current four core files rather than rerunning two
unchanged full type programs.

Independent TypeScript configuration parsing confirms:

| Program | Original entries | Candidate entries | Extra entries | Missing |
| --- | --- | --- | --- | --- |
| production |486|490|four core TS files|0|
| tests |355|359|four core TS files|0|

Strict remains true. All compiler options equal the original after excluding
only the location-specific configFilePath; resolved project-reference paths are
equal. Recorded actualFiles equal the independently parsed full entry lists.
The first results did not compile only an isolated narrow helper program.

ESLint's resolved configuration was inspected independently for all four files:
none is ignored, each uses the temporary complete production TS project, no
projectService overrides that project, and relevant no-explicit-any,
no-non-null-assertion, no-floating-promises, no-unnecessary-type-assertion,
unbound-method and no-console rules are enabled as errors. The configured
deferred debt stays the repository's existing policy; no new relaxation was
introduced. This is the author's scoped typed lint pass, not a new whole-project
lint claim.

An additional in-memory esbuild construction check imported the actual public
helper/Drizzle JS with better-sqlite3 replaced by a constructor that throws if
instantiated. A controlled supplied handle captured prepare text and run arrays.
No native module was loaded and no database or SQL statement was executed.
Observations saved in `core-review-static-corrected.json`:

- Claim prepare occurs eagerly and once before any run.
- Claim/single/full statement placeholder counts and captured raw argument
  positions are3/4/20, respectively; clock0 and fractional clock remain raw.
- SET target keys are exactly namespace+updated_at for claim, or selected
  content+updated_at for content; original namespace predicate is retained.
- Helpers return the original supplied RunResult object identity.
- A selected undefined value remains a present array element in the captured
  native run vector, rather than being omitted.

The corrected checker ran via pinned Node22.23.2 `--input-type=module -` with its
full actual source/argv preserved in the tool call, exit0 in2.001s. It saved the
observed generated SQL, argument arrays, config/rule scope and current hashes.
These observations prove construction/wiring only, not SQLite storage semantics,
driver container handling, constraint ordering, costs or native execution.

## Findings (not fixed) / Next gate

No unresolved core-source finding. The pending items belong to the separate
pre-native gate and have not been silently treated as passed:

- Inspect final probe/runner, controlled strictchanges/getter/error cases and
  actual-native causal controls against the adopted finite matrix.
- Independently verify the baseline and candidate real-installer bundles. The
  candidate must replace only the original function and its necessary helper
  import in memory, retain every other product byte, and actually execute those
  candidate queries under WAL and existing nested transaction/event scopes.
- Record all execution inputs, bundle/dependency/runtime freeze, fresh isolated
  paths, actual pragmas, bounded timeouts, first-error evidence and handle closure.
- Distinguish top-level callback-complete/COMMIT failure from inner-savepoint
  success followed by outer installer failure/COMMIT, with observations outside
  guarded subscriber assertions.

No native/global/UI/build run occurred here. Product remains unactivated until
the parent-run actual evidence is independently reviewed.

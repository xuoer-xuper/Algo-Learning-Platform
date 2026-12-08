# A7g independent pre-native review

2026-12-07, Asia/Shanghai. **PRE_NATIVE_GO. No substantive unresolved finding.**
This permits the parent to execute the frozen, isolated `native-first` proof;
it does not assert native equivalence, performance equivalence, permanent
implementation approval, or completion of the final repository gates.

## Findings (fixed)

None. The reviewer changed no author source, product, permanent tests, task/spec,
Git state, dependencies, databases, application windows or cursor position.
Only this report and `pre-native-static-review.json` were written in the ignored
proof directory. No original D checkout was accessed.

The author's initial static bundle diagnostic is retained in
`static-first-build.json`: its posterior regex rejected esbuild's ordinary local
`db` to `db2` rename. The corrected regex permits a numeric local suffix while
the exact source/AST and replacement-count guards remain. This was a harness
check correction, not a native or product failure.

## Executed-input and installer provenance

Independent pinned Node 22.23.2 filesystem/TypeScript-AST audit passed in 2.18s,
without importing native modules or running a bundle. Its full command is in
the reviewer tool record; observations are in `pre-native-static-review.json`.

- Freeze SHA256:
  `e67107ab072b1ae10bbdc2a607c214e53914e67ac7400c2513217f72385786ce`.
- All 418 unique frozen input hashes match current bytes, including all 284
  unique metafile inputs, baseline SQL, external driver/addon, logger, Electron
  runtime and Node/build tools. The installed driver's binding selector prefers
  the present win32-x64 prebuild, which is included in the freeze.
- Three actual bundle hashes and metafile input lists independently match:
  probe `4ba75771bd4fffd488045435828af5640b72113aed4c718ba097830a6624b657`;
  old `ea02ecbae3efa4ecda3732c3956c15a8dd89b5b6534b130f19fd5ff9896ed691`;
  candidate `dd128b22dedbb05c500cfb070fb7f7f991bca3a6892c924811bf79ace4866025`.
  Their input counts are 120/280/281 and replacement counts 0/0/1.
- Old and candidate installer metafile inputs differ only by added `helpers.ts`;
  no old input is removed. The exact target module equals the frozen Git source.
  The saved injected module equals one helper import followed by the original
  source with exactly its one reviewed wrapper replaced. Prefix/suffix and every
  other module byte remain unchanged. Injected SHA256:
  `acd28a8354b33b8b9d6c020e509b20a09ce4953a34267c14c3b9d989f698bdcc`.
- Independent AST/body checks confirm candidate factory, extracted wrapper and
  injected target bodies agree; original oracle and extracted original agree.
  Both installer bundles contain one real `persistUserScriptInstall` and one
  target function. The candidate's real `persistScriptRecord` calls that target,
  whose claim calls the candidate helper. No candidate DI service factory is
  substituted for the actual installer.
- Corrected nine JS syntax checks, JS lint and complete injected production
  strict program pass, with current source hashes matching their saved evidence.
  The already reviewed core four TS files and complete production/test strict
  and typed-lint evidence are unchanged; those programs were not repeated here.

## Finite causal coverage

Source inspection of fixture, probe, installer probe, build, runner and freeze
scripts finds the adopted necessary groups represented, with no requested
matrix expansion:

- Populated complete 27-column parent and all four child-table snapshots;
  each of 17 single fields, sparse/full updates, UPDATE OF target observation,
  ignored fields, empty/unknown/undefined rollback and real canonical UNIQUE.
- Active/NULL-ID/namespace guards; native constraints and trigger behavior;
  representative raw clocks, second-read undefined, raw containers and errors;
  readonly/query-only behavior; inherited/nonenumerable and changing getters.
- Captured eager claim prepare before clock 1, content prepare after clock 2,
  exact raw vectors, one strict changes read per statement, unchanged RunResult
  identity, early local guard and exception/catch boundaries. The ignored four
  getters throw if accessed; empty ignored-only input has no clock 2.
- Negative controls distinguish empty success, early content getters, merged
  clocks, relaxed claim/content changes, all-column SET, original namespace
  predicate omission after a claim-trigger namespace change, and successful
  but different raw-container binding order.

The top-level deferred-FK case observes callback completion with changed row
inside a live transaction, then false return, full rollback and no event. It is
separate from nested outer/savepoint cases and the actual installer outer
COMMIT case. The latter verifies both inner and outer callbacks completed,
resource/state writes were visible in the outer callback, actual foreign-key
COMMIT error surfaced, and all parent/child changes and notifications rolled
back. Resource/state failure verifies the inner callback completed first.
The caught-inner rollback case retains only the successful outer sites event.
Subscribers record observations; assertions occur outside the guarded listener.

The installer uses the real legacy decision resolver, existing synchronous test
initializer and production WAL/NORMAL connection, file writer, child repositories
and event bus. Four sourceUrl forms preserve the different undefined/truthiness
conditions. Canonical/content/resource/state/COMMIT failures run with new and
reused destinations; full rollback, new-file removal and reused-file retention
are asserted. Three bounded samples per small/large payload measure the actual
old/candidate installer bundles, with file writes and callback observations
included and initialization excluded. Direct helper samples are separately
labelled DELETE/FULL autocommit. Neither is a performance-equivalence threshold.

## Isolation, cleanup and first failures

The runner validates cwd and no-link ancestry, verifies frozen inputs, rebuilds
three byte-identical bundles, creates a fresh mkdtemp root inside the proof
directory, and launches children serially with the exact Electron executable,
RUN_AS_NODE environment and hidden window option. Each invocation and log path
is persisted before launch; result/log hashes are persisted before exit checks.
First failing child stops later children. The parent can monitor its shell
session while the runner applies the bounded child timeout.

Direct fixtures register each opened handle before schema/setup. Reopened
readonly handles are also tracked. Installer fixtures use new directories and
the real initializer, whose failure path closes its unassigned connection;
successful returned handles are tracked. Each script's outer finally block
unsubscribes and closes every tracked handle, records close errors and remaining
open count, and saves evidence even after an assertion failure. No retained
fixture rerun, deletion, user database or UI operation is in the command.
Input hashes and freeze-file hash are rechecked by the runner after execution.

## Findings (not fixed)

None within this pre-native scope. Actual native assertions and old/candidate
installer comparisons have not yet run and require independent actual-evidence
review. Permanent registered local/remote and UpdateService regressions,
selected-source/shared/unmanaged file protections, full/native/UI/build and CI
remain explicitly later gates; this bounded feasibility proof does not claim
they have been executed.

## Verification

- Lint: PASS, saved core typed and corrected JS checks, exact current inputs.
- TypeCheck: PASS, saved complete production/test programs and injected complete
  production program; no redundant compiler run by reviewer.
- Independent static freeze/bundle/source audit: PASS, 418 matching inputs.
- Tests/native: NOT RUN by reviewer. Parent is cleared to execute `native-first`.

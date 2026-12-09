# A7k user-script resource reads — independent final review

Date: 2026-12-08 (Asia/Shanghai). Reviewer: /root/a7l_design_check.
Active task: .trellis/tasks/09-17-phase-3-main-process.
Workspace: C:/Users/drxuo/.codex/worktrees/release-2-0-1/Algo-Learning-Platform.

**Decision: FINAL_GO for the independently reviewed A7k implementation.**

This allows the parent to freeze the reviewed files and proceed with its serialized
full-suite/build and delivery gates. It does not assert full-suite, build, hooks,
remote CI, squash/integration acceptance or release completion. A7l remains a
separately reviewed, unactivated candidate at this handoff.

## Findings (fixed)

No product or permanent-test defects were found; this reviewer changed no source
or test assertions.

The first reviewer ad hoc provenance audit constructed an expected wrapper without
the accepted trailing parameter comma. Its token comparison correctly failed.
The expected text was corrected to the approved multiline wrapper, without changing
product code. The failure is preserved in review-source-audit-first-diagnostic.json,
with its diagnostic excerpt captured in review-source-audit-first.log and complete
output retained in the tool transcript. The subsequent independent audit passed:
review-source-audit.json. Already passing execution gates were not repeated.

## Findings (not fixed)

None. No unresolved behavior, public-interface, module-boundary or scope issue was
identified within the accepted thirteen-column schema.

## Source and provenance review

The current task PRD/design/implementation records and all 198 check.jsonl
references were loaded without missing files. The activated resource-read spec,
A7k design and independent design review govern this check.

An independent rg inventory and byte SHA256 comparison with the saved A7j baseline
found exactly 1267 non-Trellis files: all 1262 baseline files plus five additions,
with exactly the seven approved existing-file edits and no missing or unexpected
files. Every preexisting executable test source and assertion remains unchanged.
Schema, migrations, dependencies, runtime/bridge/installer and unrelated production
files retain their baseline hashes.

The saved baseline declares A7j integration e74aa625451345813c64fda34088daf48279ab29.
Without executing Git, the reviewer recomputed the normalized original repository
blob as e6e66fac2dfe1ba9ad5dc641e11d273f52bb251d and its SHA256 as
9dbcba962aa194e6003fda6e05fa3270adbfdce1bde9420823f5ff2d53a40cbd.
Independent AST/token checks established:

- Full historical wrapper tokens are preserved in the oracle, excluding only
  export visibility and insignificant whitespace/comments.
- All four original public declarations and four copies of the two exact
  historical SQL strings remain intact; the oracle imports only a type from
  better-sqlite3, with no candidate/schema-derived expectations.
- All 32 unrelated repository statements/imports and the write-input declaration
  remain unchanged.
- The candidate retains the approved truthiness ternary before getDb and the
  original public wrapper return annotation, without mapping or a final assertion.
- Six frozen implementation/test hashes and the actual-native bundle hash match
  permanent-test-source-receipt.json.

The helper uses the actual installed builder, existing handle, bare placeholders,
the two original predicates and ordering sequences, and the schema-ordered
thirteen-field projection. Its six SQL expression overrides preserve raw
kind/encoding/BLOB/time cells, including Buffer cell references. Nullable id stays
schema-derived. There is one owner for the public unions, with original import
paths preserved through type re-exports and no dependency cycle.

## Test and integration review

The focused suite uses the real installed builder with a recording native adapter,
checks exact SQL order/bindings and raw cell identity, and distinguishes acquisition,
prepare, raw and all failure stages. Its independent old oracle and bounded causal
variants exercise dropped/reordered fields, stock decoders, filtering/order changes,
normalization and short circuits.

The native suite independently checks the accepted thirteen-column physical layout,
compares old and candidate reads with unchanged table/schema/counters, and exercises
NULL/empty IDs, tombstones, literal/sibling IDs, ordering, metadata, BLOB/time/scalar
diagnostics, native binding errors, transactions/savepoints, readonly/query_only,
closed/current/reopened handles. The added-column case explicitly demonstrates the
known SELECT-star/explicit-projection boundary.

The runtime suite uses actual repository defaults and runtime service behavior:
require execution order, binary/text base64, NULL/empty IDs, empty Buffer truthiness,
fetched_at zero, per-script error logging and stale-resource clearing while values
and siblings survive, generation/finally handling, invalid-resource suppression,
and the existing differing TEXT-require/numeric-resource failure stages.
Production runtime behavior was not edited.

The focused/native suites are registered once in verify.mjs; the exact native path
is excluded from Vitest while all previous exclusions remain. The runtime suite
uses normal discovery. All four README updates and the activated spec reflect the
implementation and its finite compatibility boundary.

## Verification

All four independent execution gates passed on their first execution, using
Node 22.23.2, PYTHONIOENCODING=utf-8 and TZ=UTC:

| Gate / receipt | Result |
| --- | --- |
| review-production-types.json | PASS — complete tsc --noEmit, 7.427 s |
| review-test-types.json | PASS — complete tsc -p tsconfig.tests.json --noEmit, 13.476 s |
| review-lint.json | PASS — full ESLint, zero warnings, 23.412 s |
| review-focused-utc.json | PASS — 20 files / 329 tests, 8.881 s |
| review-source-audit.json | PASS — independent inventory, provenance, scope and frozen-source verification |

The related run includes 37 new focused tests and 15 new runtime tests; all 15
runtime handles closed. Its command supplied 22 paths, but repositories.test.ts and
userScriptResourceCache.test.ts under tests/db are not Vitest executions; the
reported executed count is correctly 20 files, not 22.

Parent-executed evidence was inspected without rerunning native execution:
native-bundle-first.json passed; actual-native-first.json/.log passed 9 tests with
12/12 handles closed, Electron 43.4.0 / Node 24.18.1 / ABI 148, in 0.883 s.
Retained native fixture: algo-electron/tmp/user-script-resource-reads-native/run-omAWc5.
The permanent bundle SHA256 is
e5c119ff9b87b0950ce86b44becd1b890766157f562424533783733ffe07bf9e.

The parent's first documentation check ran before the newly linked focused/runtime
test files existed and failed for those two missing paths. The original receipt,
log and parent-docs-first-diagnostic.json are retained. No product/test fix was
needed; parent-docs-final.json passed after the files were created. This diagnostic
and the reviewer audit-expectation error are not product/test execution failures.

## Frozen handoff and limits

All review evidence above is under
algo-electron/tmp/a7k-user-script-resource-reads-2026-12-08/.

review-source-snapshot.json contains exactly the seven modified plus five new
repo-relative paths, in the required {"files": {"path": "sha256"}} structure.

- Snapshot SHA256: f2fc22401fc7bf6aae0dd294836116eebac26fcc9e917981e626034b70b88eb2
- Independent audit SHA256: a4cf9a9845dea4eb11f9c9f3d7102b1c44428f44ddff78b07bb4296bf2bcd848

The compatibility claim is the accepted thirteen-column physical schema, not
arbitrary externally extended/reordered/damaged DDL. Malformed same-layout cells
are diagnostic probes, not a widened public contract.

No Git command, dependency operation, actual native/full/UI/build execution,
protected D-workspace access, or recursive delegation was performed by this
reviewer. Parent-owned full gates and exact remote acceptance remain required;
the parent must compare source hashes before and after them. There is no live
reviewer test process at handoff.

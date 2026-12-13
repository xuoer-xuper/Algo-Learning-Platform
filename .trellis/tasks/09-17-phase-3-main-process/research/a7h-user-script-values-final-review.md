# A7h User-Script Value Reads: Independent Final Review

2026-12-08, Asia/Shanghai. **FINAL_GO for the complete source slice.** The parent
must still complete the frozen-source all/build, normal hooks, feature CI,
tested squash tree and exact integration CI gates. This review does not mark
the parent Phase 3 task complete.

## Findings (fixed)

- File: `algo-electron/tests/db/user-script-value-reads-native.test.ts`.
  The first complete test type program rejected the dynamic assignment to
  `statement[method]` with TS2322. The `get` and `all` return types differ, so
  assigning their union to a union-indexed property required an impossible
  intersection. A local generic `observeExecute<T>` now retains each method's
  signature and assigns `get` and `all` separately. The trace, binding capture,
  injected failure and Reflect.apply body remain unchanged. No product code or
  existing assertion changed. This is a test instrumentation refactor, not a
  claim that emitted JavaScript is identical.
- The first type failure, the complete pre-fix native source and its hash are
  retained in `review-test-types-first.log`,
  `review-native-before-type-fix.ts.txt` and
  `review-native-type-fix-before.json`. The corrected source was formatted,
  both complete type programs and full lint passed, and the parent rebuilt and
  reran the actual native suite against it successfully.

## Findings (not fixed)

No unresolved implementation, test, type or lint finding remains. The setter's
pre-existing nullable-ID debt is outside this approved read slice and unchanged.
Compatibility remains limited to the frozen six-column schema; tests explicitly
show the original SELECT-star/rest spread forwarding an externally added column
while the candidate projection does not. Diagnostic storage or invalid runtime
arguments do not widen the public string/number contract.

## Scope and source verification

The fallback context loader read the 186 check-manifest entries plus the
PRD/design/implementation artifacts, 189 unique files. The project is a single
package; backend, shared and project contracts govern this slice. The review
covered all twelve changed/new package files: the explicit-handle helper,
minimal repository change, independent oracle, focused/native/runtime tests,
four README files, test runner and exact Vitest exclusion.

The saved original repository reproduces Git blob
`a2d6165da738c057516b3bd5b1c0999a07266504`. Independent source comparison confirms
the setter and every declaration from delete onward remain byte-identical
after newline normalization, including normalizeValue and its JSON.parse call.
The complete module diff contains only the helper import, schema-derived row
alias and two query initializers. The core AST audit additionally accounts for
all thirty unchanged top-level statements. Independent oracle inspection finds
only a better-sqlite3 type import and four exact SQL copies: raw and wrapper
versions of each original statement. It neither imports candidate schema/helper
nor sanitizes the historical result.

All 1,247 baseline package/source files were read and checked against their
saved hashes. Exactly the seven permitted existing files changed; all existing
tests, schema, client, runtime/bridge products and other repositories remain
unchanged. The five new files complete the twelve-file snapshot.

## Query and consumer assessment

- The schema and baseline DDL retain id, script_id, value_key, value_json,
  created_at and updated_at in that order. A table-level TEXT primary key
  permits NULL id. The row derives from the actual schema and overrides only
  the two timestamp types. Raw SQL projection preserves native scalars rather
  than decoding timestamp_ms to Date.
- Get retains two raw bindings, both equality predicates and no LIMIT. List
  retains one binding and value_key ASC. The installed public prepared SELECT
  path calls the supplied handle, uses raw rows internally and maps the selected
  fields. No new connection, parent filter, ID filter, clock, validation,
  notification, transaction or cached handle is introduced.
- Missing get returns null before parsing. The original mapper removes
  value_json, spreads the other fields, then appends parsed value. The tests
  verify output keys/order, complete rows, parser ordering, error identity and
  absence of later work after failures.
- The only product list consumer, UserScriptRuntime.refresh, reads value_key
  and value. The actual runtime tests use its default repository dependencies
  and prove NULL/empty child identities hydrate correctly, malformed JSON in
  one script follows its existing log/empty Map branch, siblings still refresh,
  and generation/finally behavior survives a service error. Callback assertions
  are made outside the callbacks.
- Finite causal controls demonstrate Date decoding, nullable-ID/parent filters,
  swallowed or early parse failures and missing ordering would be observable.
  reverse_unordered_selects supplies a genuine ordering counterexample rather
  than relying on the ordinary covering index to be unordered.

## Verification

All evidence below is under ignored
`algo-electron/tmp/a7h-user-script-values-2026-12-08/`.

| Check | Actual result |
| --- | --- |
| Complete production types, first / after local fix | PASS, 6.385 / 6.516 seconds |
| Complete test types, first | FAIL, one new-test TS2322, original log retained |
| Complete test types, corrected source | PASS, 10.760 seconds |
| Full project lint, first / corrected source | PASS, 19.375 / 18.989 seconds |
| Related UTC Vitest | PASS, twelve files / 160 tests, 5.332 seconds |
| Actual service supplement in UTC | PASS, one file / six tests, 2.220 seconds |
| Parent actual native, initial source | PASS, ten tests / thirteen handles closed |
| Parent actual native, final corrected source | PASS, ten tests / thirteen handles closed, 0.990 seconds |

The related UTC invocation included a nonexistent
`user-script-list-service.test.ts` filter; Vitest actually ran twelve files,
which is the count reported above. The intended real `userScriptService.test.ts`
was subsequently run explicitly and passed six tests. Combined unique coverage
is thirteen files / 166 tests, not a claimed single 166-test invocation. The
local native-only type fix did not modify any of those Vitest inputs.

The parent's final native bundle is `permanent-native-typefix.mjs`, its command
record is `actual-native-typefix.json`, and fixture directory is
`tmp/user-script-value-reads-native/run-yLJtMC`. It ran Electron 43.4.0, embedded
Node 24.18.1, ABI 148, with 10/10 tests, zero skips/failures, and 13/13 connections
closed. The earlier relative-executable WinError2 occurred before native test
execution; both the launch diagnostic and first successful evidence remain.
The reviewer inspected these artifacts and did not run another actual native,
UI or full suite.

The final twelve-file SHA256 map is `review-source-snapshot.json`. Additional
independent records are `review-context-read.json`,
`review-independent-source-audit.json`, `review-wrapper-diff.txt` and
`review-oracle-provenance.json`. No Git command, user profile, original D
workspace write, dependency installation or rebuild was performed by this
reviewer. Parent preservation checks and remaining local/remote gates retain
their own evidence and responsibility.

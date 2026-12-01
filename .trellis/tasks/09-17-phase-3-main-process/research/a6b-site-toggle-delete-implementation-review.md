# A6b Site Toggle/Delete Independent Implementation Review

2026-12-01. Managed C worktree, branch codex/drizzle-site-toggle-delete, base
fc34a528c24798567a51369fd631c1f1af12975c. Reviewer owns only this report. Current
C PRD/design/implement/check context and project/drizzle-site-toggle-delete.md
govern; stale injected D-era context does not authorize other work.

## Result: No Blocking Implementation Finding

The frozen production helpers/service substitutions match the exact approved
candidate. Independent complete production/test type programs, full lint and
UTC-focused regressions pass. Parent's first actual dedicated native run passes
15/15 with the same frozen sources/bundle. No remaining product defect, missing
required local test or spec mismatch was found in this bounded review.

Recommend proceeding to parent-owned serial DB/full/UI/build and normal hosted
acceptance gates. This is not a claim those subsequent gates, integration or
release have completed. A6b does not complete all site queries or phase3.

## Findings (Fixed)

- No product/test correction by this reviewer. Existing concurrent ownership
  was respected; only this report is written.
- Reviewed the core worker's pre-freeze test tightenings: explicit undefined is
  no longer replaced by the invocation helper's default; reentrant observations
  are captured and asserted outside guarded listeners. Neither changed the
  product or original oracle. The governing spec now records both safeguards.
- Reviewed native worker's retained test-authoring TS2322 at the unsafe negative
  control. Only that control changed to strict-valid new Date(1.25) versus raw
  1.25; it detects lost fractional milliseconds without a cast, compiler
  relaxation, product change or native retry. The first failed type log remains.

## Findings (Not Fixed)

- None requiring a code correction within the accepted scope.
- Parent serial DB/full/UI/build, ordinary hooks and required hosted feature/
  integration CI remain pending at this review checkpoint. Do not substitute
  focused results or compiler success for those gates.
- Frozen030 damaged-DDL scope remains explicit. Only missing is_builtin has
  different qualified native message text; the new native test asserts and
  prints both exact strings before qualifying the comparison. Ordinary errors
  remain exact, and startup/schema/recovery checks are unchanged.
- Synthetic credentials prove SQL constraints/cascade and rollback, not vault
  encryption/decryption or real-OJ login. IPC uses the existing payload-parser
  double, not real sender/transport authorization. Those established manual/
  real-environment gaps are not silently reported as passed.

## Production And Provenance Review

- electron/db/repositories/site/toggle-delete.ts:6 and :23 retain the approved
  public update/delete builders and explicit caller-owned handle. UPDATE uses
  SQL-wrapped enabled/updated_at placeholders and returns its original native
  RunResult; DELETE binds only ID and retains literal SQL is_builtin=0.
- electron/db/repositories/site/crud.ts:103 and :111 retain getDb, the toggle-only
  clock, both independent changes reads and the conditional sites event between
  them. Only the import and two expressions differ from the original file.
  No validation, truthiness relocation, Date encoding, early return, cache,
  compensation, prelookup, transaction or extra lifecycle effect is introduced.
- Permanently frozen tests/db/site-toggle-delete-oracle.ts has no production
  value import. All three declarations match the independent feasibility oracle;
  its complete original service bodies match Git fc34a52. Production helpers and
  service bodies match the approved compiled candidate. The parent AST/scanner
  verifier checks tokens/literals/operators independently of printer line wraps;
  this is review evidence, not a source-text unit test.
- A6a detail, list/create/update/seed/import code, mapper/types, credential/cookie
  policy, shared/IPC/preload/UI, migration/schema/history/recovery and version
  remain unchanged. Stored SQL zero remains delete authorization, rather than a
  DTO boolean that also represents malformed nonzero stored flags.

The exact original854 verifier passes: only crud.ts, tests/verify.mjs and
vitest.config.ts have approved exact changes; all other original files are
byte-identical. Registration adds one focused DB file, one dedicated native call
and its one Vitest exclusion. Existing suite order and all old tests remain.
No SQL-budget exception, additional runner or protected observer allowance.
The prior70 protection verifier passes65 exact plus5 historically authorized
files, with A6b adding only its native-exclusion overlay. Final859 source/config/
test hashes all match tmp/drizzle-a6b-final-gate-source.json after reviewer gates.

## Behavioral Test Review

The new focused93 cases execute actual production helpers/services against an
independent original. They check raw binding identity/order, both SET targets,
native result identity/descriptors, complete rows/schema/counters/storage,
same-value and diagnostic equality, malformed JSON, builtin restrictions,
triggers, query_only, transaction rollback/COMMIT, two changes getters and
sentinel error positions, provider replacement and listener effects. Getters and
injected failures are controlled seams, not invented native RunResult behavior.
No assertion is silently swallowed by the guarded reentrant subscriber.

The dedicated15 node:test groups execute production singleton services and raw
helpers under real Electron. Their fresh initDbAtPath template is checkpointed,
closed and exclusively copied into guarded contained files, keeping both oracle
and production migration ledgers equal. No original or user database is used.
The suite closes all handles and retains fixtures without recursive cleanup.

Native coverage additionally exercises safe-integer result descriptors, actual
readonly files including missing IDs, matched empty/literal/whitespace/NUL/
composed/decomposed/astral/surrogate IDs, malformed binding containers and int64
limits, native credential cascade, each trigger mode, explicit alternate handles
and close/replacement/reopen. For both deferred-FK failures it asserts the write
returned true inside a live transaction, COMMIT then throws FOREIGNKEY, rows and
credentials are restored, and no data topic escapes. Four native unsafe controls
reject Date encoding, reordered values, NULL shortcuts and DTO-false deletion;
the focused suite separately pins extra builtin binding and omitted SET, while
stateful result observations detect cached changes.

The new57 IPC cases use the unchanged real payload parser/schema through the
existing trustedSenderDouble. They preserve raw accepted IDs, strict boolean/
object/bounded-string inputs, exact arguments and boolean results. False/throw
never refreshes scripts; true refreshes after service return. No extra repo call,
problem notification, IPC-generated data topic or sites:update API is added.
Malformed undefined-enabled payloads bypass the convenience helper and are
tested directly, so its ordinary false default does not mask this diagnostic.
Thrown identity is expressly local-harness evidence, not Electron serialization.

README coverage entries and the seven-section governing spec match this scope.
Original A6a and credential/security tests remain intact for parent global gates.

## Verification

All reviewer commands use installed Node22.23.2. No reviewer actual-native
launch, global suite/build, dependency install/rebuild, Git mutation, cleanup or
D-drive access. Completed reviewer commands and retained .log/.exit stems under
algo-electron/tmp/:

- Complete production TypeScript: PASS, drizzle-a6b-impl-review-typecheck-final.
- Complete tests TypeScript: PASS, drizzle-a6b-impl-review-typecheck-tests-final.
- Full ESLint with zero warnings: PASS, drizzle-a6b-impl-review-lint-final.
- UTC focused regressions: PASS9 files/289 tests,
  drizzle-a6b-impl-review-focused-utc. Counts: writes93, new IPC57, old A6a reads57,
  callers17/IPC34, dataEvents11, dataChangeNotifications11, schema6, preload3.
- Contract/provenance: PASS, drizzle-a6b-impl-review-contract-final.
- Original854, prior70 and final859 snapshot verification: PASS after the gates.

Exact compiler/lint/focused commands:

```text
node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json
node node_modules/typescript/bin/tsc --noEmit -p tsconfig.tests.json
node node_modules/eslint/bin/eslint.js . --report-unused-disable-directives --max-warnings 0
TZ=UTC node node_modules/vitest/vitest.mjs run tests/db/site-toggle-delete-writes.test.ts tests/db/site-detail-reads.test.ts tests/db/site-detail-callers.test.ts tests/db/dataChangeNotifications.test.ts tests/shared/dataEvents.test.ts tests/ipc/sites-toggle-delete-ipc.test.ts tests/ipc/sites-detail-ipc.test.ts tests/ipc/schemaEnforcement.test.ts tests/ipc/preloadSurface.test.ts
```

Reviewer initially passed an extra "node" argument to the existing unique-log
runner while invoking the provenance script. This failed MODULE_NOT_FOUND before
the verifier ran. drizzle-a6b-impl-review-contract.log/.exit1 is retained; the
separate corrected and final invocations pass. This was a command construction
error, not a product/compiler/test failure or rewritten evidence.

Parent actual dedicated native evidence was independently read:
tmp/drizzle-a6b-native-first.log/.exit/.hashes.json, first run PASS15/15, no skips,
cancellations, repairs or retries. Runtime Electron43.4.0/Node24.18.1/ABI148/
SQLite3.53.4 uses the installed better-sqlite3 13.0.3. Retained synthetic fixture:
tmp/site-toggle-delete-native/case-0eb5ui. Parent/worker bundle hashes match and
executable/bundle hashes are identical before/after. Reviewed SHA256 anchors:

```text
native suite  9edfd1a9b8924ce23a72b0f49570bf8498b33321e27dba19178f0ab875010381
IPC suite     3817c847010019d8d068a1176cc1050007b9e45617a8bf36b3b5d21774ebefd9
native bundle 3842116f851219c1c94a7ec3559c6b44e3baaf0080e8cad96f02be402314ca30
Electron exe  bab31519ee1bc5b490caf7844e2b1dbcd4f7bb49a13039103952ab381c02ade4
```

Original feasibility137 native/21 controlled/7 controls/3 qualified records stay
frozen and separate from the new permanent15 groups. The retained native-worker
TS2322 test-authoring failure is documented in its handoff and was resolved before
the first actual dedicated run. No failed native evidence is relabeled as pass.

Parent may now execute the remaining serialized acceptance gates without source
changes. Any later source edit requires renewed relevant verification and freeze.

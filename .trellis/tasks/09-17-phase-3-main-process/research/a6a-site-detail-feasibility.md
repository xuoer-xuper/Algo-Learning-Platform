# A6a Site Detail Isolated Feasibility

2026-11-29. Based on integration cc5bb64 and the parent-authorized exact
`a6a-site-detail-candidate.md`. **Production NOT GO.** This report records an
isolated prototype, full strict compiler checks and parent-executed frozen native
proof. It is not a production implementation, permanent regression gate or release
decision. Independent design review and parent acceptance still govern GO.

## Ownership And Current Evidence

Only new files under ignored `algo-electron/tmp/a6a-site-detail-feasibility/` and
this report were written. No production, test, runner, schema, mapper, shared
type, history, recovery, Git state, original D worktree or protected fixture was
changed. Compiler/bundler commands used Node 22.23.2 from the specified Volta
path. The package remains pnpm 12.8.1; no install or ABI rebuild was performed.

Worker-executed evidence:

- Full production TypeScript program plus exact candidate/type assertions:
  `tsc --noEmit -p tmp/a6a-site-detail-feasibility/tsconfig.production.json` passed.
- Full test TypeScript program plus the same candidate/type assertions:
  `tsc --noEmit -p tmp/a6a-site-detail-feasibility/tsconfig.tests.json` passed.
- esbuild bundled the probe and exact candidate with native better-sqlite3 and
  electron external; exit 0. No native runtime has been executed by this worker.
- The eight source/config/bundle/metafile hashes are recorded in
  `tmp/a6a-site-detail-feasibility/frozen-hashes.json` before parent execution.

Parent executed both frozen probes with the actual installed runtime; the worker
read the resulting evidence. Results and qualifications are recorded below.
Independent design review remains separate. Neither compiler nor probe success
constitutes permanent security-call-site or full implementation acceptance.

## Exact Candidate

`candidate.ts` derives `SiteDetailDatabaseRow` from
`typeof siteConfigs.$inferSelect`, overriding only three timestamp types. ID
remains `string | null`. Its public helper takes the caller-owned native handle
and a string ID, selects `getTableColumns(siteConfigs)` with raw created_at,
updated_at and deleted_at projections, retains stored id, applies
`eq(siteConfigs.id, sql.placeholder('id'))`, prepares once and calls `.get({ id })`.
There are no default parameters, extra bindings, transforms, filters or caches.

The service prototype injects the lifecycle getter only as a probe seam. Its body
acquires once, calls the helper, returns null for no row, then captures storedId.
Only `storedId === null` throws
`new Error('Site detail equality query returned a null id')`; otherwise it calls
the unchanged production `rowToSite({ ...row, id: storedId })`. No assertion,
string/falsy filter, nullable-column SQL generic or JS input substitution is used.

`type-contract.ts` asserts nullable schema/helper ID, all sixteen field names,
raw timestamp types, optional row result and unchanged string-ID public result/
input. Both temporary configs extend the complete existing programs with their
original reference and root lists. No reduced single-file compiler surrogate or
weakened strictness was used.

## Oracle And Probe

`oracle.mjs` independently freezes the original one-bind SELECT and thirteen-key
mapper including JSON parsing/filtering and strict boolean logic. It imports no
production query, mapper or schema. The candidate alone imports the unchanged
production mapper. `probe.mjs` uses frozen030 SQL for fresh synthetic fixtures;
no existing DB or application lifecycle module is imported.

Each differential operation compares raw16 or DTO13 values and exact key order,
success/error and class/code/message, prepare/get/provider/JSON evaluation order,
one actual native argument with raw input identity, and JSON.parse inputs. It
checks all-table data, schema, synthetic legacy/Drizzle ledgers, counters and
selected PRAGMAs before/after. During the operation, clock/events and connection
lifecycle/PRAGMA/mutation APIs are rejected; SELECT preparation is observed, not
replaced. The native driver's raw-array mode is explicitly accounted for.

Loop-based matrix includes:

- Empty/missing/repeated-NULL, empty/whitespace/case/SQL-looking/Unicode/NUL/lone-
  surrogate IDs; real stored representation and tombstoned rows; explicit
  undefined/null/numeric/BigInt/Buffer/array/object/other malformed arguments.
- All three raw timestamps individually across zero, negative, fractions, unsafe
  and beyond-Date values, REAL extremes, TEXT/BLOB and 64-bit integer storage;
  defaultSafeIntegers rows; strict numeric flags including 1n behavior.
- Required and each optional JSON field with mixed/blank/duplicate arrays,
  scalar/object/null JSON, empty/malformed text, BLOB and numeric storage. The
  six-field evaluation order and distinct multiple-invalid prefixes are asserted
  explicitly rather than treating every SyntaxError as interchangeable.
- Own undefined optional keys versus empty strings/arrays; open policy/adapter
  strings; native nonstring diagnostic name/home-url values.
- Separate same-sentinel error identity at provider/prepare/get/JSON stages;
  query_only, owned readonly file, closed/reopened handles and caller transaction/
  nested rollback visibility. Files remain under a fresh run directory, retained.
- Missing table errors and three explicit altered-DDL qualifications: old SELECT
  star can still map after a discarded timestamp column is removed, but the new
  explicit projection fails preparing. These are not supported frozen030 parity.
- A controlled raw NULL-result seam pins the new invariant text/order before
  JSON parsing. It is separately labelled impossible native-query data, not old
  reachable-result equivalence.
- Negative controls individually enable each unsafe Date decoder, emulate the
  installed Number(value)===1 boolean decoder on 1n, substitute the original JS
  surrogate input, and add a second bound ID projection. Native execution must
  distinguish each before the feasibility probe can pass.

This probe does not convert or certify the two list queries, six write prepare
sites, import/update orchestration, shared types, IPC or credential consumers.
Those existing paths remain unchanged and require permanent regression coverage
after separately approved production implementation.

## Frozen Execution Handoff

Package working directory:

```text
C:/Users/drxuo/.codex/worktrees/release-2-0-1/Algo-Learning-Platform/algo-electron
```

Parent-only native command (restore the caller's environment afterward):

```powershell
$env:ELECTRON_RUN_AS_NODE = '1'
& .\node_modules\electron\dist\electron.exe tmp/a6a-site-detail-feasibility/probe.bundle.mjs
```

The probe verifies actual Electron, package cwd and contained real artifact root,
creates only a fresh `run-*` beneath that root, closes owned handles and retains
the fixture plus `run-*/evidence.json` on success or failure. It never deletes a
fixture. Stdout summarizes runtime, counts, report path and any failure; nonzero
exit denotes failure. It does not visit retained A5f/recovery directories.

Initial frozen SHA256:

```text
candidate.ts
BAAB8231FCD5A5477AD8335F8F08F8E636631AF9D04791D298BC0EB2B4B42BE0
oracle.mjs
8AA2A5C6D974404328E37738F3BB8A2298939432383EC071FED277C0488B7B19
probe.mjs
4E19C780C7BEA966DBFB5D399FFC8E251B7155C4572FD75D4AD1968BC38B4360
probe.bundle.mjs
94378D376BEFA1C0D10EE512D164F70BCCFB594CA6937A59A4FAFD28AE790840
```

Logs: `typecheck-production.log/.exit`, `typecheck-tests.log/.exit`, and
`bundle.log/.exit`. All are under the same ignored artifact directory.

## Actual-Native Results

Parent's first execution passed, exit 0, without a candidate/probe correction:

- Electron 43.4.0, embedded Node 24.18.1, native module ABI 148,
  better-sqlite3 13.0.3, SQLite 3.53.4. Compiler Node 22.23.2 is not the runtime
  being claimed for the native proof.
- **424 paired differential operations, eight controls and three qualified
  altered-DDL cases** passed. Controls and excluded-DDL differences are not added
  to the differential-operation count or described as all-equivalent outcomes.
- Evidence: `tmp/a6a-site-detail-feasibility/run-dsxSZW/evidence.json`.
  Parent wrapper: `tmp/drizzle-a6a-feasibility-native.log`, `.exit`, `.hashes.json`.
  Parent reports native executable/bundle hashes stable before/after and all 848
  protected product/config/test hashes unchanged. Worker independently reread
  its eight frozen artifact hashes: zero mismatches.

Observed query is an explicit sixteen-column SELECT in physical order, followed
by `from "site_configs" where "site_configs"."id" = ?`. Native trace verifies
exactly one argument, including explicit undefined and the original container
reference. Undefined executes normally as the old driver does; it is not masked
by a default. A one-element array retains native handling; an empty array and a
named object fail with the original too-few-values RangeError. No normalization
or extra binding was needed.

All raw/DTO values, own-key order, JSON input evaluation sequences, errors and
read-effect snapshots passed. The safe-integer flag case returns false for both
strict numeric booleans. Each individually enabled Date decoder throws on a
BigInt timestamp before mapping, whereas the correct old/candidate read succeeds;
this proves even discarded timestamps require all three raw projections. The
unsafe installed-style Number(value)===1 decoder returns true for both 1n flags,
and the unsafe extra projection has two native arguments instead of one. Native
lone-surrogate round trips differ from the original JS input; preserving stored
ID passes and input substitution is distinguished.

The controlled NULL-result seam throws exactly the proposed invariant before
JSON.parse. This remains a new, explicitly isolated impossible-result diagnostic,
not a claim that supported SQL can return NULL for `id = ?`.

All three removed timestamp-column fixtures retain the disclosed difference:
old SELECT-star plus DTO mapper succeeds, while explicit selection fails during
prepare with SQLITE_ERROR. Frozen030 is the supported equivalence boundary.

### Bounded Supplemental Proof

At parent's request, NEW `supplement.mjs`, bundle/metafile/log/hash files were
added without changing any initially frozen file or first-run evidence. This
small proof imports the same exact candidate and independent oracle, and creates
only fresh contained synthetic fixtures. Parent executed it; exit 0, **14 paired
differential operations plus one current-provider-handle replacement control**
passed (15 recorded cases).

- Positive/negative signed-64 bounds retain normal execution; positive/negative
  overflow retains the same native RangeError/message after prepare/get.
- ArrayBuffer retains the same native TypeError/message at get. A stored negative
  signed-64 ID remains findable with its raw native bound value.
- Renaming predicate `id` causes both original and candidate to fail at prepare
  with SqliteError/SQLITE_ERROR. Original message is `no such column: id`; the
  candidate's quoted-identifier diagnostic differs. The supplemental assertion
  deliberately compares class/code/stage, retaining both exact messages in
  evidence; it does not claim damaged-DDL wording equivalence.
- Closing the old provider handle and replacing it returns the new row through
  the unchanged getter seam; four calls (candidate/original before/after) acquire
  four times. No adapter from the old handle is retained.

Supplement evidence:
`tmp/a6a-site-detail-feasibility/supplement-run-J1bRKH/evidence.json`.
Parent logs: `tmp/drizzle-a6a-feasibility-supplement.log`, `.exit`, `.hashes.json`.
Parent reports stable native/bundle hashes and unchanged 848 protected files.
Frozen supplement source SHA256:
`AF53F3117F2D92163E1FD45BE19AFFF3BB4BCE17AB371212A7A701B363CAE44C`.
Bundle SHA256:
`E11E37E9DDAE0407EC589E7E293022396290D9D0FEBF0F165BCECA6068A822C8`.
The full three-file list is `supplement-frozen-hashes.json`. Parent used the same
command with `supplement.bundle.mjs`; no worker-native execution occurred.

## Remaining Gates

Both native probes and artifacts are now frozen. Parent obtains independent
review before deciding production GO; no implementation authorization or blanket
compatibility claim is inferred from this research proof.
If implementation is later approved, parent prefers a separate permanent native
site-detail suite while preserving all existing repository native cases exactly.
Independent original-oracle tests, update/import/IPC/security caller tests, both
strict programs/lint/review and serial native/full/build/CI gates remain required.

# A6a Site Detail Candidate Independent Design Review

2026-11-29. Branch codex/drizzle-site-detail, parent-specified base cc5bb64,
managed C worktree. Reviewer owns only this report. No production/test/config,
Git, native/SQLite/test execution, cleanup or preserved evidence/D-drive access.

## Status: Bounded Implementation GO Recommended

No blocking design finding remains for the exact proposal in
a6a-site-detail-candidate.md. The compiled candidate, independent oracle, frozen
probe and separate supplement have been reviewed against parent-run actual
Electron/better-sqlite3 evidence. Recommend GO only for the bounded detail
implementation and permanent tests described here, after parent persists the
accepted scope. This supersedes the earlier detail feasibility NOT GO, not the
deferred list/write/security decisions or any final acceptance gate.

## Findings

- No production correction is required by this feasibility review; reviewer
  changes only this report. The candidate does not invent a non-null schema or
  replace native stored identity with the JavaScript input.
- The first probe omitted missing-predicate-column, signed64 overflow and
  ArrayBuffer inputs. The separately frozen supplement now covers them without
  altering or rerunning the first successful proof. Missing-ID diagnostics have
  the same native class/code/prepare stage but different quoted wording; that
  explicit damaged-DDL qualification is not general error-message relaxation.
- Removing any of the three discarded timestamps lets old SELECT-star/mapper
  succeed while the explicit projection fails during prepare. This is an
  accepted frozen030 boundary, not a repaired equivalence or supported DDL.
- Permanent caller/import/IPC/security tests and all production quality gates
  remain outstanding. Feasibility success does not imply they have passed.

## Exact Boundary Reviewed

- Convert only getSiteById's native SELECT/assertion through a new internal
  caller-owned-handle helper. Derive all sixteen fields from siteConfigs,
  retaining nullable id; override all three timestamps with raw scalars.
- One prepare and one native get argument through public eq/placeholder APIs.
  Preserve an explicitly present undefined placeholder property, native
  argument-container behavior, preparation order and thrown errors.
- Missing row returns null. For a present row capture const storedId = row.id;
  only storedId === null throws the agreed
  Error('Site detail equality query returned a null id'). Call unchanged
  rowToSite({ ...row, id: storedId }) after TypeScript control-flow narrowing.
- No sql<string> nullable-column assertion, non-null assertion, JS input-ID
  replacement, additional SQL parameter, filter/validation/coercion, catch,
  cache, connection lifecycle or new public contract.
- Both lists, site/types.ts, all shared/input types, writes/seeds/import logic,
  credential/cookie/script/parser/UI policy and existing safety tests stay exact.

The equality proof excludes a returned SQL NULL but does not impose a typeof or
truthiness policy. Empty strings and native diagnostic scalar representations
must survive. The null-result error is an explicit new invariant for an
unreachable native result on frozen030, not a claim of old behavior for fake rows.

## Required Probe Review

The independent oracle must freeze original SELECT-star and original mapper;
expected outputs must not call the production/candidate mapper. The candidate
may call unchanged rowToSite because that is the proposed production path.
Both full strict type programs must include the exact temporary candidate,
retaining nullable helper inference and unchanged public SiteConfigData|null.

Review actual native parameter vectors, not merely generated placeholders:
exactly one original value/reference, including explicit undefined, arrays,
objects and Buffers. No comparator default argument may erase undefined.
Paired calls must compare value versus error branch, raw16 keys/order/values,
DTO13 own keys/order/undefined values, native error class/code/stage and mapper
JSON error order. Same sentinel identity needs separate injected fault checks;
independently created native exceptions need not be the same object.

Coverage must discriminate all-three Date decoding, strict1 versus truthiness/
Number/boolean decoding, stored Unicode identity versus JS input substitution,
and an extra projected bind. The impossible NULL result is a separate controlled
seam, not counted as a reachable native parity case. Malformed multi-field JSON
must prove evaluation order, not merely that both sides throw some SyntaxError.

Current-handle/lifecycle, transaction visibility/rollback, readonly/query_only,
no writes/events/clocks/PRAGMA effects, closed/reopened connection and missing
table/column stage checks remain required. Explicit16 versus SELECT-star parity
is limited to frozen030; projection-only removed columns are disclosed known
diagnostic differences, not silently repaired schema or supported user data.

## Security And Later Acceptance

The unchanged stored isBuiltin recheck in confirmImportSites remains necessary
even though preview checked it. updateSite's separate detail call/clock/merge/
write/event order and sites:update's absence stay frozen. Do not turn a malformed
detail into missing/null and permit a write/import path to proceed differently.

No nullable-list policy follows from detail equality. In particular never map a
NULL site ID to undefined for CredentialVault.list: undefined intentionally
selects all credentials, unlike its validated provided-ID path. Public inputs,
HTTPS/domain/login checks, navigation generations and main-only secrets remain
outside this change.

Native feasibility success can support implementation design approval only.
Permanent independent oracle, caller/update/import/IPC/security coverage,
unchanged original native site assertions, both full types/lint, final independent
review and parent serial native/full/build/hooks/CI remain subsequent gates.

## Verification

Static proposal/source review plus inspection of worker-owned type artifacts and
parent-run native evidence. Reviewer does not execute native, SQLite, tests or
full quality commands in this report-only assignment.

- Lint: not run for this isolated prototype; required after implementation.
- TypeCheck: both complete strict programs pass in inspected worker logs.
- Tests: first parent-run native probe passes424 paired operations,8 controls
  and3 qualified altered-DDL observations; separate first-run supplement passes
 14 paired operations and1 current-provider control. These are proof operation
  counts, not permanent test-suite counts. Final tests remain pending.

### Typed Prototype Checkpoint

Inspected tmp/a6a-site-detail-feasibility/candidate.ts, type-contract.ts,
oracle.mjs and both temporary extended TypeScript configs. Candidate exactly
uses the agreed raw16/one-placeholder/helper/service boundary, calls unchanged
rowToSite, and introduces no assertion or narrowing SQL generic. Its injected
getDb provider is a temporary feasibility seam, not a new production interface.

Type assertions retain schema/helper id:string|null, all schema keys and three
raw timestamp types, optional helper result, public SiteConfigData|null and
string input/result ID. Both configs retain the original complete production
or test include roots and references while adding the exact candidate/contracts;
they do not disable strict checks. Worker production/tests exit files both show0
with empty diagnostic logs. This is inspected worker evidence, not reviewer-run
compilation or runtime acceptance.

The independent oracle has no production import and preserves original
SELECT-star, thirteen output keys, optional truthiness/nullish handling and
strict numeric flags. Installed Drizzle source separately shows placeholders
bypass column encoding and are spread into native get; installed better-sqlite3
source binds explicitly provided undefined as SQL NULL. These source facts do
not replace required actual parameter/reference and result/error evidence.

Parent's pending project/drizzle-site-detail.md agrees with the precise proposal.
A separate registered site-detail-native.test.ts is acceptable and preferable
to editing the large old repositories suite, provided DB/all retain that whole
suite and its original builtin/forged-import cases. No old assertion exception
or new general runner is necessary.

### Actual-Native Evidence Reviewed

The original evidence is
tmp/a6a-site-detail-feasibility/run-dsxSZW/evidence.json, with parent log/exit/hash
artifacts at tmp/drizzle-a6a-feasibility-native.*. Status PASS, exit0, Electron
43.4.0 / Node24.18.1 / native ABI148 / better-sqlite3 13.0.3 / SQLite3.53.4.
Executable and bundle hashes match before/after. Rechecked candidate, type
contract, oracle, probe and bundle against the earlier frozen hashes; unchanged.

The source classifier compares success/error branches first, then complete
values or native error constructor-name/name/code/message, trace order and
exact JSON input sequence. It asserts native argument count and Object.is input
identity, including explicit undefined, not just the SQL text. The oracle has
no production query/mapper imports. Its mapper independently retains all13 keys,
own undefined values, six JSON parses and strict numeric flag semantics.

Observation wrappers delegate once with the original native receiver/arguments;
restoration occurs in finally. Only the declared sentinel/fake-row seams skip
native execution, and those records are explicitly separate from reachable
SQL semantics. Paired read observations reject writes, clock/event/lifecycle
effects and compare all table/schema/ledger/counter/PRAGMA/transaction state.
The controlled NULL row uses the real prepared result-mapping path, returns the
agreed new invariant before JSON parsing, and is not counted as old-query parity.

The passed matrix includes raw16/DTO13 order and values, NULL/undefined/empty/
literal/Unicode/NUL/BLOB/native-container bindings, all three raw timestamps,
safe-integer bigint flags, malformed JSON field order, thrown sentinel identity,
query_only/readonly, nested rollback, closed/reopened handles and missing table.
Eight controls distinguish all three Date decoders, Number-based flag decoding,
input-ID substitution and an extra projected bind, and pin the NULL invariant
and no-default-parameter arity. Current native objects and mapper outputs are
plain data properties; parity checks own key order and deep values/prototype.
An explicit Object.getOwnPropertyDescriptors assertion is recommended in the
permanent suite to state data-property flags directly, not an additional design
blocker or a claim that the prototype already asserts every descriptor flag.

Supplement evidence is
tmp/a6a-site-detail-feasibility/supplement-run-J1bRKH/evidence.json, with parent
log/exit/hash artifacts at tmp/drizzle-a6a-feasibility-supplement.*. Status PASS,
exit0; executable and separate bundle hashes match before/after. It adds signed64
boundaries, both overflows, ArrayBuffer rejection and stored negative-int64
identity, with native one-argument identity and same result/error stage. The two
missing-ID paired operations explicitly retain both different messages while
requiring prepare-only SQLITE_ERROR. A separate control closes the old provider
handle and reads the replacement, proving no client/handle reuse across calls.

The main candidate SHA256 is
BAAB8231FCD5A5477AD8335F8F08F8E636631AF9D04791D298BC0EB2B4B42BE0;
original bundle is
94378D376BEFA1C0D10EE512D164F70BCCFB594CA6937A59A4FAFD28AE790840;
supplement bundle is
E11E37E9DDAE0407EC589E7E293022396290D9D0FEBF0F165BCECA6068A822C8.
Parent reports all848 protected source snapshots unchanged through feasibility;
reviewer neither edits nor independently re-executes that accounting command.

### Bounded Implementation Recommendation

Accept only a new electron/db/repositories/site/detail.ts using the reviewed
helper and an import/body substitution in getSiteById. Keep the original mapper,
types, both lists, six write prepares, import/seed paths, shared interfaces and
credential-domain protections exact. The provider injection exists only in the
prototype; production must use the existing lifecycle-owned getDb call.

Add independent permanent read/oracle and caller tests, new sites IPC regression
coverage, and a separate registered site-detail-native.test.ts. Parent owns the
precise existing-runner registration and Vitest exclusion, not a second generic
runner. The original repositories suite and its builtin/forged-import security
assertions must remain byte-identical and still run. Preserve parent-specified
original848/protected70 accounting except the narrowly authorized crud/runner/
exclusion changes and new files.

Before final acceptance require both complete types, lint, focused independent
review, unchanged credential/cookie/tracking/submission/preconnect/security
coverage and serialized native/DB/full/UI/build gates, then normal hooks, push
and CI under parent ownership. No version/release, recovery changes, original
D-worktree cleanup, task archive or whole-phase completion follows from this GO.

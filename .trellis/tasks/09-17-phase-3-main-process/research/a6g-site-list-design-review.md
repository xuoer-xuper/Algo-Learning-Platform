# Independent Review: A6g Site List Design

- Date: 2026-12-04 (Asia/Shanghai).
- Task: `.trellis/tasks/09-17-phase-3-main-process`.
- Reviewed design: [A6g site list research](./a6g-site-list-design.md).
- Scope: Source/design review only. This reviewer owns this report, not product
  implementation, Git integration, or native/full/UI execution.

## Decision

**Recommend GO for the combined `getAllSites`/`getEnabledSites` slice described
in the research report.** No unresolved product preference or design blocker
requires another user question. The standing authorization covers implementation,
review, tests, push, green feature/integration CI, merge, and progression.

The two reads share the mapper and consumer shape. A nullable read DTO together
with bounded consumer corrections is a coherent implementation unit. Query
equivalence and the explicitly changed consumer behavior must be reported
separately. Permanent differential/native regressions can prove the exact
implemented candidate; another temporary prototype or duplicated service is not
needed for this already-established public Drizzle SELECT pattern.

This is implementation GO, not a claim that unimplemented code has passed any
compiler, runtime, UI, or hosted gate.

## Independently Checked Boundaries

Product paths below are relative to `algo-electron/`.

1. **Rows and query mechanics.** `site/crud.ts`, `site/detail.ts`,
   `site/types.ts`, and `src/main/db/schema.ts` support the proposed full16/raw3
   projection with zero native bindings. Keep all rows, exact ordering, strict
   numeric booleans, JSON evaluation/error order, and the mapper's13 own keys.
   No tombstone filter, tie-break, clock, cache, lifecycle ownership, or mutation
   belongs in these helpers. The enabled predicate must keep literal `1`.

2. **Read types without input widening.** The shared nullable read schema,
   separate read row/DTO, and mapper overload preserve string contracts for
   equality-proven detail, creation, import, and conflicts. The mapper body stays
   unchanged. List/export/preload/settings/scripts consumers receive the read
   type. A new A6g spec must expressly supersede A6a's mapper/type freeze only for
   this overload/read boundary; A6a did not already authorize list changes.

3. **Credential first match.** `autofillPolicy.ts`, `autofillServiceCore.ts`,
   `CredentialCaptureService.ts`, and `credentialVaultCore.ts` confirm that a
   null-ID matching site currently occupies the first match and then fails Vault
   validation. The policy/find loop must still choose it. Add the null stop after
   autofill's generation/no-target handling and immediately before capture's
   Vault call, after its existing generation/window lookup. Do not clear an old
   autofill filled-key as though there were no match. Do not search another site
   or pass null/undefined to Vault. Keep existing validation of other strings in
   Vault and keep outbound selection/capture/fill IDs string-only.

4. **Parser correction is necessary and bounded.** `parsers/registry.ts` selects
   a site before resolving `site.adapter || site.id`. Guard nullable direct
   lookups while preserving custom/explicit adapters and runtime URL fallback.
   Suppress only the final config-pattern branch for a null ID; empty string
   remains the old string case. `CoachOrchestrator.ts:423` and
   `ProblemSessionTracker.ts:334` consume parsed identity without a platform
   null guard, so downstream protection is insufficient. Fixing the identity at
   this parser branch avoids expanding coach/tracking/submission interfaces.

5. **All three rendered consumers are accounted for.** Site management needs
   disabled controls plus callback and confirmation guards. Credentials must
   retain the deliberate single global masked-summary read, strict credential
   association, positional cookie results, and URL-only login action. Skipped
   invalid-ID cookie requests need an unavailable explanation. The scripts API
   directly consumes `sites.getAll`; its editor also needs nullable display
   types, distinct keys, disabled selection, visible explanation, and a callback
   guard. Runtime script binding equality and existing cache/filter behavior stay
   unchanged.

6. **Action predicates must remain distinct.** Sites/cookie IPC accept1..200
   Unicode code points without trimming; internal Vault accepts trim-nonempty
   strings of at most512 UTF-16 units; script save accepts nonempty strings
   without an individual200 limit. No universal ID helper should conflate these
   contracts. A site-specific IPC predicate and tagged row-key helper may be
   shared where those concepts actually coincide.

7. **Export is already non-lossless for null IDs.** `site/importExport.ts` emits
   all rows after evaluating the export clock. Existing import rejects nullable
   IDs. Preserve version, count, evaluation order, and string import behavior;
   document this existing edge instead of changing data or format.

## Implementation Clarifications

These clarify the accepted design rather than request a broader change:

- In the scripts editor, selection display and action eligibility are separate.
  A preexisting selected empty-string binding must not be silently removed or
  concealed by using the nonempty action predicate as the `checked` predicate.
  A string membership check can preserve its checked-but-disabled state. Null
  cannot match `string[]`; all save payloads and callbacks remain string-only.
- A tagged key distinguishes null rows from string IDs such as `"null"`; null
  keys remain positional. Do not claim durable anonymous identity across reorder,
  fabricate an actionable ID, or project rowid to create one.
- Preserve existing tests and assertions. Narrowly necessary type/observer edits
  need concrete evidence in implementation review; this GO provides no blanket
  test exemption.

## Finite Acceptance Boundary

The research matrix is adequate. The following grouping keeps it finite:

- Freeze the original two SELECTs and mapper independently, with Git provenance.
  Differential tests compare full raw16/mapped13 output, ordering and first JSON
  error, nullable/literal/empty IDs, flags, tombstones, optional values, and all
  three raw timestamps. Actual project Electron/better-sqlite3 runs must include
  frozen030 indexes, native ties, and safe-integer diagnostics.
- Prove zero native arguments, same prepare/step failure stage, readonly and
  query_only behavior, transaction/savepoint visibility, close/reinitialize, and
  absence of writes/events/clocks. Carry forward the documented explicit
  projection versus altered-DDL limitation; no unrelated write-trigger/COMMIT
  matrix or arbitrary-schema equivalence claim is needed.
- Credential regressions must distinguish first-null/following-valid from
  valid-first, and prove no Vault/secret/prompt/fill fallback, with generation and
  filled-key behavior preserved. Parser tests cover explicit and URL adapters,
  null config-only suppression, and unchanged empty-string identity behavior.
- Cover read-versus-input schemas, script runtime/save policy distinction,
  export/import, and all three UI views. ID-policy tests include whitespace,
  200/201 code points, astral characters, and lone surrogates. Component/native UI
  evidence covers retained rows, distinct keys, guarded callbacks, accessible
  reasons, cookie association, selected stored bindings, and login navigation.
- Both complete TypeScript programs, lint, focused security/caller suites, and
  parent-serialized DB/all/build/UI gates remain required before normal hooks,
  push, feature CI, merge, and integration CI. No release or whole-phase
  completion follows from this slice.

## Findings (fixed)

No product or test edits were made. The research already incorporates the
first-match credential rule, scripts editor path, exact action validators, and
bounded parser identity correction raised during review.

## Findings (not fixed)

No unresolved design blocker found. Implementation and its actual verification
remain pending and are owned by the parent. This report does not add unrelated
database work or another authorization gate.

## Verification

- Source/design review: complete; decision is GO within the boundary above.
- Lint: not run in this design-only assignment; required after implementation.
- TypeCheck: not run in this design-only assignment; both programs remain gates.
- Tests: not run here; no native/full/UI acceptance is claimed.

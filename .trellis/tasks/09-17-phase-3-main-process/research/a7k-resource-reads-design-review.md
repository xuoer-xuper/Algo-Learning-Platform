# A7k resource reads: independent design/spec review

Reviewed 2026-12-08 (Asia/Shanghai) by /root/a7h_check. Active task:
.trellis/tasks/09-17-phase-3-main-process. Workspace:
C:/Users/drxuo/.codex/worktrees/release-2-0-1/Algo-Learning-Platform.

Decision: DESIGN_GO / DRAFT_SPEC_GO for the exact frozen documents below.
This is source-based design approval. It is not implementation, compilation,
native/runtime acceptance or permission to activate ahead of exact A7j integration.

| Frozen input | SHA256 |
| --- | --- |
| a7k-resource-reads-design.md | 0587aa944d52eaeb2b5b3ac58d2c7ffe951bcc29cc0715850a516a9e90ac8b50 |
| a7k-resource-reads-spec-draft.md | 33ccab62386763111661ccb10062797a5ae107938d535c4e86f3182c545c618b |
| a7k-resource-reads-source-audit.json | ef76ae84982f854b391e12999ca695718be968a6744bdfdb0fc6102dd77c92d8 |
| a7k-resource-reads-notes.md | b72e1724ad8a775edcb81cca37665e4550802368934d13264f7f4f8e00937719 |

## Findings (fixed)

None. The reviewer did not edit author drafts, tracked files or product code.

## Findings (not fixed)

No blocking design/spec finding. The remaining implementation and verification
work is explicitly required by the reviewed drafts, rather than omitted work
being represented as a passing implementation.

## Source review and decision basis

1. The current repository list wrapper at line 196 chooses kind truthiness before
   getDb. Its truthy branch has raw scriptId/kind bindings and orders
   declaration_order ASC, id ASC. Its falsy branch has only raw scriptId and
   orders resource_kind ASC, declaration_order ASC, id ASC. The proposed two
   explicit-handle helpers and retained wrapper ternary preserve this structure.
   Each branch still prepares/executes once, with no normalization, extra query,
   parent/child-ID filter, clock, event, transaction or lifecycle operation.
   Four complete resource function bodies and both SQL strings match the frozen
   audit exactly. The relevant writes remain excluded.

2. schema.ts:652 and 0000_baseline.sql:364 define the same thirteen columns in
   the documented order. The text id has no notNull and a table-level primary
   key; retaining its inferred string|null is correct. Kind and encoding CHECKs
   justify retaining their existing literal union contracts. Moving those two
   aliases to the helper, importing them locally into the wrapper, and
   re-exporting the original public names gives one definition and one dependency
   direction. The specified local row-type import avoids the missing-binding
   problem of a bare re-export. Keeping Uint8Array|null preserves the existing
   public binary boundary. No product consumer requires child id to be string,
   and no duplicate or merged declaration was found in product/test searches.

3. getTableColumns plus overrides of six existing keys preserves schema field
   order. In the installed 0.45.4 sources, SQL expressions use noopDecoder;
   mapResultRow leaves null intact and otherwise calls the selected decoder.
   The stock BLOB decoder returns Buffer as-is but calls Buffer.from on other
   values. The stock timestamp_ms decoder constructs Date. Raw BLOB and all
   three time expressions are therefore required. Plain text/integer columns
   use the identity decoder. The proposed shape preserves native Buffer cell
   identity and diagnostic scalars without claiming whole native-row identity.

4. Installed conditions.js excludes bare Placeholder from column encoding;
   fillPlaceholders returns the supplied value. select.prepare passes ordered
   fields to the existing-handle session; session.all maps stmt.raw().all(...)
   rows. The draft accurately identifies raw() as an added internal row-mode
   step. It does not invent an equivalent original-wrapper raw() failure trace.
   Existing value-reads.ts already uses this public prepared-SELECT structure.

5. UserScriptRuntime is the product reader. refresh at lines 64-110 independently
   loads values and resources per script, replaces a failed resource result
   with [], retains siblings, advances generation and invokes listeners in
   finally. The child resource ID is unused. materializeResources at lines
   254-323 preserves declaration order/count, key/order/URL/integrity and
   fetched_at checks. Require content uses fatal TextDecoder inside its existing
   catch; resources later call Buffer.from for base64 without that catch.
   Preserving raw TEXT in a require slot prevents early BLOB coercion from
   converting an existing suppressed snapshot into executable require bytes.
   Truthy numeric resource content keeps its later snapshot exception stage.
   Empty Buffer truthiness and fetched_at zero must stay unchanged.

6. Compatibility is correctly bounded to the accepted thirteen-column schema.
   SELECT-star forwards arbitrary extra columns and the proposed projection
   does not; the drafts disclose that difference. Unique(script_id,kind,order)
   prevents ordinary same-kind declaration ties. Keeping the id tie-breaker
   in generated SQL is required; any relaxed-uniqueness fixture is diagnostic.

7. The finite permanent plan covers an independent frozen oracle, real-builder
   recording adapter, actual Electron/native data and errors, real repository
   plus runtime, prior-cache failure, malformed content and causal wrong
   alternatives. It preserves old bridge/resource/installer/IPC assertions.
   Exact focused/native registration, native exclusion and four existing README
   locations are identified. The two-query slice does not justify another broad
   feasibility, performance or exhaustive mutation project.

## Verification

- Frozen draft/source stability: PASS. All four final document hashes match the
  author's final notice; all 35 source/dependency/notes hashes match the audit.
  Independently extracted four original resource functions and two SQL strings
  also match. The current normalized repository blob is
  183a1c58df6dd2a6d059d7da25eeb657dae4c7a5.
- Lint: not run; this assignment is source-only design review.
- TypeCheck: not run; no implementation was activated or compiled by this reviewer.
- Tests/native/UI: not run; no execution result is claimed.
- No tracked writes, Git commands, dependency changes, D-workspace access or
  sub-agent delegation were performed by this review.

## Activation and delivery boundaries

Reconcile the frozen resource wrapper/type/schema and consumer inputs after
A7j's exact integration acceptance before creating the permanent oracle and
activating A7k. Parent-reported commit association and the saved A7h historical
comparison were not independently fetched from Git by this reviewer; current
source and embedded frozen function/SQL identities were independently checked.

After activation, implement the reviewed slice and obtain separate whole-slice
review, both complete type programs, full lint, finite focused/native/runtime
evidence, relevant existing regressions and serialized full/native/UI/build
checks. Normal hooks/immediate push, exact feature CI, tested squash-tree equality
and exact PR8 integration CI remain required. Phase 3 and draft PR8 remain open.

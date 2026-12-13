# A7k first pre-push UI failure: independent diagnosis

Reviewed 2026-12-09 (Asia/Shanghai), active task
.trellis/tasks/09-17-phase-3-main-process, by /root/a7k_push_check.

**ONE_NORMAL_HOOK_RETRY_RECOMMENDED** for unchanged work commit
`3fd7510b41fdbee67c4341f5eef5fa7f84dc1ee0`. This recommends one complete normal
pre-push attempt after the retained bounded reproduction. It neither accepts the
failed first push nor claims that its unknown input source has been repaired.
If the retry fails, preserve its evidence and stop automatic retries for diagnosis.

## Findings (fixed)

None. No product, permanent test, configuration, assertion or timeout was changed.
The trace does not support a source repair within the A7k resource-read slice.

## Findings (not fixed)

The producer of 134 additional zero-button mouse moves is unknown. The current
trace establishes interference with the scripted gesture but does not identify a
person, device or process. Earlier input incidents and maintainer statements are
not evidence about this run. End-of-test focus/cursor samples do not establish the
focus or window-motion history at capture loss. These limits remain unresolved.

## Direct evidence from the first failure

The retained trace archive has SHA256
`3be51ca090a5f8c230a534d91613722e4f7cbf9c90868a70c451fe044140d349`.
Its native-tab-drag attachment is resource
`resources/9bc76a4be1f1da23d7a4d6fbaedcfea0bd1c82fc`, copied byte-for-byte to
`prepush-ui-native-tab-drag.json`; its SHA256 is
`7dd82b2a54c4d8d01c60e3781468c34a5f3b5178bb086349f3d08bc312c56288`.

The passive recorder contains 148 events: 144 pointermoves, one pointerdown,
one focus, one gotpointercapture and one lostpointercapture. It reports zero
entries dropped, zero observer errors and finishDragObserved=true. No pointerup,
pointercancel, dragstart/end/drop, blur or finishDrag event was recorded.

1. Native visibility/focus and renderer focus assertions passed before the
   gesture. The test opened 13 tabs, checked overflow/drag-region geometry,
   reset scrollLeft and completed hover/hit testing before mouse.down.
2. The sole down is on home at client (36,20), buttons=1, epoch1796735686495.
   The trace requests eight steps from (36,20) to (619,20). The first seven
   pointermoves are exactly x=108.875,181.75,254.625,327.5,400.375,473.25,546.125
   with y=20, buttons=1 and captured=true on home. Capture is acquired on the
   first move at epoch1796735686500.
3. At epoch1796735686551, 56 ms after down and 8 ms after the seventh move,
   lostpointercapture targets home at client(794.6666870117188,288), buttons=0,
   captured=false. A same-position move then targets MAIN.main-content. Another
   zero-button content move occurs before the eighth scripted step.
4. At epoch1796735686555 the eighth scripted step reaches (619,20), buttons=1,
   but now targets the tab-8 icon with captured=false. A zero-button move at
   (773.3333740234375,303.3333435058594) interleaves at the same recorded millisecond.
   In total 134 zero-button moves occur off the scripted y=20 path. Their
   coordinates/actions are not requested by this test. trusted=true does not
   identify their producer; automation-dispatched browser events are also trusted.
5. The test then times out after 20 seconds at line860, active dragging count
   expected1/actual0 (43 observations). It never reaches the edge-scroll assertion,
   scripted mouse.up or completed-reorder assertions. The failure snapshot has
   scrollLeft=0, home still first and no dragging tab. The trace does not show a
   completed gesture being ignored, nor is this an initial readiness failure.

## Source-supported cancellation mechanism

Current src/components/TabStrip.tsx requests capture at line339, records drag
state and activates dragging once movement exceeds the threshold. At line462,
onLostPointerCapture calls finishPointerDrag(event,false). Lines373-392 require
the matching pointer, stop auto-scroll, clear the ref/UI state before release,
and call finishBrowserTabDrag only when commit=true. The observed capture loss,
absent finishDrag call and cleared final state match this cancellation contract.
There is no direct React-handler trace; the mechanism is inferred from the
observed browser events and unchanged source, rather than a claim that every
internal React state transition was recorded. The passive observer was installed
and did not drop recorded events or report observer failure.

At the failure snapshot the renderer reports focused=true, while the separately
captured native state reports focused=false/webContentsFocused=false. The native
window is visible, not minimized or loading; its bounds are x453,y155,800x603 and
the sampled cursor(980,823) is below it. Native state was sampled at
epoch1796735706575, about20 seconds after capture loss. Independent end samples
cannot prove focus loss preceded capture loss, or that the window was moved.

## Bounded follow-up and integrity verification

The parent ran the unchanged original test at rendererScreenshots.pw.spec.ts:802
in a fresh output directory through the existing runPlaywright.mjs. The receipt
original-ui-targeted-first.json has exit0 and elapsed2.956s; its log reports
1/1 passed(2.5s). It exercised the original active-drag, edge-scroll, mouse-up,
final-order and remaining-tabs assertions. No added retry argument, timeout
change or diagnostic copy was used; local configuration retries remains0.
This pass shows the original case can complete on that attempt. It does not
retroactively fix or identify the extra input in the first failure.

All three retained original artifacts match the preservation manifest hashes and
sizes. The full spec embedded in the first trace equals current source after
CRLF normalization. Eight relevant UI source/config files match the pre-A7k
baseline, including TabStrip, its CSS, recorder, test, harness, centered launcher,
runner and Playwright config. All1267 files in the frozen source manifest and all12
reviewed changed/new files match their hashes. The seven baseline differences are
exactly A7k's approved wrapper/runner/config/README edits.

The work identity and failed-push receipts agree on the reviewed commit/tree;
this reviewer did not use Git to recheck HEAD or enumerate new untracked files.
The parent must repeat its clean HEAD/source/inventory/protected-workspace guard
immediately before pushing. No protected D-workspace access occurred here.

## Recommendation and remaining gates

One same-commit full normal pre-push retry is justified by the directly recorded
interrupted gesture, unchanged UI and A7k sources, absence of an evidenced code
repair, and one fresh unchanged-case pass. Preserve the original push failure,
trace and all diagnostic/reproduction receipts. Do not overwrite push-result.json.
Do not weaken assertions, change retries, disable native input, bypass hooks,
amend the commit or infer who generated the extra input. A recurrence requires
new evidence and a new diagnosis before any further automatic retry.

A successful retry accepts only that gate attempt. Exact feature CI, unchanged
tested squash tree and exact integration CI remain mandatory before A7k acceptance.
The existing A7k FINAL_GO and prior local full/UI/build evidence are separate from
this narrow diagnostic review and remain historical results, not new executions.

## Verification

- Lint: not rerun; prior complete review-lint.json inspected, exit0/23.412s.
- TypeCheck: not rerun; prior complete production/test receipts inspected,
  exit0/7.427s and exit0/13.476s.
- Tests: none run by this reviewer. Parent original targeted case1/1 exit0
  inspected; first push retained22UIpass/1UI fail. No new behavioral pass claimed.
- Static evidence/source integrity: PASS as described above and in the JSON audit.
- Writes: this report, its JSON audit and the extracted attachment only.
  No product/spec/test edit, Git operation, dependency operation, native/UI/build
  launch, protected-workspace access or recursive delegation occurred.

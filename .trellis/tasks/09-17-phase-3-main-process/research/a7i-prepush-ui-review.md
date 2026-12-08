# A7i first pre-push UI failure: independent diagnosis

2026-12-08, Asia/Shanghai. **ONE_NORMAL_HOOK_RETRY_RECOMMENDED** for the unchanged
commit `ff6d9cf50792b37708d6cbeda4cd83550b95c832`. This is permission to exercise
the complete normal gate once, not acceptance of the failed push or proof that
the daily failure has been fixed. If it fails again, preserve the new evidence
and stop further automatic retries pending diagnosis.

The parent reports full4860/UI23/build and normal commit already passed; the first
normal push then failed daily-wide and the ordinary drag case, with 21/23 UI cases
passing. This independent review read the preserved first artifacts, current
source, installed Recharts code and the December 3 incident report. It did not run
tests, native/UI processes, Git commands, or edit tracked source/task documents.

## Findings (fixed)

None. There is no evidence-supported product or test repair in this review.

## Findings (not fixed)

The exact producer of the extra tab-input stream is unknown. The daily-wide
failure's input/state cause is also unresolved. Neither can be attributed to a
person merely because a previous incident included a maintainer statement about
manual mouse/window movement. The earlier statement is not evidence about this run.

## Tab drag: evidence-supported interruption mechanism

The first trace embeds `native-tab-drag` JSON at resource
`015eb46cdaefc1ab8ab0aee4c7f94eb6044e3763`. The recorder contains 63 events,
zero dropped entries, zero observer errors and a working finishDrag observer.

1. Before the scripted tab gesture, a separate content-area stream already
   contains down/up near client `(722,505)` and movement near `(732,500)`.
2. The test's sole down occurs on the home tab at `(36,20)`, buttons=1,
   epoch `1796722881026`. Its first eight-step move reaches `(108.875,20)`;
   `gotpointercapture` and the move both report captured=true at `1796722881033`.
3. At `1796722881038`, just 12 ms after the down and 5 ms after the first move,
   `lostpointercapture` reports `(734.6667,498.6667)`, buttons=0. A same-position
   pointermove then targets the notes content. These coordinates are outside
   the scripted horizontal drag path at y=20.
4. The remaining scripted steps at y=20/buttons=1 interleave with a different
   buttons=0 stream around y=498 down to y=489. The scripted coordinates are
   exactly the eight interpolated positions from x=36 to x=619; the other stream
   is not requested by the test. `isTrusted=true` does not identify its producer:
   browser-dispatched automation input is also trusted.
5. The failure snapshot has no dragging class, scrollLeft=0, unchanged home-first
   order, and no finishDrag call. The assertion failed before the test reached its
   auto-scroll assertion or mouse-up. This is an interrupted gesture, not evidence
   that a completed reorder was ignored.

Current `TabStrip.tsx` requests capture on down, activates drag after movement and
routes `onLostPointerCapture` to `finishPointerDrag(event, false)`. That function
stops auto-scroll, clears both drag refs/state and does not submit a reorder.
The observed end state matches this intended cancellation. It differs from the
old pre-fix stuck-drag failure recorded on December 3.

Initial native visibility/focus and renderer focus assertions passed. After the
20-second timeout, the renderer snapshot says focused=true while the separately
captured native snapshot says focused=false/webContentsFocused=false; the native
window is visible and not minimized, cursor `(1348,702)` is outside its x-range
453..1253. These are independent end samples, not a continuous focus or movement
history. They do not establish that native focus loss preceded capture loss, or
that anyone moved the window. The precise producer of the non-test input remains
unknown, but interference with the scripted gesture is directly supported.

## Daily-wide: what the first trace can establish

This archive contains only the runner's `test.trace`, the test source and the
error-context resource. It has no renderer input recording, native state recording,
browser DOM snapshot stream or screenshot sequence. Its failure-time accessibility
tree still shows both charts and the expected NULL/day axis slots.

The first visited chart's four labels/counts passed. In the first AC chart pass,
the first two NULL slots also passed with counts 7 and 5. The third point then:

- passed the dot geometry and coordinate-inside-dot checks;
- received the requested move `(915,442)` at trace time 9734.140..9736.463 ms;
- passed tooltip visibility at 9737.147..9743.582 ms;
- failed expected label `2026-12-07` over 9744.036..29746.581 ms, with 43
  observations of an empty label. The count=3 assertion was never reached.

The visibility assertion is a preceding observation; it does not prove visibility
remained true during the following 20 seconds. The trace also does not establish
that the third label was ever correct before becoming empty.

Installed Recharts contains a compatible mechanism: a leave/out-of-plot input can
clear hover activity; with no other active interaction/default index, selectors
produce no active label, and DefaultTooltipContent renders an empty label while
TooltipBoundingBox hides the wrapper. The product formatter also returns empty for
an invalid/nonexistent ordinal. The first trace does not expose which state path
occurred. The December 3 controlled leave mechanism and this run's drag input
interference make input interference a plausible hypothesis, not a proven cause
of this earlier daily failure. No chart mapping or NULL-data regression is established.

## Bounded follow-up read by this reviewer

The parent's ignored diagnostic copied the current daily test, retaining original
actions, assertions, timeouts and centered Electron launcher. Its additions are
passive input listeners, tooltip MutationObserver and final state collection in a
fresh output directory; retries=0. Instrumentation can affect timing, so its pass
cannot by itself replace the original test or prove historical causality.

- `daily-passive-first.json/.log`: wide/narrow 2/2 passed, exit 0, 16.112 seconds.
  The retained observations contain 570 events for wide and 621 for narrow,
  zero drops. Both have 53 pointermoves and 54 tooltip-mutation observations.
  Their final cursor/focus samples do not prove an unmoving or isolated desktop.
- `original-ui-targeted-first.json/.log`: unchanged original daily-wide,
  daily-narrow and ordinary native drag passed 3/3, exit 0, 18.21 seconds.
  The ordinary drag therefore exercised its original active-drag, edge scroll,
  mouse-up and final-order assertions without diagnostic-copy changes.
- Embedded test sources in both first-failure traces match the live test files
  after CRLF normalization. The input recorder, both original tests, centered
  launcher, TabStrip and TrendPanel match the pre-A7i baseline hashes.
- The first-preservation manifest and reviewed 12-file A7i source snapshot are
  independently rechecked in `prepush-ui-diagnosis-review.json`.

## Recommendation and verification boundary

One complete normal pre-push retry at the same commit is justified by the recorded
interrupted drag, unchanged source, lack of a justified product fix, the finite
passive diagnostic and all three unchanged original cases passing. Preserve the
first failure and all later evidence. Parent must retain the 1257-source/12-reviewed
and protected-D checks and exact same SHA, run every normal hook and subsequently
check feature CI/tested merge tree/exact integration CI as usual. No assertion,
timeout, fixture, hook or retry configuration change is warranted here.

Any recurrence stops further automatic retry; retain new traces and inspect the
new event/state history before choosing a change. A successful normal retry proves
the gate passed on that attempt. It does not retroactively fix or fully explain
the first daily failure and does not identify who or what produced the tab input.

Lint/TypeCheck/Tests: not rerun by this read-only diagnostic review. Previous A7i
verification and the parent-executed targeted results are identified above, without
claiming new execution by this reviewer. Only this ignored Markdown report and its
JSON audit were written; no native/UI launch, source change, Git mutation, original
D write or sub-agent delegation occurred.

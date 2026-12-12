Project: back-to-car | Step: 06 | Date: 2026-12-12 | Model: Claude Opus 5.5

# Review triage: the Gemini Carbon High review of the build

**Update, 2026-12-12:** A1–A18 are now folded into PROTOCOL_SPEC.md and CONTENT.md, revision 2, marked `[rev 2]`; spec section 11 lists them. Give the fix chat those revised files. This triage stays as the reasoning behind them.

This file gives my verdict on the 16 findings, the 5 ideas and the useful extras in Gemini's thinking. It also gives the spec amendments the fixes need. Give it to the fix chat together with the review, PROTOCOL_SPEC.md, CONTENT.md and the source.

**How I judged.** I could not see the code. For each finding I checked three things: whether the behaviour it describes breaks the spec, whether the quoted code makes the claim believable, and whether the suggested fix is right. The engine findings (1, 2, 4, 11, 12, 14, 15) come with step-by-step number reproductions and are convincing. The interface findings (6, 7, 10, 13, 16) were found by reading the code, not by running it, so reproduce each one in preview mode or on the phone before fixing it [LESSONS 19].

**Summary.** I agree with all 16 findings, and I rate two of them (3 and 8) lower than Gemini did. My spec contributed to nine of them, in two ways:

- **Wording that allowed the wrong behaviour:** R8 a, R8 d, R13, R31, R42 and 5.11.
- **Gaps:** stale fixes, Close view before any heading, and the Park layout at large text.

So section 2 corrects the spec, not only the code. Two extras from Gemini's thinking also need fixing, and one of them is serious (E1).

---

## 1. Verdict per finding

| # | Finding, short | Verdict | Cause | Priority | Fix |
|---|---|---|---|---|---|
| 1 | An old or bounced first fix makes later good fixes look like a move, so the car is saved at the bad fix | Agree, critical | Code ignores R10; my R8 d had no case for a first fix that later settles | P1 | A1 |
| 2 | "Good signal" counts old fixes and fixes not yet judged, and can stop after 0.2 s; a moving fix is flushed into the spot | Agree, critical | Code; read literally, my R8 a allows a stop after 0.2 s | P1 | A1 |
| 3 | Recovery loops when IndexedDB cannot be opened at all | Agree; high rather than critical, since it needs storage that cannot open; cheap to fix | My R42 sent "cannot be opened" to Recovery; the code also treats the delete as done before it finishes | P2 | A10 |
| 4 | After the phone sleeps, Find shows the old fix: wrong distance, arrow and buzz, and no "waiting" where there is no GPS | Agree, high | The spec said nothing about stale fixes; code | P1 | A4 |
| 5 | Close view without any heading draws the car straight ahead; a broken compass angle stays as the frozen arrow | Agree, high | Code contradicts its own Deviation 16; the spec had no rule for "no heading yet" | P1 | A5, A4 |
| 6 | A meter that is already set cannot be changed on Car saved; the R35 note disappears after No meter | Agree, medium | Code (R32, R35) | P2 | A11 |
| 7 | Stacked overlays both close on one Back; page Back pushes routes; the menu has a 30 ms race | Agree, medium; reproduce first | Code (section 2) | P2 | A16 |
| 8 | The answer to the sensor permission question is ignored | Agree, but probably dormant: this code path runs only if Chrome asks for sensor permission, which your Arrow test will show (synthesis gap 13) | Code | P3 | A6, and send the answer back to the engine |
| 9 | A store build obeys testing switches from storage or from an imported backup | Agree; low until a store build exists | Code (R43) | P3 | A14 |
| 10 | Park cuts off text, and the banner covers the button, at 200% text or with the test panel open | Agree, medium | Code; my "centre at 58%" invited absolute positioning | P2 | A13 |
| 11 | Guidance mode "walking" sticks to later spots; Reset and Import leave Undo alive | Agree, low | My "this session" in R31 was ambiguous; code | P3 | A8, A9 |
| 12 | Exit saving: refused location gives the wrong message; "moved" hides Save here too early | Agree, low | My R13 applied R11 unchanged to exit saves; code | P2 | A2 |
| 13 | GPS, compass, screen-on and buzz keep running on History, Settings, Tips and About | Agree, high: it breaks the battery promise and causes stray buzzes | Code (R17 already says everything stops when Find is left) | P1 | A3 |
| 14 | Test panel: no mark when the magnetic model is out of date; Car saved shows ticking or empty values | Agree, low | Code (5.4, 3b) | P3 | A17 |
| 15 | Storage write errors are not handled; the import check accepts bad files | Agree, low | Code; my 5.11 gave no lower limit for schemaVersion | P3 | A15, plus try/catch with `error.generic`; the screen never shows a change whose save failed |
| 16 | Small accessibility and validation gaps | Agree, low | Code; part (e) goes away with A7 | P3 | A16 (focus, Escape), `noValidate`, chip state, radiogroup label, clear the install prompt after use |

---

## 2. Spec amendments

Where these differ from PROTOCOL_SPEC v1, these win. Each one lists the tests to add.

### A1. Saving: good signal, moves and old fixes (R8 a, R8 d, R10)

**R8 (a), new.** Stop when good signal has held: the fresh fixes in use have had ±m ≤ 10 m for at least 3 s without a break.
- Take the current unbroken run of fresh fixes in use with ±m ≤ 10 m. A fix in use above 10 m ends the run.
- Stop when the run has at least 2 fixes and its first fix arrived at least 3 s ago.
- Old fixes, and a fix still waiting to be judged (below), do not count.

**R8 (d), new.** Stop when you move. Either of these counts as a move:
1. two consecutive fixes with a reported speed above 0.8 m/s;
2. two consecutive far fixes, where the second reports no speed or a speed above 0.8 m/s. A fix is "far" when its distance from the estimate is more than the estimate's ±m plus its own ±m.

A far fix waits for the next fix, which decides:
- **Settled.** The next fix is also far, reports 0.8 m/s or less, and lies within the first far fix's ±m plus its own. Then the position has settled; you have not moved. Drop the fixes in use that are far from the first of the two (beyond both radii), then use both new fixes.
- **Stray.** The next fix is near the estimate again. Then the far fix was a stray, and it is dropped.

The estimate is always built only from the fixes R10 allows. The 0.8 m/s figure is [unsure]; tune it in the Saving check.

**R10, new.**
- **Old fix:** its timestamp is more than 60 s before the moment it arrived. Old fixes are used only while no fresh fix exists. The first fresh fix replaces them at once and is never judged as a move against them.
- **Waiting fix:** a fix still waiting to be judged is used only if saving ends for another reason while no fresh fix is in use.
- **Move fixes:** the fixes that showed a move are not used. One exception: if a move ends saving while no fix is in use, the first move fix is saved, marked rough if R11 says so. This keeps the build's Deviation 2 as the review describes it.

**Test panel.** `t10` counts only fresh fixes in use.

**Tests to add.** Positions are metres east of the car; one fix per second unless noted.

| Case | Fixes: position, ±m, speed | Expected |
|---|---|---|
| Old first fix (finding 1) | −300, ±8, 0, 65 s old · 0, ±6, 0 · 0.5, ±5, 0 | Not moved, not old; spot at 0.5 m, ±5 m |
| Moving fix (finding 2) | 0, ±8, 0 at 1 s · 50, ±5, 3 at 2 s | No stop at 2 s; Done → spot at 0, ±8 m |
| Fast pair (finding 2) | 0, ±8, 0 at 0.1 s · 0, ±8, 0 at 0.2 s · then ±8 m every second | Stops at 3.1 s, not before |
| Two old good fixes | 0, ±8, 0, 65 s old, twice | No stop by (a) |
| Settling | 0, ±8, 0 · 25, ±6, 0 · 25.5, ±5, 0 | Not moved; first fix dropped; spot at 25.5 m, ±5 m (method A) |
| Stray | 0, ±5, 0 · 40, ±6, 0 · 0.5, ±5, 0 | Stray dropped; spot near 0 |
| Walking away | 0, ±5, 0 · 8, ±5, 1.3 · 9.3, ±5, 1.3 | Moved; spot at 0 |
| No speed reported | 0, ±40, none · 100, ±40, none · 101, ±40, none | Moved; spot at 0 |
| Replay (idea 5) | stale cached fix → coarse network fix → satellite fixes settling → walking off | Spot at the settled satellite position; saving ends by a move |

### A2. Exit saving (R13, and R11 for exit saves)

1. **Old spot.** A spot whose reason is `old` is replaced by any exit save that has at least one fresh fix, whatever its ±m. An old fix's ±m leaves out how far you drove after it was taken. For weak spots the rule stays: replace if the result is not rough or its ±m is smaller.
2. **No "moved" reason.** An exit save never gets reason `moved`. If it ended because you moved and is rough, its reason is `weak`. `leftEarly` keeps describing the park save.
3. **Location refused.** If location is refused during Exit saving, go back to where you came from (Find or Car saved) and show `banner.location`, not `saved.exitNoPosition`. The old spot stays.

Tests:
- An old spot (±8 m, 4 min old) plus a fresh exit save of ±40 m → replaced.
- A weak spot of ±60 m plus an exit save of ±45 m that ends by a move within 10 s → replaced, reason weak, and Save here stays until the 30 min are over.
- A refusal during Exit saving → `banner.location`, spot unchanged.

### A3. Leaving the main route (R17)

- Opening History, Settings, Tips or About from Find or Close view counts as leaving Find. GPS, compass, screen-on and buzz stop, and they start again when you return to `#/`.
- During Saving or Exit saving, leaving `#/` counts as Done (R8 c).

Test: Find with a compass → open Tips → turn the phone across the car's bearing → no vibration, no position watch, no screen-on. Back on `#/`, everything starts again.

### A4. Stale fixes and the frozen angle (R17, R29)

- **After a hide.** When Find becomes visible after at least 10 s hidden, drop the last fix. Until a new fix arrives there is no distance, arrow, Close view or buzz; `find.waiting` shows, and the 20 s count in R29 starts again.
- **While visible.** A fix that arrived more than 30 s ago counts as no fix, with the same result.
- **Heading source switch.** When the heading source switches from compass to walking, clear the frozen angle: a grey ring shows until the first walking heading.

Tests: Gemini's reproduction for finding 4; a 5 s hide keeps the fix; a source switch clears the frozen angle.

### A5. Close view before any heading (adopts the build's Deviation 16)

- With no heading yet (no compass and no walking heading so far), the view is north-up and grey. The car is placed by its bearing, and a small `close.north` sits at the top rim instead of the phone notch.
- As soon as a heading exists, the view turns heading-up.
- While you stand still after a heading, it stays frozen and grey, as before.

Test: car due south at 10 m, no compass, no walking yet → the car is drawn at the bottom, N is at the top, there is no notch.

### A6. Compass checks and sensor permission (R19)

- **Null events.** "Alpha arrives null" counts only before the first valid event. Null or invalid events after valid ones are ignored.
- **Silence.** The 3 s silence count starts when the listener is attached, after any permission answer, and restarts whenever the listener restarts.
- **Frozen check.** Changes in beta and gamma are measured as angle differences, so beta wrapping from 179° to −179° counts as 2°, not 358°.
- **Permission.** If the browser asks for sensor permission, its answer goes back to the engine. Granted → attach the listener. Denied → No compass (reason `none`). Either way, the Start button does not come back for the rest of the session.

Tests: valid events, then one null → the compass stays; beta 179° → −179° counts as a 2° change; permission denied → walking mode, and touching the screen does not ask again.

### A7. Declination from the car's spot (R21; idea 1)

Compute the declination once per Find session from the car's spot when Find starts, so it applies from the first compass event. If the first fix is more than 20 km from the car, compute it again there.

Test: θ_head right after the first fix is not inflated (finding 16 e).

### A8. Guidance mode (R31)

The guidance mode is "walking" if walking mode drove the arrow at any moment while guiding to this spot since it was saved. It resets when a new spot is saved, on Reset and on Import.

Test: spot 1 guided by walking, spot 2 by compass → spot 2 is stored as compass.

### A9. Undo during Reset and Import (R39, R40)

Reset and Import (Replace or Merge) first end any open Undo (Found it, History delete) and clear waiting toasts.

Test: Found it → Reset within 10 s → Undo is gone and nothing comes back.

### A10. Storage that cannot open (R42)

- Recovery is only for a database that opens but holds data that fails the check.
- If IndexedDB cannot be opened at all, or still fails after Start again, the app runs on in-memory storage for this visit. It shows `error.noStorage` as the first banner on every main state, before the location banner in the R28 order. No loop.
- Start again closes the app's own database connection, deletes the database and waits for the result. If another tab blocks the delete, it shows `recovery.blocked`.

Tests: opening throws SecurityError → the app works in memory and shows the banner; Start again while opening keeps failing → in-memory mode, not Recovery again.

### A11. Meter on Car saved (R32, R35)

Car saved shows the meter pill in its top bar, as Find does. The pill opens the meter sheet: chips, Other, No meter and Remind me. In the sheet, `meter.remind.changed` also shows after No meter.

Tests: in the saved-meter preset, change 1 h to 2 h, then choose No meter; after Remind me, No meter shows the note.

### A12. Wording after the meter ends (idea 4)

Once the meter has ended, `meter.ended` ("Ended 14:18") replaces `meter.ends`.

### A13. Park layout at large text (3.2, acceptance 29)

- Park is a flex column like the other states, spaced with `gap`, and it scrolls when needed.
- Putting the button's centre at 58% of the height is a target at normal text size, not a fixed position. Nothing overlaps at 200% text or with the test panel open.
- Acceptance 29 also checks vertical overflow: inside a container that does not scroll, no element may be taller than its box (scrollHeight > clientHeight + 1).

### A14. Store build (R43)

A store build ignores testing switches found in storage or in an imported backup, and always runs with the defaults.

### A15. Import check (5.11)

- schemaVersion must be exactly 1. Below 1 → `import.errDamaged`; above 1 → `import.errNewer`.
- If an id appears more than once in one file, keep the copy with the later `updatedAt`.
- `poor` true without a reason → reason `weak`; `poor` false → reason null.
- A missing or invalid `exportedAt` is allowed; the summary then uses `import.summaryNoDate`.

Test: Gemini's file for finding 15 is rejected (schemaVersion 0). With schemaVersion 1, the spot gets reason weak and the rough banner shows.

### A16. Back and overlays (section 2)

- Only the topmost overlay reacts to Back. Closing an inner dialog returns to the one beneath and never closes it.
- Overlays take focus when they open, keep Tab inside, close on Escape, and give focus back when they close.
- In-app Back buttons go back in history instead of pushing a route. When there is no in-app history, they replace the current entry with the parent route.
- Menu links replace the menu's own history entry.
- As a result, Android Back on `#/` leaves the app after any sequence of pages.

Tests: Import → Replace my data → Cancel returns to Import backup with one history entry fewer; Menu → Settings → About → Back → Back, then Android Back leaves the app.

### A17. Test panel (3b)

- New key `wmm`: `ok` or `outdated` (5.4).
- On Car saved, the panel shows the saved result, frozen: the spot's latitude and longitude, best ±m, fixes used, and the age of the saved fix when saving ended.

### A18. Meter end happens once (R33)

The end buzz and `meter.timeUp` happen once per meter end, in any state and on any route. Reopening later shows `meter.pill.upAgo` without a buzz.

### New strings for CONTENT.md

| Key | Text |
|---|---|
| `meter.ended` | Ended {time} |
| `recovery.blocked` | Close Back to Car in other tabs, then tap Start again. |
| `import.summaryNoDate` | This backup holds {n} spots ({active} current). |
| `close.north` | N |
| Test panel label `wmm` | Magnetic model: ok or outdated |

---

## 3. From Gemini's thinking, not in its list

| # | Point | Verdict | Where |
|---|---|---|---|
| E1 | An old spot can be kept over a fresh exit save, because ±m is compared | Agree, serious: an old fix can come from minutes of driving before you parked. Gemini noticed this but did not report it | A2, point 1 |
| E2 | One null compass event after valid ones switches to walking for the rest of the session | Agree | A6 |
| E3 | Beta wrapping at ±180° can fake the frozen-compass check | Agree, minor | A6 |
| E4 | The meter-end check returns early during Saving; announcements may repeat | Check; rule clarified | A18 |
| E5 | An end time across a daylight-saving change can exceed 24 h | No action: one night a year, and harmless | — |

The thinking also shows Gemini stuck in a loop, repeating one sentence about 40 times. Its final list is still specific and coherent, so the loop does not discredit the findings.

---

## 4. Ideas

| # | Idea | Verdict |
|---|---|---|
| 1 | Compute the declination from the car's spot when Find starts | Agree → A7 |
| 2 | Check vertical overflow in shots.mjs | Agree → A13 |
| 3 | The Close view scale must match the radius of the drawn rim | Agree: the `close.scale` label must be exact |
| 4 | Say "Ended" instead of "Ends" once time is up | Agree → A12 |
| 5 | Add a real-world replay fixture for the combiner | Agree → A1 tests |

---

## 5. Order of work for the fix chat

1. Turn each engine reproduction (findings 1, 2, 4, 11, 12, 14, 15 and the A1 table) into a failing test first.
2. P1: A1, A2 point 1, A3, A4, A5.
3. P2: A10, A11, A16, A13, A2 points 2 and 3.
4. P3: A6, A7, A8, A9, A14, A15, A17, A18, the finding 16 polish, idea 3.
5. Before changing code for the interface findings (6, 7, 10, 13, 16), reproduce each in preview mode. Skip any that do not reproduce.
6. Run `npm run check`, then the brief's phone checks. Do Saving and Hard places first, since A1 changes how saving works.

---

## 6. For the next review

- Give the reviewer the full zip, or include `docs/CONTENT.md` and the WMM test files in `back-to-car-app_SOURCE.md`, so it can run `npm run check`. When the icons are missing, the PNG checks could skip with a warning instead of failing.
- One reviewer plus your own phone test is enough [LESSONS 18]. After these fixes, test on the phone rather than ordering another AI review.

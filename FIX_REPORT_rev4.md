Project: back-to-car | Step: 07 (rev 4) | Date: 2026-12-19 | Model: Claude Opus 5.5

# Fix report: Back to Car 2.1.0 (revision 4)

Two inputs: the review in `REVIEW_AND_FIX_INSTRUCTIONS.md` (10 findings) and the language review `LANGUAGE_REVIEW_back-to-car.md` (55 findings). Every review finding was checked first: 13 of the 14 new tests fail on 2.0.0 and pass now.

## 1. The review's findings

| # | Finding | Checked on 2.0.0 | Decision | What changed |
|---|---|---|---|---|
| 1 | Alarm job stays on the server after Reset, Found it or a quick close | Yes, in tests and in Chrome with a fake alarm server. Also the other way round: a parking time chosen just before closing got **no alarm** | Fixed, and more than asked | Waiting changes are sent when the page is hidden or closed, and before Reset deletes the job's id. New: a cancel without a connection is kept and sent at the next start. That is the normal case in an underground car park, and 2.0.0 forgot it |
| 2 | End time 02:30 on the night the clocks go forward | Yes | Fixed | After the gap it means tomorrow. Before the gap it now gives 03:00, as the spec says, not 03:30; that is also the safer side for a parking ticket. The old test that expected 03:30 is changed |
| 3 | Improvements under 1 m never count | Yes | Fixed, in a simpler way | The best ±m now is compared with the best ±m of 3 s ago. No extra value to keep in step |
| 4 | Old spec and checklist in the repo root; the test step still describes Project 0 | Yes | Fixed | New `PROTOCOL_SPEC.md`, `ACCEPTANCE.md` and `07_TEST_AND_REVIEW.md` for the repo root |
| 5 | A time chosen before the first position is announced twice, or the alarm is missed | Yes, both | Fixed | Whole seconds from the tap on |
| 6 | Messages cover the test panel | Yes, in Chrome (by 171 px) | Fixed | They sit above the buttons, also on the first screen |
| 7a | A damaged `meta` record is ignored | Yes | **Decided differently** | The review asks for Recovery. But Recovery ends in deleting everything, and `meta` is only a version note, while every spot is checked on its own. So the note is written again and the parked car stays. A newer version still opens Recovery |
| 7b | Reset reports success when another tab blocks it | Yes | Fixed | It counts as a failure, and the message shows at once |
| 8 | Impossible readings accepted (±m of −∞, times like 1e20) | Yes. No phone should send them | Fixed | Dropped. A negative ±m too: it counted as 1 m, as if it were very good |
| 9 | The Other dialog: the sheet under it stays active; an old message stays | Yes, in Chrome | Fixed, and one more | Drawn outside the sheet, opens empty. Found while checking: the focus did not go back to the button after Cancel. Fixed too |
| 10a | The circle stays blue in the grey view | Yes, in Chrome | Fixed | Grey |
| 10b | Sensors start for a moment when the app opens on Settings | In a test, yes. In Chrome it did not show; it depends on timing | Fixed | The app knows the page before it starts the sensors |

## 2. The language review

All 55 findings are applied. The five decisions you left to me:

| No. | Was | Now | Why |
|---|---|---|---|
| 1 | Tap Allow. | Choose Precise, then Allow while visiting the site. | Chrome on Android offers Precise or Approximate since May 2026. "Allow this time" would make it ask again later |
| 2 | Park here | **I parked here** | Closest to your words, and nobody reads it as a parking sign. "Save parking" ran over the edge of the button at 200% text |
| 3 | rough | approximate | The word Chrome and Android use |
| 4 | Meter | Parking time; "Parking: 35 min left" | Not mistaken for the unit, and it says that the time is what is left |
| 5 | Remind me | Add to calendar | Says what the button does |

Seven more were marked "ask owner". I decided them the same way, so that no name is half changed. Please look at these:

| No. | Now | Note |
|---|---|---|
| 7 | After "Save this exit" the app says "the exit", not "your car" | The arrow leads to the exit |
| 21 | Privacy text: "a notification address made by Chrome" instead of "a push address" | Same facts, plainer words |
| 23 | Save this exit (was Save here) | |
| 25 | No time limit (was No meter) | |
| 27 | Reminder before parking ends (was Reminder lead time) | |
| 42 | "Fixes used" and "Method" show in History only while the test panel is on | Always in the CSV |
| 54 | "Trees make it a little worse" (was "Trees cost a little") | Same claim |

**Different from the language review**

- No. 10: "…and the arrow will show the way" instead of "…will point to the car", because the arrow can also lead to the exit.
- No. 31: "Edge: 40 m" moved inside the circle, so it does not cross the line.
- Also changed, so that each thing has one name: "position" to "location" in two more tips, "a round view" in the install text, and the calendar file is now called `parking-time_1530.ics`.
- The round button has less space at the sides, so the label stays on two lines at 200% text.

**So it does not come back:** `WORDING.md` lists the words to use and to avoid. A test fails when an app text uses one of the old words.

## 3. Results

| Check | Result |
|---|---|
| `npm run check` (typecheck, tests, both builds) | passed, 206 of 206 tests (187 before) |
| `npm run walkthrough` | 24 of 24 steps |
| `npm run shots` (43 screens, light, dark, 200% text) | no overflow, no errors |
| `scripts/repro-review.mjs`, `scripts/repro-review4.mjs` | nothing shows any more |
| Closed-app alarm in Chrome with a fake alarm server | alarm set, cancelled, and cancelled later without a connection |
| `npm run content-diff` | only the known note at `file.ics` |

## 4. Still open: only a phone can show it

1. The first tap: does Chrome's question really say "Precise" and "Allow while visiting the site"?
2. With your alarm server: "Found it" without a connection, then open the app again later. No alarm should come.
3. Everything that was open in revision 3 (README, last section).

The alarm server's code is unchanged, so it does not have to be deployed again.

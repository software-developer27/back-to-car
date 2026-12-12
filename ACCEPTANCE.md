Project: back-to-car | Step: 05 | Date: 2026-12-12 | Model: Claude Opus 5.5

# Acceptance checklist (PROTOCOL_SPEC section 9) with results

**Result:** pass = checked here and passed · fail · n/a = not applicable.
**Checked by:** Unit = automated test with the injected clock and simulated sensors (`npm run check`, 108 tests) · Preview = preview mode in Chrome (`npm run shots`, 38 presets × light, dark, 200 % text) · Walk = `npm run walkthrough` on the production build in desktop Chrome 158 with emulated location and a simulated compass · Build = `scripts/check-dist.mjs`.
**Phone:** what only your phone can show. Nothing could be run on a phone here, so every "Phone" part is still open. It is not a failure.

| # | Line (short) | Result | Checked by | Phone, still open |
|---|---|---|---|---|
| 1 | Cold start → Park / Find; guiding starts without a tap when location is allowed (R1, R2) | pass | Unit (R1, R2); Walk (first open, reload during Find) | Cold start on the phone; see README deviation 1 |
| 2 | Storage asked in the Park tap; app killed after the first fix leaves an active spot (R6, R7, R41) | pass | Unit (R6, R7, R41; store survives a new instance); Walk (IndexedDB holds the spot) | Kill the app right after the first fix |
| 3 | Saving stops at ±10 m for 3 s, at 30 s, on moving, when hidden; movement fixes unused; Done, Cancel; Cancel leaves no spot (R8, R10) | pass | Unit (R8 a–f, R10); Walk (auto-stop at ±6 m) | — |
| 4 | ±m never below the best fix, methods A and B; method B test vector (R9) | pass | Unit | — |
| 5 | All fixes above ±30 m → rough, `saved.weak`, Save here for 30 min, then hidden (R11, R13, R14) | pass | Unit; Preview (saved-weak, find-rough-save-here, find-rough-late) | — |
| 6 | Moving off within 10 s at ±45 m → `saved.moved`, no Save here; no fix in 30 s → `park.noPosition` (R11, R12) | pass | Unit; Preview (saved-moved, park-no-position) | — |
| 7 | Save here replaces position and ±m, keeps parking time and meter, marks exit; a worse exit save keeps the old spot (R13) | pass | Unit; Preview (saved-exit-updated) | Underground car park check from the brief |
| 8 | Car saved: GPS, compass, screen-on off; 2 min hidden or cold start → Find; 30 s → Car saved (R15, R16) | pass | Unit | With the test panel on the phone |
| 9 | Heading function passes every 5.3 test vector, incl. hold-last (R22) | pass | Unit | — |
| 10 | Distance and bearing pass the 5.1 vectors to 0.1 m and 0.1° (R30) | pass | Unit | — |
| 11 | Declination matches every value in NOAA's WMM2025 test-value file within 0.05° (R21) | pass | Unit: all 100 points of NOAA's file plus the 12 from the technical report; field components within 0.01 nT | — |
| 12 | True-north correction on compass headings only (R21) | pass | Unit; Walk (arrow "ahead, slightly right" includes the +4.8° correction) | Arrow check from the brief: is Chrome's heading magnetic? |
| 13 | Wedge ±17° at 30 m and ±11° at 100 m; walking ±24° and ±20.5° (R23) | pass | Unit | — |
| 14 | Buzz: none before a touch; one 60 ms pulse; re-armed after 10° and 3 s; none with Vibration off, in Close view or standing (R3, R24) | pass | Unit | Feel the buzz; silent mode |
| 15 | Close view at 15 m or inside the combined ±m, off above 1.3×; "within about N m" (R25) | pass | Unit; Walk; Preview (close) | Last metres outdoors |
| 16 | Ignore compass, or a missing, null, silent or frozen compass → walking mode: banner, grey arrow and `find.standing`, sentences while walking (R18–R20) | pass | Unit (all five causes); Preview (find-walking, find-standing, close-walking-standing); Walk (silent compass → sentence) | Phone without a compass, if you have one |
| 17 | Compass care after 10 s of steady walking at 35°, not at 25°; goes after 5 s at ≤ 20° (R26) | pass | Unit; Preview (find-compass-care) | Near steel or a charging cable |
| 18 | Found it → History, sensors off, Undo 10 s; History delete with Undo 10 s (R31, R37) | pass | Unit; Walk | — |
| 19 | Refused location → one message with Try again; never asks again by itself (R2, R28) | pass | Unit; Preview (park-location-refused) | Refuse on the phone once |
| 20 | GPS, compass, screen-on start on Find and again when visible; stop on leaving; screen-on released after 10 min idle; refusal → `banner.screen` (R17, R27) | pass | Unit; Preview (find-screen-refused) | Screen stays on; turns off after 10 min idle |
| 21 | One banner at a time in R28's order, incl. far (> 20 km) and no fix (20 s); × hides; location banner has no × (R4, R28, R29) | pass | Unit; Preview (find-far, find-waiting) | — |
| 22 | Meter keeps its end through a reload; Other 1–1440 min or an end time; "Time is up · N min ago" after reopening; `meter.remind.changed` (R5, R32, R33, R35) | pass | Unit; Walk (reload keeps the meter); Preview (find-meter-low, find-time-up) | — |
| 23 | Both calendar-file forms: CRLF, ≤ 75 octets, UTC Z times, UID, DTSTAMP, VALARM, lead from Settings, no location (R34, R36, 5.9) | pass | Unit (+ the spec's 442-byte example byte for byte); Walk (file downloaded) | Meter reminder check from the brief: import, alarm form A or B |
| 24 | CSV header and JSON names; Replace restores identical data; Merge handles duplicates and two current spots; Reset (R38–R40) | pass | Unit (runtime and storage); Walk (export, import with Replace, Reset) | — |
| 25 | Damaged data → Recovery; Download raw copy works before any reset (R42) | pass | Unit (storage and runtime); Preview (recovery) | — |
| 26 | Airplane mode after one visit: opens, saves, guides with GPS; no request to another site; CSP in force (5.12) | pass | Walk (offline reload from the service worker; 57 requests, all same origin); Build (CSP, no inline scripts); Preview (no CSP violations in 114 page loads) | Airplane mode with real GPS |
| 27 | Installable; standalone and portrait; a new version waits for the next cold start (R45, 5.12) | pass | Walk (Chrome reports no installability errors); Build (manifest; the service worker skips waiting only when asked) | Install; update while Find is open |
| 28 | Store build has no Testing section, preview mode or Inspector, no developer text; the test panel writes nothing (R43, R44) | pass | Build (`check:store`, with a positive control on the personal build); Unit (R44) | — |
| 29 | Every preset at 375 px, light and dark, 200 % text without clipping; focus rings; labels; `gap` spacing (3.2) | pass | Preview: 38 presets × 3, no horizontal overflow, no console errors; at 200 % the screens scroll and the big distance wraps (as 3.2 allows). Focus ring 3 px, 2 px offset. Icon-only buttons have labels from CONTENT 10 | Phone's own text-size setting |
| 30 | `npm run check` passes in a folder with spaces; tests through `scripts/run-tests.mjs`; zip without `node_modules`, `dist`, a foreign lock file or logs | pass | Ran in `/tmp/folder with spaces/back-to-car-app`; zip contents listed below | — |

No line failed. Nothing is marked n/a.

## Walk-through (step 05, Verify), desktop Chrome 158, production build

Step 05 asks for: first open, check-in, practice, My effects, CSV export, backup export and import, theme switch, reload during a timer, offline reload. For this app: first open, park, meter and calendar file, Find, reload during Find, walking mode, Close view, Found it with Undo, History, exports, import, colours, offline reload, installability, reset.

| Result | Step | Note |
|---|---|---|
| pass | First open: Park screen (R1) |  |
| pass | Service worker installed (offline after the first visit) | ready |
| pass | Park here → Saving → Car saved by itself at ±6 m held for 3 s (R6–R8) | IndexedDB: 1 active spot, ±6 m |
| pass | Meter 1 h → countdown and Remind me → calendar file (R32, R34) | parking-meter_1634.ics |
| pass | Guide me back → Find: arrow, distance, walking time (R16, R30) | Car ahead, slightly right, 240 metres |
| pass | Reload during Find: opens Find again, the meter keeps its end (R1, R32) | Parking meter: Meter: 1 h |
| pass | No compass events for 3 s → walking mode; walking gives a sentence (R19, R20) | The car is ahead of you. |
| pass | Close view near the car: "within about N m" (R25) |  |
| pass | Found it → toast with Undo; Undo restores the spot and Find (R31) | status found, guided by compass |
| pass | History: the found spot, then its details (R37) |  |
| pass | Export CSV and backup JSON (R38) | back-to-car-data_2026-12-12.csv, back-to-car-backup_2026-12-12.json |
| pass | Import the backup: summary, Replace with a second confirm (R39) |  |
| pass | Colours: Dark, kept after a reload; back to System (DESIGN_SYSTEM §2) |  |
| pass | Offline reload: the app opens from the service worker (5.12) |  |
| pass | Chrome reports the app as installable (5.12) | no installability errors |
| pass | Reset after its confirm: no spots, default settings (R40) |  |
| pass | No request to another site during the whole walk-through (5.12) | 57 requests, all to http://localhost:4181 |
| pass | No page errors or console errors |  |

## Zip contents

The project without `node_modules`, `dist`, `dist-store`, `shots/` or logs. `package-lock.json` is included; it was made in this folder from the public npm registry. `docs/` holds the step 04 spec and content (the tests read CONTENT.md). `tests/fixtures/` holds NOAA's test values.

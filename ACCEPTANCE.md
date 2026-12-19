Project: back-to-car | Step: 07 (rev 4) | Date: 2026-12-19 | Model: Claude Opus 5.5

# Acceptance checklist (PROTOCOL_SPEC section 9, revision 4) with results

**Result:** pass = checked here and passed · fail · n/a = not applicable.
**Checked by:** Unit = automated test with the injected clock and simulated sensors (`npm run check`, 206 tests) · Preview = preview mode in Chrome (`npm run shots`: 43 presets × light, dark and 200 % text, main states also at 200 % with the test panel) · Walk = `npm run walkthrough` on the production build in desktop Chrome with emulated location and a simulated compass (24 steps) · Repro = `scripts/repro-review.mjs`, the step 05 review's interface findings in Chrome, and `scripts/repro-review4.mjs`, those of the second review · Build = `scripts/check-dist.mjs` · Workers = the alarm server in Cloudflare's local runtime (`wrangler dev --local`) against a fake push service (run in revision 3; the server's code has not changed since).
**Phone:** what only your phone can show. Nothing could be run on a phone here, so every "Phone" part is still open. It is not a failure.

| # | Line (short) | Result | Checked by | Phone, still open |
|---|---|---|---|---|
| 1 | Cold start → Park / Find; guiding starts without a tap when location is allowed (R1, R2) | pass | Unit (R1, R2); Walk (first open, reload during Find) | Cold start on the phone; see README deviation 1 |
| 2 | Storage asked in the Park tap; app killed after the first fix leaves an active spot (R6, R7, R41) | pass | Unit (R6, R7, R41; the store survives a new instance); Walk (IndexedDB holds the spot) | Kill the app right after the first fix |
| 3 | `[rev 3]` Saving runs at least 10 s; stops when ±10 m has held 5 s and the best ±m has not improved for 3 s, never on old or waiting fixes; 45 s with a fix, 30 s without; move, hidden; every case of the 5.2 Saving table incl. Network correction and Still improving; Done, Cancel (R8, R10) | pass | Unit (the 5.2 table row by row, the replay fixture); Walk ("hold still" shown, Car saved after 10.6 s at ±6 m, not before 10 s) | Saving and Hard places checks first: is the spot better than in 1.1.0? |
| 4 | ±m never below the best fix, methods A and B; method B test vector (R9) | pass | Unit | — |
| 5 | All fixes above ±30 m → rough, `saved.weak`, "Save this exit" for 30 min, then hidden (R11, R13, R14) | pass | Unit; Preview (saved-weak, find-rough-save-here, find-rough-late) | — |
| 6 | Moving off within 10 s at ±45 m → `saved.moved`, no "Save this exit"; no fix in 30 s → `park.noPosition` (R11, R12) | pass | Unit; Preview (saved-moved, park-no-position) | — |
| 7 | "Save this exit" keeps parking time and meter; a worse exit save keeps a weak spot, but an old spot is replaced by any fresh exit save; never reason moved; refused location → `banner.location`; the 5.2 Exit saving tests (R13) `[rev 2]` | pass | Unit (Exit saving table; finding 12 and E1 reproduced first); Preview (saved-exit-updated) | Underground car park check from the brief |
| 8 | Car saved: GPS, compass, screen-on off; 2 min hidden or cold start → Find; 30 s → Car saved (R15, R16) | pass | Unit | With the test panel on the phone |
| 9 | Heading passes every 5.3 vector incl. hold-last; distance and bearing pass 5.1 to 0.1 m and 0.1° (R22, R30) | pass | Unit | — |
| 10 | Back and overlays: Replace my data → Cancel → back on Import with one entry fewer; Menu → Settings → About → Back → Back, then Back leaves the app; focus stays inside; Escape closes (section 2) `[rev 2]` | pass | Walk (Cancel, then one Back closes Import; Back closes the confirm, then Import; About → Settings → main → Back leaves to the previous page; Escape closes the meter sheet and the Other dialog; the overlay beneath is inert); Repro (finding 7 absent; focus inside the Other dialog) | The phone's Back button and back gesture |
| 11 | Declination matches NOAA's WMM2025 test values within 0.05°; on Find computed from the car's spot before the first fix (R21) | pass | Unit (all 100 points of NOAA's file plus the 12 of the report; X, Y, Z within 0.01 nT; A7 test) | — |
| 12 | True-north correction on compass headings only (R21) | pass | Unit; Walk (arrow "ahead, slightly right" includes the +4.8° correction) | Arrow check from the brief: is Chrome's heading magnetic? |
| 13 | Wedge ±17° at 30 m and ±11° at 100 m; walking ±24° and ±20.5° (R23) | pass | Unit | — |
| 14 | Buzz: none before a touch; one 60 ms pulse; re-armed after 10° and 3 s; none with Vibration off, in Close view, standing, or on History, Settings, Tips, About (R3, R17, R24) `[rev 2]` | pass | Unit (R24; A3: Tips stops the buzz) | Feel the buzz; silent mode |
| 15 | Close view at 15 m or inside the combined ±m, off above 1.3×; "within about N m"; no heading yet → north-up with N, car at its bearing (R25, 3.2) `[rev 2]` | pass | Unit (R25; A5); Preview (close, close-north-up); Repro (idea 3: the car is drawn at 11.40 m on the 40 m rim for a distance of 11.4 m; v1 drew it at 10.93 m) | Last metres outdoors |
| 16 | Walking mode for Ignore compass, missing, null, silent, frozen; no frozen compass angle; one null after valid ones ignored; denied permission → walking, no repeated request (R18–R20) `[rev 2]` | pass | Unit (all causes; findings 5 and 8, E2, E3 reproduced first); Preview (find-walking, find-standing, close-walking-standing); Walk (silent compass → sentence) | Phone without a compass, if you have one |
| 17 | Compass care after 10 s of steady walking at 35°, not at 25°; goes after 5 s at ≤ 20° (R26) | pass | Unit; Preview (find-compass-care) | Near steel or a charging cable |
| 18 | Found it → History, sensors off, Undo 10 s; History delete with Undo 10 s; guidance mode per spot (R31, R37) `[rev 2]` | pass | Unit (finding 11 reproduced first; walking on spot 1 does not mark spot 2; walking survives a reload); Walk (Undo; the spot is stored as "walking" because walking guided it earlier) | — |
| 19 | Refused location → one message with Try again; never asks again by itself (R2, R28) | pass | Unit; Preview (park-location-refused) | Refuse on the phone once |
| 20 | GPS, compass, screen-on start on Find and when visible; stop on leaving, also for History, Settings, Tips, About; start again on `#/`; screen-on released after 10 min idle; refusal → `banner.screen` (R17, R27) `[rev 2]` | pass | Unit (A3, finding 13 reproduced first); Walk (compass listeners: 0 on Tips, 1 back on Find); Repro (finding 13 absent) | Screen stays on; turns off after 10 min idle; compass stops on Settings |
| 21 | One banner at a time in R28's order; × hides; storage and location banners have no ×; after a 10 s hide or with a fix older than 30 s → `find.waiting`, no arrow, distance or buzz (R4, R28, R29) `[rev 2]` | pass | Unit (finding 4 reproduced first; A10 storage banner first, no ×); Preview (find-far, find-waiting) | Lock the phone for a minute on Find |
| 22 | Meter keeps its end through a reload; Other 1–1440 min or an end time (`[rev 3]` also on daylight-saving days); "Time is up · N min ago" with `meter.ended`; `[rev 3]` end alarm once; on Car saved change or clear, with `meter.remind.changed` after "Add to calendar", `meter.remind.old` once that button is gone (R5, R32, R33, R35) | pass | Unit (A11, A12, A18, E4 reproduced first); Walk (pill on Car saved → sheet → 2 h → "No time limit" keeps the note; Other with 0 → the app's message; reload keeps the meter); Repro (finding 6 absent); Preview (saved-meter-reminder, find-time-up) | End buzz once with the screen on |
| 23 | Both calendar-file forms: CRLF, ≤ 75 octets, UTC Z times, UID, DTSTAMP, VALARM, lead from Settings, no location (R34, R36, 5.9) | pass | Unit (+ the spec's 440-byte example byte for byte); Walk (two files downloaded) | Meter reminder check from the brief: import, alarm form A or B |
| 24 | CSV and JSON names; Replace restores identical data; Merge handles duplicates and two current spots; Reset; Reset and Import end Undo; the schemaVersion 0 file is rejected (R38–R40, 5.11) `[rev 2]` | pass | Unit (A9, A15, finding 15 reproduced first); Walk (export, import with Replace, Reset) | — |
| 25 | Data that fails the check → Recovery, raw copy first; storage that cannot open, or still fails after "Delete all and start again" → in-memory mode with `error.noStorage`, never Recovery again (R42) `[rev 2]` | pass | Unit (finding 3: StorageUnavailable, "Delete all and start again" waits for the delete, another tab blocking → `recovery.blocked`); Preview (recovery) | — |
| 26 | Airplane mode after one visit: opens, saves, guides with GPS; no request to another site; CSP in force (5.12) | pass here | Walk (offline reload from the service worker; 70 requests, all same origin); Build (CSP, no inline scripts); Preview (no CSP violations in 153 page loads) | Airplane mode with real GPS |
| 27 | Installable; standalone and portrait; a new version waits for the next cold start (R45, 5.12) | pass here | Walk (Chrome reports no installability errors); Build (manifest; the service worker skips waiting only when asked) | Install; update while Find is open |
| 28 | Store build: no Testing section, preview mode or Inspector, no developer text; ignores testing switches from storage or a backup; the test panel writes nothing (R43, R44) `[rev 2]` | pass | Build (`check:store`); Unit (A14, finding 9; R44) | — |
| 29 | Every preset at 375 px, light and dark and 200 % text: no clipping, overlap or vertical overflow (5.13); Park scrolls; focus rings; labels; `gap` (3.2) `[rev 2]` | pass | Preview: 153 page loads, no horizontal or vertical overflow in boxes that do not scroll, no console errors; Repro (finding 10 absent: at 200 % the banner no longer covers "I parked here", and the line below it scrolls into view). "I parked here" centre at 57 % of the height at normal text. Line heights now grow with the text (README deviation 22) | The phone's largest text size |
| 31 | `[rev 3]` Meter alarm on screen: "soon" at the lead time (sound, short vibration, notice), end alarm (dialog, sound and long vibration until Stop or 60 s); Off and Vibration off give the dialog only; Settings plays and keeps the sound (R33) | pass | Unit (alarm.test.ts with a silent tone maker); Preview (find-alarm, find-meter-soon); Walk (Beeps kept after a reload, Play) | Hear and feel the alarm on Find and Car saved; media volume |
| 32 | `[rev 3]` Build without push settings: no switch, `connect-src 'self'`; with them: exactly that origin, switch shown, About says what is sent; lead and end scheduled, a change replaces them, Found it cancels; failures say so; the service worker's texts match CONTENT 8b (R46) | pass here | Unit; Build (both builds); Chrome on a push build (switch, `push-sw.js` served, About text, "Could not turn on the alarm" when Chrome's push service cannot be reached) | Deploy the server; the notification with the app closed, installed and not installed |
| 33 | `[rev 3]` Server: only push-service addresses and 1–2 times within 25 h, from the app's origin; no subscription keys or plain tokens stored; one empty push with a valid VAPID header per time; nothing kept after the last; late pushes skipped; 410 forgets; 5xx retried (R46) | pass | Unit (alarm.test.ts); Workers (403 for another origin, 204 preflight, delete needs the token, lead push TTL 300 and end push TTL 900 received, VAPID signatures verified, a failed push retried) | — |
| 34 | `[rev 3]` The Sonnet review's findings 1–5 and 8–11 fail on 1.1.0 and pass now; 6 and 7 checked in Chrome | pass | Unit (review3.test.ts: 10 of 11 failed on 1.1.0); Preview (find-save-here-hidden, toasts above the footer at 200 %) | TalkBack on a toast (finding 6) |
| 35 | `[rev 4]` The second review's findings fail on 2.0.0 and pass now | pass | Unit (review4.test.ts: 13 of 14 failed on 2.0.0; the 14th guards a risk of the fix itself); Repro (finding 6, 9 and the circle of 10 shown on 2.0.0, absent now; the sensor start of 10 did not show in Chrome on 2.0.0 either); Chrome on a build with an alarm server, against a fake server (time chosen and app hidden at once → alarm set; Found it without a connection → cancelled at the next start; Reset → cancelled) | "Found it" in an underground car park with the alarm server on |
| 36 | `[rev 4]` No app text uses a word from the column "Not" of WORDING.md; a spot saved at the exit is never called the car on Find | pass | Unit (wording.test.ts); the texts of all 43 preview screens read in Chrome | Chrome's location question on the first tap |
| 30 | `npm run check` passes in a folder whose path has spaces; tests through `scripts/run-tests.mjs`; zip without `node_modules`, `dist`, a foreign lock file or logs | pass | Revision 4: ran in a folder with spaces from the zip after `npm ci`, and from `back-to-car-app_SOURCE.md` alone after `npm install` (PNGs missing → warnings only) | — |

No line failed. Nothing is marked n/a. Lines 26, 27 and 32 say "pass here": the desktop part passed; the spec checks them on the phone.

## Revision 4: findings reproduced first, then fixed

The findings of REVIEW_AND_FIX_INSTRUCTIONS.md were written as tests (`tests/review4.test.ts`) and run against the 2.0.0 code first: 13 of the 14 tests failed. The interface findings were checked with `scripts/repro-review4.mjs` on both builds. Details, and what was decided differently from the review: `FIX_REPORT_rev4.md`. All 55 findings of the language review are applied; CONTENT.md marks the texts with `[rev 4]`.

## Revision 3: findings reproduced first, then fixed

The Sonnet review's findings were written as tests (`tests/review3.test.ts`) and run against the 1.1.0 code first: 10 of the 11 tests failed (finding 11 because 1.1.0 had no guarded file read at all); the 11th, the 23-hour day of finding 9, passes on 1.1.0 too, so that behaviour was kept. Details and the decisions behind each fix: `FIX_REPORT.md`.

## Revision 2 history

### Step 05 review findings: reproduced first, then fixed

As REVIEW_TRIAGE section 5 asks. Engine findings were written as tests and run against the version 1.0.0 code first: 36 tests failed, and `tests/runtime.test.ts` (findings 3, 9, 11b, 15a) did not load because the storage error type did not exist yet. Interface findings were reproduced in Chrome against the 1.0.0 build with `scripts/repro-review.mjs`.

| Finding | Before (1.0.0) | Now (1.1.0) | Fix |
|---|---|---|---|
| 1, 2, idea 5 | Tests failed: a bounced first fix made later good fixes a "move"; stop after 0.2 s | Tests pass, incl. the replay fixture | A1 |
| 3 | Test file did not load | Pass: in-memory mode, Start again waits | A10 |
| 4 | Tests failed: old fix shown after sleep | Pass | A4 |
| 5 | Tests failed: car drawn straight ahead without heading; frozen angle kept | Pass | A5, A4 |
| 6 | Chrome: no pill, no chips on Car saved with a meter | Absent | A11 |
| 7 | Chrome: one Back closed Import and the confirm | Absent | A16 |
| 8, E2, E3 | Tests failed | Pass | A6 |
| 9 | Test file did not load | Pass | A14 |
| 10 | Chrome: at 200 % the banner covered Park here | Absent | A13 |
| 11 | Tests failed: walking stuck to the next spot; Undo alive after Reset and Import | Pass | A8, A9 |
| 12, E1 | Tests failed | Pass | A2 |
| 13 | Chrome: compass listener still attached on Tips | Absent (0 on Tips) | A3 |
| 14 | Tests failed: no `wmm` key; Car saved values ticking | Pass | A17 |
| 15 | Tests failed: schemaVersion 0 accepted; writes not checked | Pass | A15, 5.8 |
| 16 | Chrome: browser validation for 0, Escape did nothing, radiogroups unlabelled | Absent | A16, polish |
| E4 | Test failed: meter end could repeat | Pass | A18 |
| idea 3 | Chrome: car drawn at 10.93 m for 11.4 m | Exact (11.40 m) | Scale from the drawn rim |

Found by the walk-through and fixed: after Remind me, a chip's meter end (with milliseconds) hid `meter.remind.changed`, and a second change hid it again (README deviation 21). Both now have tests.

## Walk-through, desktop Chrome, production build (revision 4, 2026-12-19)

| Result | Step | Note |
|---|---|---|
| pass | First open: Park screen (R1) |  |
| pass | Service worker installed (offline after the first visit) | ready |
| pass | I parked here → Saving → "hold still", then Car saved by itself after at least 10 s at ±6 m (R6–R8, rev 3) | IndexedDB: 1 active spot, ±6 m, after 10.6 s |
| pass | Meter 1 h → countdown and Add to calendar → calendar file (R32, R34) | parking-time_1247.ics |
| pass | Car saved with a meter: pill opens the sheet; 2 h, then No time limit keeps the calendar note (R32, R35 rev 2) | pill → sheet → 2 h → No time limit; note kept on Car saved |
| pass | Other: 0 minutes shows the app message; Escape closes; 1 h and Add to calendar again (R32, finding 16) |  |
| pass | Guide me back → Find: arrow, distance, walking time (R16, R30) | Car ahead, slightly right, 240 metres |
| pass | Tips stops the compass; Back to Find starts it again (A10, finding 13) | listeners on Tips 0, back on Find 1 |
| pass | Reload during Find: opens Find again, the meter keeps its end (R1, R32) | Parking: 1 h left |
| pass | No compass events for 3 s → walking mode; walking gives a sentence (R19, R20) | The car is ahead of you. |
| pass | Close view near the car: "within about N m" (R25) |  |
| pass | Found it → toast with Undo; Undo restores the spot and Find (R31) | status found, guided by walking |
| pass | History: the found spot, then its details (R37) |  |
| pass | Export CSV and backup JSON (R38) | back-to-car-data_2026-12-19.csv, back-to-car-backup_2026-12-19.json |
| pass | Import the backup: summary, Replace with a second confirm (R39) |  |
| pass | Back and overlays: Cancel on the confirm, then one Back closes Import; Back closes one layer at a time (A16, acceptance 10) | Cancel → one Back closes Import; Back: confirm, then Import; still on #/settings |
| pass | Alarm sound: Beeps is kept after a reload; Play does not error (R33 rev 3) | Beeps kept, back to Chime |
| pass | Colours: Dark, kept after a reload; back to System (DESIGN_SYSTEM §2) |  |
| pass | Offline reload: the app opens from the service worker (5.12) |  |
| pass | Chrome reports the app as installable (5.12) | no installability errors |
| pass | Back from About → Settings → main, then Back leaves the app (A11, finding 7) | About → Settings → main → left the app |
| pass | Reset after its confirm: no spots, default settings (R40) |  |
| pass | No request to another site during the whole walk-through (5.12) | 81 requests, all to http://localhost:4181 |
| pass | No page errors or console errors |  |

## Zip contents

The project without `node_modules`, `dist`, `dist-store`, `shots/`, `.git` or logs. `package-lock.json` is included; it was made in this folder from the public npm registry. `docs/` holds the spec and content, revision 4 (the tests read CONTENT.md and WORDING.md). `server/` holds the optional alarm server (its own `package.json`; nothing installed). `tests/fixtures/` holds NOAA's test values. The install screenshots were taken again in revision 4, because the texts on them changed. `docs/REVIEW_TRIAGE.md` from step 04 is not included: it was not in the material for this step.

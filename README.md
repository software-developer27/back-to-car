Project: back-to-car | Step: 05 (rev 2) | Date: 2026-12-12 | Model: Claude Opus 5.5

# Back to Car

Save where you parked with one tap, then follow an arrow back: distance, walking time and an honest ±m, with a faint wedge that shows how sure the direction is. Near the car, a to-scale close view replaces the arrow. An optional parking-meter countdown hands a reminder to the phone's calendar. Installable web app for Chrome on Android; works offline; everything stays on the phone.

Built from `docs/PROTOCOL_SPEC.md` (rules R1–R45) and `docs/CONTENT.md` (every text), step 04 of the pipeline, **revision 2**: the review's amendments A1–A18 (`docs/REVIEW_TRIAGE.md`) are built in. Version 1.1.0.

## Run it

Needs **Node 20.19 or newer** (Vite 7).

```
npm install
npm run check      # typecheck + 159 tests + production build + build checks (personal and store build)
npm run dev        # http://localhost:5173
```

### On your phone

Chrome gives location, compass and screen-on **only to secure pages**. `npm run dev -- --host` and opening `http://192.168.x.x:5173` on the phone will *not* work (no location). Two ways that do:

1. **USB, no hosting.** Phone: Developer options → USB debugging on. Computer: Chrome → `chrome://inspect` → *Port forwarding* → add `5173` → `localhost:5173`, tick *Enable port forwarding*. Phone: open `http://localhost:5173` in Chrome. Localhost counts as secure.
2. **Hosted, HTTPS** (below). This is also the way to install it on the home screen and use it every day.

### Host it free

**Cloudflare Pages** (recommended: the app gets an address of its own, `https://back-to-car-app.pages.dev`):

1. Push this folder to a private GitHub repo `back-to-car-app`.
2. Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git → the repo.
3. Build command `npm run build`, output directory `dist` (for the store version: `npm run build:store`, output `dist-store`). Environment variable `NODE_VERSION` = `22`.
4. Open the address in Chrome on the phone → menu → *Install app* (or Settings → *Install Back to Car*).

**GitHub Pages** also works (`base` is relative), but project sites share one address (`https://<you>.github.io`) with your other GitHub Pages apps. Browser storage, permissions and "clear site data" are per address, so the spec wants one app per address: use GitHub Pages only with a custom domain or if this is your only Pages app.

Anyone with the link can open the app, but your spots never leave the phone: the app has no server and the Content Security Policy blocks every request to another site.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server (no CSP, no service worker) |
| `npm run check` | Typecheck, all tests (`scripts/run-tests.mjs`), production build, `scripts/check-dist.mjs` for the personal and the store build. Must pass before delivery |
| `npm test` | Tests only; `npm test -- wmm` runs files whose name contains `wmm` |
| `npm run build` / `npm run preview` | Personal build in `dist/` / serve it |
| `npm run build:store` | Store build in `dist-store/`: no Testing section, preview mode or Inspector (R43) |
| `npm run shots` | Optional: screenshots of every preview state at 375 px, light, dark and 200 % text (main states also with the test panel open) → `shots/`; reports console errors, CSP violations, clipping and overflow (an element taller or wider than a box that does not scroll, 5.13). `-- --install` also renews the install screenshots. Needs `npm run build` first and a Chromium (`npx playwright install chromium`, or your Chrome) |
| `npm run walkthrough` | Optional: the walk-through below, in Chrome, on the production build → `shots/walkthrough.md` |
| `npm run content-diff` | Lists texts in the app that differ from `docs/CONTENT.md` |
| `npm run icons` | Redraws the PNG icons from the SVG design in `scripts/make-icons.mjs` |
| `npm run source` | Writes `back-to-car-app_SOURCE.md`: every source file in one document, for a reviewer, with `docs/CONTENT.md` and the WMM test files so the reviewer can run `npm run check` (missing PNGs only warn) |

## Testing tools

- **Settings → Testing** (personal build only): Test panel, Ignore compass, Park method A/B, Calendar alarm form A/B, True-north correction, Open preview states. Defaults as in the spec.
- **Test panel:** live numbers at the bottom of the main screen; **Copy** puts one line `t=… state=… key=value …` on the clipboard for your quality-check notes. Stores nothing (R44).
- **Preview mode:** `?mode=preview&preset=<name>#/<route>` opens any state with simulated sensors, in-memory storage and a fixed clock (12 Dec 2026, 14:32). A slider at the bottom turns the simulated phone. Presets (40): park, park-first-use, park-no-position, park-location-refused, saving-waiting, saving-improving, saving-good, saved, saved-meter, saved-weak, saved-old, saved-moved, saved-exit-updated, saved-meter-reminder, find-waiting, find-start, find-compass, find-wide-wedge, find-walking, find-standing, find-rough-save-here, find-rough-late, find-far, find-compass-care, find-screen-refused, find-buzz-hint, find-meter-low, find-time-up, close, close-north-up, close-walking-standing, found-undo, history-empty, history-list, history-detail, settings, settings-testing, tips, about, recovery. Add `&panel` to show the test panel.
- **Inspector** `#/inspect`: every string by key, and a link to every preset.

## How the content is organised

| Where | What | How to edit |
|---|---|---|
| `src/data/content.ts` | Every text the app shows, by the keys of CONTENT.md; the 11 tips; the CSV header; calendar texts and file names | Change any wording; keep the keys. `npm test` fails if a key from `docs/CONTENT.md` is missing; `npm run content-diff` lists wording that differs from CONTENT.md |
| `src/data/wmm/WMM.COF` | NOAA's WMM2025 coefficients (byte-identical to the file you downloaded) | In 2030: replace with WMM2030's file, and `tests/fixtures/WMM2025_TestValues.txt` with the new test values (adjust the file name in `tests/wmm.test.ts`) |
| `src/engine/format.ts` | Number, time and date formats (CONTENT section 0) | — |
| `src/ui/index.css`, `tailwind.config.ts` | Colour tokens, light and dark | Accent #1E7FA6; text-only blue in dark mode #3E9BC4 |
| `public/icons/*.png`, `public/favicon.svg` | Icons | `npm run icons` |
| `public/screenshots/*.png` | Install screenshots (Park, Find, Close view) | `npm run build && npm run shots -- --install`, then build again |

**Code layers** (ENGINE_PATTERNS §2): `src/engine` pure logic with an injected clock (geo maths, heading, WMM, park combiner, guidance, banners, meter, calendar file, CSV, backup, and `session.ts`, the main screen's state machine) · `src/sensors` real and simulated GPS, compass, screen-on, vibration · `src/storage` IndexedDB (`idb`), versioned, with recovery · `src/state` the runtime that connects engine, sensors and storage · `src/ui` screens and components · `src/ui/inspector` · `src/preview` presets. The engine never touches the browser, so every rule is tested in Node.

## Rule → test

Every rule has at least one automated test; `tests/rules.test.ts` fails if one has none.

| Rule | Tests (file: title) |
|---|---|
| R1 cold start | session.test.ts: “R1 cold start: no active spot → Park; an active spot → Find (accept…” |
| R2 Find starts | session.test.ts: “R2 Find starts by itself when location is allowed; Start for prompt…”<br>session.test.ts: “R2/acceptance 19: refused location → one message with Try again; ne…” |
| R3 a touch retries | session.test.ts: “R3 a touch unlocks buzz and retries screen-on” |
| R4 far banner | session.test.ts: “R4 far: above 20 km shows banner.far; × hides it until Find is left” |
| R5 meter ended while closed | session.test.ts: “R5 a meter that ended while the app was closed shows "Time is up · …” |
| R6 Park here tap | session.test.ts: “R6 Park here: persistent storage asked in the same tap, then watchP…”<br>session.test.ts: “R6 location refused during Saving → banner on Park; Park here retries” |
| R7 first fix saves | session.test.ts: “R7 the first usable fix creates the active spot at once; updates at…”<br>store.test.ts: “R7/acceptance 2: a spot written once survives the app being killed …” |
| R8 Saving stops | combiner.test.ts: “R8, R10 table "Old first fix": not moved, not old; spot at 0.5 m, ±5 m”<br>combiner.test.ts: “R8, R10 table "Moving fix": no stop at 2 s; Done → spot at 0, ±8 m”<br>combiner.test.ts: “R8(a) table "Fast pair": stops at 3.1 s, not before”<br>(+14 more) |
| R9 estimate A/B | combiner.test.ts: “R9 method B test vector (5.2): weighted mean 4.1 m east, third fix …”<br>combiner.test.ts: “R9 method A: smallest ±m, the newest on a tie; ±m never below the b…”<br>session.test.ts: “R9 ±m shown never drops below the best single fix, method A and B (…” |
| R10 movement and old fixes | combiner.test.ts: “R8, R10 table "Old first fix": not moved, not old; spot at 0.5 m, ±5 m”<br>combiner.test.ts: “R8, R10 table "Moving fix": no stop at 2 s; Done → spot at 0, ±8 m”<br>combiner.test.ts: “R8(a), R10 table "Two old good fixes": no stop by (a)”<br>(+3 more) |
| R11 rough mark | combiner.test.ts: “R11 rough mark and reasons; R13 an exit save never gets reason "moved"”<br>session.test.ts: “R11 weak: every fix above ±30 m → rough, saved.weak, Save here for …”<br>session.test.ts: “R11 old fix → saved.old with its age”<br>(+1 more) |
| R12 no position | combiner.test.ts: “R12: nothing usable → no result”<br>session.test.ts: “R8(e), R12 the page hidden ends Saving; hidden before any fix saves…”<br>session.test.ts: “R11, R12 moving off within 10 s with ±45 m → saved.moved and no Sav…” |
| R13 Save here | combiner.test.ts: “R11 rough mark and reasons; R13 an exit save never gets reason "moved"”<br>review.test.ts: “R13 A2: an old spot is replaced by any fresh exit save, whatever it…”<br>review.test.ts: “R13 A2: weak ±60 plus an exit save of ±45 that ends by a move withi…”<br>(+4 more) |
| R14 30 min for Save here | session.test.ts: “R13, R14 Save here only for weak or old, within 30 min of the first…” |
| R15 Car saved: no sensors | session.test.ts: “R15 Car saved runs no sensors; R16 2 min hidden → Find, 30 s → stil…” |
| R16 Car saved → Find | review.test.ts: “R16 A3: Car saved turning into Find while off the main route starts…”<br>session.test.ts: “R15 Car saved runs no sensors; R16 2 min hidden → Find, 30 s → stil…”<br>session.test.ts: “R16 Guide me back → Find” |
| R17 Find sensors | review.test.ts: “R17 A3: opening Tips from Find stops GPS, compass, screen-on and bu…”<br>session.test.ts: “R17 sensors start on Find, stop when hidden and on leaving, start a…” |
| R18 heading source | review.test.ts: “R18 A4: when the source switches from compass to walking, the compa…”<br>session.test.ts: “R18, R19 Ignore compass → walking mode with the compass-ignored banner” |
| R19 no compass | heading.test.ts: “R19: missing compass, null alpha, silent, frozen and the switch”<br>review.test.ts: “R19 A6: valid events, then one null → the compass stays”<br>review.test.ts: “R19 A6: beta wrapping from 179° to −179° counts as 2°, not 358° (no…”<br>(+4 more) |
| R20 walking heading | guidance.test.ts: “R20 walking heading: coords.heading when moving, else the course fr…”<br>session.test.ts: “R20 walking mode: grey arrow and find.standing while standing, sent…” |
| R21 declination | review.test.ts: “R21 A7: declination is computed from the car when Find starts, befo…”<br>review.test.ts: “R21 A7: θ_head right after the first fix is not inflated by the dec…”<br>session.test.ts: “R21 true north: declination added to compass headings only, never t…” |
| R22 smoothing | heading.test.ts: “heading for any hold passes the 5.3 test vectors, including hold-la…”<br>heading.test.ts: “R22 smoothing: α = 1 − e^(−Δt/0.25 s) on sine and cosine, wraps thr…”<br>session.test.ts: “R22 heading keeps its last value when the phone is held so the head…” |
| R23 wedge | guidance.test.ts: “3c examples: θ with ±8 m at both ends, compass and walking (accepta…”<br>session.test.ts: “R23 wedge: ±θ with a steady compass at 30 m and 100 m; none while s…” |
| R24 buzz | guidance.test.ts: “R24 buzz: one pulse on entering; re-armed only after leaving by 10°…”<br>session.test.ts: “R24 buzz: none before the first touch; one 60 ms pulse; none with V…” |
| R25 Close view | guidance.test.ts: “R25 Close view: on at max(15 m, c), off above 1.3 T; radius from th…”<br>review.test.ts: “R25 A5: car due south at 10 m, no compass, no walking yet → north-u…”<br>session.test.ts: “R25 Close view at 15 m or inside the combined ±m; "within about N m…” |
| R26 compass care | guidance.test.ts: “R26 compass care: 10 s above 30° shows it, not at 25°; 5 s at ≤ 20°…”<br>session.test.ts: “R26 compass care through the engine: steady walking with a 35° diff…” |
| R27 screen-on | session.test.ts: “R27 screen-on released after 10 min idle; a touch asks again; refus…”<br>session.test.ts: “R27 GPS jitter is not activity; a real move is” |
| R28 banners | guidance.test.ts: “R28 banners: one at a time in order; × hides; location banner has no ×”<br>review.test.ts: “R28, R42 A10: in in-memory mode error.noStorage is the first banner…”<br>session.test.ts: “R28 one banner at a time; the location banner has no × (acceptance 21)” |
| R29 waiting | review.test.ts: “R29 A4: after a hide of 10 s or more the last fix is dropped: waiti…”<br>review.test.ts: “R29 A4: a 5 s hide keeps the fix”<br>review.test.ts: “R29 A4: while visible, a fix that arrived more than 30 s ago counts…”<br>(+1 more) |
| R30 rounding | format.test.ts: “±m rounds up; above 100 m to 10 m (CONTENT 0, R30)”<br>format.test.ts: “distance bands, including the band promotion (3c, R30)”<br>session.test.ts: “R30 distance, time and ±m on Find” |
| R31 Found it | review.test.ts: “R31 A8: spot 1 guided by walking, spot 2 by compass → spot 2 is sto…”<br>review.test.ts: “R31 A8: walking on a spot counts across a reload of the app”<br>session.test.ts: “R31 Found it: History, sensors off, Undo 10 s restores the spot and…”<br>(+1 more) |
| R32 meter choices | files.test.ts: “R32 Other: 1–1440 minutes or an end time; earlier means tomorrow”<br>review.test.ts: “R32 A11: on Car saved a set meter can be changed and cleared”<br>session.test.ts: “R32 the meter is set as an absolute end on Saving (before the first…” |
| R33 countdown | files.test.ts: “R33 countdown in whole minutes, rounded up”<br>review.test.ts: “R33 A12: once the meter has ended, the view says ended (meter.ended…”<br>review.test.ts: “R33 A18: the end buzz and meter.timeUp happen once per meter end, i…”<br>(+2 more) |
| R34 Remind me | files.test.ts: “R34 Remind me needs 3 min left; lead = min(setting, minutes left − …”<br>session.test.ts: “R34 Remind me: calendar file download, reminder made, lead from Set…” |
| R35 meter changed | review.test.ts: “R35 A11: after Remind me, No meter shows meter.remind.changed”<br>review.test.ts: “R35 A11: after Remind me, a new chip end with milliseconds still sh…”<br>review.test.ts: “R35 A11: Remind me, then 2 h, then No meter: the note stays until a…”<br>(+1 more) |
| R36 lead time | files.test.ts: “R34 Remind me needs 3 min left; lead = min(setting, minutes left − …” |
| R37 History | runtime.test.ts: “R37 History: current spot first, then found and replaced, newest fi…” |
| R38 export | files.test.ts: “R38 CSV: header from CONTENT 8, one row per spot, yes/no, empty for…”<br>files.test.ts: “R38 file names use the local date (CONTENT 8)”<br>runtime.test.ts: “R38, R39/acceptance 24: export JSON, then Replace restores identica…” |
| R39 import | files.test.ts: “R39 backup check: not a backup, newer, damaged; unknown fields igno…”<br>files.test.ts: “R39 merge: new ids added, later updatedAt wins, two active spots → …”<br>runtime.test.ts: “R38, R39/acceptance 24: export JSON, then Replace restores identica…”<br>(+3 more) |
| R40 reset | review.test.ts: “R40 A9: re-initialising (Reset, Import) ends any open Undo”<br>runtime.test.ts: “R40 Reset: no spots, the active one too, and default settings (acce…”<br>runtime.test.ts: “R40 A9: Found it → Reset within 10 s → Undo is gone and nothing com…”<br>(+1 more) |
| R41 persistent storage | runtime.test.ts: “R41 persistent storage is asked in the Park tap and by Ask again” |
| R42 recovery | review.test.ts: “R28, R42 A10: in in-memory mode error.noStorage is the first banner…”<br>runtime.test.ts: “R42 damaged data opens Recovery; Download raw copy works before any…”<br>runtime.test.ts: “R42 A10: storage that cannot open at all → the app runs on in-memor…”<br>(+6 more) |
| R43 store build | runtime.test.ts: “R43 A14: a store build runs with the default testing switches, what…”<br>scripts/check-dist.mjs (npm run check) |
| R44 test panel stores nothing | runtime.test.ts: “R44 the test panel and Copy store nothing (acceptance 28)” |
| R45 updates wait | scripts/check-dist.mjs (npm run check) |

Also tested: all spec test vectors (distance/bearing 5.1, heading 5.3, method B 5.2, the Saving and Exit saving tables of 5.2 with the replay fixture, θ examples 3c, the 442-byte calendar file 5.9), each review finding reproduced as a failing test before its fix (`tests/review.test.ts`), every value in NOAA's WMM2025 test-value file (declination within 0.05°; X, Y, Z within 0.01 nT), all CONTENT keys, storage against an in-memory IndexedDB.

## Deviations from the spec

Numbers are kept from version 1.0.0 so the review's references still match. **No longer deviations:** 2 (first move fix kept) and 16 (Close view north-up before any heading) are now in the spec (rev 2, A1 and A5); 3 (one stray fix) is replaced by the spec's settled / stray / move rule (R8 d, R10).

| # | Spec | Built | Why |
|---|---|---|---|
| 1 | R2: Start button when `DeviceOrientationEvent.requestPermission` exists and is not granted | The app asks once **without a tap**; Start only if the browser refuses without a gesture. "denied" → walking mode (R19 rev 2) | Chrome 158 (desktop and Android emulation, checked 2026-12-12) has the function and answers "granted" without a tap; as written, Find would never start by itself [unsure until checked on your phone] |
| 4 | R19: once detected (other than silent), walking mode lasts for the session | True for a missing, null, frozen or denied compass; the **Ignore compass** switch applies live | So you can switch it off again while testing |
| 5 | Fixes used | Method A always 1 (the single best fix) | Literal reading of "fixes in the estimate" |
| 6 | R31: reminder note "if its alarm time is still ahead" | Shown while the meter end is ahead | The alarm time is not stored; the event stays in the calendar until the meter end anyway |
| 7 | History "Replaced" time | The spot's last change (`updatedAt`) | No separate field in the data model |
| 8 | Saving status | "Saved · ±m · improving" until the shown ±m reaches 10 m, then "Saved · ±m" with the check mark | Spec did not say when the final line shows |
| 9 | Icons exported to PNG at build time | Drawn once by `npm run icons` and committed | No native image library in the build (simpler on Windows) |
| 10 | `WMM.COF` precached as a file | Bundled into the app's JavaScript (`?raw`) | Same effect (offline, one file to replace), simpler |
| 11 | Open-source licences page | `licences.txt`, generated at build time, linked from About | No extra route |
| 12 | `about.venessMit` | Not shown | The formulas were written from scratch; no code copied |
| 13 | Accent #1E7FA6 for all blue | Text-only blue #3E9BC4 in dark mode | Your answer Q1 = B: 5.9:1 instead of 3.6:1 on dark cards |
| 14 | CSP meta tag | Only in production builds | The dev server needs inline scripts |
| 15 | R33 at 0 | "Time is up" for the first minute, then "Time is up · N min ago" | `{ago}` is at least 1 min |
| 17 | 200 % text | Screens scroll; the big distance may wrap; choice buttons and test-panel values wrap to more lines | As 3.2 allows |
| 18 | Numbers and units | Never split across lines on screen (non-breaking space) | "±45 / m" looked broken |
| 19 | Arrow size | The arrow fills 74 % of the wedge's radius | A narrow (sure) wedge is still visible beyond the tip |
| 20 | Data model: `guidanceMode` "set at Found it" | Walking is written to the spot the moment it drives the arrow; Found it sets `compass` if nothing was written | R31 rev 2 counts walking "since it was saved", so it must survive a reload (A8). The record belongs to the spot: a new spot starts empty, and an imported spot brings its own, so Replace gives back identical data (acceptance 24) |
| 21 | R35: the note after changing or clearing the meter | The note stays through further changes (2 h, then No meter) until a new Remind me | The old calendar event is still there; found by the walk-through |
| 22 | Line heights | Relative to the font size (Tailwind's `text-*` sizes redefined) | Fixed line heights cut text off at 200 % text (5.13 check) |

## Small additions

Tooling only, no features beyond the spec: the end-to-end walk-through script (23 steps, including the rev 2 checks for Back, overlays, the meter on Car saved and sensors on Tips), `scripts/repro-review.mjs` (reproduces the review's interface findings 6, 7, 10, 13 and 16 in Chrome; all absent now), `content-diff`, the rule-coverage test, `check-dist` (CSP, manifest, service worker, store build), 200 % text screenshots, the heading slider in preview mode, two presets (`close-north-up`, `saved-meter-reminder`) and `&panel` in preview mode.

## Still to check on your phone

The brief's seven quality checks, and the phone parts of `ACCEPTANCE.md`: real GPS accuracy and timing, whether Chrome's compass heading is magnetic (then true-north correction on is right), the buzz, screen-on and its 10-minute release, the calendar-file import (alarm form A or B), airplane mode, installing and an update while Find is open, whether `DeviceOrientationEvent.requestPermission` behaves on the phone as in desktop Chrome (deviation 1), and the rev 2 items that need a real phone: the phone's Back button through Menu, sheets and dialogs (A11), the Park screen at the phone's largest text size (A13), and that the compass stops on Tips, Settings and History (A10).

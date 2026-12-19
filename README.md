Project: back-to-car | Step: 07 (fix round, rev 4) | Date: 2026-12-19 | Model: Claude Opus 5.5

# Back to Car

Save where you parked with one tap, then follow an arrow back: distance, walking time and an honest ±m, with a coloured area that shows how sure the direction is. Near the car, a round to-scale view replaces the arrow. An optional parking-time countdown rings an alarm while the app is on screen and hands a reminder to the phone's calendar; with the optional alarm server it also alerts you when the app is closed. Installable web app for Chrome on Android; works offline; your spots stay on the phone.

Built from `docs/PROTOCOL_SPEC.md` (rules R1–R46) and `docs/CONTENT.md` (every text), **revision 4** (second review and language review; `FIX_REPORT_rev4.md` has the details). The words on screen follow `WORDING.md`. Version 2.1.0.

## Run it

Needs **Node 20.19 or newer** (Vite 7).

```
npm install
npm run check      # typecheck + all tests + production build + build checks (personal and store build)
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

Anyone with the link can open the app, but your spots never leave the phone: the Content Security Policy blocks every request to another site.

### Closed-app alarm (optional, revision 3)

To get the meter alarm with the app closed, deploy the small alarm server in `server/` (Cloudflare Worker, free plan) and give the app's build two variables, `VITE_PUSH_URL` and `VITE_VAPID_PUBLIC_KEY`: steps in `server/README.md`. The server stores only a push address and one or two times per meter and deletes them after the last alarm; it never receives a position. Without these variables the build has no alarm server at all: no switch in Settings, and the CSP stays `connect-src 'self'`.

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
| `node scripts/repro-review4.mjs` | Optional: checks the second review's interface findings 6, 9 and 10 in Chrome, on the build |
| `npm run content-diff` | Lists texts in the app that differ from `docs/CONTENT.md` |
| `npm run icons` | Redraws the PNG icons from the SVG design in `scripts/make-icons.mjs` |
| `npm run vapid-keys` | Makes the key pair for the optional alarm server (`server/README.md`) |
| `npm run source` | Writes `back-to-car-app_SOURCE.md`: every source file in one document, for a reviewer, with `docs/CONTENT.md` and the WMM test files so the reviewer can run `npm run check` (missing PNGs only warn) |

## Testing tools

- **Settings → Testing** (personal build only): Test panel, Ignore compass, Park method A/B, Calendar alarm form A/B, True-north correction, Open preview states. Defaults as in the spec.
- **Test panel:** live numbers at the bottom of the main screen; **Copy** puts one line `t=… state=… key=value …` on the clipboard for your quality-check notes. Stores nothing (R44).
- **Preview mode:** `?mode=preview&preset=<name>#/<route>` opens any state with simulated sensors, in-memory storage and a fixed clock (12 Dec 2026, 14:32). A slider at the bottom turns the simulated phone. Presets (43): park, park-first-use, park-no-position, park-location-refused, saving-waiting, saving-improving, saving-good, find-alarm, find-meter-soon, find-save-here-hidden (revision 3), saved, saved-meter, saved-weak, saved-old, saved-moved, saved-exit-updated, saved-meter-reminder, find-waiting, find-start, find-compass, find-wide-wedge, find-walking, find-standing, find-rough-save-here, find-rough-late, find-far, find-compass-care, find-screen-refused, find-buzz-hint, find-meter-low, find-time-up, close, close-north-up, close-walking-standing, found-undo, history-empty, history-list, history-detail, settings, settings-testing, tips, about, recovery. Add `&panel` to show the test panel.
- **Inspector** `#/inspect`: every string by key, and a link to every preset.

## How the content is organised

| Where | What | How to edit |
|---|---|---|
| `src/data/content.ts` | Every text the app shows, by the keys of CONTENT.md; the 11 tips; the CSV header; calendar texts and file names | Change any wording, following `WORDING.md`; keep the keys. `npm test` fails if a key from `docs/CONTENT.md` is missing or a text uses a word from the column "Not" of `WORDING.md`; `npm run content-diff` lists wording that differs from CONTENT.md |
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
| R1 cold start | session.test.ts: “R1 cold start: no active spot → Park; an active spot → Find (acce…” |
| R2 Find starts | session.test.ts: “R2 Find starts by itself when location is allowed; Start for prom…”<br>session.test.ts: “R2/acceptance 19: refused location → one message with Try again; …” |
| R3 a touch retries | session.test.ts: “R3 a touch unlocks buzz and retries screen-on” |
| R4 far banner | session.test.ts: “R4 far: above 20 km shows banner.far; × hides it until Find is le…” |
| R5 meter ended while closed | session.test.ts: “R5 a meter that ended while the app was closed shows "Time is up …” |
| R6 "I parked here" tap | session.test.ts: “R6 I parked here: persistent storage asked in the same tap, then …”<br>session.test.ts: “R6 location refused during Saving → banner on Park; I parked here…” |
| R7 first fix saves | review3.test.ts: “R7, R11 F5: a spot stored at a poor first fix is marked rough, so…”<br>review3.test.ts: “R7, R9 F1: a fix with accuracy 0 never gives a spot that the load…”<br>session.test.ts: “R7 the first usable fix creates the active spot at once; updates …”<br>(+1 more) |
| R8 Saving stops | combiner.test.ts: “R8(a) a fix in use above 10 m ends the run of good fixes”<br>combiner.test.ts: “R8(a) rev 3 table "Fast pair": the good run must have lasted 5 s …”<br>combiner.test.ts: “R8(a) rev 3: no stop while the best ±m is still improving by 1 m …”<br>(+17 more) |
| R9 estimate A/B | combiner.test.ts: “R9 method A: smallest ±m, the newest on a tie; ±m never below the…”<br>combiner.test.ts: “R9 method B test vector (5.2): weighted mean 4.1 m east, third fi…”<br>review3.test.ts: “R7, R9 F1: a fix with accuracy 0 never gives a spot that the load…”<br>(+2 more) |
| R10 movement and old fixes | combiner.test.ts: “R10 a waiting fix is used only when saving ends for another reaso…”<br>combiner.test.ts: “R10 moved while no fix is in use: the first move fix is saved, ro…”<br>combiner.test.ts: “R10 rev 3 finding 1: cleanFix drops fixes without a position and …”<br>(+5 more) |
| R11 rough mark | combiner.test.ts: “R11 rough mark and reasons; R13 an exit save never gets reason "m…”<br>review3.test.ts: “R7, R11 F5: a spot stored at a poor first fix is marked rough, so…”<br>session.test.ts: “R11 old fix → saved.old with its age”<br>(+2 more) |
| R12 no position | combiner.test.ts: “R12: nothing usable → no result”<br>session.test.ts: “R11, R12 moving off within 10 s with ±45 m → saved.moved and no S…”<br>session.test.ts: “R8(e), R12 the page hidden ends Saving; hidden before any fix sav…” |
| R13 Save this exit | combiner.test.ts: “R11 rough mark and reasons; R13 an exit save never gets reason "m…”<br>review.test.ts: “R13 A2: an old spot is replaced by any fresh exit save, whatever …”<br>review.test.ts: “R13 A2: location refused during Exit saving → back where you came…”<br>(+7 more) |
| R14 30 min for Save this exit | session.test.ts: “R13, R14 Save this exit only for weak or old, within 30 min of th…” |
| R15 Car saved: no sensors | session.test.ts: “R15 Car saved runs no sensors; R16 2 min hidden → Find, 30 s → st…” |
| R16 Car saved → Find | review.test.ts: “R16 A3: Car saved turning into Find while off the main route star…”<br>session.test.ts: “R15 Car saved runs no sensors; R16 2 min hidden → Find, 30 s → st…”<br>session.test.ts: “R16 Guide me back → Find” |
| R17 Find sensors | review.test.ts: “R17 A3: opening Tips from Find stops GPS, compass, screen-on and …”<br>review4.test.ts: “R17 G10: an app opened on Settings or History does not start GPS …”<br>session.test.ts: “R17 sensors start on Find, stop when hidden and on leaving, start…” |
| R18 heading source | review.test.ts: “R18 A4: when the source switches from compass to walking, the com…”<br>session.test.ts: “R18, R19 Ignore compass → walking mode with the compass-ignored b…” |
| R19 no compass | heading.test.ts: “R19: missing compass, null alpha, silent, frozen and the switch”<br>review.test.ts: “R19 A6: beta wrapping from 179° to −179° counts as 2°, not 358° (…”<br>review.test.ts: “R19 A6: sensor permission denied → walking mode; no Start button …”<br>(+4 more) |
| R20 walking heading | guidance.test.ts: “R20 walking heading: coords.heading when moving, else the course …”<br>session.test.ts: “R20 walking mode: grey arrow and find.standing while standing, se…” |
| R21 declination | review.test.ts: “R21 A7: declination is computed from the car when Find starts, be…”<br>review.test.ts: “R21 A7: θ_head right after the first fix is not inflated by the d…”<br>session.test.ts: “R21 true north: declination added to compass headings only, never…” |
| R22 smoothing | heading.test.ts: “R22 smoothing: α = 1 − e^(−Δt/0.25 s) on sine and cosine, wraps t…”<br>heading.test.ts: “heading for any hold passes the 5.3 test vectors, including hold-…”<br>session.test.ts: “R22 heading keeps its last value when the phone is held so the he…” |
| R23 wedge | guidance.test.ts: “3c examples: θ with ±8 m at both ends, compass and walking (accep…”<br>session.test.ts: “R23 wedge: ±θ with a steady compass at 30 m and 100 m; none while…” |
| R24 buzz | guidance.test.ts: “R24 buzz: one pulse on entering; re-armed only after leaving by 1…”<br>session.test.ts: “R24 buzz: none before the first touch; one 60 ms pulse; none with…” |
| R25 Close view | guidance.test.ts: “R25 Close view: on at max(15 m, c), off above 1.3 T; radius from …”<br>review.test.ts: “R25 A5: car due south at 10 m, no compass, no walking yet → north…”<br>session.test.ts: “R25 Close view at 15 m or inside the combined ±m; "within about N…” |
| R26 compass care | guidance.test.ts: “R26 compass care: 10 s above 30° shows it, not at 25°; 5 s at ≤ 2…”<br>session.test.ts: “R26 compass care through the engine: steady walking with a 35° di…” |
| R27 screen-on | session.test.ts: “R27 GPS jitter is not activity; a real move is”<br>session.test.ts: “R27 screen-on released after 10 min idle; a touch asks again; ref…” |
| R28 banners | guidance.test.ts: “R28 banners: one at a time in order; × hides; location banner has…”<br>review.test.ts: “R28, R42 A10: in in-memory mode error.noStorage is the first bann…”<br>review3.test.ts: “R13, R28 F4: hiding the rough banner with × keeps Save this exit …”<br>(+1 more) |
| R29 waiting | review.test.ts: “R29 A4: a 5 s hide keeps the fix”<br>review.test.ts: “R29 A4: after a hide of 10 s or more the last fix is dropped: wai…”<br>review.test.ts: “R29 A4: while visible, a fix that arrived more than 30 s ago coun…”<br>(+1 more) |
| R30 rounding | format.test.ts: “distance bands, including the band promotion (3c, R30)”<br>format.test.ts: “±m rounds up; above 100 m to 10 m (CONTENT 0, R30)”<br>session.test.ts: “R30 distance, time and ±m on Find” |
| R31 Found it | review.test.ts: “R31 A8: spot 1 guided by walking, spot 2 by compass → spot 2 is s…”<br>review.test.ts: “R31 A8: walking on a spot counts across a reload of the app”<br>review3.test.ts: “R31 F8: a notice that arrives while the Found it Undo is open doe…”<br>(+2 more) |
| R32 meter choices | files.test.ts: “R32 Other: 1–1440 minutes or an end time; earlier means tomorrow”<br>review.test.ts: “R32 A11: on Car saved a set meter can be changed and cleared”<br>review3.test.ts: “R32 F9: on the 23-hour day a time inside the skipped hour gives t…”<br>(+4 more) |
| R33 countdown | files.test.ts: “R33 countdown in whole minutes, rounded up”<br>alarm.test.ts: “R33 rev 3: a touch unlocks the sound (autoplay rules); Settings c…”<br>alarm.test.ts: “R33 rev 3: old settings without the new fields get chime and clos…”<br>(+9 more) |
| R34 Add to calendar | files.test.ts: “R34 Add to calendar needs 3 min left; lead = min(setting, minutes…”<br>session.test.ts: “R34 Add to calendar: calendar file download, reminder made, lead …” |
| R35 meter changed | review.test.ts: “R35 A11: Add to calendar, then 2 h, then No time limit: the note …”<br>review.test.ts: “R35 A11: after Add to calendar, No time limit shows the note with…”<br>review.test.ts: “R35 A11: after Add to calendar, a new chip end with milliseconds …”<br>(+1 more) |
| R36 time before the end | files.test.ts: “R34 Add to calendar needs 3 min left; lead = min(setting, minutes…” |
| R37 History | runtime.test.ts: “R37 History: current spot first, then found and replaced, newest …” |
| R38 export | files.test.ts: “R38 CSV: header from CONTENT 8, one row per spot, yes/no, empty f…”<br>files.test.ts: “R38 file names use the local date (CONTENT 8)”<br>review3.test.ts: “R38 F10: the CSV export does not start a cell with a formula char…”<br>(+1 more) |
| R39 import | files.test.ts: “R39 backup check: not a backup, newer, damaged; unknown fields ig…”<br>files.test.ts: “R39 merge: new ids added, later updatedAt wins, two active spots …”<br>review3.test.ts: “R39 F11: a file that cannot be read or is far too large is refuse…”<br>(+4 more) |
| R40 reset | review.test.ts: “R40 A9: re-initialising (Reset, Import) ends any open Undo”<br>review3.test.ts: “R40 F3: a failed Reset leaves the screen and the data in step”<br>review4.test.ts: “R40 G7: a reset that fails tells the person even when storage doe…”<br>(+5 more) |
| R41 persistent storage | runtime.test.ts: “R41 persistent storage is asked in the Park tap and by Ask Chrome…” |
| R42 recovery | review.test.ts: “R28, R42 A10: in in-memory mode error.noStorage is the first bann…”<br>review3.test.ts: “R42 F2: when storage refuses every spot write, the spot is still …”<br>review4.test.ts: “R42 G7: a damaged meta record is repaired and the spots stay; a n…”<br>(+9 more) |
| R43 store build | scripts/check-dist.mjs (npm run check)<br>runtime.test.ts: “R43 A14: a store build runs with the default testing switches, wh…” |
| R44 test panel stores nothing | runtime.test.ts: “R44 the test panel and Copy store nothing (acceptance 28)” |
| R45 updates wait | scripts/check-dist.mjs (npm run check) |
| R46 closed-app alarm | scripts/check-dist.mjs (npm run check)<br>alarm.test.ts: “R46 server: accepts only a push service address and 1–2 future ti…”<br>alarm.test.ts: “R46 server: create, then each alarm sends one empty push and the …”<br>(+12 more) |

Also tested: the second review's findings (`tests/review4.test.ts`, reproduced on 2.0.0 first); the words of `WORDING.md` and the texts for a spot saved at the exit (`tests/wording.test.ts`); the Sonnet review's findings 1–5 and 8–11, each reproduced as a failing test on 1.1.0 first (`tests/review3.test.ts`); the meter alarm, the closed-app alarm and the alarm server's code (`tests/alarm.test.ts`); all spec test vectors (distance/bearing 5.1, heading 5.3, method B 5.2, the Saving and Exit saving tables of 5.2 with the replay fixture, θ examples 3c, the 440-byte calendar file 5.9), each review finding reproduced as a failing test before its fix (`tests/review.test.ts`), every value in NOAA's WMM2025 test-value file (declination within 0.05°; X, Y, Z within 0.01 nT), all CONTENT keys, storage against an in-memory IndexedDB.

## Deviations from the spec

Numbers are kept from version 1.0.0 so the review's references still match. **No longer deviations:** 2 (first move fix kept) and 16 (Close view north-up before any heading) are now in the spec (rev 2, A1 and A5); 3 (one stray fix) is replaced by the spec's settled / stray / move rule (R8 d, R10).

| # | Spec | Built | Why |
|---|---|---|---|
| 1 | R2: Start button when `DeviceOrientationEvent.requestPermission` exists and is not granted | The app asks once **without a tap**; Start only if the browser refuses without a gesture. "denied" → walking mode (R19 rev 2) | Chrome 158 (desktop and Android emulation, checked 2026-12-12) has the function and answers "granted" without a tap; as written, Find would never start by itself [unsure until checked on your phone] |
| 4 | R19: once detected (other than silent), walking mode lasts for the session | True for a missing, null, frozen or denied compass; the **Ignore compass** switch applies live | So you can switch it off again while testing |
| 5 | Fixes used | Method A always 1 (the single best fix) | Literal reading of "fixes in the estimate" |
| 6 | R31: reminder note "if its alarm time is still ahead" | Shown while the meter end is ahead | The alarm time is not stored; the event stays in the calendar until the meter end anyway |
| 7 | History "Replaced" time | The spot's last change (`updatedAt`) | No separate field in the data model |
| 8 | Saving status | Now in the spec (revision 3): "Saved · ±m · improving" above 10 m, then "Saved · ±m · hold still" with the check mark until saving stops | — |
| 9 | Icons exported to PNG at build time | Drawn once by `npm run icons` and committed | No native image library in the build (simpler on Windows) |
| 10 | `WMM.COF` precached as a file | Bundled into the app's JavaScript (`?raw`) | Same effect (offline, one file to replace), simpler |
| 11 | Open-source licences page | `licences.txt`, generated at build time, linked from About | No extra route |
| 12 | `about.venessMit` | Not shown | The formulas were written from scratch; no code copied |
| 13 | Accent #1E7FA6 for all blue | Text-only blue #3E9BC4 in dark mode | Your answer Q1 = B: 5.9:1 instead of 3.6:1 on dark cards |
| 14 | CSP meta tag | Only in production builds | The dev server needs inline scripts |
| 15 | R33 at 0 | The pill says "Time is up" for the first minute, then "Time is up · N min ago" (the alarm dialog says when it ended) | `{ago}` is at least 1 min |
| 17 | 200 % text | Screens scroll; the big distance may wrap; choice buttons and test-panel values wrap to more lines | As 3.2 allows |
| 18 | Numbers and units | Never split across lines on screen (non-breaking space) | "±45 / m" looked broken |
| 19 | Arrow size | The arrow fills 74 % of the wedge's radius | A narrow (sure) wedge is still visible beyond the tip |
| 20 | Data model: `guidanceMode` "set at Found it" | Walking is written to the spot the moment it drives the arrow; Found it sets `compass` if nothing was written | R31 rev 2 counts walking "since it was saved", so it must survive a reload (A8). The record belongs to the spot: a new spot starts empty, and an imported spot brings its own, so Replace gives back identical data (acceptance 24) |
| 21 | R35: the note after changing or clearing the meter | The note stays through further changes (2 h, then "No time limit") until a new "Add to calendar" | The old calendar event is still there; found by the walk-through |
| 22 | Line heights | Relative to the font size (Tailwind's `text-*` sizes redefined) | Fixed line heights cut text off at 200 % text (5.13 check) |

## Small additions

Tooling only, no features beyond the spec: the end-to-end walk-through script (24 steps, including the rev 2 checks for Back, overlays, the meter on Car saved and sensors on Tips), `scripts/repro-review.mjs` (reproduces the review's interface findings 6, 7, 10, 13 and 16 in Chrome; all absent now), `content-diff`, the rule-coverage test, `check-dist` (CSP, manifest, service worker, store build), 200 % text screenshots, the heading slider in preview mode, two presets (`close-north-up`, `saved-meter-reminder`) and `&panel` in preview mode.

**Revision 4, built as the spec now says; nothing new deviates.** `scripts/repro-review4.mjs` is new.

**Revision 3, built as the spec said; nothing new deviated.** Two choices the spec leaves to the build: the alarm sounds are synthesised with Web Audio (no sound files), and the closed-app alarm's push is empty, so no message encryption is needed (`server/README.md`).

## Still to check on your phone

The brief's seven quality checks, and the phone parts of `ACCEPTANCE.md`: real GPS accuracy and timing, whether Chrome's compass heading is magnetic (then true-north correction on is right), the buzz, screen-on and its 10-minute release, the calendar-file import (alarm form A or B), airplane mode, installing and an update while Find is open, whether `DeviceOrientationEvent.requestPermission` behaves on the phone as in desktop Chrome (deviation 1), the revision 4 items: Chrome's location question on the first tap (are the choices really called "Precise" and "Allow while visiting the site"?), and, with the alarm server, "Found it" without a connection and the app opened again later (no false alarm); the revision 3 items: saving now takes at least 10 s and should end near the car with a better ±m than before (Saving check), the alarm sound and vibration on Find and Car saved with the screen on, and, with the alarm server deployed, the notification 10 min before and at the end with the app closed (installed and not installed); and the rev 2 items that need a real phone: the phone's Back button through Menu, sheets and dialogs (A11), the Park screen at the phone's largest text size (A13), and that the compass stops on Tips, Settings and History (A10).

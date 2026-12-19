Project: back-to-car | Step: 04, revised in step 07 (rev 4) | Date: 2026-12-19 | Model: Claude Opus 5.5

# Protocol spec: Back to Car

The build contract for version 1. CONTENT.md (same folder) holds every text the app shows; this file names those texts by key, for example `find.found`.

**Revision 4 (2026-12-19), second review and language review.** From REVIEW_AND_FIX_INSTRUCTIONS.md (findings G1–G10) and LANGUAGE_REVIEW_back-to-car.md (55 findings). Changed passages are marked `[rev 4]`; section 13 lists the changes, FIX_REPORT_rev4.md the reasons. No new rule. The buttons have new names; where this file names a button, it uses the words on screen, and the words park, meter, rough, fix, wedge, buzz, lead and Close view are internal names that never show on screen (`WORDING.md`).

**Revision 3 (2026-12-17), step 07 fix round.** From your own test notes (MY_PERSONAL_REMARKS: a better lock, a meter alarm that works with the app closed, a backend allowed if it stores no personal data, a nicer Park here button) and the Sonnet review's findings 1–11. Every changed passage is marked `[rev 3]`; section 12 lists the changes, FIX_REPORT.md the reasons. One new rule: **R46** (closed-app alarm through an optional push server).

**Revision 2 (2026-12-12).** Corrected after the Gemini Carbon High review of the build: the amendments A1–A18 from REVIEW_TRIAGE.md are folded in. Every changed passage is marked `[rev 2]`, and section 11 lists the changes. Two of the build's own deviations, as the review describes them, are now part of the spec: Deviation 2 (R10) and Deviation 16 (Close view before any heading).

Built from BLUEPRINT_CHOICE (D: Arrow plus four borrowed parts), BLUEPRINTS, PROJECT_BRIEF and RESEARCH_SYNTHESIS (both revised 2026-12-12), DECISIONS, DESIGN_SYSTEM, ENGINE_PATTERNS and LESSONS_FROM_PROJECT_0. Web search was off, so nothing was checked again on the web today. The formulas, test vectors, contrast ratios and the calendar-file example below were checked in code today.

**Tags.** `[S01]`–`[S16]`: sources, cited as in RESEARCH_SYNTHESIS. `[me]`: your brief, decisions or blueprint choice. `[AI idea]`: my suggestion, or a default I chose in this step (all defaults are listed in section 10). `[unsure]`: a guess to test on the phone. "BP 1.3" = BLUEPRINTS section 1.3. "R12" = rule 12 in section 4.

**How the step was adapted.** Utility app (RULES_CORE section 10). The step's numbering is kept so later steps still find things.

| The step asks for | Here |
|---|---|
| 2 Screens | Routes, plus the states of the one main screen |
| 3 Structure (practices, units, cards) | 3 States and flow: the state machine and the layout of each state |
| 3b Measures | 3b Support for the quality checks: test panel, Copy line, Testing switches, preview states |
| 3c Comparison and My effects | 3c Honesty: how ±m, the direction's uncertainty, distances and the Close view radius are computed and shown |
| 4 Rules | Rules R1–R45, each with exact numbers and the way past it |
| 5 Features (notes, search, glossary…) | 5 Features: the algorithms and platform details behind the rules |
| 7 Media list | Media and assets (icons, drawn graphics, the magnetic model file) |
| 9 Acceptance checklist | 30 testable lines for the build; the brief's quality checks stay a separate real-world test |
| (new) | 10 Defaults chosen in this step |
| (new) | 11 Changes in revision 2 |

---

## 1. Summary

Back to Car saves where you parked with one tap and guides you back with a big arrow that turns with the phone, the distance, the walking time and an honest ±m. A faint wedge behind the arrow shows how sure the direction is, and near the car a to-scale close view replaces the arrow. It is an installable web app for Chrome on Android that works offline, keeps everything on the phone and sends nothing anywhere. An optional meter timer counts down, rings an alarm while the app is on screen and hands a reminder to the phone's calendar. `[rev 3]` If the build names a push server and you turn it on, the phone also gets the meter alarm with the app closed; that server receives only alarm times and a push address, never a position (R46).

| | |
|---|---|
| Name | Back to Car |
| Slug | `back-to-car` (folder and repo `back-to-car-app`) [me] |
| Kind | Utility app; personal; built store-ready [me] |
| Accent | **#1E7FA6** (signal blue): 4.3:1 on light paper, 4.1:1 on dark paper, white text on it 4.5:1 [AI idea; ratios computed] |
| Tone | English, plain, calm and short; metric; no emojis, no exclamation marks; 24-hour clock [me; 24-hour clock AI idea] |
| Platform | Chrome on Android, portrait only, offline after the first visit [me] |

---

## 2. Screens and routes

HashRouter. One main route whose content follows the state (section 3), three pages behind the menu, About inside Settings, and one developer route.

| Route (state) | Purpose | Main action | What is shown | What is saved |
|---|---|---|---|---|
| `#/` Park | Save the spot | **I parked here** | Big round button "I parked here", one line, menu | Nothing until the first fix |
| `#/` Saving | Get a good fix | **Done** | Ring tightening toward a dashed 10 m circle, status line, meter chips, Done, Cancel | The spot at the first fix, then each better estimate (R7); meter end |
| `#/` Car saved | Confirm, set the meter, put the phone away | **Guide me back** | "Car saved 14:32 · ±6 m", outcome banner if rough, "Save this exit" (R13), meter chips, or the meter pill and countdown with "Add to calendar" `[rev 2]` | Meter end; reminder made |
| `#/` Find | Guide back | **Found it** | Menu, meter pill, one banner, arrow with wedge, walking sentence (walking mode), distance, "about 3 min · ±8 m", buzz hint, Found it | Nothing; sensor values are not stored |
| `#/` Close view | The last metres | **Found it** | To-scale view (you, the car's circle), "within about N m", stand-still line, Found it | Nothing |
| `#/` Exit saving | Save again at the street exit | **Done** | As Saving, titled "Saving at the exit", without meter chips | The active spot's position fields (R13) |
| `#/history` | Past spots | Open an entry | Current spot first, then found and replaced spots, newest first | — |
| `#/history/:id` | One spot | Delete | Every field, position | Deletes the entry (Undo 10 s) |
| `#/settings` | Settings and data | Change a setting | Finding your car, Parking time, Colours, Your data, Help, Testing (not in a store build) | Settings; imports; reset |
| `#/tips` | Short help | Read | 11 tips | — |
| `#/about` | Version, privacy, credits | — | CONTENT section 6 | — |
| `#/inspect` | Developer: every string and preview state | — | Strings by key, preset links | — (not in a store build) |
| (any route) Recovery | Saved data opens but fails the check (R42) `[rev 2]` | "Download a copy" | CONTENT section 9 | Raw copy file; then reset |

- **Overlays on the main route:** menu sheet, meter sheet, Other-time dialog, confirm dialogs (drawn by the app, never browser dialogs), Undo toast, test panel (Testing only).
- **Android Back** closes an open overlay first, then goes back one route. On `#/` it leaves the app; if Saving was running, R8(e) keeps the best fix.
- **Back and overlays** `[rev 2]`:
  - Only the topmost overlay reacts to Back. Closing an inner dialog returns to the one beneath and never closes it.
  - Overlays take focus when they open, keep Tab inside, close on Escape, and give focus back when they close. `[rev 4]` An overlay opened from another one is drawn outside it, so the lower one can be inert (G9).
  - In-app Back buttons go back in history instead of pushing a route. When there is no in-app history, they replace the current entry with the parent route.
  - Menu links replace the menu's own history entry, with no timer.
  - As a result, Android Back on `#/` leaves the app after any sequence of pages.
- **Starter app** [ENGINE_PATTERNS §7]: keep the engine, storage, state and UI scaffolding, backup/import/export, the Colours setting, Timer, preview mode, Inspector, tests and configs. Remove content packs, practices, ratings, check-ins, charts, compare tables, search, glossary, flashcards, notes, highlights, journal, reading column, text-size and serif settings, and the backup reminder.

---

## 3. States and flow

### 3.1 State machine

| State | Entered when | Sensors running | Leaves to |
|---|---|---|---|
| Park | No active spot: cold start, after Found it, after Cancel, after "no position" | None | Saving ("I parked here") |
| Saving | "I parked here" | GPS | Car saved (R8 auto-stop or Done); Park (Cancel, or no fix within 30 s, R12) |
| Car saved | Saving or Exit saving ended with a spot | None | Find (R16); Exit saving ("Save this exit") |
| Find | Active spot and R1 | GPS, compass, screen-on | Close view (R25); Park (Found it); Exit saving ("Save this exit") |
| Close view | R25 | GPS, compass, screen-on | Find (R25); Park (Found it) |
| Exit saving | "Save this exit" (R13) | GPS | Car saved, with the result line |

Find has sub-states that change only the centre of the screen:

- **Waiting:** no fresh fix → `find.waiting`; no arrow, distance, Close view or buzz (R29) `[rev 2]`.
- **Start:** Chrome needs a tap → Start button in place of the arrow (R2). Found it stays available.
- **Arrow:** heading from the compass or the walking direction; wedge ±θ (R23).
- **Standing (walking mode):** grey arrow frozen at its last walking angle, or a grey ring if there was none yet, plus `find.standing`. A compass angle never carries over as the frozen arrow (R18) `[rev 2]`.

Opening History, Settings, Tips or About from Find or Close view counts as leaving Find (R17) `[rev 2]`.

### 3.2 Layout

Portrait, 360–430 px wide, all spacing with `gap` [AI idea; BP 2.1; LESSONS 16].

- **Park:** menu top-left. "I parked here" is a circle min(70 vw, 320 px) wide, label 28 px bold. Below it `park.line`, and on first use `park.firstUse`. An outcome banner (R12) sits above the button.
  - `[rev 3]` The button is min(66 vw, 300 px), raised: a radial gradient from `--accent-hi` (top) through `--accent` to `--accent-lo` (edge), a 10 px `--accent-soft` halo, a soft drop shadow, and a parking sign (white rounded square, P in `--accent-lo`) above the label. A thin accent ring around it breathes slowly (2.8 s), still with reduced motion. Pressing scales it to 97 %. The label sits on the darker lower half (4.5:1 or better).
  - `[rev 2]` Park is a flex column like the other states, spaced with `gap`, and it scrolls when needed; no absolute positioning.
  - The button's centre at 58% of the height (thumb reach) is a target at normal text size, not a fixed position. Nothing overlaps or is cut off at 200% text or with the test panel open.
- **Saving:** title; status line (24 px, tabular numbers; `[rev 3]` `saving.improving` above 10 m, `saving.holding` at 10 m or better until saving stops); ring area min(64 vw, 280 px); hint line; meter chips; **Done** (primary, full width, 64 px) and Cancel (quiet) at the bottom.
  - Ring: the dashed target circle sits at 25% of the ring area's radius and stands for 10 m. The accuracy ring's radius = 25% × √(best ±m ÷ 10), capped at 100% (160 m). At ≤ 10 m the ring fills with accent-soft and shows a check mark. Before the first fix the ring pulses (still, with reduced motion).
- **Car saved:** `saved.title` (28 px); outcome banner if the spot is rough or was saved at the exit; "Save this exit" (secondary, 56 px) when R13 allows; meter chips, or countdown with `meter.ends` and "Add to calendar"; `saved.closeHint`; **Guide me back** (primary, bottom). `[rev 2]` Once a meter is set, the meter pill sits in the top bar, as on Find, and opens the meter sheet to change or clear it (R32).
- **Find**, top to bottom: menu button and meter pill (44 px tall); one banner; arrow box 60% of the width (max 280 px) with the wedge behind; walking or standing sentence (20 px); distance (72 px bold, tabular, the largest text on screen); `find.meta` (22 px); buzz hint (16 px, muted); **Found it** (primary, full width, 64 px, above the safe-area inset).
  - `[rev 3]` While "Save this exit" is offered (R13) but the rough banner is not showing it (hidden with ×, or another banner takes the slot), a secondary **Save this exit** button sits above Found it.
- `[rev 3]` **Toasts** sit 8 px above the main buttons, measured from the footer's height (Saving has two buttons; text may be 200 %), `[rev 4]` plus the test panel's height when it is open; on Park they sit above the test panel (G6). A plain notice shows next to an open Undo toast instead of replacing it. The toast area is a live region that is always in the page.
- `[rev 3]` **Alarm dialog** (any route): bell, `meter.alarm.title` (28 px, warn colour), `meter.alarm.text`, **Stop** (primary, 64 px). Back and Escape stop it too.
- **Close view:** same frame. A circular view min(80 vw, 340 px) replaces the arrow and the distance: you as a 14 px ink dot with a paper halo in the centre, a small notch at the top rim (the way the phone points), the car's combined ±m circle (accent-soft fill, 3 px accent edge) with a 12 px accent dot on the car's spot, and `close.scale` inside the rim at the bottom (`[rev 4]` "Edge: 40 m", so it is not read as the distance). Below: `close.text` (24 px) and `close.still`.
  - `[rev 2]` **No heading yet** (no compass and no walking heading so far): the view is north-up and grey (`[rev 4]` the car's circle too; G10). The car is placed by its bearing, and `close.north` replaces the phone notch at the top rim. As soon as a heading exists, the view turns heading-up.
  - The scale factor uses the radius of the rim as drawn, so `close.scale` is exact.
- **Test panel** (Testing only): a strip at the bottom of every main state, at most 30% of the height, scrolling inside; Found it and Done stay above it.
- **Arrow:** a bold arrow filled with accent, with a 2 px paper outline that separates it from the wedge; grey (muted) when frozen. **Wedge:** a sector of ±min(θ, 90°) in accent-soft, centred on the arrow. The arrow turns every animation frame from the smoothed heading (R22). No CSS easing, also with reduced motion: the turning is information, not decoration.

**Components** [BP 1.6]: Button (primary, secondary, quiet), Card, ReadingCard (tips), ChoiceRow (settings), Timer (absolute end time). New: ParkButton, AccuracyRing, ArrowView (arrow and wedge), CloseView, Banner, Sheet, MeterChips, MeterPill, MeterOtherDialog, ConfirmDialog, UndoToast, TestPanel with FixDots.

**Theme tokens** [DESIGN_SYSTEM §2, changed for high contrast; ratios computed]:

| Token | Light | Dark |
|---|---|---|
| `--paper` | #FAF8F4 | #0F141A |
| `--card` | #FFFFFF | #18202A |
| `--ink` | #12161B (17.1:1 on paper) | #EEF1F4 (16.3:1) |
| `--muted` | #4B5560 (7.2:1) | #A9B3BE (8.7:1) |
| `--line` | #D6D9DD | #2C3642 |
| `--edge` | #7C8791 (3.4:1) | #6B7785 (4.0:1) |
| `--accent` | #1E7FA6 (4.3:1) | #1E7FA6 (4.1:1) |
| `--accent-soft` | #D2E2E6 (accent at 18%; arrow on it 3.4:1) | #132E3C (accent at 24%; arrow on it 3.1:1) |
| `--on-accent` | #FFFFFF (4.5:1 on accent) | #FFFFFF |
| `--warn` | #9A5300 (5.5:1) | #F0A345 (8.8:1) |

- Colours follow the phone; Settings has System, Light, Dark, implemented as in DESIGN_SYSTEM §2.
- Type: the system font stack (no web fonts), body 18 px, line height 1.5, tabular numbers for distance, ±m and countdown.
- Touch targets: "I parked here" as above; main buttons at least 56 px tall; icon buttons 48 × 48 px [BP 1.6].
- Focus ring: 3 px accent, 2 px offset. Every control has a label (CONTENT section 10).
- Works at 200% text size: big numbers use `clamp()` and may wrap; nothing is cut off.
- Dropped from DESIGN_SYSTEM: reading column, text-size and serif settings, quotes, footnotes, glossary popovers [BP 0].

---

## 3b. Support for the quality checks

In place of Measures. The brief's seven checks happen outside the app, on your phone [me]. The app helps with live numbers, switches and preview states, and stores none of it [me: no accuracy log in v1].

**Test panel** (Settings → Testing → Test panel; Q3 = C) [me; BP 1.4]:

| Check | The panel shows | Copy keys |
|---|---|---|
| Saving | ±m now; best ±m; seconds since the tap; seconds until the first fresh fix in use of ±10 m or better `[rev 2]`; fixes used; method; the estimate's latitude and longitude (7 decimals); the fix dots | `state since acc_now acc_best t10 fixes method lat lon` |
| Arrow | compass heading, magnetic and true; declination used; magnetic model ok or out of date `[rev 2]`; true-north switch; walking direction; compass minus walking; θ, θ_pos, θ_head; heading source | `mag true decl wmm trueN walk diff th thpos thhead src` |
| Getting back | distance and combined ±m; the distance at which Close view came on; seconds since Find started | `dist car you comb close_at find_s` |
| No compass | heading source and why the compass was dropped (none, null, silent, frozen, switch) | `src nocmp` |
| Meter reminder | alarm form, effective lead time, meter end | `form lead meter_end` |
| Hard places | age of the fix; rough mark and reason | `age poor` |
| Offline and battery | GPS, compass, screen-on and vibration (on, off or ready); fixes per minute; orientation events per second | `gps cmp wake vib fix_min ori_hz` |

- Values refresh at most 4 times a second. On Car saved the panel keeps the final Saving values, so the Saving check can be read after the save ends. `[rev 2]` These values come from the saved result and are frozen: the spot's latitude and longitude, best ±m, fixes used, and the age of the saved fix when saving ended. They do not come from the last fix received, and nothing ticks.
- **Fix dots** (borrowed part 3): during Saving and Exit saving, a 160 × 160 px square in the panel, 50 m from the centre to the edge, centred on the current estimate. Each fix is a 2 px dot (hollow if not used); the estimate's ±m circle is drawn in accent; the 10 m circle is dashed. Fixes beyond 50 m sit on the edge.
- **Copy:** one tap writes one line to the clipboard: `t=<ISO time with offset>`, then `key=value` pairs for the current state in the order above, separated by single spaces, `-` for no value. Example: `t=2026-12-12T14:32:05+01:00 state=find dist=240 car=6 you=8 comb=10 mag=123.4 true=128.3 decl=4.9 trueN=on walk=130 diff=-1.7 th=10 thpos=2 thhead=10 src=compass close_at=- find_s=95 age=1 gps=on cmp=on wake=on vib=ready fix_min=58 ori_hz=31`. If the clipboard refuses, the line appears in a selectable field with `panel.copyFailed` [AI idea; unsure: clipboard use is not in the sources].

**Testing switches** [me; BP 1.4], with defaults: Test panel (off), Ignore compass (off), Park method A/B (A), Calendar alarm form A/B (B), True-north correction (on). The planned "Other accepts 15 minutes" switch is not needed: Other accepts 1 to 1440 minutes for everyone (R32). A store build has no Testing section, preview mode or Inspector (R43).

**Preview mode** [ENGINE_PATTERNS §2; LESSONS 15]: `?mode=preview&preset=<name>#/<route>` opens a state with simulated sensors, in-memory storage and a fixed clock, with a small `preview.badge`. A heading slider at the bottom turns the simulated phone [AI idea]. Presets: `park`, `park-first-use`, `park-no-position`, `park-location-refused`, `saving-waiting`, `saving-improving`, `saving-good`, `saved`, `saved-meter`, `saved-weak`, `saved-old`, `saved-moved`, `saved-exit-updated`, `find-waiting`, `find-start`, `find-compass`, `find-wide-wedge`, `find-walking`, `find-standing`, `find-rough-save-here`, `find-rough-late`, `find-far`, `find-compass-care`, `find-screen-refused`, `find-buzz-hint`, `find-meter-low`, `find-time-up`, `close`, `close-walking-standing`, `found-undo`, `history-empty`, `history-list`, `history-detail`, `settings`, `settings-testing`, `tips`, `about`, `recovery`.

---

## 3c. Honesty: how uncertainty is computed and shown

In place of Comparison and My effects.

| Quantity | Rule | Basis |
|---|---|---|
| ±m of a fix | `coords.accuracy`, a 68% radius. Shown rounded up: whole metres; above 100 m to 10 m. Never smaller than reported | S01 §6.6, S02 |
| ±m of the car | The best single fix's ±m from Saving, for method A and B alike; no bonus for the number of fixes | synthesis 5.1, 11.3 |
| Combined ±m (c) | c = √(car ±m² + your current ±m²); Find shows it as "±c m" | AI idea; BP 1.2 |
| θ_pos | atan(c ÷ (1.51 × distance)); a 68% radius is 1.51 standard deviations in two dimensions | AI idea; synthesis 11.1 |
| θ_head | Circular standard deviation σ = √(−2 ln R̄) of the raw true headings of the last 2 s (compass) or the last 5 walking headings (walking mode), R̄ being their mean resultant length; at least 10° with the compass, 20° in walking mode; with fewer than 2 samples, the floor | AI idea; floors [unsure] |
| θ | √(θ_pos² + θ_head²); the wedge shows ±min(θ, 90°) | AI idea; BP 1.3 |
| Distance | Under 100 m to the nearest 5 m; up to 1 km to the nearest 10 m; up to 10 km to the nearest 0.1 km; beyond, whole km. A value that rounds into the next band uses that band (999 m → 1.0 km; 9 960 m → 10 km) | BP 1.3 |
| Walking time | Distance ÷ 83 m per minute, rounded, at least 1 min; hidden beyond 10 km | me |
| Close view radius N | "within about N m", N = distance + c, rounded up to 5 m | BP 1.3 |
| 95% ring | 1.6 × the 68% radius. Not drawn in v1 | synthesis 11.1 |

- **Examples** (checked in code): ±8 m at both ends with a steady compass → θ ≈ 17° at 30 m, 13° at 50 m, 11° at 100 m, 10° at 500 m; in walking mode 24°, 22°, 20.5°, 20°. A rough spot with ±60 m at both ends → θ ≈ 31° at 100 m and 12° at 500 m; Close view takes over at 85 m. 14 m away with c = 10 m → "within about 25 m".
- **What θ does not show:** a steady compass bias (uncalibrated compass, steel nearby) does not widen the wedge. Compass care (R26) catches it while you walk [synthesis 11.6]. Tips say so.

---

## 4. Rules

Every rule gets at least one automated test: a unit test with the injected clock and simulated sensors, or a preview-mode check [ENGINE_PATTERNS §3]. "Way past" is how you get round the rule; "—" means it is not a limit.

### Opening

| ID | Rule (exact numbers) | Way past |
|---|---|---|
| R1 | Cold start: no active spot → Park; an active spot → Find. Car saved appears only right after a save in the same session (R16) | The menu is always there; Found it ends a spot |
| R2 | Find starts by itself (Q2 = A). Geolocation permission `granted`, or no Permissions API → GPS, compass and screen-on start at once. `prompt` → Start button with `find.start.location`. `denied` → location banner with Try again. If `DeviceOrientationEvent.requestPermission` exists and is not granted → Start button with `find.start.sensors`; the tap asks | Start; Try again |
| R3 | Any touch on the main screen retries what is still missing (screen-on, sensor permission) and unlocks buzz, which needs a touch since the page loaded | — |
| R4 | Distance above 20 km → `banner.far` | × hides it until Find is left; Found it |
| R5 | A meter that ended while the app was closed shows `meter.pill.upAgo` | Meter sheet: change, or "No time limit"; Found it |

### Park and saving

| ID | Rule (exact numbers) | Way past |
|---|---|---|
| R6 | "I parked here", in the same tap: ask for persistent storage if not yet granted, ask for sensor permission if that API exists, then `watchPosition` with `enableHighAccuracy: true, maximumAge: 0, timeout: 30000` [S01 §7; S16] | Location refused → banner on Park; "I parked here" retries |
| R7 | The first usable fix creates the active spot in IndexedDB at once; each better estimate updates it, at most once a second. `[rev 3]` While Saving, the stored spot already carries the rough mark its estimate would get (above ±30 m → weak; old fix → old), so a spot left behind by a killed app still offers "Save this exit"; the final result overwrites it (finding 5) | Cancel deletes it |
| R8 | Saving stops at the first of: (a) **good signal held** `[rev 3]`: saving has run at least **10 s** (counted as in b), the fresh fixes in use have had ±m ≤ 10 m for at least **5 s** without a break, and the best ±m in use has not improved by 1 m or more for **3 s** (`[rev 4]` the best ±m now against the best ±m 3 s ago, so many small improvements count together; G3). That is, the current unbroken run of fresh fixes in use with ±m ≤ 10 m has at least 2 fixes, and its first fix arrived at least 5 s ago. A fix in use above 10 m ends the run; old fixes (R10) and a fix waiting to be judged (d) do not count. (b) `[rev 3]` **45 s** after the tap once a usable fix exists (30 s without one, R12), or after you answered Chrome's location question if it asked. (c) Done. (d) **you move** `[rev 2]`: two consecutive fixes with a reported speed above 0.8 m/s; or two consecutive far fixes (each farther from the estimate than the estimate's ±m plus its own ±m), where the second reports no speed or a speed above 0.8 m/s. A far fix waits for the next fix, which decides. If the next fix is also far, reports 0.8 m/s or less, and lies within the first far fix's ±m plus its own, the position has **settled**: drop the fixes in use that are far from the first of the two, then use both. `[rev 3]` It has also settled when the next fix reports **no speed** but both far fixes have a ±m below 0.8 × the best ±m in use: a coarse network fix corrected by satellites, not a walk (your note: "saved 25 m after 2–3 s"). If the next fix is near the estimate again, the far fix was a **stray** and is dropped. (e) The page is hidden. (f) Cancel, which deletes the spot and returns to Park. During Saving or Exit saving, leaving `#/` counts as Done. Then GPS stops and Car saved shows (except after f) [unsure: 0.8 m/s, tune in the Saving check; `[rev 3]` 10 s, 5 s, 3 s and 45 s too] | Done at any time; Cancel at any time |
| R9 | Estimate by method A (default): the fix with the smallest ±m, the newest on a tie. Method B: the mean, weighted by 1/±m², of the fixes with ±m ≤ 1.5 × the best and no farther from the best fix than the best's ±m plus their own. Both show the best fix's ±m | Testing switch |
| R10 | `[rev 3]` **Clean fixes** (finding 1): a fix without a finite position, timestamp or ±m is dropped; `[rev 4]` so is one with a negative ±m or a time outside the calendar (G8); a ±m below 1 m (0 from mock-location tools) counts as 1 m, so a spot always passes the loader's check (R42). `[rev 2]` **Old fix:** its timestamp is more than 60 s before it arrived. Old fixes are used only while no fresh fix exists; the first fresh fix replaces them at once and is never judged as a move against them. The estimate (R9) and the move check (R8 d) always use only the fixes this rule allows. A fix still waiting to be judged is used only if saving ends for another reason while no fresh fix is in use. Fixes that showed a move are not used. One exception: when a move ends saving while no fix is in use, the first move fix is saved, rough if R11 says so (the build's Deviation 2) | — |
| R11 | At the end the spot is **rough** if the best ±m is above 30 m or the fix used is old. Reason: `old` if old; else `moved` if (d) ended Saving within 10 s of the tap; else `weak`. Left early = yes whenever (d) ended Saving. For Exit saving, see R13 [AI idea; unsure: 30 m, 10 s] | "Save this exit" (R13) for weak and old |
| R12 | No usable fix within 30 s (counted as in R8 b; `[rev 3]` the 45 s of R8 b need a usable fix) → nothing is saved; Park shows `park.noPosition`. Page hidden before any fix → Park shows `park.hiddenBeforeFix` | "I parked here" again |
| R13 | **Save this exit** shows on Car saved and in the Find banner while the active spot is rough with reason weak or old, and less than 30 min have passed since it was saved. The tap starts Exit saving (R6–R11, without the storage question). The result replaces the spot's position fields (lat, lon, ±m, fix time, fixes used, method, rough, reason) if it is not rough or its ±m is smaller. `[rev 2]` An **old** spot is replaced by any exit save with at least one fresh fix, whatever its ±m, because an old fix's ±m leaves out how far you drove after it. After a replacement, saved at exit = yes. `[rev 4]` From then on every text that says where the arrow leads names the exit, not the car (`place.exit`, `close.textExit`, `a11y.*Exit`); while saving, the status has no "Saved", because nothing is stored before the end (`saving.holdingExit`, `saving.improvingExit`). The parking time, the meter and left early stay; left early keeps describing the park save. `[rev 2]` An exit save never gets reason `moved`: if it is rough after a move, its reason is `weak`. If nothing is replaced, the old spot stays (`saved.exitKept`); no fix at all → `saved.exitNoPosition`. `[rev 2]` If location is refused, go back to where you came from with `banner.location`, the old spot unchanged. Cancel during Exit saving keeps the old spot and returns to where you came from | After 30 min: Found it, then "I parked here" at the new place |
| R14 | The 30 min count from the first save, also after an exit save that stayed rough | — |

### Car saved

| ID | Rule (exact numbers) | Way past |
|---|---|---|
| R15 | Car saved runs no sensors and holds no screen-on, so the phone can sleep [BP 1.9] | — |
| R16 | Car saved turns into Find on Guide me back, on a cold start, or when the page becomes visible after at least 2 min hidden. A shorter absence (for example saving the calendar event) returns to Car saved [AI idea] | Guide me back |

### Find and Close view

| ID | Rule (exact numbers) | Way past |
|---|---|---|
| R17 | Find runs `watchPosition` (`enableHighAccuracy: true, maximumAge: 0, timeout: 60000`; errors do not stop the watch), the orientation listener and screen-on. All stop when Find is left, on Found it, and (by the browser) when the page is hidden; all start again when Find is visible again. `[rev 2]` Opening History, Settings, Tips or About counts as leaving Find, and returning to `#/` starts everything again; `[rev 4]` an app opened on one of those pages starts no sensor there (G10) [S01 §6.5, S05 §6.1, S11] | — |
| R18 | Heading source: the compass when it works and Ignore compass is off; otherwise the walking direction. `[rev 2]` When the source switches from compass to walking, the frozen angle is cleared; a grey ring shows until the first walking heading | Testing switch |
| R19 | **No compass** when any of these holds:<br>• neither `deviceorientationabsolute` nor a `deviceorientation` event with `absolute` true exists;<br>• alpha arrives null **before the first valid event** `[rev 2]`; later null or invalid events are ignored;<br>• no event within 3 s of the listener being attached, after any permission answer `[rev 2]`. The count restarts whenever the listener restarts, and this case clears if valid events arrive later;<br>• frozen: alpha changes less than 0.2° over 10 s while beta or gamma change more than 3°. Changes are measured as angle differences, so beta going from 179° to −179° counts as 2° `[rev 2]`;<br>• the sensor permission is denied `[rev 2]`;<br>• Ignore compass is on.<br>Once detected (other than silent), walking mode lasts for the rest of the session [S05 §6.2, S06] | Next opening checks again |
| R20 | Walking heading: `coords.heading` when it is not null and speed is at least 0.5 m/s (or speed is null); otherwise the bearing from an earlier fix (at most 30 s old) at least 2 × the larger of both ±m away. It stays current for 5 s after its last update; after that you are standing [S01 §9.3; BP 1.2] | Walk a few steps |
| R21 | Declination from WMM2025, computed once per Find session from the car's spot when Find starts, so it applies from the first compass event; if the first fix is more than 20 km from the car, it is computed again there (altitude 0) `[rev 2]`. Added to compass headings while True-north correction is on; never to walking headings [S07, S01 §9.3; me Q2 = B] | Testing switch |
| R22 | Heading smoothing: low-pass on sine and cosine with α = 1 − e^(−Δt ÷ 0.25 s); heading = atan2. If the heading vector's horizontal length is below 0.25 (section 5.3), the heading keeps its last value [AI idea; unsure: 0.25 s] | — |
| R23 | θ and the wedge as in 3c; no wedge while standing | — |
| R24 | **Buzz:** one 60 ms pulse when abs(arrow angle) ≤ W, W = min(45°, max(15°, θ)). Armed again only after abs(angle) > W + 10° and at least 3 s after the last pulse. Only on Find (not Close view), with a current heading, Vibration on, the page visible and a touch since loading [S10 §3; BP 1.2] | Vibration switch |
| R25 | **Close view** on when distance ≤ T, T = max(15 m, c); back to the arrow when distance > 1.3 T. View radius, fixed on entry: the smallest of 20, 30, 40, 50, 75, 100, 150, 200, 300, 500, 750, 1000 m that is at least 1.1 × (1.3 T + c); recomputed only on the next entry or when c changes by more than half. The distance at entry goes to the test panel [me; BP 1.2] | Walk away: the arrow returns |
| R26 | **Compass care:** while you walk steadily (speed above 0.8 m/s, and the walking headings' circular SD below 15° over 5 s) with the compass as source, a difference above 30° between the true compass heading and the walking heading for 10 s → `banner.compassCare`. It goes after the difference stays at or below 20° for 5 s of steady walking [BP 1.2; synthesis card 7] | × hides it |
| R27 | **Screen-on:** asked whenever Find becomes visible and on each touch while missing; refused → `banner.screen`. Released after 10 min with no touch and no fix farther than max(10 m, 2 × its ±m) from the position at the last touch or move; `find.screenPaused` shows; the next touch asks again [BP 1.9; S11] | Touch |
| R28 | **Banners:** one at a time, the first active one in this order: storage unavailable (`error.noStorage`, R42; shown on every main state, no ×) `[rev 2]` → location problem (refused, no geolocation, no fix after 20 s) → far (R4) → rough spot → no compass or compass ignored → compass care → screen may turn off. × hides a banner until Find is left; the location banner has no ×. `[rev 3]` Hiding the rough banner never hides "Save this exit": see 3.2 (finding 4). The no-compass banner also goes once a walking heading exists. The buzz hint is a line under the distance, not a banner, and shows until the first touch [AI idea; BP 1.10] | × |
| R29 | `[rev 2]` Waiting: with no fresh fix, `find.waiting` shows instead of the arrow, distance and Close view, and there is no buzz; still none after 20 s → `banner.noFix`. A fix is fresh for 30 s after it arrived. When Find becomes visible after at least 10 s hidden, the last fix is dropped and the 20 s count starts again; a shorter hide keeps the fix | — |
| R30 | Rounding of distance, time, ±m and N as in 3c | — |

### Found it

| ID | Rule (exact numbers) | Way past |
|---|---|---|
| R31 | Found it: status found, found at = now. Guidance mode = walking if walking mode drove the arrow at any moment while guiding to this spot since it was saved, else compass; this resets when a new spot is saved, on Reset and on Import `[rev 2]`. Then: sensors and screen-on stop; Park shows `found.toast` with Undo for 10 s (Undo → active again, Find). If a reminder was made and its alarm time is still ahead, the toast adds `found.reminderStays`. Tapping "I parked here" ends the Undo window | Undo |

### Meter

| ID | Rule (exact numbers) | Way past |
|---|---|---|
| R32 | Choices: 30 min, 1 h, 2 h, Other (1 to 1440 minutes, or an end time HH:MM; a time earlier than now means tomorrow; within 24 h). `[rev 3]` An end time means the next moment the clock shows it: on the 25-hour day that may be its second occurrence; a time in the skipped hour of the 23-hour day gives the moment just after the gap (`[rev 4]` 03:00 where 02:00 becomes 03:00, not 03:30), which the screen then shows; once that moment has passed, the time means tomorrow (finding 9, G2). Stored as an absolute end time, `[rev 4]` in whole seconds from the tap on, also before the first fix (G5). Can be set, changed or cleared on Saving, Car saved (meter chips, or the meter pill once set `[rev 2]`) and Find (meter pill) [me; BP 1.2] | "No time limit" clears it |
| R33 | Countdown in whole minutes, rounded up: 10 min or more `meter.pill.left`; under 10 min `meter.pill.low` in warn colour; under 1 min `meter.pill.lastMinute`; at 0 `meter.pill.up`; afterwards `meter.pill.upAgo`. `[rev 3]` **Meter alarm while the page is visible**, once per meter end, in any state and on any route: at the lead time (R36) one cycle of the alarm sound with a 400-200-400 ms vibration and the notice `meter.alarm.soon` — only if the meter was seen with more than the lead time left; at 0 the **alarm dialog** (3.2), the alarm sound repeating and a 700-300-700 ms vibration each cycle, until Stop or 60 s (the dialog stays until Stop). Sound per Settings → Alarm sound (Chime, Beeps, Rising, Off; Web Audio, media volume, needs a touch since loading); vibration needs Vibration on and a touch. Reopening later shows `meter.pill.upAgo` without an alarm; a closed app is reached by R46 or the calendar file. (Replaces the 300 ms buzz and `meter.timeUp`.) Once the meter has ended, `meter.ended` replaces `meter.ends` | — |
| R34 | **Add to calendar** shows while at least 3 min remain. Lead = min(lead setting, whole minutes remaining − 2). It builds the calendar file in the form set by the switch (5.9), offers it as a download named `parking-time_HHMM.ics`, sets reminder made and the meter end it was made for, and shows `meter.remind.done` | The countdown works without it |
| R35 | Changing or clearing the meter after "Add to calendar" shows `meter.remind.changed` (in the meter sheet, also after "No time limit" `[rev 2]`) and clears reminder made (`[rev 4]` while no such button shows, the note is `meter.remind.old`, which does not name it), so "Add to calendar" can make a new file | — |
| R36 | Reminder lead time: 5, 10, 15 or 30 min; default 10 [me]. `[rev 3]` Also the lead of the "soon" alarm (R33) and of the closed-app alarm (R46) | Settings |

### History and data

| ID | Rule (exact numbers) | Way past |
|---|---|---|
| R37 | History: the current spot first (no Delete; Found it ends it), then found and replaced spots, newest first. Delete in the details → Undo for 10 s | Undo |
| R38 | Export: `back-to-car-data_YYYY-MM-DD.csv` and `back-to-car-backup_YYYY-MM-DD.json`, local date [ENGINE_PATTERNS §5]. `[rev 3]` In the CSV, an id starting with = + - @ tab or CR gets a leading apostrophe, so a spreadsheet does not run it as a formula (finding 10) | — |
| R39 | Import: check the file (5.11), show the summary, then Replace (with a second confirm), Merge or Cancel. `[rev 3]` A file over 20 MB is not read (`import.errNotBackup`); a file that cannot be read gives `import.errDamaged` (finding 11). `[rev 2]` Replace and Merge first end any open Undo (Found it, History delete) and clear waiting toasts | Cancel |
| R40 | Reset: a confirm dialog; deletes all spots, the active one too, and restores default settings; no undo. `[rev 2]` It first ends any open Undo and clears waiting toasts, so nothing comes back. `[rev 3]` If the reset fails, the screen follows what storage still holds, with `error.generic` (finding 3); `[rev 4]` a database that another tab keeps open counts as a failure, and the message shows at once (G7) | Cancel; Export first |
| R41 | Persistent storage is asked in the first Park tap and by "Ask Chrome to keep my spots"; Settings shows Yes, No or Unknown [S16] | "Ask Chrome to keep my spots"; install the app |
| R42 | `[rev 2]` If the database opens but a record fails the check, Recovery shows: "Download a copy", then "Delete all and start again". "Delete all and start again" closes the app's own database connection, deletes the database and waits for the result; if another tab blocks the delete, `recovery.blocked` shows. If IndexedDB cannot be opened at all, or opening still fails after "Delete all and start again", the app runs on in-memory storage for this visit and shows `error.noStorage` (R28). `[rev 3]` The same when storage refuses spot writes: a failed write is tried once more after 250 ms; if it fails again, the app keeps what is on screen and goes on in memory (finding 2). `[rev 4]` In in-memory mode Car saved shows `saved.keepOpen` instead of `saved.closeHint`. A missing or damaged `meta` record is written again and does not open Recovery: every spot is checked on its own, and nobody should have to delete a good spot because of a version note (G7). A newer schema version still opens Recovery. Never a loop [ENGINE_PATTERNS §2] | "Download a copy"; in-memory mode |

### Testing and platform

| ID | Rule (exact numbers) | Way past |
|---|---|---|
| R43 | A store build (`VITE_STORE_BUILD=true`) has no Testing section, preview mode or Inspector; the switches keep their defaults. `[rev 2]` It ignores testing switches found in storage or in an imported backup [BP 1.4] | Personal build |
| R44 | The test panel and Copy store nothing [me] | — |
| R45 | A new version waits and starts at the next cold start; Settings shows `settings.update` with Reload now. An update never reloads the app by itself, so Find is never interrupted [AI idea] | Reload now |

### Closed-app alarm `[rev 3]`

| ID | Rule (exact numbers) | Way past |
|---|---|---|
| R46 | **Only when the build sets** `VITE_PUSH_URL` (https) and `VITE_VAPID_PUBLIC_KEY`; otherwise none of this exists and the app sends nothing anywhere. Settings → Parking time shows **Alarm when the app is closed** (default off). Turning it on asks Chrome for notifications in the tap and subscribes to push; refused → `settings.pushAlarm.denied`, the switch stays off. While on, for the active spot's meter the app asks the server to send an **empty push** at end − lead (if at least 30 s ahead) and at the end; nothing if less than 1 min is left. A change of meter or lead cancels the old job and makes a new one after 1.5 s without further change; "No time limit", Found it, Reset and Import cancel it. `[rev 4]` Waiting changes are sent at once when the page is hidden or closed, and before Reset deletes the job's id. A cancel that finds no connection (an underground car park) is kept and sent when the app is next opened (G1). The job's id and token live in the `meta` store. The service worker (`push-sw.js`) shows `push.title` with `push.soon` or `push.end` from the meter stored on the phone (`push.generic` if there is none), vibrating; the end notification stays until touched. A failure → `meter.push.failed` in the meter block; the next change tries again. **Server** (5.14): accepts only a push-service address and 1–2 times within 25 h, from the app's origin; stores the address, the times and a hash of a delete token; sends at each time with a 300 s (lead) or 900 s (end) TTL; skips a push more than 10 min late; deletes everything after the last push or on 404/410. Never receives a position, name or account [your notes 2, 3] | The calendar file; switch it off |

---

## 5. Features

The algorithms and platform details behind the rules. Numbers live in section 4; this section says how.

### 5.1 Geo maths [S09; AI idea]

- Distance by haversine with R = 6 371 000 m. Initial bearing = atan2(sin Δλ · cos φ2, cos φ1 · sin φ2 − sin φ1 · cos φ2 · cos Δλ), normalised to 0–360°, from true north.
- Local plane for method B and the fix dots: x = R · Δλ · cos φ0, y = R · Δφ around the best fix; within 50 m its error is far below any GPS error.
- Angle helpers: normalise to 0–360° and to −180…180°; circular mean and SD from sines and cosines, so 359° and 1° average to 0°.
- Test vectors (to 0.1 m and 0.1°, checked in code):

| From | To | Distance | Bearing |
|---|---|---|---|
| 46.050000, 14.500000 | 46.050900, 14.501300 | 141.7 m | 45.1° |
| 46.050000, 14.500000 | 46.049820, 14.499740 | 28.3 m | 225.1° |
| 46.050000, 14.500000 | 46.050000, 14.500150 | 11.6 m | 90.0° |
| 46.051100, 14.505100 | 46.554700, 15.645900 | 103 996.3 m | 57.0° |

### 5.2 Park combiner [synthesis card 2; AI idea]

- Each fix keeps latitude, longitude, ±m, fix timestamp, time received, speed and heading.
- Estimate by R9, stop by R8, rough by R10–R12. Storage writes: at the first fix, then at most once a second, and at the end.
- Test vector for method B: fixes at (46.05, 14.5, ±5 m), (46.05, 14.5001296, ±6 m; 10 m east) and (46.05, 14.5003887, ±13.5 m; 30 m east). Method A → the first fix. Method B → (46.05, 14.5000531), 4.1 m east of the first; the third fix is left out. Both show ±5 m.
- Exit saving reuses the combiner; R13 decides whether its result replaces the spot.
- `[rev 2]` **Saving tests** (R8, R10). Positions are metres east of the car; one fix per second unless noted; written as position, ±m, speed in m/s:

| Case | Fixes | Expected |
|---|---|---|
| Old first fix | −300, ±8, 0, 65 s old · 0, ±6, 0 · 0.5, ±5, 0 | Not moved, not old; spot at 0.5 m, ±5 m |
| Moving fix | 0, ±8, 0 at 1 s · 50, ±5, 3 at 2 s | No stop at 2 s; Done → spot at 0, ±8 m |
| Fast pair `[rev 3]` | 0, ±8, 0 at 0.1 s · 0, ±8, 0 at 0.2 s · then ±8 m every second | The run counts from 5.1 s; saving stops at the 10 s minimum, not before |
| Network correction `[rev 3]` | 0, ±25, none · 40, ±12, none · 41, ±10, none | Settled, not moved; spot at 41 m, ±10 m |
| Still improving `[rev 3]` | ±10, 9, 8, 7, 6, 5, 4 at 1–7 s | No stop before 10 s (3 s after the last 1 m improvement) |
| Two old good fixes | 0, ±8, 0, 65 s old, twice | No stop by (a) |
| Settling | 0, ±8, 0 · 25, ±6, 0 · 25.5, ±5, 0 | Not moved; first fix dropped; spot at 25.5 m, ±5 m (method A) |
| Stray | 0, ±5, 0 · 40, ±6, 0 · 0.5, ±5, 0 | Stray dropped; spot near 0 |
| Walking away | 0, ±5, 0 · 8, ±5, 1.3 · 9.3, ±5, 1.3 | Moved; spot at 0 |
| No speed reported | 0, ±40, none · 100, ±40, none · 101, ±40, none | Moved; spot at 0 |
| Replay | stale cached fix → coarse network fix → satellite fixes settling → walking off | Spot at the settled satellite position; saving ends by a move |

- `[rev 2]` **Exit saving tests** (R13):
  - An old spot (±8 m, 4 min old) plus a fresh exit save of ±40 m → replaced.
  - A weak spot of ±60 m plus an exit save of ±45 m that ends by a move within 10 s → replaced, reason weak, and "Save this exit" stays until the 30 min are over.
  - Location refused during Exit saving → `banner.location`, spot unchanged.

### 5.3 Heading from the compass [S05 §1, §3.1, Appendix A.1–A.2; synthesis 5.4]

- Events: `deviceorientationabsolute` if `'ondeviceorientationabsolute' in window`; otherwise `deviceorientation`, using only events with `absolute === true`.
- **Heading for any hold**, with a = alpha, b = beta, g = gamma in radians:

  ```
  E = −sin a · cos b − cos a · sin g − sin a · sin b · cos g
  N =  cos a · cos b − sin a · sin g + cos a · sin b · cos g
  heading = atan2(E, N), in degrees, normalised to 0–360
  ```

  This is the horizontal part of the phone's top vector plus its back vector. It equals 360 − alpha with the phone flat and the Appendix A.1 heading with the phone upright or tilted without roll; in 20 000 random tests the difference stayed below 10⁻¹²°. If √(E² + N²) < 0.25, the heading keeps its last value (R22).
- Test vectors:

| alpha, beta, gamma | Heading | Horizontal length |
|---|---|---|
| 0, 0, 0 | 0.0° | 1.000 |
| 30, 0, 0 | 330.0° | 1.000 |
| 300, 0, 0 | 60.0° | 1.000 |
| 30, 90, 0 | 330.0° | 1.000 |
| 30, 60, 20 | 315.4° | 1.358 |
| 200, 80, −30 | 186.0° | 1.142 |
| 30, 0, 60 | 289.1° | 1.323 |
| 30, 135, 0 | keeps the last heading | 0.000 |

- True heading = heading + declination while the switch is on (R21). Whether Chrome's heading is magnetic is untested (synthesis gap 5); the Arrow check settles it.
- The manifest locks portrait; the sensor frame belongs to the device, so no screen-angle term is needed [S05 §3.1].

### 5.4 Declination (WMM2025) [S07; me Q2 = B]

- Bundle NOAA's official WMM2025 coefficient file (`WMM.COF`: degree 12, 90 coefficient lines, about 4.6 KB) and precache it with the app shell. Take it and the official test-value file from NOAA, not from a third-party port [synthesis card 7].
- Implement the standard WMM point calculation: geodetic to geocentric spherical coordinates on WGS84; Schmidt semi-normalised associated Legendre functions to degree 12; coefficients at the date, g(t) = g + (t − 2025.0) · ġ with t in decimal years; field components X (north) and Y (east) rotated back to geodetic; declination D = atan2(Y, X), east positive.
- Inputs: the car's latitude and longitude (or your first fix's, when that is more than 20 km from the car; R21) `[rev 2]`, altitude 0 m, today's decimal year. Because the value exists before the first fix, no heading sample is ever stored without the declination; this also removes θ_head's brief inflation when the first fix arrives.
- Unit test: every declination in NOAA's WMM2025 test-value file within 0.05°.
- After 2029-12-31 keep computing, and mark the model as out of date in About (`about.wmmOutdated`) and in the test panel. A new model needs only a new file [S07].
- Expect about +4.6° (Koper) to +5.1° (Maribor) at the end of 2026 [me, step 00; not recomputed].

### 5.5 Walking direction [S01 §9.3; S02; S09; AI idea]

- R20. Keep the fixes of the last 30 s for the course bearing. GPS headings are already true north.
- **Walking sentences** (borrowed part 4), with a = arrow angle (−180…180°) and w = min(45°, max(20°, θ)): abs(a) ≤ w → ahead; w to 60° → ahead, a little to your right or left; 60° to 135° → to your right or left; beyond 135° → behind. 5° of overlap at each edge; the sentence changes at most once a second. Keys `find.walk.*`.
- **Standing:** `find.standing` with the compass word for the bearing to the car, 8 sectors of 45° centred on north, north-east and so on (`dir.*`).

### 5.6 Guidance view

- Arrow angle = bearing to the car − true compass heading, or − walking heading, normalised.
- Find shows the distance (3c), `find.meta` (or `find.metaFar` beyond 10 km), the wedge (R23) and, in walking mode, the sentence.
- **Close view** (borrowed part 2; R25): heading up; the car's spot at distance × (view radius in px ÷ view radius in m), in the direction of the arrow angle; the circle's radius is c at the same scale. Without a compass it turns with the walking direction and freezes grey while you stand [BLUEPRINT_CHOICE note]. It shows no distance number, only `close.text` with N (3c).
  - `[rev 2]` With no heading yet: north-up and grey, the car placed by its bearing, `close.north` at the top rim instead of the phone notch (3.2). It never draws the car straight ahead just because the angle is unknown.
  - Without a fresh fix (R29) there is no Close view, only `find.waiting`.
- Buzz R24; meter buzz R33.
- Screen readers: the arrow is `role="img"` with `a11y.arrow`, updated at most every 5 s; state changes are announced in a polite live region (CONTENT section 10).

### 5.7 Permissions, first touch, screen-on [S05 §6.1, S10 §3, S11, S16; BP 1.9]

- First touch: `navigator.userActivation.hasBeenActive` decides whether the buzz hint shows; without that API the hint shows until the first `pointerdown`.
- Screen-on: `navigator.wakeLock.request('screen')`; listen for `release`; ask again on `visibilitychange` to visible while Find shows, and on a touch while missing (R27).
- Persistent storage: `navigator.storage.persist()` inside the Park tap and "Ask Chrome to keep my spots"; `persisted()` for Settings (R41).
- `[rev 2]` **Sensor permission** (only if `DeviceOrientationEvent.requestPermission` exists): the answer goes back to the engine.
  - Granted → attach the listener; R19's 3 s count starts then.
  - Denied → No compass (reason `none`).
  - Either way the engine records the answer, so the Start button does not come back and a touch does not ask again for the rest of the session.
- Geolocation errors: code 1 → location banner; codes 2 and 3 → keep watching, counted as no fix (R29); no `navigator.geolocation`, or not a secure context → `banner.noGeolocation`. Never show the browser's own error text [synthesis 5.1].

### 5.8 Banners and outcome lines

- One Banner component: text by key, optional action button (Try again, "Save this exit"), optional × (R28).
- After saving, Car saved shows the outcome as a banner: `saved.weak`, `saved.old`, `saved.moved`, `saved.exitUpdated`, `saved.exitKept` or `saved.exitNoPosition`. `[rev 2]` If location was refused during Exit saving, it shows `banner.location` instead.
- `[rev 2]` In in-memory mode (R42), `error.noStorage` is the first banner on every main state.
- `[rev 2]` **Storage writes:** a failed write shows `error.generic`, and the screen goes back to what is stored. Nothing on screen claims a change whose save failed; for example, a History delete removes the row only after the delete succeeds.
- `[rev 3]` **Spot writes from the main screen** (save, delete) run one after the other. A failed one is tried once more; if it fails again, the app goes on in memory (R42) and keeps the screen, with `error.noStorage` saying that spots are lost when the app closes. Rolling back would leave the person unable to save the car at all (finding 2). The writer never stores a spot the loader would refuse (finding 1).

### 5.9 Meter and calendar file [S12; synthesis card 11; me brief 11]

- The meter sheet opens from the chips or the pill, on Car saved too `[rev 2]`; times are local, 24-hour. Once the meter has ended, `meter.ended` replaces `meter.ends` (R33).
- The file: UTF-8, CRLF line ends, lines folded at 75 octets, UTC times ending in Z. UID = `<UTC timestamp>-<6 random base-36 characters>@back-to-car`; DTSTAMP = now; SUMMARY and DESCRIPTION from CONTENT section 8; a VALARM with ACTION:DISPLAY, DESCRIPTION and TRIGGER. **No location or coordinates in the file**, because calendars may sync to the cloud [AI idea].
- **Form B** (default): DTSTART = meter end, DTEND = end + 15 min, `TRIGGER:-PT{lead}M` (`PT0M` when the lead is 0). **Form A**: DTSTART = now, DTEND = meter end, `TRIGGER;RELATED=END:-PT{lead}M`.
- Hand-off: a Blob of type `text/calendar;charset=utf-8`, downloaded through a link with the file name; Chrome offers Open, and the calendar app imports it [unsure: synthesis gap 10, settled by the Meter reminder check].
- Example, form B, made at 13:30 for a meter ending at 15:30 in Slovenia (14:30 UTC), lead 10 min (checked: 440 bytes, longest line 70 octets, CRLF only):

  ```
  BEGIN:VCALENDAR
  VERSION:2.0
  PRODID:-//back-to-car//meter//EN
  CALSCALE:GREGORIAN
  BEGIN:VEVENT
  UID:20261212T123000Z-7f3a9c@back-to-car
  DTSTAMP:20261212T123000Z
  DTSTART:20261212T143000Z
  DTEND:20261212T144500Z
  SUMMARY:Parking time ends
  DESCRIPTION:Made by Back to Car. Delete this event if you leave early.
  BEGIN:VALARM
  ACTION:DISPLAY
  DESCRIPTION:Parking time ends in 10 min
  TRIGGER:-PT10M
  END:VALARM
  END:VEVENT
  END:VCALENDAR
  ```

  Form A differs in three lines: `DTSTART:20261212T123000Z`, `DTEND:20261212T143000Z`, `TRIGGER;RELATED=END:-PT10M`.

### 5.10 History

- Rows: date, time saved and time found, parked duration, ±m, marks (`history.mark.*`: approximate, saved at exit, without compass, moved while saving, replaced by a newer spot).
- `[rev 4]` A car found on another day: both dates (`history.rowNextDay`).
- Details: every field (CONTENT section 3), `[rev 4]` but Fixes used and Method only with the test panel on (they are test values; the CSV always has them); the position with 5 decimals, as selectable text, so it can be copied into a maps app by hand.

### 5.11 Export, import, reset [ENGINE_PATTERNS §2, §5]

- **CSV:** the header row in CONTENT section 8; one row per spot of any status; comma-separated with RFC 4180 quoting; times as ISO 8601 with offset; booleans `yes` or `no`; empty cell for none.
- **JSON:** `{ "app": "back-to-car", "schemaVersion": 1, "exportedAt": "<ISO>", "spots": [...], "settings": {...} }`.
- **Import check:**
  - The file is valid JSON, and `app` is `back-to-car` (else `import.errNotBackup`).
  - `schemaVersion` is exactly 1 `[rev 2]`: above 1 → `import.errNewer`; below 1 or not an integer → `import.errDamaged`.
  - `spots` is an array. Each spot has an id (string), a known status, a valid `savedAt`, latitude −90…90, longitude −180…180 and ±m above 0.
  - Unknown fields are ignored; missing optional fields get defaults. `[rev 2]` `poor` true without a reason gets reason `weak`; `poor` false gets reason null.
  - `[rev 2]` If an id appears more than once in one file, keep the copy with the later `updatedAt`.
  - `[rev 2]` A missing or invalid `exportedAt` is allowed; the summary then uses `import.summaryNoDate`.
  - Any failure → nothing changes, `import.errDamaged`.
  - Test: `{"app":"back-to-car","schemaVersion":0,"spots":[{"id":"x","status":"active","savedAt":"2026-12-12T10:00:00Z","lat":46,"lon":14,"accuracyM":50,"poor":true}]}` is rejected. The same file with schemaVersion 1 imports, and the spot gets reason weak.
- **Replace:** deletes all spots and settings and writes the backup's. **Merge** (button "Add to my data"): adds spots with new ids; for a known id keeps the copy with the later `updatedAt`; settings stay. If more than one spot is active afterwards, the newest `savedAt` stays active and the others become `replaced` (`import.mergeReplacedNote`).
- Files are built in memory and downloaded through a link; nothing touches the network.

### 5.12 Platform [S14, S15, S11; synthesis card P; ENGINE_PATTERNS §1–2]

- **Stack:** Vite, React, TypeScript, Tailwind 3, vite-plugin-pwa (generateSW), HashRouter, Node 20 or newer; `idb` (free, tiny) for IndexedDB [AI idea].
- **Layers:** `src/data` (content.ts: strings and tips), `src/engine` (geo, heading, wmm, combiner, guidance, banners, meter, ics, csv, backup check; pure functions with an injected clock), `src/sensors` (real and simulated position and orientation behind one interface), `src/storage`, `src/state`, `src/ui`, `src/ui/inspector`.
- **Manifest:** name and short_name from CONTENT section 11; description; `id` "./"; `start_url` "./"; `scope` "./"; `display` standalone; `orientation` portrait; `background_color` #FAF8F4; `theme_color` #1E7FA6, plus a `<meta name="theme-color">` per colour scheme; icons 192 and 512 px (purpose any) and 512 px maskable; 2–3 screenshots (form_factor narrow) with labels; categories navigation and utilities; `lang` en; no `prefer_related_applications` [S14].
- **Service worker:** precaches the app shell, icons and `WMM.COF`; `registerType: 'prompt'` (R45); no runtime caching of other sites. After the first install, `settings.offlineReady` shows once. `[rev 3]` It also loads `push-sw.js` (R46): push and notification-click handlers only, no network requests.
- **Content Security Policy** (meta tag): `default-src 'self'; connect-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; object-src 'none'; base-uri 'self'`. It turns "sends nothing anywhere" into something the browser enforces; the build checks that the output runs under it [AI idea]. `[rev 3]` A build with a push server adds exactly that one https origin to `connect-src`; the build check refuses anything more.
- **Hosting:** any free static HTTPS host, on an origin of its own (one app per origin); chosen in the build step [synthesis card P].
- **Install row:** when Chrome fires `beforeinstallprompt`, Settings shows `settings.install` [AI idea].

### 5.14 Alarm server `[rev 3]` (R46)

- Cloudflare Worker (free plan) with one SQLite-backed Durable Object per job and its alarm; code in `server/`, deploy steps in `server/README.md`. Endpoints: `POST /api/reminders` → `{ id, token }`; `DELETE /api/reminders/:id` with `Authorization: Bearer <token>`. CORS and an Origin check allow only `ALLOWED_ORIGIN`.
- Web Push without a payload (RFC 8030) with VAPID (RFC 8292, ES256 via WebCrypto): no message encryption needed and no text leaves the phone. Keys from `npm run vapid-keys`; the private key is a Worker secret.
- Push hosts allowed: `fcm.googleapis.com`, `updates.push.services.mozilla.com`, `*.push.apple.com`, `*.notify.windows.com` (https, no port, no user info). The subscription's encryption keys are not stored.
- A web app cannot choose the notification sound; Settings says where Android lets you pick it (`settings.pushAlarm.sound`).

### 5.13 Testing tools [ENGINE_PATTERNS §2–3; LESSONS 13–15]

- Injected clock and simulated sensors (a position track with ±m, speed and heading; a compass that works, is missing, sends nulls, stays silent or freezes) for the unit tests and preview mode.
- `npm run check` = typecheck + tests + production build; tests run through `scripts/run-tests.mjs`; optional Playwright screenshots of every preset at 375 px, light and dark.
- `[rev 2]` The screenshot script also checks vertical overflow: inside a container that does not scroll, no element may be taller than its box (scrollHeight > clientHeight + 1). It checks this at 200% text and with the test panel open.
- `[rev 2]` The Saving and Exit saving test tables in 5.2 become unit tests, including the replay fixture.
- `[rev 2]` Source bundles for outside reviewers include `docs/CONTENT.md` and the WMM test files, so a reviewer can run `npm run check`. When the icons are missing, the PNG checks skip with a warning instead of failing.
- Inspector at `#/inspect`: every string by key and a link to every preset.

**Suggested build order** [AI idea]: storage and shell → geo maths and heading, with tests → WMM with the NOAA tests → Park combiner and Saving → Car saved and the opening logic → Find (compass, walking, θ, buzz, banners) → Close view → meter and calendar file → History, Settings, export and import → test panel and presets → PWA, CSP and icons.

---

## 6. Data model

IndexedDB database `back-to-car`, version 1 (schema version 1), with an upgrade step for later versions [S15; ENGINE_PATTERNS §2]. Stores: `spots` (key `id`; indexes `status`, `savedAt`), `settings` (one record, key `settings`), `meta` (one record, key `meta`: `schemaVersion`, `createdAt`; `[rev 3]` and key `push`: the closed-app alarm's `{ id, token, key }`, `[rev 4]` and key `pushCancel`: cancels still to be sent, `{ id, token }`; neither is exported). Schema version stays 1: older backups get the new settings' defaults. The colour choice is mirrored in localStorage (`back-to-car-colours`) only to paint the right theme before the database opens; Reset clears it [AI idea]. Times are ISO 8601 strings with the local offset, for example `2026-12-12T14:32:05+01:00`.

**Spot**

| Field | Type | Meaning |
|---|---|---|
| `id` | string | `spot_<savedAt in ms, base 36>_<4 random base-36 characters>` |
| `status` | `active` · `found` · `replaced` | One active spot in v1; the model allows several [me] |
| `savedAt` | ISO | Time of the Park tap |
| `lat`, `lon` | number | WGS84 degrees, 7 decimals |
| `accuracyM` | number | ±m of the spot (68%), the best fix's |
| `fixTime` | ISO | Timestamp of the best fix |
| `fixesUsed` | number | Fixes in the estimate |
| `method` | `A` · `B` | Park method used |
| `poor` | boolean | Rough spot (R11) |
| `poorReason` | `weak` · `old` · `moved` · null | R11 |
| `leftEarly` | boolean | Saving ended because you moved |
| `savedAtExit` | boolean | Replaced by "Save this exit" (R13) |
| `exitSavedAt` | ISO · null | Time of that exit save |
| `meterEnd` | ISO · null | Absolute end of the meter |
| `reminderMade` | boolean | A calendar file was made for the current meter end |
| `reminderFor` | ISO · null | The meter end that file was made for |
| `foundAt` | ISO · null | Time of Found it |
| `guidanceMode` | `compass` · `walking` · null | Set at Found it (R31) |
| `updatedAt` | ISO | Last change; used by Merge |

**Settings**

| Field | Values | Default |
|---|---|---|
| `vibration` | true · false | true |
| `reminderLeadMin` | 5 · 10 · 15 · 30 | 10 |
| `alarmSound` `[rev 3]` | `chime` · `beeps` · `rising` · `off` | `chime` |
| `pushAlarm` `[rev 3]` | true · false (R46) | false |
| `colours` | `system` · `light` · `dark` | `system` |
| `testing.panel` | true · false | false |
| `testing.ignoreCompass` | true · false | false |
| `testing.parkMethod` | `A` · `B` | `A` |
| `testing.alarmForm` | `A` · `B` | `B` |
| `testing.trueNorth` | true · false | true |
| `updatedAt` | ISO | — |

`[rev 2]` A store build reads and writes the `testing` fields but always runs with their defaults (R43).

**CSV columns** (one row per spot, in this order): `id, status, saved_at, found_at, parked_min, lat, lon, accuracy_m, fix_time, fixes_used, method, poor, poor_reason, left_early, saved_at_exit, exit_saved_at, meter_end, reminder_made, guidance_mode`. **JSON backup:** 5.11.

---

## 7. Media and assets

| Item | What it shows | Where it comes from |
|---|---|---|
| App icon, 192 and 512 px, purpose any | A bold accent arrow pointing up and right on a paper-coloured rounded square | Own drawing: one SVG, exported to PNG at build time |
| Maskable icon, 512 px | The same arrow inside the central 80% safe zone, on an accent-soft background | Own drawing |
| Favicon | The arrow as SVG | Own drawing |
| Arrow, wedge, accuracy ring, close view, car dot, check mark | Section 3.2 | Drawn in code as inline SVG |
| Small icons: menu, close, ×, back, warning, info, meter clock | Interface icons | Own simple SVGs drawn in code; no icon font |
| Install screenshots, 2–3, 1080 × 2340 px portrait | Park, Find, Close view, with labels from CONTENT section 11 | Taken from preview mode with Playwright |
| `WMM.COF` (WMM2025 coefficients) | Data for the declination | NOAA NCEI, public domain [S07]; precached |
| WMM2025 test values | Unit tests only, not shipped | NOAA NCEI, public domain [S07] |

No photos, no web fonts, no sound files (`[rev 3]` the alarm sounds are synthesised with Web Audio). Icons and screenshots are PNG, as Chrome's install check expects; everything else is SVG drawn in code [DESIGN_SYSTEM §5].

---

## 8. Out of scope for version 1

- **Not in v1** [me: Q4 = A]: photo of the spot, garage level or bay, notes, app-icon shortcuts, a "Found it" accuracy log.
- **No map**, and no map hosting [me: Q3 = A].
- **Not wanted** [me]: accounts, cloud, ads, turn-by-turn navigation, parking-zone data.
- **Not possible as a web app** [me]: automatic parking detection, home-screen widget. `[rev 3]` An alarm at an exact time while the app is closed needs the optional push server (R46); without it, the calendar is the workaround. A web app cannot set the notification's sound.
- **From the blueprints, not taken** [me]: B's radar as the main view, its walking-direction tick and zooming scale (the Close view keeps one scale per visit, R25); C's word sectors as the main view, turn-to-start step and clock directions; A's outlined "Rough direction" arrow (replaced by the wedge).
- **Dropped from the practice-app engine** [BP 0]: search, charts, glossary, flashcards, spaced review, text-size and serif settings, the backup reminder, a "show sources" toggle.
- **Not in v1** [AI idea]: several active spots in the interface (the data model allows them); landscape layout; languages other than English; iPhone and other browsers (Chrome on Android only); the 95% ring in Close view; an arrival buzz when Close view starts.
- **Later ideas, not decided** [me]: "Show in Maps" button; sending a spot as a link and being guided to a spot received; camera view for the last metres; a map loaded from a file on the phone; a second calendar file that cancels the event.

---

## 9. Acceptance checklist

Each line can be checked on its own. "Unit" = automated test with the injected clock and simulated sensors; "Preview" = preview mode on a desktop; "Phone" = your phone. The brief's seven quality checks remain the real-world test after this list.

1. A cold start with no active spot opens Park; with an active spot it opens Find and starts guiding without a tap when location is already allowed (R1, R2). Unit, Phone.
2. The Park tap asks for persistent storage in the same tap; killing the app right after the first fix of a save leaves an active spot that Find guides to (R6, R7, R41). Unit, Phone.
3. `[rev 3]` Saving stops by itself after at least 10 s, when ±10 m has held for 5 s on fresh fixes in use and the best ±m has not improved for 3 s, never on old fixes or fixes waiting to be judged. It also stops at 45 s with a fix (30 s without), when you move and when the page is hidden. Every case in the Saving test table in 5.2 passes; Done and Cancel work at any moment; Cancel leaves no spot (R8, R10) `[rev 2]`. Unit.
4. The ±m shown never drops below the best single fix's ±m, for method A and method B; the method B test vector in 5.2 passes (R9). Unit.
5. With every fix above ±30 m the spot is rough, `saved.weak` shows, and "Save this exit" is offered for 30 min and then hidden (R11, R13, R14). Unit, Preview.
6. Moving off within 10 s with ±45 m gives `saved.moved` and no "Save this exit"; no usable fix within 30 s saves nothing and shows `park.noPosition` (R11, R12). Unit.
7. "Save this exit" replaces position and ±m, keeps the parking time and the meter, and marks the spot as saved at the exit. A worse exit save keeps a weak spot, but an old spot is replaced by any fresh exit save. An exit save never gets reason moved, and refused location during Exit saving shows `banner.location`. The Exit saving tests in 5.2 pass (R13) `[rev 2]`. Unit.
8. After saving, Car saved shows with GPS, compass and screen-on off (test panel); after 2 min hidden, or a cold start, the app opens on Find; after 30 s hidden it is still on Car saved (R15, R16). Unit, Phone.
9. The heading function passes every test vector in 5.3, including the hold-last case; distance and bearing pass the test vectors in 5.1 to 0.1 m and 0.1° (R22, R30). Unit.
10. Back and overlays: Import → Replace my data → Cancel returns to Import backup with one history entry fewer; Menu → Settings → About → Back → Back, then Android Back leaves the app; overlays keep focus inside and close on Escape (section 2) `[rev 2]`. Preview (Playwright).
11. Declination matches every value in NOAA's WMM2025 test-value file within 0.05°; on Find it is computed from the car's spot before the first fix (R21). Unit.
12. True-north correction adds the declination to compass headings only, never to walking headings (R21). Unit.
13. With ±8 m at both ends and a steady compass the wedge is ±17° at 30 m and ±11° at 100 m; in walking mode ±24° and ±20.5° (R23). Unit.
14. Buzz: nothing before the first touch; one 60 ms pulse on entering the window; no second pulse until the arrow has left it by 10° and 3 s have passed; none with Vibration off, in Close view, while standing, or on History, Settings, Tips or About (R3, R17, R24) `[rev 2]`. Unit, Phone.
15. Close view comes on at 15 m or inside the combined ±m and goes back above 1.3 times that. Its text says "within about N m", with N = distance + combined ±m rounded up to 5 m. With no heading yet, it is north-up with N at the top and the car drawn at its bearing (R25, 3.2) `[rev 2]`. Unit, Preview.
16. With Ignore compass on, or with a missing, null, silent or frozen simulated compass, walking mode starts: banner, grey arrow and `find.standing` while standing, walking sentences while walking. A compass angle never stays as the frozen arrow; one null event after valid ones is ignored; a denied sensor permission gives walking mode with no repeated request (R18, R19, R20) `[rev 2]`. Unit, Preview.
17. Compass care appears after 10 s of steady walking with a 35° difference and not with 25°; it goes after 5 s at 20° or less (R26). Unit.
18. Found it moves the spot to History, stops all sensors and screen-on, and offers Undo for 10 s; Undo restores the spot and Find. Deleting a History entry also offers Undo for 10 s. Guidance mode is decided per spot: walking on spot 1 does not mark spot 2 (R31, R37) `[rev 2]`. Unit, Phone.
19. Refused location shows one message with Try again; the app never asks again by itself in a loop [LESSONS 6] (R2, R28). Preview, Phone.
20. GPS, compass and screen-on start on Find and start again when Find becomes visible. All stop on leaving Find, including when History, Settings, Tips or About opens, and start again on return to `#/`. Screen-on is also released after 10 min idle, and a refusal shows `banner.screen` (R17, R27) `[rev 2]`. Unit, Phone.
21. Only one banner shows at a time, in the order of R28, including the far banner above 20 km and the no-fix banner after 20 s; × hides it until Find is left; the storage and location banners have no ×. After a hide of 10 s or more, or with a fix older than 30 s, Find shows `find.waiting` with no arrow, distance or buzz; the review's finding 4 reproduction passes (R4, R28, R29) `[rev 2]`. Unit, Preview.
22. The meter keeps its absolute end through a reload. Other accepts 1 to 1440 minutes or an end time. "Time is up · N min ago" shows after reopening, with `meter.ended` instead of "Ends", and the end buzz happens only once. On Car saved a set meter can be changed or cleared, and changing or clearing it after "Add to calendar" shows `meter.remind.changed`, or `meter.remind.old` while that button is gone (R5, R32, R33, R35) `[rev 2]`. Unit, Phone.
23. Both calendar-file forms pass a check: CRLF only, lines of 75 octets or less, UTC times ending in Z, UID, DTSTAMP, a VALARM with ACTION, TRIGGER and DESCRIPTION, the lead time from Settings, and no location (R34, R36, 5.9). Unit.
24. Export writes the CSV with the header in CONTENT section 8 and the JSON backup with the names in R38. Importing that JSON with Replace restores identical data, and Merge handles duplicate ids and two active spots. Reset, after its confirm, leaves no spots and default settings. Reset and Import end any open Undo, and the schemaVersion 0 file in 5.11 is rejected (R38, R39, R40, 5.11) `[rev 2]`. Unit.
25. Data that fails the check opens Recovery, and "Download a copy" works before any reset. Storage that cannot open at all, or still fails after "Delete all and start again", gives in-memory mode with `error.noStorage`, never Recovery again (R42) `[rev 2]`. Unit, Preview.
26. In airplane mode after one visit the app opens, saves and guides with GPS; DevTools shows no request to another site, and the CSP is in force (5.12). Phone.
27. Chrome reports the app as installable; it opens standalone and in portrait; a new version waits for the next cold start and never reloads Find by itself (R45, 5.12). Phone.
28. A store build has no Testing section, preview mode or Inspector, and no developer text on normal screens [LESSONS 4]. It ignores testing switches from storage or an imported backup. In a personal build, the test panel writes nothing to storage (R43, R44) `[rev 2]`. Unit.
29. Every preset renders at 375 px in light and dark and at 200% text with no clipping, no overlap and no vertical overflow (5.13); Park scrolls instead of cutting off text; focus rings show; every control has a label; spacing uses `gap` [LESSONS 15, 16] (3.2) `[rev 2]`. Preview (Playwright).
31. `[rev 3]` With the app on screen, a meter rings once at the lead time (sound, short vibration, notice) and at the end (alarm dialog, sound and long vibration until Stop or 60 s); Off and Vibration off give the dialog only; Settings plays each sound (R33). Unit, Phone.
32. `[rev 3]` A build without push settings has no closed-app switch and `connect-src 'self'` only; a build with them allows exactly that origin. With the switch on, a meter schedules the lead and end pushes, a change replaces them, Found it cancels them; the service worker's texts match CONTENT 8b (R46). Unit, Build, Phone (the notification with the app closed).
33. `[rev 3]` The server accepts only push-service addresses and 1–2 times within 25 h from the app's origin, stores no subscription keys or plain tokens, sends one empty push with a valid VAPID header per time, and keeps nothing after the last (R46). Unit; local Workers runtime.
34. `[rev 3]` The review's findings 1–5 and 8–11 reproduce as failing tests on 1.1.0 and pass now (tests/review3.test.ts). Unit.
35. `[rev 4]` The findings of REVIEW_AND_FIX_INSTRUCTIONS.md (G1–G3, G5, G7, G8, G10) fail as tests on 2.0.0 and pass now (tests/review4.test.ts); G6, G9 and the circle of G10 the same way in Chrome (scripts/repro-review4.mjs). Unit, Preview.
36. `[rev 4]` No app text uses a word from the column "Not" of WORDING.md; for a spot saved at the exit no text on Find says "car" (tests/wording.test.ts). Unit.
30. `npm run check` passes in a folder whose path has spaces; tests run through `scripts/run-tests.mjs`; the delivered zip has no `node_modules`, `dist`, a lock file from another folder or log files [LESSONS 13, 14, 17]. Unit.

---

## 10. Defaults chosen in this step

Everything the blueprint left open, with my choice [AI idea]. Change any line and I will update both files.

1. **Accent #1E7FA6** and the token table in 3.2: contrast checked in both themes; white text on accent buttons passes 4.5:1.
2. **24-hour clock** everywhere ("14:32"), as in the blueprint's examples.
3. **Car saved turns into Find** after a cold start or 2 min away (R16), so saving the calendar event does not jump to Find.
4. **Save this exit also on Car saved**, not only in the Find banner, so a quick exit save works without restarting the app.
5. **"Moved off early" only within 10 s** of the tap (R11); later moves count as a weak signal, so an underground walk to the exit still gets "Save this exit".
6. **Exit save keeps the better spot** (R13), as BLUEPRINTS card 2 suggested. `[rev 2]` An old spot is replaced by any fresh exit save, whatever its ±m.
7. **Movement needs two consecutive fixes** (R8), so one stray fix does not end saving; **old fix = over 60 s** (R10). `[rev 2]` A far fix that settles, rather than one that keeps moving, is not a move.
8. **Other takes 1 to 1440 minutes or an end time** for everyone, so the "Other accepts 15 minutes" Testing switch is dropped.
9. **Add to calendar needs 3 min left** and shortens the lead when time is short (R34); changing the meter afterwards says the old event remains (R35).
10. **Calendar alarm form B by default** until the Meter reminder check decides; **no location in the file**, since calendars may sync to the cloud.
11. **The buzz hint is a line, not a banner**, so it never hides a more important message; the far banner (not in the blueprint's order) comes right after location problems; banners can be hidden with × for the rest of the visit, except the location banner (R28).
12. **Buzz window capped at ±45°**, wedge at ±90° (R23, R24); the meter's end buzz is 300 ms and follows the Vibration switch (R33).
13. **Close view keeps one scale per visit** (R25), since the blueprint did not take B's zooming scale; it shows no distance number, only "within about N m".
14. **Compass care goes away** after 5 s of agreement (R26); **screen-on idle** ignores GPS jitter by counting only moves beyond max(10 m, 2 × ±m) (R27).
15. **History shows the current spot first** with its position, so it can be copied into a maps app by hand.
16. **Tooling:** `idb` for IndexedDB, a Content Security Policy, an Install row in Settings, updates that wait for the next start (R45), and a heading slider in preview mode.

---

## 11. Changes in revision 2

All dated 2026-12-12. These come from the Gemini Carbon High review of the build; REVIEW_TRIAGE.md has the reasons. "Finding" numbers are the review's; E1–E3 are points from its thinking.

| Amendment | What changed | Where | Finding |
|---|---|---|---|
| A1 | Good signal must hold 3 s on fresh fixes in use; a far fix waits for the next one (settled, stray or move); old fixes drop out at the first fresh fix; the build's Deviation 2 kept; `t10` counts fresh fixes only | R8, R10, 3b, 5.2 tests | 1, 2 |
| A2 | Old spot replaced by any fresh exit save; no `moved` reason for exit saves; refused location during Exit saving shows `banner.location` | R13, 5.2 tests, 5.8 | 12, E1 |
| A3 | Opening History, Settings, Tips or About counts as leaving Find; during Saving, leaving `#/` counts as Done | R17, R8, 3.1 | 13 |
| A4 | A fix is fresh for 30 s; a hide of 10 s or more drops the last fix; a compass angle never stays as the frozen arrow | R29, R18, 3.1 | 4, 5 |
| A5 | Close view before any heading: north-up, grey, `close.north` (the build's Deviation 16) | 3.2, 5.6 | 5 |
| A6 | Null alpha counts only before the first valid event; the 3 s silence count starts after the permission answer; beta/gamma as angle differences; denied permission → walking, no repeated request | R19, 5.7 | 8, E2, E3 |
| A7 | Declination from the car's spot when Find starts | R21, 5.4 | 16e, idea 1 |
| A8 | Guidance mode decided per spot | R31 | 11 |
| A9 | Reset and Import end any open Undo | R39, R40 | 11 |
| A10 | Recovery only for data that fails the check; storage that cannot open → in-memory mode with `error.noStorage`; Start again waits for the delete | R42, R28, 5.8 | 3 |
| A11 | Meter pill on Car saved; R35 note also after No meter | R32, R35, 3.2, 5.9 | 6 |
| A12 | `meter.ended` after the meter ends | R33, 5.9 | idea 4 |
| A13 | Park is a scrolling flex column; vertical overflow check in screenshots | 3.2, 5.13 | 10, idea 2 |
| A14 | Store build ignores stored or imported testing switches | R43, 6 | 9 |
| A15 | Import check: schemaVersion exactly 1, duplicate ids, `poor` without a reason, missing `exportedAt` | 5.11 | 15 |
| A16 | Back and overlays: topmost only, focus, Escape, history-based Back, menu without a timer | 2 | 7, 16b |
| A17 | Test panel: `wmm` key; Car saved shows the frozen saved result | 3b | 14 |
| A18 | The meter-end buzz and message happen once | R33 | E4 |
| — | Failed storage writes show `error.generic` and roll back; Close view scale matches the drawn rim; source bundles for reviewers include CONTENT and WMM test files | 5.8, 3.2, 5.13 | 15a, idea 3, process |

New CONTENT.md keys: `meter.ended`, `recovery.blocked`, `import.summaryNoDate`, `close.north`, test panel label `wmm`.

---

## 12. Changes in revision 3

All dated 2026-12-17, step 07. "Note" = your test notes (MY_PERSONAL_REMARKS); "F" = the Sonnet review's finding. FIX_REPORT.md has the evidence.

| Change | What changed | Where | From |
|---|---|---|---|
| B1 | Saving runs at least 10 s; the good run must last 5 s and the best ±m must have stopped improving for 3 s; limit 45 s with a fix | R8 a, b; R12; 3.2; 5.2 | Note 1 |
| B2 | A coarse fix corrected by much sharper fixes with no speed reported is settled, not a move | R8 d; 5.2 | Note 1 (the "25 m after 2–3 s" case) |
| B3 | Meter alarm on screen: "soon" at the lead time, alarm dialog with sound and long vibration at 0; Alarm sound setting | R33, R36; 3.2; 6 | Note 2 |
| B4 | Optional closed-app alarm through a push server that stores no personal data | R46; 5.12; 5.14; 6 | Notes 2, 3 |
| B5 | Park here redesigned | 3.2 | Note 4 |
| B6 | Clean fixes: ±m below 1 m → 1 m; unusable fixes dropped; the writer never stores what the loader refuses | R10; 5.8 | F1 |
| B7 | Failed spot writes: one retry, then in-memory mode keeping the screen | R42; 5.8 | F2 |
| B8 | A failed Reset follows what storage holds | R40 | F3 |
| B9 | Save here button stays when the rough banner is hidden | R28; 3.2 | F4 |
| B10 | Provisional rough mark during Saving | R7 | F5 |
| B11 | Toasts: live region always present, offset from the footer, notice next to an open Undo | 3.2 | F6, F7, F8 |
| B12 | End time on daylight-saving days | R32 | F9 |
| B13 | CSV formula guard on ids | R38 | F10 |
| B14 | Import size limit and read errors | R39 | F11 |

New CONTENT.md keys: see its revision 3 note.

---

## 13. Changes in revision 4

All dated 2026-12-19, step 07. "G" = the findings of REVIEW_AND_FIX_INSTRUCTIONS.md, "L" = the language review. FIX_REPORT_rev4.md has the evidence.

| Change | What changed | Where | From |
|---|---|---|---|
| C1 | Alarm changes are sent before the page goes away and before Reset; a cancel without a connection is kept for later | R46; 6 | G1 |
| C2 | An end time in the skipped hour: 03:00, and tomorrow once that has passed | R32 | G2 |
| C3 | Small improvements of ±m count together | R8 a | G3 |
| C4 | Whole seconds for a parking time chosen before the first fix | R32 | G5 |
| C5 | Toasts above the buttons also with the test panel open | 3.2 | G6 |
| C6 | Damaged `meta` is repaired, not Recovery; a blocked reset says so | R40, R42 | G7 |
| C7 | Negative ±m and impossible times dropped | R10 | G8 |
| C8 | The Other dialog outside the sheet, opens empty, focus goes back | 2 | G9 |
| C9 | Grey circle in the grey view; no sensor start on other pages | 3.2, R17 | G10 |
| C10 | Every text reviewed; new button names; texts for the exit, for storage that does not work, for the last minute and for parking overnight | CONTENT; R13, R33, R35, R42, 5.10 | L |

Button names: Park here → I parked here · Save here → Save this exit · Remind me → Add to calendar · No meter → No time limit · Start guiding → Guide me back · Merge → Add to my data · Ask again → Ask Chrome to keep my spots · Download raw copy → Download a copy · Start again → Delete all and start again. Sections 11 and 12 keep the old names, because they describe earlier versions.

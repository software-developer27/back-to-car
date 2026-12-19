Project: back-to-car | Step: 04, revised in step 07 (rev 4) | Date: 2026-12-19 | Model: Claude Opus 5.5

# Content: Back to Car

Every text the app shows, in the order you meet it. PROTOCOL_SPEC.md (same folder) says when each one appears (rules R1–R46).

**Revision 4 (2026-12-19), language review** (all 55 findings of LANGUAGE_REVIEW_back-to-car.md). Every new or changed text is marked `[rev 4]`; for those, "Basis" says where the first wording came from. The words to use and to avoid are in `WORDING.md`, and `tests/wording.test.ts` checks them.
- New names on screen: I parked here (was Park here), approximate (rough), Parking time (Meter), Add to calendar (Remind me), Save this exit (Save here).
- New keys for texts that depend on the situation: `saving.improvingExit`, `saving.holdingExit`, `saved.keepOpen`, `place.car`, `place.exit`, `close.textExit`, `meter.remind.old`, `history.rowNextDay`, `tips.meter.textPush`, `a11y.arrowExit`, `a11y.closeViewExit`, `a11y.say.findExit`, `a11y.say.closeExit`, `a11y.say.meterLow1`.
- The History rows `history.detail.fixes` and `history.detail.method` show only with the test panel on; they are test values.

**Revision 3 (2026-12-17), step 07 fix round** (your test notes and the Sonnet review; FIX_REPORT.md has the reasons). Every new or changed text is marked `[rev 3]`:
- Saving: `saving.final` is replaced by `saving.holding`; `saving.hint` now says how long saving takes.
- Meter alarm: `meter.alarm.*` (the Time is up dialog and the "soon" notice), `meter.push.*`.
- Settings: alarm sound and the alarm for a closed app (`settings.alarmSound*`, `settings.pushAlarm*`); `settings.vibration.desc` and `settings.lead.desc` changed.
- New section 8b: the texts of the closed-app notification (`push.*`).
- `about.privacyPush`; `tips.meter` and `tips.data` changed.

**Revision 2 (2026-12-12), after the Gemini review:**
- Five new keys, marked `[rev 2]`: `close.north`, `meter.ended`, `import.summaryNoDate`, `recovery.blocked`, and the test panel label `wmm`.
- `error.noStorage` now has a defined use: the first banner in in-memory mode (PROTOCOL_SPEC R42).
- No other text changed.

**How to read**

- **Key:** the name the code uses in `src/data/content.ts`. Change the text freely; keep the key.
- **{m}, {dist} and so on:** filled in by the app (section 0).
- **Basis:** where the wording comes from. It is never shown in the app: a utility app has no "show sources" toggle (BLUEPRINTS 1.7). "BP 1.10" = the message table in BLUEPRINTS section 1.10; "edited" = I changed its wording slightly, with the reason. `[S..]` sources, `[me]` you, `[AI idea]` me.
- **Utility app:** the step's chapters, cards, flashcards, glossary, practices, measures and journal prompts have no place here (brief: no study material beyond the tips page). In their place: the screens, the tips page and the files the app writes. See "Left out on purpose" at the end.

Read it with the app in mind, outdoors, one thumb, at night. Send all corrections in one message.

---

## 0. Formats

| Placeholder | Format | Examples |
|---|---|---|
| `{m}` | ±m rounded up: whole metres; above 100 m, to 10 m | 8 · 63 · 120 |
| `{dist}` | Distance: under 100 m to 5 m; to 1 km to 10 m; to 10 km to 0.1 km; beyond, whole km | 45 m · 240 m · 1.2 km · 120 km |
| `{distSpoken}` | `{dist}` with the units written out, for screen readers | 240 metres · 1.2 kilometres |
| `{dur}` | Duration in whole minutes: under 60 "N min"; else "H h M min", or "H h" when M is 0 | 3 min · 42 min · 1 h 35 min · 2 h |
| `{min}` | Whole minutes | 8 |
| `{n}`, `{active}`, `{added}`, `{updated}` | Whole numbers | 25 |
| `{time}`, `{time2}` | 24-hour clock, local | 14:32 |
| `{date}`, `{date2}` | Short date: weekday, day, month | Sat 12 Dec |
| `{dateLong}` | Day, month, year | 12 Dec 2026 |
| `{ago}` | Time since, in the largest whole unit, at least 1 min | 12 min · 3 h · 2 days |
| `{dir}` | A compass word (section 1.9) | north-east |
| `{place}` | `place.car`, or `place.exit` for a spot saved at the exit `[rev 4]` | The car |
| `{lead}` | Minutes between the reminder and the end | 10 |
| `{version}` | App version | 2.1.0 |

Decimal point, no thousands separator under 10 000; metric only; no emojis or exclamation marks [me].

---

## 1. Main screen

### 1.1 Park

| Key | Text | Basis |
|---|---|---|
| `park.button` | I parked here | `[rev 4]` BP 1.10 |
| `park.line` | Saves where you are now. Works offline. | BP 1.10 |
| `park.firstUse` | Chrome will ask for your location. Choose Precise, then Allow while visiting the site. | `[rev 4]` AI idea; LESSONS 2 (say before the start what is needed) |
| `park.noPosition` | No location here. Tap the button again when you reach the street. | `[rev 4]` BP 1.10, edited: "Park" → "Park here", the button's name |
| `park.hiddenBeforeFix` | Nothing was saved: the phone had no location yet. Tap the button again. | `[rev 4]` AI idea (R12) |

### 1.2 Saving and Exit saving

| Key | Text | Basis |
|---|---|---|
| `saving.title` | Saving your car's spot | AI idea |
| `saving.exitTitle` | Saving this exit | `[rev 4]` AI idea |
| `saving.waiting` | Finding your location… | `[rev 4]` BP 1.10 |
| `saving.improving` | Saved · ±{m} m · improving | BP 1.10 |
| `saving.holding` | Saved · ±{m} m · hold still | `[rev 3]` Replaces `saving.final`: saving now runs at least 10 s, so a good ±m asks you to wait (R8 a) |
| `saving.improvingExit` | ±{m} m · improving | `[rev 4]` While saving at the exit: nothing is stored before the end, so no "Saved" (R13) |
| `saving.holdingExit` | ±{m} m · hold still | `[rev 4]` The same at 10 m or better |
| `saving.hint` | Stand still with the app open. It finishes by itself, usually within 10 to 20 seconds. | `[rev 3]` Your test note 1 ("we need better lock"); S04 §III-B (standing beats walking) |
| `saving.exitHint` | Stand outside, away from walls, for 10 to 20 seconds. | `[rev 4]` AI idea; S03, S04 |
| `saving.meterLabel` | Paid parking? Pick how long (optional) | `[rev 4]` AI idea |
| `saving.done` | Done | BP 1.10 |
| `saving.cancel` | Cancel | BP 1.10 |

The meter chips are in section 1.7.

### 1.3 Car saved

| Key | Text | Basis |
|---|---|---|
| `saved.title` | Car saved {time} · ±{m} m | BP 1.10 |
| `saved.guide` | Guide me back | BP 1.10 |
| `saved.closeHint` | You can close the app now. It guides you back when you open it again. | AI idea (R15, R16) |
| `saved.keepOpen` | Keep the app open until you are back at your car. | `[rev 4]` Instead of `saved.closeHint` when storage does not work (R42) |
| `saved.weak` | Weak signal here (±{m} m). Saved anyway. When you reach the street, tap Save this exit. | `[rev 4]` BP 1.10 |
| `saved.old` | This location is {min} min old (±{m} m). Saved as an approximate spot. When you reach the street, tap Save this exit. | `[rev 4]` BP 1.10, edited: last sentence added, since Save here is offered for old fixes too (R13) |
| `saved.moved` | Approximate spot (±{m} m): you moved too soon. | `[rev 4]` BP 1.10 |
| `saved.exitUpdated` | Exit saved (±{m} m). The arrow will lead you to this exit. | `[rev 4]` AI idea (R13) |
| `saved.exitKept` | The first spot was better (±{m} m), so it stays. | AI idea (R13) |
| `saved.exitNoPosition` | No location here either. Go outside, away from walls, and tap Save this exit again. | `[rev 4]` AI idea (R13) |
| `saveHere.button` | Save this exit | `[rev 4]` BP 1.10; me (Q1 = B) |

### 1.4 Find

| Key | Text | Basis |
|---|---|---|
| (distance) | `{dist}` alone, the largest text on screen | BP 2.1 |
| `find.meta` | about {dur} · ±{m} m | BP 2.1 |
| `find.metaFar` | ±{m} m | BP 1.3 (walking time hidden beyond 10 km) |
| `find.waiting` | Finding your location… | `[rev 4]` BP 1.10 |
| `find.standing` | Walk a few steps to turn the arrow. {place} is {dir} of you. | `[rev 4]` BP 1.10 |
| `find.walk.ahead` | {place} is ahead of you. | `[rev 4]` AI idea, after BLUEPRINT_CHOICE part 4 |
| `find.walk.aheadRight` | {place} is ahead, a little to your right. | `[rev 4]` AI idea |
| `find.walk.right` | {place} is to your right as you walk. | `[rev 4]` BLUEPRINT_CHOICE part 4 |
| `find.walk.behind` | {place} is behind you. | `[rev 4]` AI idea |
| `find.walk.left` | {place} is to your left as you walk. | `[rev 4]` BLUEPRINT_CHOICE part 4 |
| `find.walk.aheadLeft` | {place} is ahead, a little to your left. | `[rev 4]` AI idea |
| `place.car` | The car | `[rev 4]` `{place}` in the sentences above |
| `place.exit` | The exit | `[rev 4]` `{place}` after "Save this exit": the arrow leads to the exit (R13) |
| `find.buzzHint` | Tap the screen to turn on vibration. | `[rev 4]` BP 1.10; me (Q2 = A) |
| `find.screenPaused` | The screen may turn off. Touch it to keep it on. | `[rev 4]` AI idea (R27) |
| `find.found` | Found it | me (brief 6) |
| `find.start.button` | Guide me back | `[rev 4]` AI idea (R2) |
| `find.start.location` | Tap the button, and Chrome will ask for your location. | `[rev 4]` AI idea (R2) |
| `find.start.sensors` | Tap the button so the app can use the compass. | `[rev 4]` AI idea (R2) |

### 1.5 Close view (an internal name; on screen: "near your car")

| Key | Text | Basis |
|---|---|---|
| `close.text` | Your car is probably within about {n} m. Look around. | BP 1.10 |
| `close.textExit` | The exit you saved is probably within about {n} m. Look around. | `[rev 4]` Instead of `close.text` for a spot saved at the exit |
| `close.still` | Stand still a moment for better accuracy. | `[rev 4]` BP 1.10; S04 §III-B |
| `close.scale` | Edge: {n} m | `[rev 4]` AI idea (the view's radius, on the rim) |
| `close.north` | N | `[rev 2]` Top rim of a north-up view before any heading (R25, 3.2); the build's Deviation 16 |

### 1.6 Found it

| Key | Text | Basis |
|---|---|---|
| `found.toast` | Moved to History. | BP 1.10 |
| `found.undo` | Undo | BP 1.10 |
| `found.reminderStays` | Your calendar reminder stays until you delete it. | BP 1.10 |
| `found.restored` | Spot restored. | AI idea (after Undo) |

### 1.7 Parking time (in the code: meter)

| Key | Text | Basis |
|---|---|---|
| `meter.chip.30` | 30 min | me (brief 11) |
| `meter.chip.60` | 1 h | me |
| `meter.chip.120` | 2 h | me |
| `meter.chip.other` | Other | me |
| `meter.clear` | No time limit | `[rev 4]` AI idea (R32) |
| `meter.pill.none` | Parking time | `[rev 4]` AI idea (set the meter later from Find) |
| `meter.pill.left` | Parking: {dur} left | `[rev 4]` BP 1.10 |
| `meter.pill.low` | Parking: {min} min left | `[rev 4]` BP 1.10 |
| `meter.pill.lastMinute` | Parking: less than 1 min left | `[rev 4]` AI idea (R33) |
| `meter.pill.up` | Time is up | BP 1.10 |
| `meter.pill.upAgo` | Time is up · {ago} ago | BP 1.9 |
| `meter.ends` | Ends {time} | AI idea |
| `meter.ended` | Ended {time} | `[rev 2]` Replaces `meter.ends` once time is up (R33); review idea 4 |
| `meter.timeUp` | Time is up. | AI idea (short message at 0) |
| `meter.sheet.title` | Parking time | `[rev 4]` AI idea |
| `meter.other.title` | Parking time | `[rev 4]` AI idea |
| `meter.other.minutes` | Minutes | AI idea |
| `meter.other.endTime` | End time | AI idea |
| `meter.other.minutesLabel` | Minutes paid | AI idea |
| `meter.other.endLabel` | End time on the ticket | BP 1.2 |
| `meter.other.set` | Set | AI idea |
| `meter.other.cancel` | Cancel | AI idea |
| `meter.other.errMinutes` | Enter 1 to 1440 minutes. | AI idea (R32) |
| `meter.other.errEnd` | Enter a time within the next 24 hours. | AI idea (R32) |
| `meter.remind.button` | Add to calendar | `[rev 4]` me (brief 11) |
| `meter.remind.done` | Open the calendar file and tap Save. If you leave early, delete the event yourself. | BP 1.10 |
| `meter.remind.made` | Calendar file made for {time}. | AI idea |
| `meter.remind.tooLate` | Too close to the end for a calendar reminder. | AI idea (R34) |
| `meter.remind.changed` | Your calendar may still have the reminder for {time}. Delete it there, then tap Add to calendar again. | `[rev 4]` AI idea (R35) |
| `meter.remind.old` | Your calendar may still have the reminder for {time}. Delete it there. | `[rev 4]` Instead of `meter.remind.changed` while no Add to calendar button shows (R35) |
| `meter.alarm.title` | Time is up | `[rev 3]` Alarm dialog at 0 (R33) |
| `meter.alarm.text` | Your parking time ended at {time}. | `[rev 4]` |
| `meter.alarm.stop` | Stop | `[rev 3]` |
| `meter.alarm.soon` | Your parking time ends in {min} min. | `[rev 4]` Notice with the "soon" alarm at the lead time (R33) |
| `meter.push.set` | Your phone also alerts you when the app is closed. | `[rev 3]` Meter block, while the closed-app alarm holds a job (R46) |
| `meter.push.failed` | The alarm for when the app is closed could not be set. Check the connection, or use Add to calendar. | `[rev 4]` (R46) |

### 1.8 Banners

In priority order (R28). Only one shows at a time. `[rev 2]` Before all of these comes `error.noStorage` (section 9), when the app runs on in-memory storage.

| Key | Text | Basis |
|---|---|---|
| `banner.location` | Back to Car can't use your location. Allow location for this site in Chrome, and turn on location in the phone's settings. | BP 1.10 |
| `banner.location.retry` | Try again | AI idea; ENGINE_PATTERNS §3 (never loop) |
| `banner.noGeolocation` | This browser can't find your location. Open Back to Car in Chrome on your phone. | `[rev 4]` AI idea; S01 (HTTPS only) |
| `banner.noFix` | No location yet. Go outside or away from walls, and check that location is on. | `[rev 4]` BP 1.10, edited: "check that location is on" added, since the app cannot tell a switched-off location from a weak signal |
| `banner.far` | You are {dist} from your car. Already back in it? Tap Found it. | BP 1.9 |
| `banner.rough.saveHere` | Your car's spot is approximate (±{m} m). When you reach the street, tap Save this exit. | `[rev 4]` BP 1.10, edited: exit hint added next to the button |
| `banner.rough.late` | Your car's spot is approximate (±{m} m). Look around when you get close. | `[rev 4]` AI idea (after the 30 min, R13) |
| `banner.rough.moved` | Your car's spot is approximate (±{m} m): you moved too soon. | `[rev 4]` BP 1.10 |
| `banner.noCompass` | The compass is not working. Walk a few steps, and the arrow will show the way. | `[rev 4]` BP 1.10 |
| `banner.compassIgnored` | Compass ignored (Testing). Walk a few steps, and the arrow will show the way. | `[rev 4]` AI idea (so a test does not look like a fault) |
| `banner.compassCare` | The compass may be wrong. Move the phone in a figure-8 shape two or three times. | `[rev 4]` BP 1.10; S08 |
| `banner.screen` | The screen may turn off. Touch it now and then to keep it on. | BP 1.10; S11 |
| `banner.hide` | Hide message | AI idea (label of the × button) |

### 1.9 Directions in words

| Key | Text |
|---|---|
| `dir.n` | north |
| `dir.ne` | north-east |
| `dir.e` | east |
| `dir.se` | south-east |
| `dir.s` | south |
| `dir.sw` | south-west |
| `dir.w` | west |
| `dir.nw` | north-west |

Basis: BP 1.10 ("north-east of you"); 45° sectors [AI idea].

---

## 2. Menu

| Key | Text | Basis |
|---|---|---|
| `menu.open` | Menu | BP 2 |
| `menu.close` | Close | `[rev 4]` AI idea |
| `menu.history` | History | me (brief 9) |
| `menu.tips` | Tips | me (brief 10) |
| `menu.settings` | Settings | me (brief 10) |

---

## 3. History

| Key | Text | Basis |
|---|---|---|
| `history.title` | History | me |
| `history.empty` | No past spots yet. When you tap Found it, the spot moves here. | AI idea |
| `history.current` | Current spot | AI idea |
| `history.currentRow` | Saved {date} {time} · ±{m} m | AI idea |
| `history.row` | {date} · {time}–{time2} · {dur} | me (brief 9: date, time, how long parked) |
| `history.rowNextDay` | {date} {time} – {date2} {time2} · {dur} | `[rev 4]` When the car was found on another day |
| `history.rowReplaced` | {date} · {time} | AI idea |
| `history.rowAcc` | ±{m} m | me |
| `history.mark.rough` | approximate | `[rev 4]` BP 1.5 |
| `history.mark.exit` | saved at exit | BP 1.5 |
| `history.mark.walking` | without compass | `[rev 4]` BP 1.5 |
| `history.mark.leftEarly` | moved while saving | `[rev 4]` AI idea |
| `history.mark.replaced` | replaced by a newer spot | `[rev 4]` BP 1.8 |
| `history.detail.title` | Parked on {dateLong} | `[rev 4]` AI idea |
| `history.detail.saved` | Saved | BP 1.5 |
| `history.detail.found` | Found | BP 1.5 |
| `history.detail.replaced` | Replaced by a newer spot | `[rev 4]` BP 1.5 |
| `history.detail.parkedFor` | Parked for | BP 1.5 |
| `history.detail.accuracy` | Accuracy | BP 1.5 |
| `history.detail.fixes` | Fixes used | BP 1.5 |
| `history.detail.method` | Method | AI idea |
| `history.detail.methodA` | Best single fix | AI idea |
| `history.detail.methodB` | Weighted mean | AI idea |
| `history.detail.rough` | Approximate spot | `[rev 4]` BP 1.5 |
| `history.detail.roughWeak` | Yes: weak signal | AI idea |
| `history.detail.roughOld` | Yes: old location | `[rev 4]` AI idea |
| `history.detail.roughMoved` | Yes: moved too soon | `[rev 4]` AI idea |
| `history.detail.leftEarly` | Saving ended because you moved | AI idea |
| `history.detail.exit` | Saved at the exit | BP 1.5 |
| `history.detail.guided` | Guided by | BP 1.5 |
| `history.detail.guidedCompass` | Compass | BP 1.5 |
| `history.detail.guidedWalking` | Walking, without compass | `[rev 4]` BP 1.5 |
| `history.detail.meter` | Paid until | `[rev 4]` AI idea |
| `history.detail.reminder` | Calendar reminder | AI idea |
| `history.detail.position` | Location | `[rev 4]` AI idea |
| `history.detail.yes` | Yes | — |
| `history.detail.no` | No | — |
| `history.detail.none` | — | — |
| `history.detail.delete` | Delete | BP 1.5 |
| `history.detail.currentNote` | This is your current spot. Back at your car? Tap Found it on the main screen. | `[rev 4]` AI idea (R37) |
| `history.deleted` | Spot deleted. | `[rev 4]` AI idea |
| `history.notFound` | This spot no longer exists. | `[rev 4]` AI idea |
| `history.back` | Back | AI idea |

---

## 4. Settings

### 4.1 Settings page

| Key | Text | Basis |
|---|---|---|
| `settings.title` | Settings | me |
| `settings.guidance` | Finding your car | `[rev 4]` AI idea |
| `settings.vibration` | Vibration | me (brief 4) |
| `settings.vibration.desc` | Vibrate when you face the car and when the parking alarm rings. | `[rev 4]` (R24, R33) |
| `settings.vibration.unavailable` | Not available in this browser. | S10 (Chromium only) |
| `settings.meter` | Parking time | `[rev 4]` me |
| `settings.lead` | Reminder before parking ends | `[rev 4]` me (brief 10) |
| `settings.lead.desc` | How long before the end you are alerted. | `[rev 4]` Now also the "soon" alarm and the closed-app alarm |
| `settings.lead.5` | 5 min | AI idea (R36) |
| `settings.lead.10` | 10 min | me |
| `settings.lead.15` | 15 min | AI idea |
| `settings.lead.30` | 30 min | AI idea |
| `settings.alarmSound` | Alarm sound | `[rev 3]` Your test note 2 |
| `settings.alarmSound.desc` | Plays when your parking time is about to end and when it ends, while Back to Car is on screen. Uses the media volume. | `[rev 4]` |
| `settings.alarmSound.chime` | Chime | `[rev 3]` |
| `settings.alarmSound.beeps` | Beeps | `[rev 3]` |
| `settings.alarmSound.rising` | Rising | `[rev 3]` |
| `settings.alarmSound.off` | Off | `[rev 3]` |
| `settings.alarmSound.play` | Play | `[rev 3]` Hear the chosen sound |
| `settings.pushAlarm` | Alarm when the app is closed | `[rev 3]` Your test notes 2 and 3 (R46); only when the build has a push server |
| `settings.pushAlarm.desc` | A notification before your parking time ends and when it ends, even with Back to Car closed. Only the times and a notification address made by Chrome go to the alarm server, never your location. | `[rev 4]` |
| `settings.pushAlarm.sound` | To pick the notification sound, open the phone's Settings, then Apps, Back to Car (or Chrome), Notifications. | `[rev 3]` A web app cannot choose the notification sound |
| `settings.pushAlarm.denied` | Notifications are blocked. Allow them for this site in Chrome, then try again. | `[rev 3]` |
| `settings.pushAlarm.unsupported` | This browser cannot show alarms when the app is closed. | `[rev 3]` |
| `settings.pushAlarm.failed` | Could not turn on the alarm. Check the connection, then try again. | `[rev 3]` No connection to Chrome's push service |
| `settings.colours` | Colours | DESIGN_SYSTEM §2 |
| `settings.colours.system` | System | DESIGN_SYSTEM §2 |
| `settings.colours.light` | Light | DESIGN_SYSTEM §2 |
| `settings.colours.dark` | Dark | DESIGN_SYSTEM §2 |
| `settings.data` | Your data | AI idea |
| `settings.storage` | Safe from automatic deletion | `[rev 4]` BP 1.2 |
| `settings.storage.yes` | Yes | — |
| `settings.storage.no` | No | — |
| `settings.storage.unknown` | Unknown | — |
| `settings.storage.yesDesc` | Chrome will not clear your spots to free up space. | S15, S16 |
| `settings.storage.noDesc` | Chrome may clear your spots if the phone runs low on space. Installing the app usually fixes this. | S15, S16 |
| `settings.storage.ask` | Ask Chrome to keep my spots | `[rev 4]` BP 1.2; S16 |
| `settings.exportCsv` | Export spots (CSV) | me (brief 10) |
| `settings.exportCsv.desc` | One row per spot, for a spreadsheet. | ENGINE_PATTERNS §5 |
| `settings.exportJson` | Export backup (JSON) | me |
| `settings.exportJson.desc` | All spots and settings, to restore later. | `[rev 4]` ENGINE_PATTERNS §5 |
| `settings.import` | Import backup | me |
| `settings.import.desc` | Restore or add spots from a backup file. | AI idea |
| `settings.reset` | Reset | me |
| `settings.reset.desc` | Delete all spots and settings. | AI idea |
| `settings.exported` | File saved. Chrome shows it in Downloads. | AI idea |
| `settings.help` | Help | AI idea |
| `settings.tips` | Tips | me |
| `settings.about` | About | BP 1.2 |
| `settings.install` | Install Back to Car | AI idea (5.12) |
| `settings.install.desc` | Opens full screen and helps Chrome keep your data. | S16 |
| `settings.update` | A new version is ready. | AI idea (R45) |
| `settings.update.reload` | Reload now | AI idea |
| `settings.offlineReady` | Ready to work offline. | AI idea |
| `settings.version` | Version {version} | AI idea |

### 4.2 Testing

Not in a store build (R43).

| Key | Text | Basis |
|---|---|---|
| `testing.title` | Testing | BP 1.4 |
| `testing.desc` | For your quality checks. Hidden in the store version. | AI idea |
| `testing.panel` | Test panel | me (Q3 = C) |
| `testing.panel.desc` | Live numbers at the bottom of the main screen. Stores nothing. | me |
| `testing.ignoreCompass` | Ignore compass | me (brief: No compass check) |
| `testing.ignoreCompass.desc` | Act as if this phone had no compass. | AI idea |
| `testing.parkMethod` | Park method | BP 1.4 |
| `testing.parkMethod.A` | A: best single fix | synthesis card 2 |
| `testing.parkMethod.B` | B: weighted mean | synthesis card 2 |
| `testing.alarmForm` | Calendar alarm form | BP 1.4 |
| `testing.alarmForm.A` | A: alarm before the event ends | synthesis card 11 |
| `testing.alarmForm.B` | B: event at the meter end, alarm before it starts | synthesis card 11 |
| `testing.trueNorth` | True-north correction | BP 7, assumption 7 |
| `testing.trueNorth.desc` | Add the magnetic declination to compass headings. | S07 |
| `testing.preview` | Open preview states | ENGINE_PATTERNS §2 |

### 4.3 Import, export, reset

| Key | Text | Basis |
|---|---|---|
| `import.title` | Import backup | ENGINE_PATTERNS §2 |
| `import.summary` | Spots in this backup: {n} ({active} current). Exported {dateLong}. | `[rev 4]` AI idea |
| `import.summaryNoDate` | Spots in this backup: {n} ({active} current). | `[rev 4]` When `exportedAt` is missing or invalid (5.11) |
| `import.replace` | Replace my data | ENGINE_PATTERNS §2 |
| `import.merge` | Add to my data | `[rev 4]` ENGINE_PATTERNS §2 |
| `import.cancel` | Cancel | — |
| `import.replaceConfirm` | Replace deletes all spots and settings on this phone and uses the backup instead. | `[rev 4]` AI idea |
| `import.replaceConfirmButton` | Replace | AI idea |
| `import.errNotBackup` | This file is not a Back to Car backup. | AI idea |
| `import.errNewer` | This backup comes from a newer version of Back to Car. Update the app, then try again. | AI idea |
| `import.errDamaged` | This backup is damaged and was not imported. Nothing has changed. | AI idea |
| `import.doneReplace` | Spots imported: {n}. | `[rev 4]` AI idea |
| `import.doneMerge` | Spots added: {added}. Updated: {updated}. | `[rev 4]` AI idea |
| `import.mergeReplacedNote` | Two current spots: the newer one stays current, the older one moved to History. | AI idea (5.11) |
| `reset.title` | Delete everything? | AI idea |
| `reset.text` | This deletes all spots, the current one too, and resets the settings. It cannot be undone. Export a backup first if you want a copy. | `[rev 4]` AI idea (R40) |
| `reset.confirm` | Delete everything | AI idea |
| `reset.cancel` | Cancel | — |
| `reset.done` | Everything deleted. | AI idea |

---

## 5. Tips

The only reading material in the app (brief: "only the short tips page"). Title: `tips.title` = **Tips**. Each tip has a title (`tips.<id>.title`) and a text (`tips.<id>.text`). Plain words, no tags in the app [BP 1.7].

### `tips.accuracy`: What "±8 m" means

Your phone estimates how far off its location may be. ±8 m means the true location is probably within 8 m of the point shown: about two times in three. About one time in three it is farther off, so look a little beyond the circle too. Back to Car always shows the phone's own estimate and never makes it look better.

*Basis: `[rev 4]` wording; S01 §6.6, S02; synthesis 11.1.*

### `tips.parking`: Where to stand when you save your spot

After you tap the button, stand still for 10 to 20 seconds. Walls and tall buildings reflect the satellite signals: next to them the error is often about twice as large as in the open, so stand on the open side of the car. Trees make it a little worse; the weather makes no difference. In towns, having Wi-Fi switched on may help a little.

*Basis: `[rev 4]` wording; S03 Discussion and Tables 1, 6–7; S04 §III-C1 (8.4 m beside a wall against 4.07 m at 15 m); "open side of the car" AI idea.*

### `tips.underground`: Underground and multi-storey car parks

Underground there is usually no satellite signal. The app still saves whatever location the phone gives and marks it as approximate. When you reach the street, open the app and tap Save this exit: the location at the exit replaces the approximate one, and later the app guides you back to that exit. You can do this for 30 minutes after parking. Note the level and space number yourself, for example with a photo of the sign.

*Basis: `[rev 4]` wording; S07 (GPS); S04 §III-A; me (Q1 = B); photo of the sign AI idea, since level and bay are not in v1.*

### `tips.arrow`: Following the arrow

Hold the phone flat or upright, as you like. The arrow points in a straight line to the car, so the way along the streets may be longer. The coloured area behind it shows how sure the direction is: the narrower it is, the more you can trust it. Near the car (about 15 m, or farther when the location is less exact), a round view replaces the arrow. Look around inside the circle.

*Basis: `[rev 4]` wording; synthesis 5.4; BP 1.1; BLUEPRINT_CHOICE parts 1 and 2.*

### `tips.compass`: When the compass is wrong

If the app says the compass may be wrong, move the phone in a figure-8 shape two or three times. Charging, metal poles, steel structures and nearby cars can disturb a compass. The coloured area does not always show this, so while you walk the app compares the compass with the way you walk and tells you when they do not match.

*Basis: `[rev 4]` wording; S08; S07 (Background); synthesis 11.6.*

### `tips.noCompass`: Phones without a compass

Some phones have no compass. Then the arrow works only while you walk: hold the phone pointing ahead and walk a few steps. When you stop, the arrow turns grey and the app tells you where the car is, for example north-east of you.

*Basis: `[rev 4]` wording; S06; S01 §9.3; S02.*

### `tips.buzz`: Vibration

The phone vibrates once when you face the car. Chrome allows this only after you have touched the screen once since opening the app, so touch it anywhere. Silent mode or Do Not Disturb may stop the vibration. You can switch it off in Settings.

*Basis: `[rev 4]` wording; S10 §3; silent mode [unsure] (synthesis gap 11).*

### `tips.screen`: Keep the app on screen

Back to Car works only while it is on screen. While it guides you, it keeps the screen on; after 10 minutes without moving or touching, it lets the screen turn off. When the screen is off or the app is closed, it uses no GPS, compass or battery.

*Basis: S01 §6.5; S05 §6.1; S11; BP 1.9.*

### `tips.meter`: Parking time reminder

Pick how long you paid for, or type the end time printed on the ticket. While Back to Car is on screen, it sounds an alarm before your parking time ends and when it ends; pick the sound in Settings. With the app closed, only a calendar reminder alerts you. Add to calendar makes a calendar file: open it, check that the event has a reminder, and tap Save. The app cannot change or delete that event later, so if you leave early or change the time, delete it yourself.

*Basis: `[rev 4]` wording; me (brief 11); S12 §3.6.6; synthesis section 9 (check the reminder after import); `[rev 3]` alarm on screen and for a closed app.*

| Key | Text | Basis |
|---|---|---|
| `tips.meter.textPush` | Pick how long you paid for, or type the end time printed on the ticket. While Back to Car is on screen, it sounds an alarm before your parking time ends and when it ends; pick the sound in Settings. With the app closed, a calendar reminder or the setting Alarm when the app is closed alerts you. Add to calendar makes a calendar file: open it, check that the event has a reminder, and tap Save. The app cannot change or delete that event later, so if you leave early or change the time, delete it yourself. | `[rev 4]` Text of the parking time tip when the build has an alarm server (R46) |

### `tips.offline`: Without mobile data

After the first visit the app works fully offline. GPS needs no mobile data, but without it the first location can take a little longer.

*Basis: `[rev 4]` wording; ENGINE_PATTERNS §1; S03 (Introduction) [unsure].*

### `tips.data`: Your data

Your spots stay on this phone and are never sent anywhere. Clearing Chrome's data for this site deletes them, so use Export backup in Settings for a copy. Installing the app on the home screen helps Chrome keep the data.

*Basis: `[rev 4]` wording; S15; S16; me; `[rev 3]` "never sent anywhere": the optional alarm server gets times, not spots.*

---

## 6. About and credits

Sources as shown in the app. The full references for you are in RESEARCH_SYNTHESIS section 15; the app shows only the credits it owes [BP 1.7].

| Key | Text | Basis |
|---|---|---|
| `about.title` | About | — |
| `about.name` | Back to Car | me |
| `about.version` | Version {version} | — |
| `about.line` | Save where you parked, then follow the arrow back. Works offline. | AI idea |
| `about.privacy` | Your spots stay on this phone. Back to Car sends nothing anywhere. | me; shown when the build has no push server |
| `about.privacyPush` | Your spots stay on this phone and are never sent anywhere. If you turn on Alarm when the app is closed, the alarm server gets only the alarm times and a notification address made by Chrome, and deletes them after the last alarm. | `[rev 4]` Shown instead when the build has a push server (R46) |
| `about.wmm` | Magnetic declination: World Magnetic Model 2025, by the NOAA National Centers for Environmental Information and the British Geological Survey. Public domain. | S07 |
| `about.wmmOutdated` | The magnetic model has been out of date since 2030, so directions may be slightly less exact. | `[rev 4]` AI idea (5.4) |
| `about.veness` | Distance and bearing formulas after Chris Veness, Movable Type Scripts (movable-type.co.uk). | S09 |
| `about.venessMit` | Contains code © Chris Veness, MIT licence. | S09 (only if his code is copied rather than written from the formulas) |
| `about.licences` | Open-source licences | AI idea (a page generated at build time with the libraries' licence notices) |

---

## 7. Test panel

Only with Settings → Testing → Test panel on (R44). The panel uses the same short labels as the Copy line, so what you read and what you paste match.

| Key | Text | Basis |
|---|---|---|
| `panel.copy` | Copy | me (Q3 = C) |
| `panel.copied` | Copied. | AI idea |
| `panel.copyFailed` | Could not copy. Select the line and copy it yourself. | AI idea |

| Label | Meaning | Unit |
|---|---|---|
| `t` | Time of the values (Copy line only) | ISO time |
| `state` | park, saving, exit, saved, find, close | — |
| `since` | Seconds since the tap on I parked here or Save this exit | s |
| `acc_now` | ±m of the latest fix | m |
| `acc_best` | Best ±m so far | m |
| `t10` | Seconds from the tap to the first fix of ±10 m or better | s |
| `fixes` | Fixes used in the estimate | count |
| `method` | Park method | A or B |
| `lat`, `lon` | The estimate, 7 decimals (compare with a known point) | degrees |
| `dist` | Distance to the car, unrounded | m |
| `car`, `you`, `comb` | ±m of the car, of you, combined | m |
| `mag`, `true` | Compass heading before and after the declination | degrees |
| `decl` | Declination used | degrees, east positive |
| `wmm` | Magnetic model `[rev 2]` | ok or outdated (after 2029) |
| `trueN` | True-north correction | on or off |
| `walk` | Walking direction | degrees |
| `diff` | Compass (true) minus walking direction | degrees |
| `th`, `thpos`, `thhead` | θ and its two parts | degrees |
| `src` | Heading source | compass or walking |
| `nocmp` | Why the compass was dropped | none, null, silent, frozen, switch |
| `close_at` | Distance when Close view came on | m |
| `find_s` | Seconds since Find started | s |
| `form`, `lead`, `meter_end` | Calendar alarm form, effective lead, meter end | —, min, time |
| `age` | Age of the latest fix | s |
| `poor` | Rough mark and reason | no, weak, old, moved |
| `gps`, `cmp`, `wake`, `vib` | What is running | on, off, ready |
| `fix_min` | Fixes per minute | count |
| `ori_hz` | Orientation events per second | count |

---

## 8. Files the app writes

**Calendar file** (R34; layout in PROTOCOL_SPEC 5.9). No commas in these texts, so nothing needs escaping.

| Key | Text | Basis |
|---|---|---|
| `ics.prodid` | -//back-to-car//meter//EN | S12 §3.4 |
| `ics.summary` | Parking time ends | `[rev 4]` synthesis card 11 |
| `ics.description` | Made by Back to Car. Delete this event if you leave early. | me (brief 11) |
| `ics.alarm` | Parking time ends in {lead} min | `[rev 4]` synthesis card 11 |
| `ics.alarmNow` | Parking time ends now | `[rev 4]` AI idea (lead 0) |

**Closed-app notification** `[rev 3]` (R46; `public/push-sw.js` holds a copy, and `tests/content.test.ts` checks they match). The service worker fills `{min}` and `{time}` from the meter stored on the phone.

| Key | Text | Basis |
|---|---|---|
| `push.title` | Parking time | `[rev 4]` |
| `push.soon` | Ends in {min} min, at {time}. | `[rev 3]` |
| `push.end` | Time is up. It ended at {time}. | `[rev 3]` |
| `push.generic` | Check your parking time. | `[rev 4]` When the phone holds no meter any more |

**File names**

| Key | Text | Basis |
|---|---|---|
| `file.ics` | parking-time_{HHMM}.ics (local end time, for example parking-time_1530.ics) | `[rev 4]` AI idea |
| `file.csv` | back-to-car-data_{YYYY-MM-DD}.csv | ENGINE_PATTERNS §5 |
| `file.json` | back-to-car-backup_{YYYY-MM-DD}.json | ENGINE_PATTERNS §5 |
| `file.raw` | back-to-car-raw_{YYYY-MM-DD}.json | AI idea (Recovery) |

**CSV header row** (`csv.header`), exactly:

```
id,status,saved_at,found_at,parked_min,lat,lon,accuracy_m,fix_time,fixes_used,method,poor,poor_reason,left_early,saved_at_exit,exit_saved_at,meter_end,reminder_made,guidance_mode
```

---

## 9. Errors and recovery

| Key | Text | Basis |
|---|---|---|
| `recovery.title` | Your saved data could not be read | ENGINE_PATTERNS §2 |
| `recovery.text` | Download a copy of whatever could be read, then start again with empty data. | ENGINE_PATTERNS §2 |
| `recovery.download` | Download a copy | `[rev 4]` ENGINE_PATTERNS §2 |
| `recovery.reset` | Delete all and start again | `[rev 4]` AI idea |
| `recovery.resetConfirm` | This deletes all spots and settings on this phone. Download the copy first if you have not. | `[rev 4]` AI idea (R42) |
| `recovery.blocked` | Close Back to Car in other tabs, then tap Delete all and start again. | `[rev 4]` When another tab blocks the delete (R42) |
| `error.noStorage` | This browser can't store data here. Spots are lost when you close the app. | AI idea; `[rev 2]` first banner on every main state in in-memory mode (R42, R28) |
| `error.saveFailed` | Could not save the spot. Try again. | AI idea |
| `error.generic` | Something went wrong. Try again. | AI idea |

---

## 10. Screen reader labels and announcements

Labels for controls without visible text, and short announcements in a polite live region (5.6). Units are written out here [DESIGN_SYSTEM §6].

| Key | Text | Basis |
|---|---|---|
| `a11y.arrow` | Car {rel}, {distSpoken} | AI idea |
| `a11y.arrowExit` | Exit {rel}, {distSpoken} | `[rev 4]` For a spot saved at the exit |
| `a11y.rel.ahead` | ahead | AI idea |
| `a11y.rel.aheadRight` | ahead, slightly right | AI idea |
| `a11y.rel.right` | to the right | AI idea |
| `a11y.rel.behindRight` | behind, to the right | AI idea |
| `a11y.rel.behind` | behind | AI idea |
| `a11y.rel.behindLeft` | behind, to the left | AI idea |
| `a11y.rel.left` | to the left | AI idea |
| `a11y.rel.aheadLeft` | ahead, slightly left | AI idea |
| `a11y.arrowStanding` | Walk a few steps to get directions. {place} is {dir} of you, {distSpoken} away. | `[rev 4]` AI idea |
| `a11y.ring` | Accuracy plus or minus {m} metres | AI idea |
| `a11y.closeView` | You are near your car. It is probably within about {n} metres. | `[rev 4]` AI idea |
| `a11y.closeViewExit` | You are near the exit you saved. It is probably within about {n} metres. | `[rev 4]` For a spot saved at the exit |
| `a11y.say.saved` | Car saved. Accuracy plus or minus {m} metres. | AI idea |
| `a11y.say.find` | Guiding to your car, {distSpoken} away. | AI idea |
| `a11y.say.findExit` | Guiding to the exit you saved, {distSpoken} away. | `[rev 4]` For a spot saved at the exit |
| `a11y.say.close` | You are near your car. It is probably within about {n} metres. | `[rev 4]` AI idea |
| `a11y.say.closeExit` | You are near the exit you saved. It is probably within about {n} metres. | `[rev 4]` For a spot saved at the exit |
| `a11y.say.found` | Moved to History. | AI idea |
| `a11y.say.meterLow` | Parking: {min} minutes left. | `[rev 4]` AI idea |
| `a11y.say.meterLow1` | Parking: 1 minute left. | `[rev 4]` Instead of `a11y.say.meterLow` in the last minute |
| `a11y.say.timeUp` | Time is up. | AI idea |
| `a11y.meter` | Parking time | `[rev 4]` AI idea |
| `a11y.copy` | Copy test values | AI idea |
| `a11y.back` | Back | AI idea |

`a11y.rel.*` uses 8 sectors of 45° around the arrow angle. The arrow label updates at most every 5 seconds.

---

## 11. Install, titles and other platform text

| Key | Text | Basis |
|---|---|---|
| `manifest.name` | Back to Car | me |
| `manifest.shortName` | Back to Car | me (11 characters, fits under an icon) |
| `manifest.description` | Save where you parked, then follow the arrow back. Works offline. | AI idea; S14 |
| `manifest.shot.park` | One tap saves where you parked | AI idea (screenshot label) |
| `manifest.shot.find` | The arrow points to your car | AI idea |
| `manifest.shot.close` | Near the car, a round view shows where to look | `[rev 4]` AI idea |
| `title.main` | Back to Car | — |
| `title.history` | History · Back to Car | — |
| `title.settings` | Settings · Back to Car | — |
| `title.tips` | Tips · Back to Car | — |
| `title.about` | About · Back to Car | — |
| `preview.badge` | PREVIEW | ENGINE_PATTERNS §2 (preview mode only) |

The Inspector (`#/inspect`) is a developer screen; its plain labels are not listed here.

---

## Left out on purpose

| The step asks for | Why it is not here |
|---|---|
| Chapters and cards | A utility app has no study units; the screens take their place [RULES_CORE 10] |
| Flashcards, glossary | The brief wants no study material beyond the tips page [me] |
| Practices with dose and tags | The features and their numbers are in PROTOCOL_SPEC section 4 |
| Measures with exact wording | No self-ratings in a utility app; the quality checks are run outside the app, helped by the test panel (section 7) |
| Reflection and journal prompts | Not part of the job [me] |
| Source tags shown in the app | Nothing to show; tags stay in the Basis column for you [BP 1.7] |

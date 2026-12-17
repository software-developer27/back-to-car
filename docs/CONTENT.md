Project: back-to-car | Step: 04, revised in step 07 | Date: 2026-12-17 | Model: Claude Opus 5.5

# Content: Back to Car

Every text the app shows, in the order you meet it. PROTOCOL_SPEC.md (same folder) says when each one appears (rules R1–R45).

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
| `{date}` | Short date: weekday, day, month | Sat 12 Dec |
| `{dateLong}` | Day, month, year | 12 Dec 2026 |
| `{ago}` | Time since, in the largest whole unit, at least 1 min | 12 min · 3 h · 2 days |
| `{dir}` | A compass word (section 1.9) | north-east |
| `{lead}` | Reminder lead time in whole minutes | 10 |
| `{version}` | App version | 1.0.0 |

Decimal point, no thousands separator under 10 000; metric only; no emojis or exclamation marks [me].

---

## 1. Main screen

### 1.1 Park

| Key | Text | Basis |
|---|---|---|
| `park.button` | Park here | BP 1.10 |
| `park.line` | Saves where you are now. Works offline. | BP 1.10 |
| `park.firstUse` | Chrome will ask to use your location. Tap Allow. | AI idea; LESSONS 2 (say before the start what is needed) |
| `park.noPosition` | No position here. Tap Park here again at the street exit. | BP 1.10, edited: "Park" → "Park here", the button's name |
| `park.hiddenBeforeFix` | Nothing was saved: the phone had no position yet. Tap Park here again. | AI idea (R12) |

### 1.2 Saving and Exit saving

| Key | Text | Basis |
|---|---|---|
| `saving.title` | Saving your car's spot | AI idea |
| `saving.exitTitle` | Saving at the exit | AI idea |
| `saving.waiting` | Finding your position… | BP 1.10 |
| `saving.improving` | Saved · ±{m} m · improving | BP 1.10 |
| `saving.holding` | Saved · ±{m} m · hold still | `[rev 3]` Replaces `saving.final`: saving now runs at least 10 s, so a good ±m asks you to wait (R8 a) |
| `saving.hint` | Stand still with the app open. It finishes by itself, usually within 10 to 20 seconds. | `[rev 3]` Your test note 1 ("we need better lock"); S04 §III-B (standing beats walking) |
| `saving.exitHint` | Stand in the open for a few seconds. | AI idea; S03, S04 |
| `saving.meterLabel` | Paid parking? Pick the time (optional) | AI idea |
| `saving.done` | Done | BP 1.10 |
| `saving.cancel` | Cancel | BP 1.10 |

The meter chips are in section 1.7.

### 1.3 Car saved

| Key | Text | Basis |
|---|---|---|
| `saved.title` | Car saved {time} · ±{m} m | BP 1.10 |
| `saved.guide` | Guide me back | BP 1.10 |
| `saved.closeHint` | You can close the app now. It guides you back when you open it again. | AI idea (R15, R16) |
| `saved.weak` | Weak signal here (±{m} m). Saved anyway. At the street exit, tap Save here. | BP 1.10 |
| `saved.old` | This position is {min} min old (±{m} m). Saved as a rough spot. At the street exit, tap Save here. | BP 1.10, edited: last sentence added, since Save here is offered for old fixes too (R13) |
| `saved.moved` | Rough spot (±{m} m): you moved off before a good fix. | BP 1.10 |
| `saved.exitUpdated` | Spot updated at the exit · ±{m} m | AI idea (R13) |
| `saved.exitKept` | The first spot was better (±{m} m), so it stays. | AI idea (R13) |
| `saved.exitNoPosition` | No position here either. Step into the open and tap Save here again. | AI idea (R13) |
| `saveHere.button` | Save here | BP 1.10; me (Q1 = B) |

### 1.4 Find

| Key | Text | Basis |
|---|---|---|
| (distance) | `{dist}` alone, the largest text on screen | BP 2.1 |
| `find.meta` | about {dur} · ±{m} m | BP 2.1 |
| `find.metaFar` | ±{m} m | BP 1.3 (walking time hidden beyond 10 km) |
| `find.waiting` | Finding your position… | BP 1.10 |
| `find.standing` | Walk to update. The car is {dir} of you. | BP 1.10 |
| `find.walk.ahead` | The car is ahead of you. | AI idea, after BLUEPRINT_CHOICE part 4 |
| `find.walk.aheadRight` | The car is ahead, a little to your right. | AI idea |
| `find.walk.right` | The car is to your right as you walk. | BLUEPRINT_CHOICE part 4 |
| `find.walk.behind` | The car is behind you. | AI idea |
| `find.walk.left` | The car is to your left as you walk. | BLUEPRINT_CHOICE part 4 |
| `find.walk.aheadLeft` | The car is ahead, a little to your left. | AI idea |
| `find.buzzHint` | Tap the screen to turn on buzz. | BP 1.10; me (Q2 = A) |
| `find.screenPaused` | Screen-on paused. Touch the screen to keep it on. | AI idea (R27) |
| `find.found` | Found it | me (brief 6) |
| `find.start.button` | Start guiding | AI idea (R2) |
| `find.start.location` | Chrome needs a tap before it can ask for your location. | AI idea (R2) |
| `find.start.sensors` | Chrome needs a tap before it can use the compass. | AI idea (R2) |

### 1.5 Close view

| Key | Text | Basis |
|---|---|---|
| `close.text` | Your car is probably within about {n} m. Look around. | BP 1.10 |
| `close.still` | Stand still a moment for a better fix. | BP 1.10; S04 §III-B |
| `close.scale` | {n} m | AI idea (the view's radius, on the rim) |
| `close.north` | N | `[rev 2]` Top rim of a north-up view before any heading (R25, 3.2); the build's Deviation 16 |

### 1.6 Found it

| Key | Text | Basis |
|---|---|---|
| `found.toast` | Moved to History. | BP 1.10 |
| `found.undo` | Undo | BP 1.10 |
| `found.reminderStays` | Your calendar reminder stays until you delete it. | BP 1.10 |
| `found.restored` | Spot restored. | AI idea (after Undo) |

### 1.7 Meter

| Key | Text | Basis |
|---|---|---|
| `meter.chip.30` | 30 min | me (brief 11) |
| `meter.chip.60` | 1 h | me |
| `meter.chip.120` | 2 h | me |
| `meter.chip.other` | Other | me |
| `meter.clear` | No meter | AI idea (R32) |
| `meter.pill.none` | Meter | AI idea (set the meter later from Find) |
| `meter.pill.left` | Meter: {dur} | BP 1.10 |
| `meter.pill.low` | Meter: {min} min left | BP 1.10 |
| `meter.pill.lastMinute` | Meter: less than 1 min left | AI idea (R33) |
| `meter.pill.up` | Time is up | BP 1.10 |
| `meter.pill.upAgo` | Time is up · {ago} ago | BP 1.9 |
| `meter.ends` | Ends {time} | AI idea |
| `meter.ended` | Ended {time} | `[rev 2]` Replaces `meter.ends` once time is up (R33); review idea 4 |
| `meter.timeUp` | Time is up. | AI idea (short message at 0) |
| `meter.sheet.title` | Parking meter | AI idea |
| `meter.other.title` | Meter time | AI idea |
| `meter.other.minutes` | Minutes | AI idea |
| `meter.other.endTime` | End time | AI idea |
| `meter.other.minutesLabel` | Minutes paid | AI idea |
| `meter.other.endLabel` | End time on the ticket | BP 1.2 |
| `meter.other.set` | Set | AI idea |
| `meter.other.cancel` | Cancel | AI idea |
| `meter.other.errMinutes` | Enter 1 to 1440 minutes. | AI idea (R32) |
| `meter.other.errEnd` | Enter a time within the next 24 hours. | AI idea (R32) |
| `meter.remind.button` | Remind me | me (brief 11) |
| `meter.remind.done` | Open the calendar file and tap Save. If you leave early, delete the event yourself. | BP 1.10 |
| `meter.remind.made` | Calendar file made for {time}. | AI idea |
| `meter.remind.tooLate` | Too close to the end for a calendar reminder. | AI idea (R34) |
| `meter.remind.changed` | Your calendar still has the reminder for {time}. Delete it there, then tap Remind me again. | AI idea (R35) |
| `meter.alarm.title` | Time is up | `[rev 3]` Alarm dialog at 0 (R33) |
| `meter.alarm.text` | Your parking meter ended at {time}. | `[rev 3]` |
| `meter.alarm.stop` | Stop | `[rev 3]` |
| `meter.alarm.soon` | Parking meter ends in {min} min. | `[rev 3]` Notice with the "soon" alarm at the lead time (R33) |
| `meter.push.set` | Your phone also alerts you when the app is closed. | `[rev 3]` Meter block, while the closed-app alarm holds a job (R46) |
| `meter.push.failed` | The alarm for a closed app could not be set. Check the connection, or use Remind me. | `[rev 3]` (R46) |

### 1.8 Banners

In priority order (R28). Only one shows at a time. `[rev 2]` Before all of these comes `error.noStorage` (section 9), when the app runs on in-memory storage.

| Key | Text | Basis |
|---|---|---|
| `banner.location` | Back to Car can't use your location. Allow location for this site in Chrome, and turn on location in the phone's settings. | BP 1.10 |
| `banner.location.retry` | Try again | AI idea; ENGINE_PATTERNS §3 (never loop) |
| `banner.noGeolocation` | This browser can't give a location here. Open Back to Car in Chrome on your phone. | AI idea; S01 (HTTPS only) |
| `banner.noFix` | No position yet. Step into the open, and check that location is on. | BP 1.10, edited: "check that location is on" added, since the app cannot tell a switched-off location from a weak signal |
| `banner.far` | You are {dist} from your car. Already back in it? Tap Found it. | BP 1.9 |
| `banner.rough.saveHere` | Your car's spot is rough (±{m} m). At the street exit, tap Save here. | BP 1.10, edited: exit hint added next to the button |
| `banner.rough.late` | Your car's spot is rough (±{m} m). Look around when you get close. | AI idea (after the 30 min, R13) |
| `banner.rough.moved` | Your car's spot is rough (±{m} m): you moved off before a good fix. | BP 1.10 |
| `banner.noCompass` | No compass on this phone. Walk a few steps: the arrow follows your walking direction. | BP 1.10 |
| `banner.compassIgnored` | Compass ignored (Testing). Walk a few steps: the arrow follows your walking direction. | AI idea (so a test does not look like a fault) |
| `banner.compassCare` | The compass may be off. Move the phone in a figure-8 shape two or three times. | BP 1.10; S08 |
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
| `menu.close` | Close menu | AI idea |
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
| `history.rowReplaced` | {date} · {time} | AI idea |
| `history.rowAcc` | ±{m} m | me |
| `history.mark.rough` | rough | BP 1.5 |
| `history.mark.exit` | saved at exit | BP 1.5 |
| `history.mark.walking` | walking direction | BP 1.5 |
| `history.mark.leftEarly` | left early | AI idea |
| `history.mark.replaced` | replaced | BP 1.8 |
| `history.detail.title` | Spot of {dateLong} | AI idea |
| `history.detail.saved` | Saved | BP 1.5 |
| `history.detail.found` | Found | BP 1.5 |
| `history.detail.replaced` | Replaced | BP 1.5 |
| `history.detail.parkedFor` | Parked for | BP 1.5 |
| `history.detail.accuracy` | Accuracy | BP 1.5 |
| `history.detail.fixes` | Fixes used | BP 1.5 |
| `history.detail.method` | Method | AI idea |
| `history.detail.methodA` | Best single fix | AI idea |
| `history.detail.methodB` | Weighted mean | AI idea |
| `history.detail.rough` | Rough spot | BP 1.5 |
| `history.detail.roughWeak` | Yes: weak signal | AI idea |
| `history.detail.roughOld` | Yes: old position | AI idea |
| `history.detail.roughMoved` | Yes: moved off early | AI idea |
| `history.detail.leftEarly` | Saving ended because you moved | AI idea |
| `history.detail.exit` | Saved at the exit | BP 1.5 |
| `history.detail.guided` | Guided by | BP 1.5 |
| `history.detail.guidedCompass` | Compass | BP 1.5 |
| `history.detail.guidedWalking` | Walking direction | BP 1.5 |
| `history.detail.meter` | Meter ended | AI idea |
| `history.detail.reminder` | Calendar reminder | AI idea |
| `history.detail.position` | Position | AI idea |
| `history.detail.yes` | Yes | — |
| `history.detail.no` | No | — |
| `history.detail.none` | — | — |
| `history.detail.delete` | Delete | BP 1.5 |
| `history.detail.currentNote` | This is your current spot. To finish it, tap Found it on the main screen. | AI idea (R37) |
| `history.deleted` | Entry deleted. | AI idea |
| `history.notFound` | This entry no longer exists. | AI idea |
| `history.back` | Back | AI idea |

---

## 4. Settings

### 4.1 Settings page

| Key | Text | Basis |
|---|---|---|
| `settings.title` | Settings | me |
| `settings.guidance` | Guidance | AI idea |
| `settings.vibration` | Vibration | me (brief 4) |
| `settings.vibration.desc` | Buzz when you face the car, and vibrate with the meter alarm. | `[rev 3]` (R24, R33) |
| `settings.vibration.unavailable` | Not available in this browser. | S10 (Chromium only) |
| `settings.meter` | Meter | me |
| `settings.lead` | Reminder lead time | me (brief 10) |
| `settings.lead.desc` | How long before the meter ends you are alerted. | `[rev 3]` Now also the "soon" alarm and the closed-app alarm |
| `settings.lead.5` | 5 min | AI idea (R36) |
| `settings.lead.10` | 10 min | me |
| `settings.lead.15` | 15 min | AI idea |
| `settings.lead.30` | 30 min | AI idea |
| `settings.alarmSound` | Alarm sound | `[rev 3]` Your test note 2 |
| `settings.alarmSound.desc` | Plays when the meter is about to end and when it ends, while Back to Car is on screen. Uses the media volume. | `[rev 3]` |
| `settings.alarmSound.chime` | Chime | `[rev 3]` |
| `settings.alarmSound.beeps` | Beeps | `[rev 3]` |
| `settings.alarmSound.rising` | Rising | `[rev 3]` |
| `settings.alarmSound.off` | Off | `[rev 3]` |
| `settings.alarmSound.play` | Play | `[rev 3]` Hear the chosen sound |
| `settings.pushAlarm` | Alarm when the app is closed | `[rev 3]` Your test notes 2 and 3 (R46); only when the build has a push server |
| `settings.pushAlarm.desc` | A notification at the lead time and when the meter ends, even with Back to Car closed. Only the times and a push address go to the alarm server, never your position. | `[rev 3]` |
| `settings.pushAlarm.sound` | To pick the notification sound, open the phone's Settings, then Apps, Back to Car (or Chrome), Notifications. | `[rev 3]` A web app cannot choose the notification sound |
| `settings.pushAlarm.denied` | Notifications are blocked. Allow them for this site in Chrome, then try again. | `[rev 3]` |
| `settings.pushAlarm.unsupported` | This browser cannot show alarms when the app is closed. | `[rev 3]` |
| `settings.pushAlarm.failed` | Could not turn on the alarm. Check the connection, then try again. | `[rev 3]` No connection to Chrome's push service |
| `settings.colours` | Colours | DESIGN_SYSTEM §2 |
| `settings.colours.system` | System | DESIGN_SYSTEM §2 |
| `settings.colours.light` | Light | DESIGN_SYSTEM §2 |
| `settings.colours.dark` | Dark | DESIGN_SYSTEM §2 |
| `settings.data` | Your data | AI idea |
| `settings.storage` | Storage protected | BP 1.2 |
| `settings.storage.yes` | Yes | — |
| `settings.storage.no` | No | — |
| `settings.storage.unknown` | Unknown | — |
| `settings.storage.yesDesc` | Chrome will not clear your spots to free up space. | S15, S16 |
| `settings.storage.noDesc` | Chrome may clear your spots if the phone runs low on space. Installing the app usually fixes this. | S15, S16 |
| `settings.storage.ask` | Ask again | BP 1.2; S16 |
| `settings.exportCsv` | Export spots (CSV) | me (brief 10) |
| `settings.exportCsv.desc` | One row per spot, for a spreadsheet. | ENGINE_PATTERNS §5 |
| `settings.exportJson` | Export backup (JSON) | me |
| `settings.exportJson.desc` | Everything, for Import. | ENGINE_PATTERNS §5 |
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
| `import.summary` | This backup holds {n} spots ({active} current), exported {dateLong}. | AI idea |
| `import.summaryNoDate` | This backup holds {n} spots ({active} current). | `[rev 2]` When `exportedAt` is missing or invalid (5.11) |
| `import.replace` | Replace my data | ENGINE_PATTERNS §2 |
| `import.merge` | Merge | ENGINE_PATTERNS §2 |
| `import.cancel` | Cancel | — |
| `import.replaceConfirm` | Replace deletes the {n} spots on this phone and uses the backup instead. | AI idea |
| `import.replaceConfirmButton` | Replace | AI idea |
| `import.errNotBackup` | This file is not a Back to Car backup. | AI idea |
| `import.errNewer` | This backup comes from a newer version of Back to Car. Update the app, then try again. | AI idea |
| `import.errDamaged` | This backup is damaged and was not imported. Nothing has changed. | AI idea |
| `import.doneReplace` | Imported {n} spots. | AI idea |
| `import.doneMerge` | Merged: {added} added, {updated} updated. | AI idea |
| `import.mergeReplacedNote` | Two current spots: the newer one stays current, the older one moved to History. | AI idea (5.11) |
| `reset.title` | Delete everything? | AI idea |
| `reset.text` | This deletes all spots, the current one too, and resets the settings. It cannot be undone. Export first if you want a copy. | AI idea (R40) |
| `reset.confirm` | Delete everything | AI idea |
| `reset.cancel` | Cancel | — |
| `reset.done` | Everything deleted. | AI idea |

---

## 5. Tips

The only reading material in the app (brief: "only the short tips page"). Title: `tips.title` = **Tips**. Each tip has a title (`tips.<id>.title`) and a text (`tips.<id>.text`). Plain words, no tags in the app [BP 1.7].

### `tips.accuracy`: What "±8 m" means

Your phone estimates how far off its position may be. ±8 m means the true position is probably within 8 m of the point shown: about two times in three. About one time in three it is farther off, so look a little beyond the circle too. Back to Car always shows the phone's own estimate and never makes it look better.

*Basis: S01 §6.6, S02; synthesis 11.1.*

### `tips.parking`: A good spot when you park

After tapping Park here, stand still for a few seconds. Walls and tall buildings reflect the satellite signals: next to them the error is often about twice as large as in the open, so stand on the open side of the car. Trees cost a little; the weather makes no difference. In towns, having Wi-Fi switched on may help a little.

*Basis: S03 Discussion and Tables 1, 6–7; S04 §III-C1 (8.4 m beside a wall against 4.07 m at 15 m); "open side of the car" AI idea.*

### `tips.underground`: Underground and multi-storey car parks

Underground there is usually no satellite signal. Park here still saves whatever position the phone gives and marks it as rough. When you reach the street, open the app and tap Save here: the position at the exit replaces the rough one, and later the app guides you back to that exit. Save here is offered for 30 minutes after parking. Note the level and bay yourself, for example with a photo of the sign.

*Basis: S07 (GPS); S04 §III-A; me (Q1 = B); photo of the sign AI idea, since level and bay are not in v1.*

### `tips.arrow`: Following the arrow

Hold the phone flat or upright, as you like. The arrow points in a straight line to the car, so streets and paths may take you round. The faint wedge behind it shows how sure the direction is: the narrower, the surer. Within about 15 m, or when the car is inside the uncertainty circle, a close view replaces the arrow: look around inside the circle.

*Basis: synthesis 5.4; BP 1.1; BLUEPRINT_CHOICE parts 1 and 2.*

### `tips.compass`: When the compass is off

If the app says the compass may be off, move the phone in a figure-8 shape two or three times. Charging, metal poles, steel structures and nearby cars can upset a compass. The wedge cannot show a compass that is off by a steady amount, so while you walk the app compares the compass with your walking direction and tells you when they disagree.

*Basis: S08; S07 (Background); synthesis 11.6.*

### `tips.noCompass`: Phones without a compass

Some phones have no compass. Then the arrow follows the direction you walk: hold the phone pointing ahead and walk a few steps. When you stop, the arrow turns grey and the app tells you the car's compass direction, for example north-east.

*Basis: S06; S01 §9.3; S02.*

### `tips.buzz`: The buzz

The phone buzzes once when you face the car. Chrome allows this only after you have touched the screen once since opening the app, so touch it anywhere. Silent mode or Do Not Disturb may stop the buzz. You can switch it off in Settings.

*Basis: S10 §3; silent mode [unsure] (synthesis gap 11).*

### `tips.screen`: Keep the app on screen

Back to Car works only while it is on screen. While it guides you, it keeps the screen on; after 10 minutes without moving or touching, it lets the screen turn off. When the screen is off or the app is closed, it uses no GPS, compass or battery.

*Basis: S01 §6.5; S05 §6.1; S11; BP 1.9.*

### `tips.meter`: Parking meter reminder

Pick how long you paid for, or type the end time printed on the ticket. While Back to Car is on screen, it sounds an alarm before the meter ends and when it ends; pick the sound in Settings. With the app closed, the alarm for a closed app (Settings) or a calendar reminder alerts you. Remind me makes a calendar file: open it, check that the event has a reminder, and tap Save. The app cannot change or delete that event later, so if you leave early or change the time, delete it yourself.

*Basis: me (brief 11); S12 §3.6.6; synthesis section 9 (check the reminder after import); `[rev 3]` alarm on screen and for a closed app.*

### `tips.offline`: Without mobile data

After the first visit the app works fully offline. GPS needs no mobile data, but without it the first position can take a little longer.

*Basis: ENGINE_PATTERNS §1; S03 (Introduction) [unsure].*

### `tips.data`: Your data

Your spots stay on this phone and are never sent anywhere. Clearing Chrome's data for this site deletes them, so use Export in Settings for a copy. Installing the app on the home screen helps Chrome keep the data.

*Basis: S15; S16; me; `[rev 3]` "never sent anywhere": the optional alarm server gets times, not spots.*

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
| `about.privacyPush` | Your spots stay on this phone and are never sent anywhere. If you turn on the alarm for a closed app, the alarm server gets only the alarm times and a push address made by Chrome, and deletes them after the last alarm. | `[rev 3]` Shown instead when the build has a push server (R46) |
| `about.wmm` | Magnetic declination: World Magnetic Model 2025, by the NOAA National Centers for Environmental Information and the British Geological Survey. Public domain. | S07 |
| `about.wmmOutdated` | The magnetic model is out of date since 2030, so directions may be slightly less exact. | AI idea (5.4) |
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
| `since` | Seconds since the Park or Save here tap | s |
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
| `ics.summary` | Parking meter ends | synthesis card 11 |
| `ics.description` | Made by Back to Car. Delete this event if you leave early. | me (brief 11) |
| `ics.alarm` | Parking meter ends in {lead} min | synthesis card 11 |
| `ics.alarmNow` | Parking meter ends now | AI idea (lead 0) |

**Closed-app notification** `[rev 3]` (R46; `public/push-sw.js` holds a copy, and `tests/content.test.ts` checks they match). The service worker fills `{min}` and `{time}` from the meter stored on the phone.

| Key | Text | Basis |
|---|---|---|
| `push.title` | Parking meter | `[rev 3]` |
| `push.soon` | Ends in {min} min, at {time}. | `[rev 3]` |
| `push.end` | Time is up. It ended at {time}. | `[rev 3]` |
| `push.generic` | Check your parking meter. | `[rev 3]` When the phone holds no meter any more |

**File names**

| Key | Text | Basis |
|---|---|---|
| `file.ics` | parking-meter_{HHMM}.ics (local end time, for example parking-meter_1530.ics) | AI idea |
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
| `recovery.download` | Download raw copy | ENGINE_PATTERNS §2 |
| `recovery.reset` | Start again | AI idea |
| `recovery.resetConfirm` | Start again with empty data? Download the raw copy first if you have not. | AI idea (R42) |
| `recovery.blocked` | Close Back to Car in other tabs, then tap Start again. | `[rev 2]` When another tab blocks the delete (R42) |
| `error.noStorage` | This browser can't store data here. Spots are lost when you close the app. | AI idea; `[rev 2]` first banner on every main state in in-memory mode (R42, R28) |
| `error.saveFailed` | Could not save the spot. Try again. | AI idea |
| `error.generic` | Something went wrong. Try again. | AI idea |

---

## 10. Screen reader labels and announcements

Labels for controls without visible text, and short announcements in a polite live region (5.6). Units are written out here [DESIGN_SYSTEM §6].

| Key | Text | Basis |
|---|---|---|
| `a11y.arrow` | Car {rel}, {distSpoken} | AI idea |
| `a11y.rel.ahead` | ahead | AI idea |
| `a11y.rel.aheadRight` | ahead, slightly right | AI idea |
| `a11y.rel.right` | to the right | AI idea |
| `a11y.rel.behindRight` | behind, to the right | AI idea |
| `a11y.rel.behind` | behind | AI idea |
| `a11y.rel.behindLeft` | behind, to the left | AI idea |
| `a11y.rel.left` | to the left | AI idea |
| `a11y.rel.aheadLeft` | ahead, slightly left | AI idea |
| `a11y.arrowStanding` | Direction unknown until you walk. The car is {dir}, {distSpoken}. | AI idea |
| `a11y.ring` | Accuracy plus or minus {m} metres | AI idea |
| `a11y.closeView` | Close view. The car is probably within about {n} metres. | AI idea |
| `a11y.say.saved` | Car saved. Accuracy plus or minus {m} metres. | AI idea |
| `a11y.say.find` | Guiding to your car, {distSpoken} away. | AI idea |
| `a11y.say.close` | Close view. Your car is probably within about {n} metres. | AI idea |
| `a11y.say.found` | Moved to History. | AI idea |
| `a11y.say.meterLow` | Meter: {min} minutes left. | AI idea |
| `a11y.say.timeUp` | Time is up. | AI idea |
| `a11y.meter` | Parking meter | AI idea |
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
| `manifest.shot.close` | Near the car, a close view shows where to look | AI idea |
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

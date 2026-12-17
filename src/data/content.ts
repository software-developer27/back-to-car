// Every text the app shows, by key. Source: docs/CONTENT.md (step 04).
// Change the wording freely; keep the keys. {name} placeholders are filled in by t().
// tests/content.test.ts checks that every key in docs/CONTENT.md exists here.

export const strings = {
  // 1.1 Park
  'park.button': 'Park here',
  'park.line': 'Saves where you are now. Works offline.',
  'park.firstUse': 'Chrome will ask to use your location. Tap Allow.',
  'park.noPosition': 'No position here. Tap Park here again at the street exit.',
  'park.hiddenBeforeFix': 'Nothing was saved: the phone had no position yet. Tap Park here again.',

  // 1.2 Saving and Exit saving
  'saving.title': "Saving your car's spot",
  'saving.exitTitle': 'Saving at the exit',
  'saving.waiting': 'Finding your position…',
  'saving.improving': 'Saved · ±{m} m · improving',
  'saving.holding': 'Saved · ±{m} m · hold still',
  'saving.hint': 'Stand still with the app open. It finishes by itself, usually within 10 to 20 seconds.',
  'saving.exitHint': 'Stand in the open for a few seconds.',
  'saving.meterLabel': 'Paid parking? Pick the time (optional)',
  'saving.done': 'Done',
  'saving.cancel': 'Cancel',

  // 1.3 Car saved
  'saved.title': 'Car saved {time} · ±{m} m',
  'saved.guide': 'Guide me back',
  'saved.closeHint': 'You can close the app now. It guides you back when you open it again.',
  'saved.weak': 'Weak signal here (±{m} m). Saved anyway. At the street exit, tap Save here.',
  'saved.old': 'This position is {min} min old (±{m} m). Saved as a rough spot. At the street exit, tap Save here.',
  'saved.moved': 'Rough spot (±{m} m): you moved off before a good fix.',
  'saved.exitUpdated': 'Spot updated at the exit · ±{m} m',
  'saved.exitKept': 'The first spot was better (±{m} m), so it stays.',
  'saved.exitNoPosition': 'No position here either. Step into the open and tap Save here again.',
  'saveHere.button': 'Save here',

  // 1.4 Find
  'find.meta': 'about {dur} · ±{m} m',
  'find.metaFar': '±{m} m',
  'find.waiting': 'Finding your position…',
  'find.standing': 'Walk to update. The car is {dir} of you.',
  'find.walk.ahead': 'The car is ahead of you.',
  'find.walk.aheadRight': 'The car is ahead, a little to your right.',
  'find.walk.right': 'The car is to your right as you walk.',
  'find.walk.behind': 'The car is behind you.',
  'find.walk.left': 'The car is to your left as you walk.',
  'find.walk.aheadLeft': 'The car is ahead, a little to your left.',
  'find.buzzHint': 'Tap the screen to turn on buzz.',
  'find.screenPaused': 'Screen-on paused. Touch the screen to keep it on.',
  'find.found': 'Found it',
  'find.start.button': 'Start guiding',
  'find.start.location': 'Chrome needs a tap before it can ask for your location.',
  'find.start.sensors': 'Chrome needs a tap before it can use the compass.',

  // 1.5 Close view
  'close.text': 'Your car is probably within about {n} m. Look around.',
  'close.still': 'Stand still a moment for a better fix.',
  'close.scale': '{n} m',
  'close.north': 'N',

  // 1.6 Found it
  'found.toast': 'Moved to History.',
  'found.undo': 'Undo',
  'found.reminderStays': 'Your calendar reminder stays until you delete it.',
  'found.restored': 'Spot restored.',

  // 1.7 Meter
  'meter.chip.30': '30 min',
  'meter.chip.60': '1 h',
  'meter.chip.120': '2 h',
  'meter.chip.other': 'Other',
  'meter.clear': 'No meter',
  'meter.pill.none': 'Meter',
  'meter.pill.left': 'Meter: {dur}',
  'meter.pill.low': 'Meter: {min} min left',
  'meter.pill.lastMinute': 'Meter: less than 1 min left',
  'meter.pill.up': 'Time is up',
  'meter.pill.upAgo': 'Time is up · {ago} ago',
  'meter.ends': 'Ends {time}',
  'meter.ended': 'Ended {time}',
  'meter.timeUp': 'Time is up.',
  'meter.sheet.title': 'Parking meter',
  'meter.other.title': 'Meter time',
  'meter.other.minutes': 'Minutes',
  'meter.other.endTime': 'End time',
  'meter.other.minutesLabel': 'Minutes paid',
  'meter.other.endLabel': 'End time on the ticket',
  'meter.other.set': 'Set',
  'meter.other.cancel': 'Cancel',
  'meter.other.errMinutes': 'Enter 1 to 1440 minutes.',
  'meter.other.errEnd': 'Enter a time within the next 24 hours.',
  'meter.remind.button': 'Remind me',
  'meter.remind.done': 'Open the calendar file and tap Save. If you leave early, delete the event yourself.',
  'meter.remind.made': 'Calendar file made for {time}.',
  'meter.remind.tooLate': 'Too close to the end for a calendar reminder.',
  'meter.remind.changed': 'Your calendar still has the reminder for {time}. Delete it there, then tap Remind me again.',
  'meter.alarm.title': 'Time is up',
  'meter.alarm.text': 'Your parking meter ended at {time}.',
  'meter.alarm.stop': 'Stop',
  'meter.alarm.soon': 'Parking meter ends in {min} min.',
  'meter.push.set': 'Your phone also alerts you when the app is closed.',
  'meter.push.failed': 'The alarm for a closed app could not be set. Check the connection, or use Remind me.',

  // 1.8 Banners (priority order in engine/banners.ts)
  'banner.location': "Back to Car can't use your location. Allow location for this site in Chrome, and turn on location in the phone's settings.",
  'banner.location.retry': 'Try again',
  'banner.noGeolocation': "This browser can't give a location here. Open Back to Car in Chrome on your phone.",
  'banner.noFix': 'No position yet. Step into the open, and check that location is on.',
  'banner.far': 'You are {dist} from your car. Already back in it? Tap Found it.',
  'banner.rough.saveHere': "Your car's spot is rough (±{m} m). At the street exit, tap Save here.",
  'banner.rough.late': "Your car's spot is rough (±{m} m). Look around when you get close.",
  'banner.rough.moved': "Your car's spot is rough (±{m} m): you moved off before a good fix.",
  'banner.noCompass': 'No compass on this phone. Walk a few steps: the arrow follows your walking direction.',
  'banner.compassIgnored': 'Compass ignored (Testing). Walk a few steps: the arrow follows your walking direction.',
  'banner.compassCare': 'The compass may be off. Move the phone in a figure-8 shape two or three times.',
  'banner.screen': 'The screen may turn off. Touch it now and then to keep it on.',
  'banner.hide': 'Hide message',

  // 1.9 Directions in words
  'dir.n': 'north',
  'dir.ne': 'north-east',
  'dir.e': 'east',
  'dir.se': 'south-east',
  'dir.s': 'south',
  'dir.sw': 'south-west',
  'dir.w': 'west',
  'dir.nw': 'north-west',

  // 2. Menu
  'menu.open': 'Menu',
  'menu.close': 'Close menu',
  'menu.history': 'History',
  'menu.tips': 'Tips',
  'menu.settings': 'Settings',

  // 3. History
  'history.title': 'History',
  'history.empty': 'No past spots yet. When you tap Found it, the spot moves here.',
  'history.current': 'Current spot',
  'history.currentRow': 'Saved {date} {time} · ±{m} m',
  'history.row': '{date} · {time}–{time2} · {dur}',
  'history.rowReplaced': '{date} · {time}',
  'history.rowAcc': '±{m} m',
  'history.mark.rough': 'rough',
  'history.mark.exit': 'saved at exit',
  'history.mark.walking': 'walking direction',
  'history.mark.leftEarly': 'left early',
  'history.mark.replaced': 'replaced',
  'history.detail.title': 'Spot of {dateLong}',
  'history.detail.saved': 'Saved',
  'history.detail.found': 'Found',
  'history.detail.replaced': 'Replaced',
  'history.detail.parkedFor': 'Parked for',
  'history.detail.accuracy': 'Accuracy',
  'history.detail.fixes': 'Fixes used',
  'history.detail.method': 'Method',
  'history.detail.methodA': 'Best single fix',
  'history.detail.methodB': 'Weighted mean',
  'history.detail.rough': 'Rough spot',
  'history.detail.roughWeak': 'Yes: weak signal',
  'history.detail.roughOld': 'Yes: old position',
  'history.detail.roughMoved': 'Yes: moved off early',
  'history.detail.leftEarly': 'Saving ended because you moved',
  'history.detail.exit': 'Saved at the exit',
  'history.detail.guided': 'Guided by',
  'history.detail.guidedCompass': 'Compass',
  'history.detail.guidedWalking': 'Walking direction',
  'history.detail.meter': 'Meter ended',
  'history.detail.reminder': 'Calendar reminder',
  'history.detail.position': 'Position',
  'history.detail.yes': 'Yes',
  'history.detail.no': 'No',
  'history.detail.none': '—',
  'history.detail.delete': 'Delete',
  'history.detail.currentNote': 'This is your current spot. To finish it, tap Found it on the main screen.',
  'history.deleted': 'Entry deleted.',
  'history.notFound': 'This entry no longer exists.',
  'history.back': 'Back',

  // 4.1 Settings
  'settings.title': 'Settings',
  'settings.guidance': 'Guidance',
  'settings.vibration': 'Vibration',
  'settings.vibration.desc': 'Buzz when you face the car, and vibrate with the meter alarm.',
  'settings.vibration.unavailable': 'Not available in this browser.',
  'settings.meter': 'Meter',
  'settings.lead': 'Reminder lead time',
  'settings.lead.desc': 'How long before the meter ends you are alerted.',
  'settings.lead.5': '5 min',
  'settings.lead.10': '10 min',
  'settings.lead.15': '15 min',
  'settings.lead.30': '30 min',
  'settings.alarmSound': 'Alarm sound',
  'settings.alarmSound.desc': 'Plays when the meter is about to end and when it ends, while Back to Car is on screen. Uses the media volume.',
  'settings.alarmSound.chime': 'Chime',
  'settings.alarmSound.beeps': 'Beeps',
  'settings.alarmSound.rising': 'Rising',
  'settings.alarmSound.off': 'Off',
  'settings.alarmSound.play': 'Play',
  'settings.pushAlarm': 'Alarm when the app is closed',
  'settings.pushAlarm.desc': 'A notification at the lead time and when the meter ends, even with Back to Car closed. Only the times and a push address go to the alarm server, never your position.',
  'settings.pushAlarm.sound': "To pick the notification sound, open the phone's Settings, then Apps, Back to Car (or Chrome), Notifications.",
  'settings.pushAlarm.denied': 'Notifications are blocked. Allow them for this site in Chrome, then try again.',
  'settings.pushAlarm.unsupported': 'This browser cannot show alarms when the app is closed.',
  'settings.pushAlarm.failed': 'Could not turn on the alarm. Check the connection, then try again.',
  'settings.colours': 'Colours',
  'settings.colours.system': 'System',
  'settings.colours.light': 'Light',
  'settings.colours.dark': 'Dark',
  'settings.data': 'Your data',
  'settings.storage': 'Storage protected',
  'settings.storage.yes': 'Yes',
  'settings.storage.no': 'No',
  'settings.storage.unknown': 'Unknown',
  'settings.storage.yesDesc': 'Chrome will not clear your spots to free up space.',
  'settings.storage.noDesc': 'Chrome may clear your spots if the phone runs low on space. Installing the app usually fixes this.',
  'settings.storage.ask': 'Ask again',
  'settings.exportCsv': 'Export spots (CSV)',
  'settings.exportCsv.desc': 'One row per spot, for a spreadsheet.',
  'settings.exportJson': 'Export backup (JSON)',
  'settings.exportJson.desc': 'Everything, for Import.',
  'settings.import': 'Import backup',
  'settings.import.desc': 'Restore or add spots from a backup file.',
  'settings.reset': 'Reset',
  'settings.reset.desc': 'Delete all spots and settings.',
  'settings.exported': 'File saved. Chrome shows it in Downloads.',
  'settings.help': 'Help',
  'settings.tips': 'Tips',
  'settings.about': 'About',
  'settings.install': 'Install Back to Car',
  'settings.install.desc': 'Opens full screen and helps Chrome keep your data.',
  'settings.update': 'A new version is ready.',
  'settings.update.reload': 'Reload now',
  'settings.offlineReady': 'Ready to work offline.',
  'settings.version': 'Version {version}',

  // 4.2 Testing
  'testing.title': 'Testing',
  'testing.desc': 'For your quality checks. Hidden in the store version.',
  'testing.panel': 'Test panel',
  'testing.panel.desc': 'Live numbers at the bottom of the main screen. Stores nothing.',
  'testing.ignoreCompass': 'Ignore compass',
  'testing.ignoreCompass.desc': 'Act as if this phone had no compass.',
  'testing.parkMethod': 'Park method',
  'testing.parkMethod.A': 'A: best single fix',
  'testing.parkMethod.B': 'B: weighted mean',
  'testing.alarmForm': 'Calendar alarm form',
  'testing.alarmForm.A': 'A: alarm before the event ends',
  'testing.alarmForm.B': 'B: event at the meter end, alarm before it starts',
  'testing.trueNorth': 'True-north correction',
  'testing.trueNorth.desc': 'Add the magnetic declination to compass headings.',
  'testing.preview': 'Open preview states',

  // 4.3 Import, export, reset
  'import.title': 'Import backup',
  'import.summary': 'This backup holds {n} spots ({active} current), exported {dateLong}.',
  'import.summaryNoDate': 'This backup holds {n} spots ({active} current).',
  'import.replace': 'Replace my data',
  'import.merge': 'Merge',
  'import.cancel': 'Cancel',
  'import.replaceConfirm': 'Replace deletes the {n} spots on this phone and uses the backup instead.',
  'import.replaceConfirmButton': 'Replace',
  'import.errNotBackup': 'This file is not a Back to Car backup.',
  'import.errNewer': 'This backup comes from a newer version of Back to Car. Update the app, then try again.',
  'import.errDamaged': 'This backup is damaged and was not imported. Nothing has changed.',
  'import.doneReplace': 'Imported {n} spots.',
  'import.doneMerge': 'Merged: {added} added, {updated} updated.',
  'import.mergeReplacedNote': 'Two current spots: the newer one stays current, the older one moved to History.',
  'reset.title': 'Delete everything?',
  'reset.text': 'This deletes all spots, the current one too, and resets the settings. It cannot be undone. Export first if you want a copy.',
  'reset.confirm': 'Delete everything',
  'reset.cancel': 'Cancel',
  'reset.done': 'Everything deleted.',

  // 5. Tips
  'tips.title': 'Tips',
  'tips.accuracy.title': 'What "±8 m" means',
  'tips.accuracy.text':
    'Your phone estimates how far off its position may be. ±8 m means the true position is probably within 8 m of the point shown: about two times in three. About one time in three it is farther off, so look a little beyond the circle too. Back to Car always shows the phone\'s own estimate and never makes it look better.',
  'tips.parking.title': 'A good spot when you park',
  'tips.parking.text':
    'After tapping Park here, stand still for a few seconds. Walls and tall buildings reflect the satellite signals: next to them the error is often about twice as large as in the open, so stand on the open side of the car. Trees cost a little; the weather makes no difference. In towns, having Wi-Fi switched on may help a little.',
  'tips.underground.title': 'Underground and multi-storey car parks',
  'tips.underground.text':
    'Underground there is usually no satellite signal. Park here still saves whatever position the phone gives and marks it as rough. When you reach the street, open the app and tap Save here: the position at the exit replaces the rough one, and later the app guides you back to that exit. Save here is offered for 30 minutes after parking. Note the level and bay yourself, for example with a photo of the sign.',
  'tips.arrow.title': 'Following the arrow',
  'tips.arrow.text':
    'Hold the phone flat or upright, as you like. The arrow points in a straight line to the car, so streets and paths may take you round. The faint wedge behind it shows how sure the direction is: the narrower, the surer. Within about 15 m, or when the car is inside the uncertainty circle, a close view replaces the arrow: look around inside the circle.',
  'tips.compass.title': 'When the compass is off',
  'tips.compass.text':
    'If the app says the compass may be off, move the phone in a figure-8 shape two or three times. Charging, metal poles, steel structures and nearby cars can upset a compass. The wedge cannot show a compass that is off by a steady amount, so while you walk the app compares the compass with your walking direction and tells you when they disagree.',
  'tips.noCompass.title': 'Phones without a compass',
  'tips.noCompass.text':
    'Some phones have no compass. Then the arrow follows the direction you walk: hold the phone pointing ahead and walk a few steps. When you stop, the arrow turns grey and the app tells you the car\'s compass direction, for example north-east.',
  'tips.buzz.title': 'The buzz',
  'tips.buzz.text':
    'The phone buzzes once when you face the car. Chrome allows this only after you have touched the screen once since opening the app, so touch it anywhere. Silent mode or Do Not Disturb may stop the buzz. You can switch it off in Settings.',
  'tips.screen.title': 'Keep the app on screen',
  'tips.screen.text':
    'Back to Car works only while it is on screen. While it guides you, it keeps the screen on; after 10 minutes without moving or touching, it lets the screen turn off. When the screen is off or the app is closed, it uses no GPS, compass or battery.',
  'tips.meter.title': 'Parking meter reminder',
  'tips.meter.text':
    'Pick how long you paid for, or type the end time printed on the ticket. While Back to Car is on screen, it sounds an alarm before the meter ends and when it ends; pick the sound in Settings. With the app closed, the alarm for a closed app (Settings) or a calendar reminder alerts you. Remind me makes a calendar file: open it, check that the event has a reminder, and tap Save. The app cannot change or delete that event later, so if you leave early or change the time, delete it yourself.',
  'tips.offline.title': 'Without mobile data',
  'tips.offline.text':
    'After the first visit the app works fully offline. GPS needs no mobile data, but without it the first position can take a little longer.',
  'tips.data.title': 'Your data',
  'tips.data.text':
    "Your spots stay on this phone and are never sent anywhere. Clearing Chrome's data for this site deletes them, so use Export in Settings for a copy. Installing the app on the home screen helps Chrome keep the data.",

  // 6. About
  'about.title': 'About',
  'about.name': 'Back to Car',
  'about.version': 'Version {version}',
  'about.line': 'Save where you parked, then follow the arrow back. Works offline.',
  'about.privacy': 'Your spots stay on this phone. Back to Car sends nothing anywhere.',
  'about.privacyPush': 'Your spots stay on this phone and are never sent anywhere. If you turn on the alarm for a closed app, the alarm server gets only the alarm times and a push address made by Chrome, and deletes them after the last alarm.',
  'about.wmm':
    'Magnetic declination: World Magnetic Model 2025, by the NOAA National Centers for Environmental Information and the British Geological Survey. Public domain.',
  'about.wmmOutdated': 'The magnetic model is out of date since 2030, so directions may be slightly less exact.',
  'about.veness': 'Distance and bearing formulas after Chris Veness, Movable Type Scripts (movable-type.co.uk).',
  // Kept for completeness; not shown, because the formulas are written from scratch (no copied code).
  'about.venessMit': 'Contains code © Chris Veness, MIT licence.',
  'about.licences': 'Open-source licences',

  // 7. Test panel
  'panel.copy': 'Copy',
  'panel.copied': 'Copied.',
  'panel.copyFailed': 'Could not copy. Select the line and copy it yourself.',

  // 8b. Closed-app alarm notification (revision 3); public/push-sw.js holds a copy, checked by tests/content.test.ts
  'push.title': 'Parking meter',
  'push.soon': 'Ends in {min} min, at {time}.',
  'push.end': 'Time is up. It ended at {time}.',
  'push.generic': 'Check your parking meter.',

  // 8. Files the app writes
  'ics.prodid': '-//back-to-car//meter//EN',
  'ics.summary': 'Parking meter ends',
  'ics.description': 'Made by Back to Car. Delete this event if you leave early.',
  'ics.alarm': 'Parking meter ends in {lead} min',
  'ics.alarmNow': 'Parking meter ends now',
  'file.ics': 'parking-meter_{HHMM}.ics',
  'file.csv': 'back-to-car-data_{YYYY-MM-DD}.csv',
  'file.json': 'back-to-car-backup_{YYYY-MM-DD}.json',
  'file.raw': 'back-to-car-raw_{YYYY-MM-DD}.json',

  // 9. Errors and recovery
  'recovery.title': 'Your saved data could not be read',
  'recovery.text': 'Download a copy of whatever could be read, then start again with empty data.',
  'recovery.download': 'Download raw copy',
  'recovery.reset': 'Start again',
  'recovery.resetConfirm': 'Start again with empty data? Download the raw copy first if you have not.',
  'recovery.blocked': 'Close Back to Car in other tabs, then tap Start again.',
  'error.noStorage': "This browser can't store data here. Spots are lost when you close the app.",
  'error.saveFailed': 'Could not save the spot. Try again.',
  'error.generic': 'Something went wrong. Try again.',

  // 10. Screen reader labels and announcements
  'a11y.arrow': 'Car {rel}, {distSpoken}',
  'a11y.rel.ahead': 'ahead',
  'a11y.rel.aheadRight': 'ahead, slightly right',
  'a11y.rel.right': 'to the right',
  'a11y.rel.behindRight': 'behind, to the right',
  'a11y.rel.behind': 'behind',
  'a11y.rel.behindLeft': 'behind, to the left',
  'a11y.rel.left': 'to the left',
  'a11y.rel.aheadLeft': 'ahead, slightly left',
  'a11y.arrowStanding': 'Direction unknown until you walk. The car is {dir}, {distSpoken}.',
  'a11y.ring': 'Accuracy plus or minus {m} metres',
  'a11y.closeView': 'Close view. The car is probably within about {n} metres.',
  'a11y.say.saved': 'Car saved. Accuracy plus or minus {m} metres.',
  'a11y.say.find': 'Guiding to your car, {distSpoken} away.',
  'a11y.say.close': 'Close view. Your car is probably within about {n} metres.',
  'a11y.say.found': 'Moved to History.',
  'a11y.say.meterLow': 'Meter: {min} minutes left.',
  'a11y.say.timeUp': 'Time is up.',
  'a11y.meter': 'Parking meter',
  'a11y.copy': 'Copy test values',
  'a11y.back': 'Back',

  // 11. Install, titles and other platform text
  'manifest.name': 'Back to Car',
  'manifest.shortName': 'Back to Car',
  'manifest.description': 'Save where you parked, then follow the arrow back. Works offline.',
  'manifest.shot.park': 'One tap saves where you parked',
  'manifest.shot.find': 'The arrow points to your car',
  'manifest.shot.close': 'Near the car, a close view shows where to look',
  'title.main': 'Back to Car',
  'title.history': 'History · Back to Car',
  'title.settings': 'Settings · Back to Car',
  'title.tips': 'Tips · Back to Car',
  'title.about': 'About · Back to Car',
  'preview.badge': 'PREVIEW',
} as const;

export type StringKey = keyof typeof strings;

/** The tips in the order of CONTENT section 5. */
export const tipIds = [
  'accuracy',
  'parking',
  'underground',
  'arrow',
  'compass',
  'noCompass',
  'buzz',
  'screen',
  'meter',
  'offline',
  'data',
] as const;

/** CSV header row, exactly as in CONTENT section 8. */
export const csvHeader =
  'id,status,saved_at,found_at,parked_min,lat,lon,accuracy_m,fix_time,fixes_used,method,poor,poor_reason,left_early,saved_at_exit,exit_saved_at,meter_end,reminder_made,guidance_mode';

export type Vars = Record<string, string | number>;

/** Look up a string and fill in its {placeholders}. A missing variable stays visible as {name}. */
export function t(key: StringKey, vars?: Vars): string {
  const s: string = strings[key];
  if (!vars) return s;
  return s.replace(/\{([\w-]+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m));
}

export const APP_VERSION = '2.0.0';

/** For the screen: keep a number and its unit together (no line break in "±45 m", "2 h", "1.2 km"). */
export function tu(key: StringKey, vars?: Vars): string {
  return t(key, vars).replace(/(\d)[  ](m|km|min|h|days?)(?=$|[^\p{L}])/gu, '$1 $2');
}

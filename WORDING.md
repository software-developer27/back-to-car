# WORDING.md: the words of Back to Car

One thing has one name, and each name has one meaning. Every step that writes text for the app gets this file. `tests/wording.test.ts` fails when an app text uses a word from the column "Not".

| Use | Not | Meaning |
|---|---|---|
| I parked here | Park here | the big button that saves the spot ("Park here" looks like a parking sign) |
| spot | entry | a saved place |
| approximate | rough | a spot saved with a weak signal ("rough" sounds like a bad area) |
| location | position | where the phone is; the word Chrome and Android use |
| accuracy | fix | how exact a location is ("fix" means a repair) |
| parking time, parking: 35 min left | meter, parking meter, meter time | the time you paid for ("meter" looks like the unit) |
| no time limit | no meter | the choice that removes the parking time |
| add to calendar | remind me | the button that makes the calendar file; nobody is reminded before the file is saved |
| reminder before parking ends | lead time | how long before the end you are alerted |
| alarm when the app is closed | alarm for a closed app | the alarm through the alarm server |
| save this exit | save here | the button that saves the car park's exit |
| when you reach the street | at the street exit | where to save the exit |
| the exit | | where the arrow leads after "Save this exit"; then no text says "the car" |
| vibration, vibrate | buzz | the shaking of the phone |
| the compass may be wrong | the compass may be off, compass is off | "off" also means switched off |
| guide me back | start guiding | the button that starts the arrow |
| near your car | close view | the last metres ("close view" sounds like an order) |
| the coloured area | wedge | the part behind the arrow that shows how sure the direction is |
| moved while saving | left early | saving ended because you moved; "leave early" is only for driving off before the paid time ends |
| paid until | meter ended | the end of the parking time in History |
| outside, away from walls | in the open, into the open | where the signal is good; only the parking tip may say "in the open" |
| notification address | push address | what Chrome gives the alarm server |
| delete all and start again | | the button on the recovery screen; "Start again" alone sounds like "try again" |
| safe from automatic deletion | storage protected | Chrome will not clear the spots to free up space |
| add to my data | merge | the second way to import a backup |

**Not checked, because only the owner sees them:** the Testing section, the test panel and the Inspector. They may use fix, meter, method and similar words.

**Internal names stay in the code:** Park, Saving, Exit saving, Car saved, Find, Close view, meter, rough, fix, wedge, buzz, lead.

## For every step that writes text

> Write all app text in words people really say. Follow WORDING.md. Before you finish, check every heading, button and link:
> - someone who sees only this label knows what it is;
> - its words have no other, more common meaning;
> - each thing has one name, and internal names stay in the code;
> - you did not invent a name where an ordinary word exists;
> - you read every sentence with a blank in it with real values filled in.

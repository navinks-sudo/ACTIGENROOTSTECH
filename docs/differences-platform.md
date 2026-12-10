# ACTIGEN web app: visible differences from the canvas, eight platform features (6, 7, 11, 143, 157, 158, 160, 161)

Same rule as the other differences files: where the canvas draws something that nothing real stands behind, the screen shows the real thing, or says **Not connected** with the plain reason. Nothing is invented.

These eight features were "Not built yet". Each now has its own screen at `/app/tools/<n>` (and `/studio/tools/<n>` in the Studio) for every kind of account, drawn from the shared kit instead of the S11 board. Roles come from the role matrix and are checked on the server. Every change is written to the audit log. Server tests: `server/test/space-tools.test.ts`; browser-side logic: `web/test/spacetools.test.ts`.

Ledger status: 11, 143, 157 and 158 are **Built**. 6, 7, 160 and 161 are **Built except AI** (writing a recording out, and calling an AI service, need an engine that is not connected).

No browser run (`e2e/`) was added for these screens, and no screen pictures were taken. They were checked with type checks, lint, the server tests and the build only.

## 6 Family interview and 7 Event recording

| What          | Canvas                   | Now                                                                                                                                                                   | Reason                                         |
| ------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Recording     | A recorder               | Real recording in the browser (MediaRecorder): clock, sound meter, Pause / Carry on, Stop, listen back, then Keep                                                     | Built                                          |
| Questions (6) | A list of prompts        | The eight starter questions from Record a story, each with a tick box, and the person's own questions can be added. The list is not saved                             | The list is a help while talking, not a record |
| Saving        | Saved to the archive     | Saved through the normal upload as a tape. The type is decided from the contents (sound-only WebM, MP4 or Ogg), as for every upload; private until the Owner opens it | Built                                          |
| Transcript    | Words appear as you talk | **Not connected**: "No speech engine is switched on, so the words have not been written out." The person can open the recording and type them                         | No speech engine in this build                 |
| No microphone | Not drawn                | Says why (blocked, missing, busy, not offered by the browser) and links to Add anything                                                                               | Never a dead end                               |

## 11 Hands-free archive mode

| What                     | Canvas                  | Now                                                                                                                                                   | Reason                                                     |
| ------------------------ | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Voice                    | Scan and file by voice  | "Listen for commands" uses the speech recognition built into the browser. Commands: next, previous, save, mark checked, new file                      | Built where the browser has it                             |
| No voice                 | Not drawn               | **Not in this browser**, with the same five steps on keys (Alt + arrows, Alt + S, Alt + C, Alt + N) and as buttons                                    | Firefox and some others have no speech recognition         |
| Scanning                 | Camera capture by voice | Not part of this screen. It works on files already added (pages, photos, text): pick a file, type each page, save, mark checked                       | Scanning is Phone scan coach (feature 2), built separately |
| Checking                 | Implied one person      | Saving and checking use the same server rules as the record page: a page someone typed must be checked by a second person, and the role must allow it | Real rules                                                 |
| Where the sound goes     | Not drawn               | A note says some browsers send the sound to their maker to recognise it; ACTIGEN keeps none of it                                                     | Honest                                                     |
| Paper (PDF) page picture | Page beside the text    | A link opens the file beside the window. Photos show the picture on the page                                                                          | PDF pages are not drawn as pictures in this build          |

## 143 "On this day" e-mail

| What     | Canvas                       | Now                                                                                                                                                                                           | Reason                                                      |
| -------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Settings | On/off, day, who receives it | The same, saved per space. Only people in the space can be chosen. Only the Owner changes them; a Member and a Viewer see them                                                                | Built                                                       |
| Preview  | Sample memories              | Real: births and deaths with a full date on today's day and month, and files added on this date in an earlier year. Anyone who might be alive, and any file that might show them, is left out | Built. Events with only a year cannot match a day           |
| Sending  | "Sent every Sunday"          | **Not connected**: "this build has no e-mail service, so nothing was sent." "Try sending now" records the try (with the time) in the settings and the audit log                               | No e-mail service in this build. Nothing is sent on a timer |

## 157 Connect your systems

| What                              | Canvas                | Now                                                                                                                                                                    | Reason                                                                 |
| --------------------------------- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Addresses                         | A list of connections | Outgoing addresses per space, https only (no user name or password in the address), at most 10, each with the things it would be told about, from a fixed list of five | Built                                                                  |
| Secret                            | Not drawn             | A signing secret is made for each address, shown once, and kept sealed with the data key. Lists never carry it                                                         | Safe by default                                                        |
| Send a test                       | "Test connection: OK" | The try is recorded as **Not sent**: "this build makes no calls to outside addresses." Recent tries are listed                                                         | This build makes no outgoing calls at all, in any mode                 |
| Real messages                     | Implied               | Nothing is sent when files are added or pages checked                                                                                                                  | Same reason. Sending would also need a check against private addresses |
| Other connectors (named products) | Drawn                 | Not shown                                                                                                                                                              | None is built                                                          |

## 158 Your own brand

| What   | Canvas                               | Now                                                                                                                                                                                                                | Reason                                           |
| ------ | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ |
| Name   | Display name                         | Saved per space and shown under the ACTIGEN logo in the side menu, for everyone in the space                                                                                                                       | Built                                            |
| Colour | Any colour picker                    | A colour picker and a typed #rrggbb. Refused if words in it would be hard to read on the page (under 4.5 to 1 on the light backgrounds and on white) or if it is so dark links look like plain text (over 15 to 1) | Readability. The dark theme keeps its own colour |
| Logo   | Upload                               | PNG or SVG, under 100 KB, checked from its contents. An SVG with scripts, event handlers, outside links, embedded pictures or entities is **refused, not cleaned**. Shown as a picture, so nothing in it can run   | Safer than trying to clean it                    |
| Where  | Whole product, e-mails, sign-in page | The side menu of the app and the Studio's top bar (logo and name beside the workspace). The sign-in page and e-mails are unchanged                                                                                 | Not built                                        |

## 160 Connect your AI and 161 Bring your own AI key

| What       | Canvas                     | Now                                                                                                                                                                                 | Reason                           |
| ---------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Service    | A choice of AI services    | A choice of service (or "Our own server") and an optional https address, saved per space                                                                                            | Built                            |
| Key        | Paste a key, "Connected"   | The key is sealed with the data key, never sent back (only its last four characters, who added it and when), and can be replaced or removed. Each change is audited without the key | Built                            |
| Connected  | "Connected", a test button | **Not connected**: "this build does not call outside AI services." There is no test button                                                                                          | Nothing calls the service        |
| Both pages | Two screens                | One screen for both: 160 opens it headed "Connect your AI", 161 "Bring your own AI key"                                                                                             | The two settings belong together |

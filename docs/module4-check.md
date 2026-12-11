# Module 4 (Audio): check against the specification

Specification: `ACTIGEN_Module4_Audio.pdf` (14 pages), read as a list of what must exist. Each row is checked for three audiences:
**Individual** (account type individual, the record page `/app/files/:id` and `/app/tools/N`), **Enterprise Studio** and **Archives
Studio** (`/studio/audio`, `/studio/audio/:id`, `/studio/video/:id`). "Before" is branch `build/arch` at 8f7d48f; "Now" is this branch.

Status words: **Done** (works end to end with real data), **Done except AI** (screen and data path work; the part that needs an engine
says "Not connected" with the reason), **Partly**, **Missing**, **n/a** (not for this audience).

The speech engine (Whisper) and the speakers add-on (pyannote) are not installed. The worker asks the engine adapter
(`server/src/audio.ts`, `SpeechEngine`); with none connected every piece is marked "not connected", the job goes to "needs review" with
that reason, and no words are ever written for the person. Typed words (with times and speakers) are real and are kept, edited, exported.

## Counts

41 rows per audience: 8 features in the 28 Dec scope, 16 Later features, 3 further features, 2 view rules, 10 scenarios, 2 platform rows.
Before, every scenario and platform row was Missing because there was no audio job at all.

| Audience          | When   | Done | Done except AI | Partly | Missing | n/a |
| ----------------- | ------ | ---: | -------------: | -----: | ------: | --: |
| Individual        | Before |    2 |             16 |      4 |      18 |   1 |
| Individual        | Now    |   16 |             22 |      2 |       0 |   1 |
| Enterprise Studio | Before |    2 |             16 |      1 |      22 |   0 |
| Enterprise Studio | Now    |   17 |             22 |      2 |       0 |   0 |
| Archives Studio   | Before |    2 |             16 |      1 |      22 |   0 |
| Archives Studio   | Now    |   17 |             22 |      2 |       0 |   0 |

The two Partly rows are 18 Sound clean-up and the Noisy cassette scenario: measuring and choosing filters is real (server for WAV, the
browser for any format), but no filter tool is installed, so the improved copy is never made. Every job says so in plain words.

## Features from the 161 list (28 Dec: Full and Partly)

| No. | Feature (scope)                    | Individual (`/app/files/:id` Words tab)                                                                                                   | Enterprise Studio (`/studio/audio/:id`)                                                                                                                                                  | Archives Studio                                                       | Evidence                                                                                                 |
| --- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 43  | Speech to words (Full)             | Before Partly (typed timed lines only, no job). Now Done except AI: one button starts a job; typed lines with times; engine Not connected | Before Partly (plain text box). Now Done except AI: job, pieces, resume, confidence per line, edits with history; engine Not connected                                                   | Same as Enterprise, plus catalogue fields and batches. Done except AI | `server/src/audio.ts`, `server/src/routes/audio.ts`, `web/src/features/audio/Workbench.tsx`, `Lines.tsx` |
| 5   | Old tapes and films (Partly)       | Before Done (WAV/MP3/M4A/FLAC/OGG/MP4 upload). Now Done: film files give a job on the sound track only                                    | Before Done. Now Done: "Film sound only" chip; Workbench under the film player                                                                                                           | Done (batch start picks tape and film files)                          | `audio.ts` preparing (`film`), `MediaPage.tsx` FilmStage, `JobsPage.tsx`                                 |
| 18  | Sound clean-up (Partly)            | Before Missing. Now Partly: never mentioned in the simple view (spec rule); the job measures and records the filters asked for            | Before Missing (sample numbers). Now Partly: real measures (loudness, peak, noise floor, clipping, hum, clicks, silences) and the filters they ask for; the filter tool is Not connected | Partly, same                                                          | `shared/audioText.ts` (measure, filtersFor), `useSound.ts`, `Panels.tsx` StudioFacts                     |
| 44  | Who is speaking (Partly: 1, 2, 3)  | Before Missing. Now Done except AI: people typed per line, shown as Person 1, Person 2 and named by the user; add-on Not connected        | Before Missing (sample lines). Now Done except AI: speaker per line, speaker lanes on the timeline, names (needs 44 correct)                                                             | Done except AI                                                        | `PUT /api/audio/jobs/:id/speakers`, `Timeline.tsx` lanes, `Panels.tsx` People                            |
| 46  | Chapters (Partly: pauses, speaker) | Before Missing. Now Done: chapter band on the timeline, titles editable, "Make chapters from pauses"                                      | Before Missing. Now Done                                                                                                                                                                 | Done                                                                  | `shared/audioText.ts` chaptersFrom, `POST /api/audio/jobs/:id/chapters/rules`                            |
| 47  | Subtitles (Partly: SRT/VTT)        | Before Missing. Now Done: SRT, VTT, TXT, JSON export of the words (JSON says draft until checked)                                         | Before Missing. Now Done                                                                                                                                                                 | Done                                                                  | `toSrt/toVtt/toTxt`, `GET /api/audio/jobs/:id/export`                                                    |
| 101 | Jump to the moment (Partly)        | Before Partly (seek from typed lines). Now Done: word click, time click, `?t=` link, transcript search jumps                              | Before Missing. Now Done: plus cross-recording search on `/studio/audio` that opens at the second                                                                                        | Done                                                                  | `GET /api/audio/search`, `JobsPage.tsx`, `Workbench.tsx` (`?t=`)                                         |
| 148 | Voice kept safe (Partly)           | Before Done (originals kept). Now Done: no voice copy is ever made; original never changed                                                | Done                                                                                                                                                                                     | Done                                                                  | `audio.ts` (no write to the file), server test "original unchanged"                                      |

## Later features (generic tool pages; unchanged unless said)

| No.                                                   | Individual                                                                              | Enterprise Studio                     | Archives Studio | Evidence                                     |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------- | --------------- | -------------------------------------------- |
| 6 Family interview, 7 Event recording                 | Done except AI (recorder in `spacetools/RecordPage.tsx`; the recording then gets a job) | Done except AI (`/app/tools/6`, `/7`) | Done except AI  | `web/src/features/spacetools/RecordPage.tsx` |
| 8, 21, 22, 23, 66, 67, 84, 86, 94, 106, 117, 139, 141 | Done except AI (`/app/tools/N`, ai_task)                                                | Done except AI                        | Done except AI  | `seed/archetypes.json` default ai_task       |
| 65 Names and places heard                             | Done except AI (marks of kind name/place on a stretch keep the words heard)             | Done except AI                        | Done except AI  | `POST /api/audio/jobs/:id/marks`             |

## Further features

| Feature                                                  | Individual                                                   | Enterprise Studio                                                                                   | Archives Studio                                                                                             | Evidence                                                    |
| -------------------------------------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Library and archive recordings: long, batches, catalogue | n/a (Before n/a)                                             | Before Missing. Now Done: long files in five-minute pieces with resume; batches                     | Before Missing. Now Done: batch start (`b_<32hex>`), catalogue (title, collection, reference, date, rights) | `POST /api/audio/jobs` (fileIds 1..50), `PUT .../catalogue` |
| Sound improvement chosen automatically, original kept    | Before Missing. Now Done except AI (chosen, never mentioned) | Before Missing. Now Done except AI: filters chosen from measures; original kept; tool Not connected | Done except AI                                                                                              | `filtersFor`, `improve_note`                                |
| Transcript editing with history                          | Before Partly. Now Done (edit, add, delete lines with times) | Before Missing. Now Done: versions, "Changed by … from …" history, 409 on stale version             | Done                                                                                                        | `audio_edits`, `GET .../history`                            |

## View rules

| Rule                                                                        | Individual                                                                                    | Enterprise Studio                                                         | Archives Studio      | Evidence                                                              |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | -------------------- | --------------------------------------------------------------------- |
| Simple: play, following transcript, chapters, Person 1 and 2; no processing | Before Partly. Now Done: server strips confidence, filters, engine, pieces from `view=simple` | Done for viewers (a Viewer gets the simple view)                          | Done (Public viewer) | `routes/audio.ts` view, test "simple view has no restoration wording" |
| Studio: measures, filters, confidence per line, edits, model, exports       | n/a for individuals → Before Missing, now Done (Admin of own space may ask)                   | Before Missing. Now Done; server refuses `view=studio` without 43 correct | Done                 | `ViewIn`, `StudioFacts`                                               |

## Scenarios

| Scenario                      | Expected (spec)                                  | Now (all three audiences)                                                                                         | Evidence                              |
| ----------------------------- | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Clear interview               | words with times, chapters                       | Done except AI: typed words, chapters by rules; engine Not connected                                              | server test with fake engine          |
| Noisy cassette                | improved copy used only if better; original kept | Partly (as 18): filters chosen, copy not made, original used and kept                                             | `improving` step                      |
| 60-minute tape, worker killed | resumes at the unfinished piece                  | Done: lease expires, next tick resumes at the first piece not done; done pieces kept                              | test "long file resumes after a kill" |
| Silence or music only         | no invented words                                | Done: no segments, "No speech was heard"                                                                          | test "silence"                        |
| Two voices at once            | marked low, needs_review                         | Done except AI: any line under 0.7 confidence sends the job to needs review; the confidence comes from the engine | `joining` step                        |
| Film file                     | sound track only                                 | Done                                                                                                              | `film` column, chip                   |
| Speaker add-on off            | speaker null                                     | Done: words delivered with no speaker                                                                             | `speakers` step                       |
| Language not supported        | needs_review                                     | Done except AI: depends on the engine's answer; with none, needs review with the reason                           | `NOT_HEARD`                           |
| Damaged file                  | UNREADABLE_FILE                                  | Done                                                                                                              | test "UNREADABLE_FILE"                |
| Retries used up               | failed; retry resumes                            | Done: backoff 10 s / 60 s / 300 s, then failed with the step; Retry resumes there                                 | test "backoff → failed → retry"       |

## Platform rows

| Row                                       | Before  | Now                                                                                                                                                  | Evidence                   |
| ----------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| State machine and job ids (`aud_<32hex>`) | Missing | Done: queued → preparing → improving → transcribing → speakers → joining → needs_review → done; cancel, retry, delete; Idempotency-Key gives one job | `shared/contract/audio.ts` |
| Another space or a guest cannot see a job | Missing | Done: 404 for another space; Guest hidden; roles enforced on the server                                                                              | server test "other space"  |

## Left for later

- Sound filters (FFmpeg), speech engine (Whisper) and speakers add-on: adapters are in place, all say Not connected.
- The server measures only WAV; other formats are measured in the browser and can be saved by the user.
- `/app/tools/43`, `/44`, `/46`, `/47` stay generic tool pages for individuals; the working screen is the record page. Changing them
  touches `spacetools/routes.tsx` (another worker's file).
- The Studio menu has no "Recordings" link (StudioShell is another worker's file); the link is on each recording's page.

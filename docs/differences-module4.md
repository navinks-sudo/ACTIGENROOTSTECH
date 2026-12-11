# ACTIGEN web app: visible differences, Module 4 audio (43, 5, 18, 44, 46, 47, 101, 148 and the further features)

Same rule as the other differences files: where the specification shows something that nothing real stands behind, the screen shows the
real thing, or says **Not connected** with the plain reason. No words are ever invented. The full check is `docs/module4-check.md`.

Screens: the Words tab of `/app/files/:id` for tapes and films (individuals, simple view), `/studio/audio/:id` and `/studio/video/:id`
(Studio view, the same workbench under the player), and `/studio/audio` "All recordings" (search across transcripts, batch start, jobs
list). Server tests: `server/test/audio.test.ts`; shared rules: `shared/test/audioText.test.ts`; browser-side logic: `web/test/audio.test.ts`.

## Workbench

| What            | Specification                              | Now                                                                                                                                                                               | Reason                                                                |
| --------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Speech to words | Whisper large-v3 turbo, five-minute pieces | The job runs and cuts the pieces; each piece says **Not connected**: "No speech engine is switched on, so nothing was written down." The person types lines with times            | No speech engine in this build; never fake words                      |
| Waveform        | Not drawn in the spec                      | Drawn from the real sound in the browser (Web Audio), with a moving playhead, chapter band, marks and speaker lanes. Arrow keys move 5 s, Shift 30 s, `[` `]` mark a stretch      | Needed to place typed lines and marks                                 |
| Following words | "Transcript that follows the sound"        | The line being heard is lit; inside it the word lights at an estimated time (words spread evenly over the line)                                                                   | No word times without an engine; the estimate is labelled in the code |
| Sound clean-up  | FFmpeg filters if measures ask             | Measures are real (WAV on the server; any format in the browser, saved by "Save these measures"). Filters asked for are listed; **Not connected**: no sound filter tool installed | No filter tool installed; original used and kept                      |
| Speakers        | pyannote add-on, Person 1, 2, 3            | Typed per line, Person 1, 2, 3; names given by the user. The add-on is **Not connected** and words are still delivered                                                            | No add-on in this build                                               |
| Chapters        | By pauses and speaker change               | "Make chapters from pauses" uses the typed lines and measured silences; titles are the first words and can be edited                                                              | As specified                                                          |
| Exports         | SRT, VTT, TXT, JSON                        | All four; JSON has `draft: true` until a Checker marks it checked                                                                                                                 | As specified                                                          |
| Simple view     | No mention of processing                   | Simple view has no measures, filters, confidence, engine or pieces; the server strips them                                                                                        | As specified                                                          |
| Approve         | Human is the final authority               | "Mark as checked" (simple) / "Approve" (Studio) needs the approve right; any later change sends it back to review                                                                 | As specified                                                          |
| Archives        | Catalogue details, batches                 | Archives accounts get catalogue fields (title, collection, reference, date, rights) and the batch start on `/studio/audio`                                                        | As specified                                                          |

## Removed

- The Studio audio page's sample speaker lines, sample measures and plain text box (`media/data.ts` SAMPLE_LINES, `useWaveform.ts`):
  they showed things nothing real stood behind.

## Not done

- No filter tool, speech engine or speakers add-on is installed; each says Not connected.
- `/app/tools/43` and its neighbours are still the generic tool pages; the working screen is the record page.
- The Studio menu has no Recordings link yet (another worker owns the menu); each recording page links to "All recordings".

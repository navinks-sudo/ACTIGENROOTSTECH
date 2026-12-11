# Module 3 (Restoration engine): check against the specification, per audience

Specification: `ACTIGEN_Module3_Restoration_Engine.pdf` (18 pages), read as a list of what must exist. "Before" is `build/arch` at 8f7d48f;
"After" is this branch. Status words: **Done** (works end to end with real data), **Done except AI** (screen and data path work; the part
that needs the AI engine says "Not connected" with the reason), **Partly**, **Missing**, **Not for this audience**.

Screens:

- Individual: `/app/files/:id` record page (`web/src/features/record/CleanCopy.tsx`, `Compare.tsx`); the generic tool pages `/app/tools/N` are unchanged.
- Enterprise Studio: `/studio/files/:id/restoration` (`web/src/features/studio/measure/ScorePage.tsx`, `RestoreStudio.tsx`).
- Archives Studio: archives have no `/studio/*` screens; `/app/files/:id` archive file page (`web/src/features/archives/ArchiveRestore.tsx` in `web/src/pages/board.tsx`), same two views and the same server rules.

## Counts

| Audience          | When   | Done | Done except AI | Partly | Missing | Not for this audience | Rows |
| ----------------- | ------ | ---: | -------------: | -----: | ------: | --------------------: | ---: |
| Individual        | Before |    1 |              3 |      5 |      20 |                     3 |   32 |
| Individual        | After  |   23 |              4 |      2 |       0 |                     3 |   32 |
| Enterprise Studio | Before |    1 |              3 |      4 |      23 |                     1 |   32 |
| Enterprise Studio | After  |   25 |              4 |      2 |       0 |                     1 |   32 |
| Archives Studio   | Before |    1 |              0 |      0 |      30 |                     1 |   32 |
| Archives Studio   | After  |   25 |              4 |      2 |       0 |                     1 |   32 |

The Partly rows left: page flattening (curved pages and four-corner perspective not built) and identifying the kind (from the file kind,
not from a model). Later-scope tools (15, 19, 24, 25, 31 to 36, 115, 127 to 130) keep their tool pages and are not counted.

## Features from the 161 list (28 Dec scope)

| What                                    | Individual (before > after)         | Enterprise Studio                   | Archives Studio              | Evidence                                                                                                                                                                                                                                                      |
| --------------------------------------- | ----------------------------------- | ----------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 14 Page cleaner (Partly)                | Partly > **Done**                   | Partly > **Done**                   | Missing > **Done**           | Code steps in the browser (`web/src/quality/restore.ts`), copy kept beside the original by `POST /api/restoration/files/:id/pages/:page/copies`; before: family AI lab result not kept, Studio BrowserCheck saved a new file, archives had only a drawn board |
| 16 Photo repair (Partly)                | Done except AI > **Done except AI** | Done except AI > **Done except AI** | Missing > **Done except AI** | Photo profile runs tone, denoise and sharpen steps; tears, scratches and stain patches say "Not connected" with the reason (warning in the report)                                                                                                            |
| 17 Photo colour (Partly)                | Done except AI > **Done except AI** | Done except AI > **Done except AI** | Missing > **Done except AI** | "Add colour" option: the report says colour needs the restoring engine; a browser copy can never be labelled "Restored with AI" (server refuses it)                                                                                                           |
| 20 Before & after (Full)                | Partly > **Done**                   | Partly > **Done**                   | Missing > **Done**           | Real original against the kept copy, with a sweep-in reveal and "See original"; Studio adds side by side and earlier results; before: sample postcard only                                                                                                    |
| 26 Faded ink revealer (Partly)          | Partly > **Done**                   | Missing > **Done**                  | Missing > **Done**           | Contrast step chosen when ink is faint, tried at three strengths; test "faint ink"                                                                                                                                                                            |
| 27 Stain and yellowing removal (Partly) | Partly > **Done**                   | Missing > **Done**                  | Missing > **Done**           | Per-channel "even out light"; test "yellowed register", ink kept 97%                                                                                                                                                                                          |
| 28 Page flattening (Partly)             | Missing > **Partly**                | Partly > **Partly**                 | Missing > **Partly**         | Turn upright, straighten and cut a dark scanner edge work; curved pages and four-corner perspective are not built                                                                                                                                             |
| 29 Shadow and glare removal (Partly)    | Missing > **Done**                  | Missing > **Done**                  | Missing > **Done**           | Shadows evened out; glare is only flagged ("what the light burnt out cannot be brought back"), as the specification asks                                                                                                                                      |
| 30 Fold and tear repair (Partly)        | Done except AI > **Done except AI** | Done except AI > **Done except AI** | Missing > **Done except AI** | Tears and folds are never filled; the report says so. Repair needs the AI engine                                                                                                                                                                              |
| 147 Original always kept (Full)         | Done > **Done**                     | Done > **Done**                     | Done > **Done**              | Copies go to `restored/{space}/{file}/{result}/`; the original file and its checksum are unchanged (server test); removing a file removes its copies                                                                                                          |

## Further features

| What                                                                                | Individual (before > after) | Enterprise Studio    | Archives Studio      | Evidence                                                                                                               |
| ----------------------------------------------------------------------------------- | --------------------------- | -------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Identify the kind (page, certificate, photo, film frame)                            | Missing > **Partly**        | Missing > **Partly** | Missing > **Partly** | From the file kind, and the Studio can change it; no model looks at the picture                                        |
| Turn upright, straighten, cut dark edge                                             | Missing > **Done**          | Missing > **Done**   | Missing > **Done**   | Tests: sideways page, 5 degree page, 3.5 degree tall page with a black edge, dark border                               |
| Auto-tune loop (2 passes, 8 measurements, 3 strengths, accept only +5 and ink safe) | Missing > **Done**          | Missing > **Done**   | Missing > **Done**   | `LIMITS` in `restore.ts`; Studio auto-tune log lists every try; test "loop limits"                                     |
| Restorer interface: `evaluate`, `restore`; stub by default; HTTP adapter            | Missing > **Done**          | Missing > **Done**   | Missing > **Done**   | `server/src/restorer.ts`, `ACTIGEN_RESTORER=stub                                                                       | http`; server test with a fake HTTP service |
| Engine down keeps the original and flags it                                         | Missing > **Done**          | Missing > **Done**   | Missing > **Done**   | Run returns "Not cleaned: ... The original is kept."; evaluate is 503; nothing stored (server test)                    |
| Module 1 pipeline's measuring and cleaning steps call the Restorer                  | Missing > **Done**          | Missing > **Done**   | Missing > **Done**   | `engineStep` in `server/src/pipeline.ts`; stub keeps "Not cleaned", a real engine stores the copy with source pipeline |
| Results stored beside the original, with history                                    | Missing > **Done**          | Missing > **Done**   | Missing > **Done**   | `restorations` table (migration appended last); every run is a new row                                                 |

## Who sees what

| What                                                                           | Individual (before > after)                       | Enterprise Studio                                 | Archives Studio                                   | Evidence                                                                                              |
| ------------------------------------------------------------------------------ | ------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Simple view: the picture, a label, "See original"                              | Partly > **Done**                                 | Missing > **Done**                                | Missing > **Done**                                | Family owner and every Viewer/reader get `view=simple` only: no score, step or model words (web test) |
| Studio view: measures, problems, steps, attempts, engine, time, warnings       | Not for this audience > **Not for this audience** | Partly > **Done**                                 | Missing > **Done**                                | Admin, Operator, Checker in enterprise and archives (server test per role)                            |
| A family asking for the Studio view is refused                                 | Missing > **Done**                                | Not for this audience > **Not for this audience** | Not for this audience > **Not for this audience** | `view=studio` gives 403 for a family account and for any Viewer                                       |
| Accept or reject a copy; reject shows the original again and keeps the history | Not for this audience > **Not for this audience** | Missing > **Done**                                | Missing > **Done**                                | Checker may review, Operator may not; rejected copy is 404 for readers, visible to staff              |
| Checker and Viewer cannot run the clean-up                                     | Not for this audience > **Not for this audience** | Missing > **Done**                                | Missing > **Done**                                | Feature 14 run guard on the server; Run is hidden or disabled on screen                               |

## Scenarios

| What                                                                 | Individual (before > after)  | Enterprise Studio            | Archives Studio              | Evidence                        |
| -------------------------------------------------------------------- | ---------------------------- | ---------------------------- | ---------------------------- | ------------------------------- |
| Straight, clean page: skipped, "Good already"                        | Missing > **Done**           | Missing > **Done**           | Missing > **Done**           | web test                        |
| Tilted page: straightened to within 0.5 degrees                      | Missing > **Done**           | Missing > **Done**           | Missing > **Done**           | web test                        |
| Sideways scan: turned upright                                        | Missing > **Done**           | Missing > **Done**           | Missing > **Done**           | web test                        |
| Yellowed register: evened out, ink kept                              | Missing > **Done**           | Missing > **Done**           | Missing > **Done**           | web test                        |
| Tear on a page: never filled, only noted                             | Missing > **Done**           | Missing > **Done**           | Missing > **Done**           | web test, warning in the report |
| Very small or blurred picture: "scan it again", never enlarged       | Missing > **Done**           | Missing > **Done**           | Missing > **Done**           | web test                        |
| Black-and-white photo with colour asked: stays grey, "Not connected" | Missing > **Done except AI** | Missing > **Done except AI** | Missing > **Done except AI** | web test                        |
| Glare on a phone shot: flagged, not painted over                     | Missing > **Done**           | Missing > **Done**           | Missing > **Done**           | web test                        |
| Restoring engine down: original kept and flagged                     | Missing > **Done**           | Missing > **Done**           | Missing > **Done**           | server test                     |
| A browser copy that claims AI or sends no picture is refused         | Missing > **Done**           | Missing > **Done**           | Missing > **Done**           | server test (400 / 415)         |

## Not done here, on purpose

- The restoring engine itself (AI photo repair, tears, colour, upscale): only the HTTP adapter and the stub exist. With `ACTIGEN_RESTORER=http`
  a real service is called; nothing is faked without it.
- Curved-page flattening and four-corner perspective; upside-down pages (only sideways is found).
- Restored copies are not counted against the storage quota yet.
- Measures sent by the browser are stored as the browser said them, marked "Own code in your browser"; the server checks the picture type and
  the label, not the numbers.

Screens: `evidence/screens/module3/` (01 to 03 Studio Admin, 04 and 05 family before and after, 06 enterprise Viewer, 07 archives Admin).

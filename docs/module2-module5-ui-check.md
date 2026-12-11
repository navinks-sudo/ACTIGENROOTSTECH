# Modules 2 and 5: does the React UI do what the specifications ask, per audience?

Specifications: `ACTIGEN_Module2_Family_Tree.pdf` (15 pages, same as the one behind `docs/module2-check.md`) and
`ACTIGEN_Module5_Image_Albums.pdf` (16 pages). Code: branch `build/arch` at `8f7d48f`. Read only; no app code changed for this check.

Audiences:

- **Individual**: a family account, the simple app (`web/src/app.tsx` `Routes`, `web/src/features/*`). `/app/tools/N` opens `tools/ToolPage.tsx`.
- **Enterprise**: account type `enterprise`. Every `/studio/*` address in `features/studio/routes.ts` opens in `StudioApp` (`app.tsx:274`).
  `/app/*` addresses still open in the simple frame; there `/app/tools/N` and `/app/files/:id` show the canvas drawing (`FeatureBoard`,
  `FileBoardPage`, `pages/board.tsx:24,80`), not a working page.
- **Archives**: account type `archives`. **It never reaches `StudioApp`**: `app.tsx:274` sends only `enterprise` there. Archives get the simple
  frame with their own pages (`/studio/collections`, `/studio/reading-room`, `/studio/team`, admin pages; `app.tsx:121-150`). Any other
  `/studio/*` address (people, merge, evidence, proof, research, files/:id/read, tools/:n) is **Not found** for them. Their menu
  (`server/src/nav.ts:122-140`) lists areas (`/app/area/tree`, `/app/area/photos` ...), whose cards open `/app/tools/N`, which for them is the
  static canvas drawing. `/app/tree`, `/app/tree/add` and `/app/faces` do work for them, but only by typing the address.

Roles: the same six base roles in every account type (`seed/rbac_matrix.json`, role names per account type only); `server/src/authz.ts` decides
per feature and per action. Every server endpoint named below is guarded (`guard: { feature, action }`) and audited where it changes data.

Status words: **Done**; **Done except AI** (the screen and data path work; the engine part says "Not connected"); **Partly**; **Missing**;
**N/A** (not for this audience per the specification). A screen that only draws the canvas board, or shows only labelled samples, is **Partly**.

## Summary

| Module, audience     | Done | Done except AI | Partly | Missing | N/A | Rows |
| -------------------- | ---: | -------------: | -----: | ------: | --: | ---: |
| Module 2, Individual |   23 |             13 |      1 |       0 |   2 |   39 |
| Module 2, Enterprise |   23 |             11 |      4 |       0 |   1 |   39 |
| Module 2, Archives   |   10 |              1 |     25 |       2 |   1 |   39 |
| Module 5, Individual |   13 |             41 |     10 |       2 |   1 |   67 |
| Module 5, Enterprise |   13 |             41 |     10 |       2 |   1 |   67 |
| Module 5, Archives   |   10 |              2 |     46 |       8 |   1 |   67 |

Rows: Module 2 = 22 features + 5 further features + 2 view rules + 10 scenarios. Module 5 = 41 features + 6 further features + 2 view rules +
9 scenarios + 8 face-gate rules + 1 state machine.

The tables below this section are the state **before** the build. The next section gives the state after it.

## After the build (same rows, same status words)

| Module, audience     | Done (before -> after) | Done except AI |  Partly | Missing | N/A | Rows |
| -------------------- | ---------------------: | -------------: | ------: | ------: | --: | ---: |
| Module 2, Individual |               23 -> 23 |       13 -> 13 |  1 -> 1 |  0 -> 0 |   2 |   39 |
| Module 2, Enterprise |               23 -> 25 |       11 -> 11 |  4 -> 2 |  0 -> 0 |   1 |   39 |
| Module 2, Archives   |               10 -> 25 |        1 -> 11 | 25 -> 2 |  2 -> 0 |   1 |   39 |
| Module 5, Individual |               13 -> 19 |       41 -> 44 | 10 -> 3 |  2 -> 0 |   1 |   67 |
| Module 5, Enterprise |               13 -> 18 |       41 -> 45 | 10 -> 3 |  2 -> 0 |   1 |   67 |
| Module 5, Archives   |               10 -> 18 |        2 -> 45 | 46 -> 3 |  8 -> 0 |   1 |   67 |

What was built (server routes guarded and audited; one migration appended at the end of `server/src/schema.ts`):

- **Archives reach the Studio** (`web/src/app.tsx`): every `/studio/*` Studio page opens in `StudioApp` for archives as for organisations
  (their own collection and reading-room pages stay); for both, `/app/people/:id` goes to the Studio evidence page, `/app/files/:id` to the
  Studio reading page and `/app/tools/N` to `/studio/tools/N` (no more canvas drawings). Archive menu gains "People and faces"
  (`server/src/nav.ts`). So archives now match the Enterprise column row for row.
- **Album page splitter** (12; scenario 1): `/app/albums/split` (contact sheet of photos), `/app/albums/:id` and `/studio/files/:id/album`
  (`web/src/features/photos/AlbumSplitter.tsx`). Draw, move, resize rectangles by pointer or keyboard; live print previews; overlap warning;
  each rectangle becomes its own photo file (inherits "living" and collection; the page is never changed); take back; Studio shows pixel
  boxes, who and when. Finding the photos by itself says Not connected. `GET/POST /api/files/:id/album`, `DELETE /api/album-photos/:id`.
- **Profile cut-out** (120): "Use as their picture" on a named face box; shown on the person page; cleared on withdrawal or deletion.
  `PUT /api/people/:id/picture`.
- **Face data deletion** (136, gate): "Delete face data" on `/app/faces` and `/studio/people` removes every box of the person, the picture and
  the permission at once (`DELETE /api/people/:id/face-data`, Admin only).
- **Faces switch per space** (scenario 3): `GET/PUT /api/space/faces`; when off no box is shown or can be added (`faces_off`).
- **Photo caption and tags**: "About this photo" panel on the photo page and the Studio reading page (`GET/PUT /api/files/:id/photo`);
  describing by itself says Not connected.
- **"This is a document, not a photo"** (scenario 9): `POST /api/files/:id/kind`, refused while faces or album links exist.
- **Studio face details**: tag history kept after removal (`GET /api/files/:id/faces/history`), "drawn by hand, no score" per box; tree and
  "At a glance" link on the Studio People page (Module 2: 81, 109).

Still open (the Partly rows left):

- Module 2: 99 Life timeline has no Studio screen (works at `/app/history`); 100 Records on a map shows places in date order, no map.
- Module 5: restore step through Module 3 (the Restorer work is on a sibling branch); consent wording version and "given by" per space;
  the image job state machine has only `needs_review` and `done` for an album page (no queued, improving, detecting, describing steps).

Checks: `npm run typecheck`, `lint`, `format:check`, `npm test` (461 pass, 0 fail; new `server/test/photos.test.ts`, `web/test/photos.test.ts`),
`npm run build`. Screens: `evidence/screens/module2-5/` (made with `e2e/module25.ts` on a local server with the sample data; the Walsh sample
family has no photos, so the Individual album page shows its empty state).

`docs/module2-check.md` is still right for the Individual view and for the Enterprise Studio pages it names. What it did not say: the
Enterprise Studio has no link to the tree diagram or "At a glance" (they live at `/app/tree`, outside the Studio, and opening a person there
lands on the canvas drawing of S4-22, because `personRoute` is Individual-only, `app.tsx:96`), and Archives reach none of the Studio pages.

## Module 2: Family tree

### Features (161 list)

| No. | Feature (28 Dec)            | Individual                                                                                                                                      | Enterprise Studio                                                                                                              | Archives                                                                                                                        |
| --- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| 80  | Family links (Full)         | **Done**: `/app/people/:id/relatives`, `person/RelativesTab.tsx:30` "Shown by file, page N"; `POST /api/links`                                  | **Done**: `/studio/people/:id/evidence`, `studio/research/EvidencePage.tsx`                                                    | **Partly**: `/app/people/:id` is the S4-22 drawing (`app.tsx:96`, `boardRoutes.ts:23`); the record behind a link is never shown |
| 83  | Tree from records (Full)    | **Done**: `/app/tree/add`, `family/Intake.tsx:42`; `POST /api/family/jobs` guarded 83 + `may()` correct (`server/src/routes/family.ts:335,154`) | **Done**: `/studio/people/add`, `studio/people/IntakePage.tsx:14` (`Intake studio`)                                            | **Partly**: `/app/tree/add` works but only by address; menu card opens the `/app/tools/83` drawing; Studio view Not found       |
| 76  | Person pages (Partly)       | **Done**: `person/PersonPage.tsx`, `GET /api/people/:id`                                                                                        | **Done**: `/studio/people`, evidence, proof (`studio/people/PeoplePage.tsx`)                                                   | **Partly**: drawing only (S4-22)                                                                                                |
| 78  | Name spellings (Partly)     | **Done**: Facts tab, `POST /api/people/:id/spellings`, `shared/names.ts`                                                                        | **Done**: merge reasons "sounds the same", `/studio/people/merge`                                                              | **Partly**: no person page to add spellings, merge page Not found                                                               |
| 81  | Family tree (Partly)        | **Done**: `/app/tree`, `people/FamilyTree.tsx`, `GET /api/tree`                                                                                 | **Partly**: works at `/app/tree` but not in the Studio menu (`studio/shell/StudioShell.tsx:39-84`); a person opens the drawing | **Partly**: works at `/app/tree` by address only; menu goes to `/app/area/tree` cards -> drawing                                |
| 82  | Voice to tree (Partly)      | **Done except AI**: "Say it" `Intake.tsx:23`, `POST /api/family/jobs/:id/transcript` (guard 82 correct)                                         | **Done except AI**: same, Studio intake                                                                                        | **Partly**: by address only                                                                                                     |
| 85  | Duplicate finder (Partly)   | **Done**: intake asks "Is this someone already in your tree?" (`family.ts` matchesFor)                                                          | **Done**: `/studio/people/merge`, `GET /api/people-duplicates`                                                                 | **Partly**: merge Not found; intake only by address                                                                             |
| 109 | Family at a glance (Partly) | **Done**: `/app/tree` tab, `family/Glance.tsx:9`, `GET /api/family/glance` (guard 109)                                                          | **Partly**: only at `/app/tree` outside the Studio; `/studio/tools/109` shows samples                                          | **Partly**: by address only                                                                                                     |
| 135 | Hide living people (Partly) | **Done**: `server/src/privacy.ts` applied by every people/tree endpoint                                                                         | **Done**                                                                                                                       | **Done** (server side)                                                                                                          |
| 137 | Family tree file (Partly)   | **Done**: `/app/tools/137`, `/app/connect`; `GET/POST /api/tree/gedcom`                                                                         | **Done**: Studio intake "Tree file (GEDCOM)"                                                                                   | **Partly**: `/app/tools/137` is the drawing; no reachable export button                                                         |
| 70  | Place time machine (Later)  | **Done except AI**: `/app/tools/70`, Places board S4-28                                                                                         | **Done except AI**: `/studio/tools/70`                                                                                         | **Partly**: drawing                                                                                                             |
| 79  | Smart hints (Later)         | **Done except AI**: S4-55 `toolboards/extras.tsx:123`                                                                                           | **Done except AI**: `/studio/tools/79`                                                                                         | **Partly**: drawing                                                                                                             |
| 87  | Census to tree (Later)      | **Done except AI**                                                                                                                              | **Done except AI**                                                                                                             | **Partly**: drawing                                                                                                             |
| 88  | Conflict board (Later)      | **Done except AI**: `/app/research`, S4-29                                                                                                      | **Done**: `/studio/people/:id/evidence`                                                                                        | **Partly**: drawing                                                                                                             |
| 89  | Proof report (Later)        | **Done except AI**: `/app/research`                                                                                                             | **Done**: `/studio/people/:id/proof`                                                                                           | **Partly**: drawing                                                                                                             |
| 90  | DNA bridge (Later)          | **Done except AI**: `/app/profiles` `profiles/DnaTab.tsx:66`                                                                                    | **Done except AI**: `/studio/tools/90` (Admin Limited only)                                                                    | **Partly**: drawing                                                                                                             |
| 99  | Life timeline (Later)       | **Done**: `person/LifeTrack.tsx:26`, `/app/history`                                                                                             | **Partly**: no Studio screen; `/app/history` by address                                                                        | **Partly**: by address; menu goes to drawings                                                                                   |
| 100 | Records on a map (Later)    | **Partly**: `person/PlacesMap.tsx:14` places in date order, no map                                                                              | **Partly**: `/studio/tools/100` sample map                                                                                     | **Partly**: drawing                                                                                                             |
| 103 | Next questions (Later)      | **Done except AI**                                                                                                                              | **Done except AI**                                                                                                             | **Partly**: drawing                                                                                                             |
| 104 | Timeline gap finder (Later) | **Done except AI**: `/app/research`                                                                                                             | **Done**: `/studio/research/:id` Gaps tab                                                                                      | **Partly**: drawing                                                                                                             |
| 105 | Brick-wall breaker (Later)  | **Done except AI**                                                                                                                              | **Done except AI**                                                                                                             | **Partly**: drawing                                                                                                             |
| 114 | Talk with Grandpa (Later)   | **Done except AI**                                                                                                                              | **Done except AI**                                                                                                             | **Partly**: drawing                                                                                                             |

### Further features

| Feature (28 Dec)                       | Individual                                                                                                      | Enterprise Studio                                                       | Archives                             |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------ |
| Entry from Module 1 output JSON (Full) | **Done**: "From a reading result", `shared/contract/family.ts` RecordIn; file must be visible (`family.ts:345`) | **Done**                                                                | **Partly**: by address only          |
| Speak and build a tree (Partly)        | **Done except AI**: typed words; recording Not connected                                                        | **Done except AI**                                                      | **Partly**: by address only          |
| Typed entry and CSV (Full)             | **Done**: `family/model.ts` parseList                                                                           | **Done**                                                                | **Partly**: by address only          |
| User confirms every suggestion (Full)  | **Done**: `POST /api/family/jobs/:id/confirm`, single winner (`family.ts:394`)                                  | **Done**                                                                | **Partly**: by address only          |
| Setup-by-chat proposal (Partly)        | **N/A** (project settings are a Studio thing)                                                                   | **Done except AI**: Not connected panel, `studio/people/IntakePage.tsx` | **Missing**: Studio intake Not found |

### Who sees what

| View                                                                                                      | Individual                        | Enterprise Studio                                                                  | Archives                                         |
| --------------------------------------------------------------------------------------------------------- | --------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------ |
| Families (simple): "Here is what I understood", accept/edit cards, then the tree                          | **Done**: `Intake studio={false}` | **N/A**                                                                            | **N/A**                                          |
| Studio: evidence per fact and link, scores with reasons, conflicts, Accept all, GEDCOM, model and version | **N/A**                           | **Done**: `Intake.tsx:466` "Made by ... version", `:533` scores, `:651` Accept all | **Missing**: archives only get the simple intake |

### Scenarios

All run on the same server code, so the behaviour is the same in every audience; Archives reach it only through `/app/tree/add` by address.

| Scenario                                                          | Individual                           | Enterprise     | Archives       |
| ----------------------------------------------------------------- | ------------------------------------ | -------------- | -------------- |
| Baptism record JSON gives child, two parents, two links, evidence | Done                                 | Done           | Done           |
| "My mother was Ann Devlin"                                        | Done except AI (typed, not recorded) | Done except AI | Done except AI |
| Misheard name fixed before saving                                 | Done                                 | Done           | Done           |
| "He might have been her brother" not added as fact                | Done                                 | Done           | Done           |
| Two people with the same name: asks which                         | Done                                 | Done           | Done           |
| Same person twice: suggestion only                                | Done                                 | Done           | Done           |
| Two dates disagree: both kept                                     | Done                                 | Done           | Done           |
| Link not stated: not created                                      | Done                                 | Done           | Done           |
| Living person hidden from shared views                            | Done                                 | Done           | Done           |
| Speech model off: typing and record entry still work              | Done                                 | Done           | Done           |

Evidence for the scenarios: `server/test/family.test.ts`, `web/test/family.test.ts` (unchanged since `docs/module2-check.md`).

## Module 5: Image and photo albums

What exists for this module: manual face boxes and names (`server/src/routes/faces.ts`, `GET/POST /api/files/:id/faces`, `DELETE /api/faces/:id`,
guard feature 77 view/correct, audited `face.named`/`face.removed`, a new name needs the Admin's consent record, `faces.ts:58-90`), drawn by
`record/FaceBoxes.tsx` on the Individual photo page (`record/RecordPage.tsx:220`) and the Studio reading page
(`studio/reading/ReadingPage.tsx:197`); per-person face permission `PUT /api/people/:id/face` (guard 136 admin, `people.ts:346`) on `/app/faces`
(`toolboards/extras.tsx:20`) and `/studio/people` (`studio/people/PeoplePage.tsx:29`). There is no image job pipeline, no album splitting, no
crop store, no face vectors (correct while the gate is closed), no photo tags, no per-space "faces allowed" switch.

### Features (161 list), 28 Dec Full or Partly

| No. | Feature (28 Dec)                                 | Individual                                                                                                                                                                                                                                                                                       | Enterprise Studio                                               | Archives                                                                                           |
| --- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 12  | Album page splitter (Partly: simple rectangles)  | **Partly**: `/app/albums/split` (S4-39, `toolboards/boards.ts:26`) lists tools and photos; `/app/tools/12` is the generic task (engine Not connected). Missing: drawing/adjusting rectangles on an album page and saving each as its own photo; the "no clear photos -> you draw the boxes" path | **Partly**: `/studio/tools/12` sample only; no split adjustment | **Partly**: drawing only                                                                           |
| 77  | Face finder (Partly: finding only)               | **Done except AI**: boxes by hand on `/app/files/:id` (`FaceBoxes.tsx:124` "Finding faces by itself" Not connected)                                                                                                                                                                              | **Done except AI**: `/studio/files/:id/read`                    | **Missing**: `/app/files/:id` is the S4-04 drawing (`board.tsx:80`), Studio reading page Not found |
| 120 | Profile cut-out (Partly: crop from the face box) | **Partly**: `record/PhotoWords.tsx:23` says the cut-out is Not connected, but the spec needs no engine: crop the named face box and keep it as the person's picture. Missing: the crop, its store, its use on the person page                                                                    | **Partly**: `/studio/tools/120` sample                          | **Partly**: drawing                                                                                |
| 136 | Face permission (Partly: consent switches)       | **Done**: `/app/faces` switch per person, Admin only, audited                                                                                                                                                                                                                                    | **Done**: `/studio/people` "Allow face grouping"                | **Partly**: `/app/faces` works by address only; menu card opens the drawing                        |

### Features (161 list), Later

Individual: `/app/tools/N` (`tools/ToolPage.tsx`) is the generic task page with real jobs and results (`GET/POST /api/features/:n/jobs`,
guarded per feature), the engine part Not connected. Enterprise: `/studio/tools/N` (`studio/feature/StudioFeaturePage.tsx`) with real role cells
and settings and labelled samples. Archives: `/app/tools/N` is the canvas drawing (`FeatureBoard`), which calls no job or result endpoint.

| No. | Feature                        | Also shown on (Individual)                           | Individual     | Enterprise     | Archives                                                                                     |
| --- | ------------------------------ | ---------------------------------------------------- | -------------- | -------------- | -------------------------------------------------------------------------------------------- |
| 13  | Front and back pairing         | `/app/albums/split`                                  | Done except AI | Done except AI | Partly                                                                                       |
| 45  | Signs in films                 | -                                                    | Done except AI | Done except AI | Partly                                                                                       |
| 51  | Edit photos by voice           | `/app/voice-edit` (S4-48)                            | Done except AI | Done except AI | Partly                                                                                       |
| 60  | Film timeline                  | `/app/films/:id/understand` (S4-53)                  | Done except AI | Done except AI | Partly                                                                                       |
| 61  | Scene descriptions             | S4-53                                                | Done except AI | Done except AI | Partly                                                                                       |
| 62  | Things in films                | S4-53                                                | Done except AI | Done except AI | Partly                                                                                       |
| 63  | Place clues                    | `/app/places` (S4-28)                                | Done except AI | Done except AI | Partly                                                                                       |
| 64  | Film dating                    | -                                                    | Done except AI | Done except AI | Partly                                                                                       |
| 71  | Photo dating with reasons      | `/app/photos/:id/clues` (S4-52), `/app/profiles`     | Done except AI | Done except AI | Partly                                                                                       |
| 72  | Studio and photographer finder | S4-52                                                | Done except AI | Done except AI | Partly                                                                                       |
| 73  | Photo format identifier        | S4-52, `/app/profiles`                               | Done except AI | Done except AI | Partly                                                                                       |
| 74  | Objects as clues               | S4-52                                                | Done except AI | Done except AI | Partly                                                                                       |
| 75  | Uniforms and insignia          | S4-52                                                | Done except AI | Done except AI | Partly                                                                                       |
| 91  | Family resemblance hint (gate) | `/app/faces` (S4-54)                                 | Done except AI | Done except AI | Partly                                                                                       |
| 92  | Who's missing                  | -                                                    | Done except AI | Done except AI | Partly                                                                                       |
| 93  | Photo to record link           | `/app/photos/:id/links` (S4-56)                      | Done except AI | Done except AI | Partly                                                                                       |
| 95  | Same-day grouping              | -                                                    | Done except AI | Done except AI | Partly                                                                                       |
| 98  | Search by face (gate)          | -                                                    | Done except AI | Done except AI | Partly                                                                                       |
| 102 | Ask this film                  | -                                                    | Done except AI | Done except AI | Partly                                                                                       |
| 107 | Story reel                     | `/app/stories`                                       | Done except AI | Done except AI | Partly                                                                                       |
| 111 | Living portrait                | `/app/photos/:id/animate` (S4-57), `/app/memory-fun` | Done except AI | Done except AI | Partly                                                                                       |
| 112 | In their own voice             | S4-57                                                | Done except AI | Done except AI | Partly                                                                                       |
| 113 | Reads their letter             | S4-57                                                | Done except AI | Done except AI | Partly                                                                                       |
| 116 | Highlights                     | `/app/stories`                                       | Done except AI | Done except AI | Partly                                                                                       |
| 118 | Letter film                    | `/app/stories`                                       | Done except AI | Done except AI | Partly                                                                                       |
| 119 | Then and now                   | `/app/stories`                                       | Done except AI | Done except AI | Partly                                                                                       |
| 121 | Memory Fun: talk               | `/app/memory-fun`                                    | Done except AI | Done except AI | Partly                                                                                       |
| 122 | Memory Fun: sing               | `/app/memory-fun`                                    | Done except AI | Done except AI | Partly                                                                                       |
| 123 | Memory Fun: dance              | `/app/memory-fun`                                    | Done except AI | Done except AI | Partly                                                                                       |
| 124 | Memory Fun: any action         | `/app/memory-fun`                                    | Done except AI | Done except AI | Partly                                                                                       |
| 125 | Memory Fun: group              | `/app/memory-fun`                                    | Done except AI | Done except AI | Partly                                                                                       |
| 126 | Animated greeting card         | `/app/memory-fun`, S4-57                             | Done except AI | Done except AI | Partly                                                                                       |
| 131 | Family face timeline (gate)    | `/app/time-lens`, S4-59                              | Done except AI | Done except AI | Partly                                                                                       |
| 132 | Whose features? (gate)         | `/app/time-lens`, S4-59                              | Done except AI | Done except AI | Partly                                                                                       |
| 140 | Privacy blur                   | `/app/export` (S4-61)                                | Done except AI | Done except AI | Partly                                                                                       |
| 149 | AI-fake detector               | `/app/settings/safety` (S4-60)                       | Done except AI | Done except AI | Partly                                                                                       |
| 159 | Catalogue record               | -                                                    | Done except AI | Done except AI | Done except AI: `/studio/collections/:id` wall of records (`archives/CollectionPage.tsx:46`) |

### Further features

| Feature (28 Dec)                          | Individual                                                                                                                  | Enterprise Studio                                                                                    | Archives           |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------ |
| Album page splitting (Partly)             | **Partly**: as feature 12                                                                                                   | **Partly**                                                                                           | **Partly**         |
| Restore through Module 3 (Partly)         | **Partly**: S4-42 repair board lists the tools; no Restorer interface on this branch (being built by the Module 3 work)     | **Partly**: `/studio/files/:id/restoration` (Module 3)                                               | **Partly**         |
| Face detection (Full)                     | **Done except AI**: boxes drawn by a person; finding says Not connected                                                     | **Done except AI**                                                                                   | **Missing**        |
| Face tagging by a person (Full)           | **Done**: `FaceBoxes.tsx:178` "Who is it?", `POST /api/files/:id/faces`                                                     | **Done**: Studio reading page                                                                        | **Missing**        |
| Face vectors + scheduled matching (Later) | **Done except AI**: gate closed, nothing computed or stored (as required)                                                   | **Done except AI**                                                                                   | **Done except AI** |
| Photo description and tags (Partly)       | **Partly**: a free note per file (`PATCH /api/files/:id`, `pages/library.tsx:345`); no tags on photos, no description panel | **Partly**: project Tags tab is Module 1 page tags (`studio/projects/TagsPanel.tsx`), not photo tags | **Partly**         |

### Who sees what

| View                                                                                                                    | Individual                                                                                                                                     | Enterprise Studio                                                                                                                                                                                    | Archives    |
| ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| Simple: photos from the album, captions, face outlines, "Who is this?", "Is this also them?" only if switched on        | **Partly**: outlines and "Who is it?" work; no album-to-photos view; no caption field on the photo page; "Is this also them?" correctly absent | **N/A**                                                                                                                                                                                              | **N/A**     |
| Studio: boxes with scores, split adjustment, tag history, match score with both crops, consent state, model and version | **N/A**                                                                                                                                        | **Partly**: boxes and "named by" on `/studio/files/:id/read`, consent on `/studio/people`; no split adjustment, no tag history (removed tags vanish), no consent on the photo, no model/version line | **Missing** |

### Scenarios

| Scenario                                            | Individual                                                                               | Enterprise     | Archives |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------- | -------------- | -------- |
| Album page with four photos: four crops, adjustable | Missing                                                                                  | Missing        | Missing  |
| Group photo: one box per found face                 | Done except AI (boxes by hand)                                                           | Done except AI | Missing  |
| Faces not allowed: no boxes, no vectors             | Partly: per person and per role only; no "faces allowed" switch for a space or an upload | Partly         | Partly   |
| User tags a face: stored as that user's statement   | Done: `face_tags.by`, audit `face.named`                                                 | Done           | Missing  |
| Gate closed: no vector, no suggestion               | Done                                                                                     | Done           | Done     |
| Consent withdrawn: vectors and suggestions deleted  | Done (none exist)                                                                        | Done           | Done     |
| Same face in another organisation: never compared   | Done                                                                                     | Done           | Done     |
| Famous face: no name by the system                  | Done                                                                                     | Done           | Done     |
| Document sent by mistake: tagged as document        | Partly: kind comes from the file type only; no "this is a document" action               | Partly         | Partly   |

### Face gate rules

| Rule                                                                        | Individual                                                                          | Enterprise | Archives |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ---------- | -------- |
| Closed by default (no vector computed or stored)                            | Done                                                                                | Done       | Done     |
| Opens only after legal review, owner approval, tests                        | Done (no switch exists)                                                             | Done       | Done     |
| Opt-in per space with consent wording version; per-person consent           | Partly: per-person switch only; no wording version, living flag or "given by" shown | Partly     | Partly   |
| Walls: one space of one organisation                                        | Done                                                                                | Done       | Done     |
| Storage: restricted, encrypted                                              | Done (nothing stored)                                                               | Done       | Done     |
| Human decides; "No" remembered                                              | Done (by hand only)                                                                 | Done       | Done     |
| Deletion on request or withdrawal: suggestions, cut-outs, face data at once | Partly: no "delete this person's face data" action; boxes removed one by one        | Partly     | Partly   |
| Voices: not in this phase                                                   | Done                                                                                | Done       | Done     |

### State machine

| Item                                                                               | Individual                                       | Enterprise | Archives |
| ---------------------------------------------------------------------------------- | ------------------------------------------------ | ---------- | -------- |
| queued, splitting, improving, detecting, describing, needs_review, done (+ failed) | Missing: no image job; generic feature jobs only | Missing    | Missing  |

## What to build next (28 Dec Full and Partly scope), ranked

1. **Archives reach the Studio pages** (blocks Full items for a whole audience: face tagging, Module 2 Studio intake, family links, merge,
   evidence). Send `archives` accounts' `/studio/*` addresses to `StudioApp` (keeping their own collection pages), and add Tree and People
   links to the archive menu.
2. **Album page splitter** (12, further "Album page splitting", scenario 1, state machine): an album job on a photo; a person draws or adjusts
   rectangles; each becomes its own photo file (original untouched); automatic finding of rectangles says Not connected. Simple view and Studio
   split adjustment.
3. **Profile cut-out from a face box** (120): crop a named box into the person's picture; shown on the person page; deleted with face data.
4. **Face data deletion and consent details** (136, gate deletion): one action that removes a person's boxes and cut-outs; record consent
   wording version and who gave it.
5. **"Faces allowed" switch per space** (scenario 3): when off, no boxes can be drawn or shown.
6. **Photo caption and tags** (further feature): caption and tags per photo, typed by a person; description by engine Not connected.
7. **Studio face view details**: tag history (kept after removal), consent state on the photo, "Made by: drawn by hand" line; tree and
   "At a glance" links in the Studio menu (Module 2 81/109).
8. **"This is a document" action** for a photo (scenario 9).
9. **Restore step through Module 3**: wire the album "improve" step to the Restorer interface once the Module 3 work lands.

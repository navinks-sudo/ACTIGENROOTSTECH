# ACTIGEN full build: status

**Date:** 11 December 2026.
**Branch:** `build/arch`, pushed to `github.com/navinks-sudo/ACTIGENROOTSTECH` (main) at `f6e1739`.
**Running locally:** http://localhost:8096.

This file is the single summary of what is built, how it was checked, and what is left. The details are in the linked documents.

---

## 1. In one paragraph

ACTIGEN is one React web app with three kinds of account:

- **Individuals**: families.
- **Enterprise**: organisations working in the Studio.
- **Archives**: collections and a reading room.

Every screen in every menu is a working React screen; none is a drawn design board. All 161 features have a working page with the same step-by-step tool layout. 31 features work fully end to end. The other 130 work except the step an AI engine would do. That step says **Not connected**, and offers "Type the result yourself", because no AI engine is connected (the owner's choice for now). Nothing is faked.

---

## 2. How to run it

| What                                          | Command                                                                                  |
| --------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Install                                       | `npm install`                                                                            |
| First-time local set-up                       | `npm run setup:local`                                                                    |
| Sample data                                   | `npm run seed:sample`                                                                    |
| Fill sex and tidy titles in older sample data | `npm run seed:backfill` (sample spaces only)                                             |
| Start                                         | `npm start`, then open http://localhost:8096                                             |
| Checks                                        | `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build` |
| All browser tests                             | `npm run e2e` (about 75 minutes)                                                         |
| Feature ledger                                | `npm run ledger`                                                                         |

Secrets and the sample password live in `.local/env`, which is never committed and never printed.

### Sample logins

| Account                    | Person                                   | Role          |
| -------------------------- | ---------------------------------------- | ------------- |
| Individuals (Walsh family) | `maeve.walsh@walsh.example.test`         | Owner / Admin |
| Individuals (Walsh family) | `nora.walsh@walsh.example.test`          | Viewer        |
| Enterprise (Harbour Lane)  | `helen.ashford@harbourlane.example.test` | Admin         |
| Enterprise (Harbour Lane)  | `marcus.bell@harbourlane.example.test`   | Operator      |
| Archives (Larkfield)       | `ruth.calder@larkfield.example.test`     | Admin         |

The password for all of them is `SEED_PASSWORD` in `.local/env`.

---

## 3. What is built

### 3.1 For every account

- **Ask** works like ChatGPT:
  - Chats are kept with search, rename, pin, and delete with Undo.
  - Answers stream in, with citation chips to the source files.
  - You can edit a question or ask again, and switch between versions with ‹ 1/2 ›.
  - Copy, rate, and Stop are on every answer.
  - Files can be attached from the library or uploaded.
  - Export.
- **Voice in Ask:**
  - Dictation with the mic button.
  - **Talk with voice**: a hands-free call screen that listens, answers out loud, and listens again.
  - Read aloud on every answer.
  - It uses the most natural voice the browser has (Edge Natural, or the Google voices), with a voice picker.
- **Share links:** an Ask answer can be shared as a read-only link. The link expires, can be stopped in the Share centre, and never opens private files.
- **Family tree**, in the style of FamilySearch and Ancestry:
  - Views: Pedigree, Portrait, Family, Descendants, Fan and List.
  - Move and zoom; choose a home person.
  - Add relatives from a card.
  - PDF, PNG and print exports with real portrait photos; living people show as Private.
- **Look and feel:**
  - Shared design tokens, light and dark, 44 px touch targets.
  - Desktop, tablet and phone layouts.
  - Motion follows the motion spec: button feedback, toasts with Undo, page transitions, and a celebration on first sign-in.
  - Reduced motion is respected.
  - Stale-build auto reload, so an old tab after a release reloads instead of showing an error.

### 3.2 Individuals (families)

- **Menu:** Home, Documents, Photos & albums, Videos, Audio, Family tree, Timelines, Research desk, Profiles, Story studio, Memory Fun, Time Lens, Ask & search, Sharing, Phone capture, Credits & plan, Settings & privacy, All features, and **Tools**.
- **Every tool page** uses the step-by-step layout:
  - Choose → Settings → Run → Check → Done.
  - The file is already picked when you come from it.
  - The result is shown back on the file.
- **Every file view** (document, photo, recording or film) has:
  - a **Tools** button listing the tools for that kind of file, grouped, with search;
  - a **Found by tools** panel with the results.
- **Family features** (Memory Fun, story films, talking portraits and the like) are on for families.

### 3.3 Enterprise Studio

- **One Studio layout** for every page; signing in opens Projects.
- **Menu:** Projects, Add files, Files, Tools, Recordings, Review queue, Reports, People and faces, Research, Workflows, Connections, Admin.
- **Projects:** figures, batches and a project table. Each project has tabs: Overview, Settings, Tags, Reading engines, Members and Exports.
- **Project settings, two ways:**
  - **Describe it**: a chat that fills in the form from plain words, using simple rules rather than AI.
  - **Fill in by hand**: the form.
  - Both edit the same draft. Nothing is saved until you press Save.
- **Files page:** thumbnails, search, and filters by kind and by project. Every file has a **Tools** button and a "Found by tools" panel.
- **Workflows** really run. When files arrive, the project's saved workflow moves them through its steps:
  - Upload.
  - Restoration, Reading, Tags and Faces: these say Not connected without an engine.
  - **Review** waits for a person; send back stops the run.
  - **Approval** asks an Admin.
  - **Condition** takes the safe way when a value is unknown.
  - **Export** makes a PDF.
  - **Notify** sends an in-app notice.
  - There is "Run this workflow now", a run list with each step's state, and Stop.
- **Review queue:** Approve, Correct and Send back, with a next step after each action.
- **Connections:** says plainly what works now and what needs the engine.
- **Admin:**
  - People: Users, Invite, Roles and permissions, Sessions.
  - Rules: Sharing rules, Approval workflows, Access requests, Privacy rules.
  - Records and access: Audit log, API keys, Export gate, Support access, Credits by role.

### 3.4 Archives

- The same Studio layout, with the archive's own places first: Home, Collections, Reading room, Volunteers and clients.
- Collections and their items have Add files and Tools.
- Accepting a record leads on to the Reading room. Staff get an Access requests button there.
- **Access rules** is an Admin page only archives have.

### 3.5 Family features hidden for organisations

31 family and personal features are **hidden by default** for Enterprise and Archives:

- Memory Fun, Animated greeting card and Memory Fun guardrails.
- Story reel, Family book, Memory page, Highlights, Family podcast, Letter film, Memory scenes.
- Living portrait, In their own voice, Reads their letter, Talk with Grandpa.
- The "through the years" tools.
- Family face timeline, Whose features?, Family resemblance hint, DNA bridge.
- Family at a glance, Family space, Ask a relative, Audio postcard, "On this day" email.

How it works:

- The server enforces this for every role.
- An Admin can switch them on in **All features**. The change is audited and applies only to that organisation.
- The list is in `shared/familyFeatures.ts`.
- Four genealogy tools stay on: Family tree, Family tree file, Voice to tree and Place time machine.

---

## 4. Features: 161

| Area               | Features | Work fully | Work except the AI step |
| ------------------ | -------- | ---------- | ----------------------- |
| Platform and teams | 22       | 15         | 7                       |
| Documents          | 27       | 1          | 26                      |
| Restoration        | 25       | 1          | 24                      |
| Audio              | 24       | 4          | 20                      |
| Image albums       | 41       | 2          | 39                      |
| Family tree        | 22       | 8          | 14                      |
| **Total**          | **161**  | **31**     | **130**                 |

| Account     | Features shown                    | Reachable                    |
| ----------- | --------------------------------- | ---------------------------- |
| Individuals | 161                               | All within 2 clicks (tested) |
| Enterprise  | 130 (31 family hidden by default) | All within 2 clicks (tested) |
| Archives    | 130 (31 family hidden by default) | All within 2 clicks (tested) |

**Roles:**

- Admin has Full access to 157 features and Limited to 4.
- Operator, Checker and Viewer get less.
- The server enforces every role level, not just the screen.

**Per-feature tables:**

- [`docs/ENTERPRISE_FEATURES.md`](ENTERPRISE_FEATURES.md)
- [`docs/ARCHIVES_FEATURES.md`](ARCHIVES_FEATURES.md)

**Screens per account:** [`docs/ENTERPRISE_ARCHIVES_SCREENS.md`](ENTERPRISE_ARCHIVES_SCREENS.md).

---

## 5. How it was checked

All results are on the final build, `f6e1739`.

| Check                                                   | Result                                                                                                                             |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Typecheck, lint, format                                 | Clean                                                                                                                              |
| Build                                                   | OK                                                                                                                                 |
| Unit tests (`npm test`)                                 | 732 of 732 pass                                                                                                                    |
| Family tools (`e2e/familyTools.ts`)                     | All pass:<br>- all 161 tools reachable for Maeve;<br>- a full flow in 6 areas;<br>- Viewer limits;<br>- desktop, tablet and phone. |
| Studio journeys (`e2e/studioFlow.ts`)                   | All pass:<br>- Helen and Ruth;<br>- add files → file → tools → a full flow in 6 areas;<br>- 130 tools reachable.                   |
| Big Studio test (`e2e/studio.ts`)                       | 2,188 of 2,188, on the build just before the family-tools merge                                                                    |
| Workflow runs (`e2e/workflowRuns.ts`)                   | All pass                                                                                                                           |
| Small gaps (`e2e/gaps.ts`)                              | All pass                                                                                                                           |
| No drawn boards, all three accounts (`e2e/noboards.ts`) | All pass                                                                                                                           |
| Ask, voice, family tree, family pages, shell, smoke run | All pass                                                                                                                           |
| Full suite (`npm run e2e`)                              | Re-running on the final build; the result is added below when done                                                                 |

**Earlier full-suite run:** 4,146 checks passed. Three runs (ask, voice and tree) timed out while the computer was busy; all three pass when run on their own.

---

## 6. Decisions taken

| Decision                          | Choice                                                                                           |
| --------------------------------- | ------------------------------------------------------------------------------------------------ |
| Where the code goes               | Navin's repository, `main`. The old `main` was kept as `backup/main-before-full-build-20261211`. |
| AI engine                         | Left **Not connected** for now. Every AI step offers typing the result by hand.                  |
| Server                            | Local only for now.                                                                              |
| Family features for organisations | Hidden by default; an Admin can switch them on.                                                  |
| Genealogy tools for organisations | Kept on (4 tools).                                                                               |

---

## 7. What is left

### Needs a decision

1. **Connect an AI engine.** There is no engine adapter yet; the server only allows "none". Choices:
   - Gemini, Claude or another provider through an API key;
   - SBL's own GPU models.

   After that, test the 130 AI features with real results.

2. **Put it on a server.** TEST first, then live, through owner-run deploy scripts.

### Known limits in the code

- **Files page:** shows the newest 200 files. Very large organisations need paging; the code has a `shortcut:` note.
- **Review for families:** families check results inside each tool's Check step. There is no separate family review queue.
- **Tools with their own screens:** 8 tools keep their own screens instead of the step bar, each with a back link and a next step. They are Family interview, Event recording, Hands-free mode, "On this day" email, and the four connection set-ups.
- **Workflow runs:**
  - The person who started a run cannot approve its Approval step; another Admin must.
  - An AI job cut off by a server restart would wait. This cannot happen while no engine is connected.
  - Waiting runs are checked every 2 seconds, up to 200 per tick; there is a `shortcut:` note for when there are thousands.
- **Shared Ask answers:** if the Admin closes the export gate later, links made before stay open until they expire or are stopped.
- **The old address `/studio/files/:id/export`** opens that file, not its project's Exports tab.
- **"See an example" on family tool pages** shows the Studio's samples.
- **The shared `app/node_modules`** is missing `canvas-confetti`. Run `npm ci` there; the `wt/arch` checkout itself is fine.

---

## 8. Where things are

| What                 | Where                                                                                                     |
| -------------------- | --------------------------------------------------------------------------------------------------------- |
| Web app              | `web/src` (features in `web/src/features/*`, shared UI in `web/src/ui/*`, tokens in `web/src/tokens.css`) |
| Server               | `server/src` (routes in `server/src/routes/*`, workflow runner in `server/src/runner.ts`)                 |
| Contracts            | `shared/contract/*.ts`                                                                                    |
| Roles and features   | `seed/*.json`, `server/src/authz.ts`, `shared/familyFeatures.ts`                                          |
| Browser tests        | `e2e/*.ts` (all listed in `e2e/all.ts`)                                                                   |
| Design review        | `docs/UIUX_REVIEW.md`                                                                                     |
| Motion spec          | `docs/MOTION_SPEC.md`                                                                                     |
| Screen inventory     | `docs/screen-inventory.md`                                                                                |
| Screens per account  | `docs/ENTERPRISE_ARCHIVES_SCREENS.md`                                                                     |
| Features per account | `docs/ENTERPRISE_FEATURES.md`, `docs/ARCHIVES_FEATURES.md`                                                |

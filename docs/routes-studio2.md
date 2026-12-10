# ACTIGEN web app: routes and server calls for the Studio, second pass (P4 "studio2")

Continues `routes-studio.md` and `routes-individual2.md`. Status words: **Working** = real data and real actions. **Preview** = real screen over sample or read-only data. **Not connected** = needs something that is not built or switched on (the plain reason is in the row). Every call below is checked against the role matrix on the server (the guard is named), audited when it changes data, and has a `node:test` test in `server/test/studio2.test.ts`.

## Screens

| Board | Route | Who sees it | Status |
| --- | --- | --- | --- |
| S5-10 Review queue | `/studio/review` (`?tab=mine` or `?tab=unassigned`) | Feature 153: Admin and Operator Full, Checker Limited, Viewer Hidden | **Working**: tick rows, **Assign selected**, Given to column, tabs All / Mine / Not given to anyone, take work back. A Checker can only take work for themselves. Confidence and due date: not recorded, so not shown |
| S5-11 Workflows | `/studio/workflows` | Saved workflows: Admin only (platform `approvals.configure`). The "Who approves" table keeps its own rights | **Working**: add, move, remove steps; a simple condition (what to look at, below or above, a number, where yes goes); name, save, edit, remove. A saved workflow is a plan: nothing sends files through it yet. Restoration, Reading, Tags and Faces steps say **Not connected** while no reading engine is on |
| S5-30 Restoration tools (Save as workflow) | `/studio/files/:id/restoration` | Button on for an Admin; others see it switched off with the reason | **Working**: saves Upload, one Restoration step per built tool, Review as a real workflow and opens Workflows |
| S5-09 Exports (project tab) | `/studio/projects/:id/exports` | Feature 151: Admin Full, Operator Request approval (the call returns 202 until an Admin approves), Checker and Viewer Hidden | **Working**: this project as one zip; Tags as a spreadsheet (CSV); a PDF of the typed pages; the whole workspace as one zip (as before). **Not connected**: Searchable PDF with the page picture (needs a reading engine) |
| S4-13 Credits and plan | `/app/credits` | Platform `billing.manage`: Admin Full, Operator View only | **Working**: new section **Spent this month, by kind**, a chart with the same numbers in words. Empty until something is spent (credits are used only by engine work) |
| S4-12 Sharing, Guest pass | `/app/share` | Feature 142 action admin: the Owner / Admin only. Others do not see the card | **Working**: make a pass (label, number of guests, days), code and link shown once, list with Open / Full / Ended / Stopped, stop a pass. **Not connected**: the picture to scan (QR) is not made |
| Guest page | `/guest` (`#code=…`) | Anyone | **Working**: a pass link fills in the code (the code is after `#`, so it never reaches a server log) |
| Help | `/app/help` (Individual and Archives frame), `/studio/help` (Studio frame) | Everyone signed in | **Working**: plain-words first steps, what works today in this workspace (real engine and scanner state), the three status words, common questions, keyboard. Reached from the first-steps page (`/welcome`, a Help link), the Individual Help menu, the Studio account menu and the other account menu |
| S11-001 to S11-161 tool pages, Task card | `/app/tools/:n` | As before | **Preview**: the prepared example (`SampleResult`, labelled Sample) now sits directly under the Task card when the feature has one |

## Server calls (new, in `server/src/routes/studio2.ts`, contract `shared/contract/studio2.ts`)

| Call | Guard | Audit | Notes |
| --- | --- | --- | --- |
| `GET /api/studio/review/assignments` | feature 153 view | none | Who holds what, who can be given work (people who can open the queue). A Checker sees only themselves |
| `POST /api/studio/review/assign` | feature 153 correct (Limited: self only) | `review.assign`, `review.unassign` | 1 to 200 items; refuses an item that is not waiting, a file the assignee cannot open, a person who cannot open the queue. Notice to the person (`/studio/review?tab=mine`) |
| `GET /api/studio/workflows` | platform `approvals.configure` view | none | |
| `POST /api/studio/workflows`, `PUT /api/studio/workflows/:id`, `DELETE /api/studio/workflows/:id` | platform `approvals.configure` admin | `workflow.created`, `workflow.updated`, `workflow.removed` | 1 to 30 steps, names unique per workspace, up to 50 workflows; a condition must go to another step of the same workflow |
| `GET /api/studio/export/preview` | feature 151 view | none | Counts for the window |
| `GET /api/studio/export?format=zip\|csv\|pdf&project=` | feature 151 export | `export.project` (format, files, pages, left out, living) | Only the files of that project that the person may see. People who might be alive are left out unless an Admin asks. CSV cells that start with = + - or @ get a quote mark in front |
| `GET /api/credits/by-kind` | platform `billing.manage` view | none | The ledger of this UTC month (finished work plus credits set aside for work still running) split over the kinds of file in each job; unknown work is "Other work" |
| `GET/POST /api/guest-passes`, `DELETE /api/guest-passes/:id` | feature 142 admin | `guestpass.created`, `guestpass.stopped` (never the code) | 20 open passes at most; the code is stored only as a one-way copy |

One migration, appended at the end of `MIGRATIONS`: `review_assignments`, `workflows`, and two columns on `passes` (`created_by`, `created`).

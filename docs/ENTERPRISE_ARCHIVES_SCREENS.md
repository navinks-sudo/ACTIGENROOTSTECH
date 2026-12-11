# What an Enterprise and an Archives Admin see

Taken from the live build on 11 Dec 2026, signed in as the sample Admins: Helen Ashford (Harbour Lane, Enterprise) and Ruth Calder (Larkfield, Archives). "Menu" means the address is in that person's menu. Every one of these opens a working React screen (`docs/screen-inventory.md`, `e2e/noboards.ts`). Other roles (Operator, Checker, Viewer) see fewer: the server hides what their role may not open.

## Enterprise Studio (Admin): 37 menu screens

Signing in opens the Studio on Projects.

| Group | Screen                                                                      | Address                    | What it is for                                                          |
| ----- | --------------------------------------------------------------------------- | -------------------------- | ----------------------------------------------------------------------- |
| Work  | Projects                                                                    | /studio/projects           | All projects, files waiting, batches, pages checked                     |
|       | Project (tabs: Overview, Settings, Tags, Reading engines, Members, Exports) | /studio/projects/:id       | One project's files and its settings                                    |
|       | Add files                                                                   | /studio/intake             | Upload and capture, the way files come in                               |
|       | Files and tools                                                             | /studio/tools/16           | Repair, reading and check tools (being reworked into a real Files list) |
|       | Recordings                                                                  | /studio/audio              | Tapes and interviews: player, waveform, typed lines                     |
|       | Review queue                                                                | /studio/review             | Pages and results waiting for a person: approve, correct, send back     |
|       | Approvals                                                                   | /studio/review/approvals   | Approval requests                                                       |
|       | Reports                                                                     | /studio/reports            | Progress and quality reports                                            |
|       | People and faces                                                            | /studio/people             | People found in the files, faces, merges, evidence                      |
|       | Research                                                                    | /studio/research           | Research projects                                                       |
|       | Workflows                                                                   | /studio/workflows          | Steps each project's files go through                                   |
|       | Connections and brand                                                       | /studio/connections        | Reading engines (keys), outside links, the organisation's brand         |
| Areas | Documents, Photos, Videos, Audio, Tree, Timelines, Tools                    | /app/area/*                | Each kind of file, across projects                                      |
| Yours | Search                                                                      | /app/search                | Search and ask across files                                             |
|       | Sharing                                                                     | /app/share                 | Links and shared items                                                  |
|       | Credits and plan                                                            | /app/credits               | Credits, plan, usage                                                    |
|       | Settings and privacy                                                        | /app/settings              | Privacy, sign-in, single sign-on, my data                               |
|       | All features                                                                | /app/features              | Every feature and whether it is on                                      |
| Admin | Users                                                                       | /admin/users               | People in the organisation                                              |
|       | Invite                                                                      | /admin/users/invite        | Invite someone                                                          |
|       | Roles and permissions                                                       | /admin/roles               | What each role may do, per feature                                      |
|       | Sharing rules                                                               | /admin/sharing             | What may be shared outside                                              |
|       | Approval workflows                                                          | /admin/approvals/workflows | Who must approve what                                                   |
|       | Access requests                                                             | /admin/requests            | People asking for access                                                |
|       | Audit log                                                                   | /admin/audit/events        | Every change, who and when                                              |
|       | Sessions                                                                    | /admin/sessions            | Signed-in devices; sign them out                                        |
|       | API keys                                                                    | /admin/api-keys            | Keys for other systems                                                  |
|       | Export gate                                                                 | /admin/export-gate         | Checks before anything leaves                                           |
|       | Support access                                                              | /admin/support-access      | Let SBL support look in, time-limited                                   |
|       | Privacy rules                                                               | /admin/privacy-rules       | Living people, minors, hidden fields                                    |
|       | Credits by role                                                             | /admin/credits-by-role     | Spending limits per role                                                |

Opened from inside those screens (not in the menu): file editor (slider, side by side, history), reading view, checks, restoration scores, measurements, album splitter, batch and its files, project compare, headstones (stones, transcription, stone editor), video, person evidence and proof, merge people, claims, rules, Studio help.

## Archives (Admin): 32 menu screens

Signing in opens the archive Home. The Studio rail carries the archive places first.

| Group   | Screen                                                                                                                                                                               | Address                  | What it is for                              |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------ | ------------------------------------------- |
| Archive | Home                                                                                                                                                                                 | /app/home                | The archive's front page                    |
|         | Collections                                                                                                                                                                          | /studio/collections      | Collections, their items and catalogue      |
|         | Collection (and compare)                                                                                                                                                             | /studio/collections/:id  | One collection; compare versions            |
|         | Reading room                                                                                                                                                                         | /studio/reading-room     | What visitors may see and ask for           |
|         | Volunteers and clients                                                                                                                                                               | /studio/team             | Volunteers' and clients' work               |
|         | People and faces                                                                                                                                                                     | /studio/people           | People and faces in the collections         |
|         | Approvals                                                                                                                                                                            | /studio/review/approvals | Approval requests                           |
| Areas   | Documents, Photos, Videos, Audio, Tree, Timelines, Tools                                                                                                                             | /app/area/*              | Each kind of item                           |
| Yours   | Search, Sharing, Credits and plan, Settings and privacy, All features                                                                                                                | /app/*                   | Same as Enterprise                          |
| Admin   | Users, Invite, Roles and permissions, Sharing rules, Approval workflows, Access requests, Audit log, Sessions, API keys, Export gate, Support access, Privacy rules, Credits by role | /admin/*                 | Same as Enterprise                          |
|         | Access rules                                                                                                                                                                         | /admin/access-rules      | Archive-only: who may see which collections |

Archives also open the Studio work pages (file editor, reading, checks, restoration, recordings, people evidence) from inside a collection.

## What needs an engine

Reading, restoring, speech to words and written answers say **Not connected** until an Admin adds a reading engine key under Connections. Nothing is faked: lists, review, people, admin and settings work without one.

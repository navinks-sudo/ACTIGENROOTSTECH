# ACTIGEN web app: page runs (Module 1 Documents), what is real and what is Not connected

Continues `differences-studio2.md` and `differences-projects.md`. Same rule: the screen shows the real thing, or says **Not connected** with the reason.

## What runs

A page run (feature 152, Bulk processing; started from the Studio reading page with **Run the pages**, or `POST /api/studio/runs`) makes one row per page in `doc_pages`. A worker inside the server (every 2 seconds, 90-second lease, an expired lease is taken over) moves each page one step at a time.

| Step       | What really happens here                                                                                                                                                                                                                                      | What is Not connected                                                                                                                   |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Checking   | The stored file is opened: its first bytes must still be what it was when added (content check) and its size must match. Otherwise **Not accepted** with the reason                                                                                           | A second virus check is not run here (it ran at upload)                                                                                 |
| Splitting  | The page number is checked against the page count found at upload                                                                                                                                                                                             | Pages are not cut into pictures                                                                                                         |
| Measuring  | Every page is recorded as **not measured**                                                                                                                                                                                                                    | The browser quality measure is shown on screen but not stored, so a run cannot read it                                                  |
| Cleaning   | No restorer exists, so every page uses the original and is flagged **Not cleaned: the original was used** (batch page, Studio reading page, family record page)                                                                                               | The restorer                                                                                                                            |
| Reading    | Text a person already typed is kept. A plain-text file gives its own words. A PDF gives the words of its own text layer, page by page, with no model call. Anything else **Needs a person** with "Not connected: no reading engine…". No text is ever made up | The reading engine. PDFs whose pages sit in packed object streams or use their own letter maps give no text (the page goes to a person) |
| Names etc. | Skipped with the reason                                                                                                                                                                                                                                       | Finding names, dates and places                                                                                                         |
| Rules      | The project's tags and rules (per-project settings) are checked on the page's tag values: required tags that are empty and values that break a rule are listed as rule failures                                                                               | None                                                                                                                                    |

A page is **blank** only when the records say so: a person saved it with no words, or a text file has none. A PDF page with no text layer is not called blank.

Temporary problems wait 10 seconds, 1 minute, 5 minutes; then the page is **Stopped by a problem** and **Retry** starts again at that step. Pages can be cancelled one by one or all at once. A repeat of the same run (or upload) with the same `Idempotency-Key` gives back the first batch (or file). A new run after the settings change is a new batch; the old one keeps its results and its settings version.

## Screens

| Screen              | Now                                                                                                                                                                                                                                                            |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Batch               | A **Pages** card above the old step table: progress, a chip per state with counts, every page with its state, reason, Retry (failed) and Cancel, and Cancel all. Refreshes every 3 seconds while any page is working                                           |
| Review queue        | Page items have **Approve**, **Correct** (opens the page) and **Send back** (a note is needed). Send back returns the page to the person who typed it, or who started the run, with a notice; it is audited. Pages a run left with nothing read are listed too |
| Studio reading page | Per page: state chip, where it stands, project rules not met, **How sure: Not connected**, **Model and version: Not connected**, and the Not cleaned flag                                                                                                      |
| Family record page  | **AI draft, please check** above words the run took from the file until a person checks them; **Typed by a person** where a person typed; Not cleaned under the picture                                                                                        |

Approving a page (Review queue, or Mark checked on the reading page) makes it **Approved**; exporting the file or its project makes approved pages **Exported**.

## Left for later

- Send back exists for pages only; results keep Accept and Reject.
- An Operator's run is not size-capped (the matrix says bigger batches wait for approval); nothing is charged because nothing calls an engine.
- Auto-start runs (`runs` table, per-project settings) are not yet turned into page runs.

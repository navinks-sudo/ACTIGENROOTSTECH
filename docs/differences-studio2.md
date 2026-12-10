# ACTIGEN web app: visible differences from the canvas, Studio second pass (P4 "studio2")

Continues `differences-studio.md`. Same rule: where the canvas draws something that nothing real stands behind, the screen shows the real thing, or says **Not connected** with the plain reason. Nothing is invented.

Pictures: `evidence/screens/studio2/<board>-1440.png` and `-390.png` (and `S5-10-dialog`, `S5-11-editor`, `S5-09-dialog`, `S5-30-save` for the windows). The browser run is `e2e/studio2.ts` (port 8154).

## S5-10 Review queue

| What | Canvas | Now | Reason |
| --- | --- | --- | --- |
| Rows | A checkbox column, an Assigned column of avatars, confidence and due date | A checkbox column and a **Given to** column (the person's name in a chip). No confidence, no due date | How sure a reading was and a due date are not recorded anywhere, so they cannot be shown. The list is ordered by how long each has waited |
| Tabs | All, Mine, Unassigned | All, Mine, **Not given to anyone** | Plain words |
| Assign | "Assign selected" | Same button. It opens a window with the people who can open the queue and "Nobody" (takes work back) | Real. A Checker can only choose themselves or Nobody |
| Access requests | In the same list | In the list, but they cannot be ticked into an assignment: the window says they are left out because an Admin decides them | A request is decided by an Admin, not handed out |
| "asked of you" | Not on the board | Now "made by you" | The old words said the wrong thing |

## S5-11 Workflows

| What | Canvas | Now | Reason |
| --- | --- | --- | --- |
| Builder | A node graph with a palette on the left and a Yes / No branch | A palette of ten step buttons across the top and the steps as an ordered list of cards. Each card has Move earlier, Move later and Remove. A condition has "If [what to look at] is below or above [number], yes go to [a step]. If not, it carries on to the next step." | A list of cards can be used with the keyboard and a screen reader; the graph needs drag and drop. The saved data is the same: steps in order and one jump |
| Step names | "OCR reading" | "Reading" | Plain words |
| "Not saved" chip | Shown | Shown, and it changes to Saved after a save | Real |
| Running | Implied | Not done. A saved workflow is a plan the workspace keeps. A note says files are not sent through it yet. Restoration, Reading, Tags and Faces steps say Not connected while no reading engine is on | Nothing runs a workflow yet |
| Condition on "how sure the reading was" | Drawn | Can be saved, with a note that it is a plan | Confidence is not recorded |
| Who approves | Not on the board | Kept below the builder as before | It was already real |

## S5-30 Save as workflow

The disabled button now works for an Admin. It saves Upload, one Restoration step for each built tool on that page, and Review, then opens Workflows. Others see it switched off with the reason.

## S5-09 Exports

| What | Canvas | Now | Reason |
| --- | --- | --- | --- |
| What is exported | The workspace | **This project**. The whole workspace is still one of the choices | The brief asks for per project |
| Tags as a spreadsheet | One row per file with its tags | One row per file: kind, pages, pages typed, pages checked, who added it, when, might show someone alive, note, and the people, places and years that a person linked to the file by hand | Tags that a reading engine finds do not exist yet. The window says so |
| PDF | Searchable PDF with the page picture | **A PDF of the typed pages** (Working, plain letters, no picture). "Searchable PDF with the page picture" stays as a fifth choice marked Not connected | Making the picture PDF needs the reading engine. Letters outside the basic set print as ? in the typed-pages PDF |

## S4-13 Credits and plan

A new section **Spent this month, by kind**: a bar chart and the same numbers as a list. The server splits the credits of each finished job over the kinds of file it held. It is empty with a plain sentence until something is spent.

## S4-12 Sharing, Guest pass

| What | Canvas | Now | Reason |
| --- | --- | --- | --- |
| Pass | A QR picture, "Ends in…", 10 credits, up to 3 files, buttons Make a new pass and Stop this pass | A code (XXXX-XXXX-XXXX) and a link, both shown once, with Copy buttons. The credits and the files are the platform's own settings. A list of passes with Open, Full, Ended or Stopped | **The QR picture is left out.** Writing and checking a QR encoder without a package is more than this pass could test, and a picture that cannot be scanned would be worse than none. The screen says "A picture to scan is not made yet" |
| Time | "gone after 24 hours" | "stops working after 24 hours" (the real setting) | The guest's sign-in ends then; the words say only that |

## Help

New. Plain-words first steps, what works today in this workspace, the three status words, common questions, keyboard. It never names a model or a provider. It says what is Not connected: reading engine and scanner when they are off, payments always.

## S11 tool pages

The prepared example (labelled Sample, "AI draft · you decide" where it would be AI) now appears directly under the Task card on every tool page that has one.

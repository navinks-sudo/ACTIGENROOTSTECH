# ACTIGEN web app: visible differences, Module 2 family tree intake (82, 83, 109 and the further features)

Same rule as the other differences files: where the specification or a canvas shows something that nothing real stands behind, the screen
shows the real thing, or says **Not connected** with the plain reason. Nothing is invented. The full check against the specification is
`docs/module2-check.md`.

Screens: `/app/tree/add` "Add to your tree" (families; also the body of `/app/tools/83` and `/app/tools/82` for accounts that get the
feature page), `/studio/people/add` "Add people from records" (Studio), and the "At a glance" tab of `/app/tree` (109). Server tests:
`server/test/family.test.ts`; browser-side logic: `web/test/family.test.ts`; spelling rules: `shared/test/names.test.ts`.

No browser run (`e2e/`) was added and no screen pictures were taken. Checked with type checks, lint, the tests and the build only.

## Add to your tree

| What                | Specification                          | Now                                                                                                                                                                                                                               | Reason                                                                                                  |
| ------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Ways in             | File result, speak, or type            | Four tabs: From a reading result (.json), Type them in, From a list (CSV), Say it                                                                                                                                                 | CSV is the "typed entry and CSV" further feature                                                        |
| Reading             | Qwen3 8B reads people and relations    | Written rules read the record's named fields (child, father, mother, groom, bride, deceased, name, date, place). Fields the rules do not know are listed as "not used"                                                            | No language engine is connected; the rules are shown as "Simple written rules, version 1" in the Studio |
| Speaking            | Push to talk, up to 2 minutes, Whisper | **Not connected**: "Turning a recording into words needs a speech engine, and none is connected yet." The person types the words; sentence rules read "My mother was...", "Her husband was...", "Mary's father was..."            | No speech engine in this build                                                                          |
| Who is speaking     | Asked if unknown                       | A "Who is speaking?" choice before, and "The speaker" card after, which must be answered (someone in the tree, or a typed name) before saving links to them                                                                       | As specified                                                                                            |
| Uncertain words     | Marked uncertain, not added as fact    | A link said with "maybe", "might" and the like starts unticked and, if ticked, is saved as a **suggested** link (shown "Suggested: not confirmed"), not a confirmed one. "Brother", "sister" and other kin go to "Not understood" | The tree only holds parent and partner links                                                            |
| Surname of a child  | Inferred from the parents              | Kept as written ("Mary"); the person can type the surname on the card                                                                                                                                                             | Nothing is guessed                                                                                      |
| Possible match      | Duplicate suggestions                  | Each person card asks "Is this someone already in your tree?" with the people that look alike and why; it cannot be saved until answered                                                                                          | "Two people with the same name: asks which one"                                                         |
| Disagreeing dates   | Both kept, flagged                     | The date already on the person stays; both dates are added as facts, so the Studio evidence page shows the disagreement                                                                                                           | As specified                                                                                            |
| Earlier suggestions | Jobs list                              | "Earlier suggestions" with Open and Remove. Removing takes away the suggestions only; anything already saved stays                                                                                                                | Plain words                                                                                             |

## Studio view

| What              | Specification                         | Now                                                                                                           | Reason                        |
| ----------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| Evidence          | Box or clip time per fact and link    | Every person, link and event shows the file, page and box, or "Said at 0:00 to 0:06", with the words          | As specified                  |
| Match scores      | Scores and reasons                    | "score 90 of 100: Same name, Same birth year"                                                                 | Plain words                   |
| Bulk accept       | Yes                                   | "Accept all" ticks every person (as the offered match, or new), link and event; the person still presses Save | Nothing saves by itself       |
| GEDCOM export     | Yes                                   | "Tree file (GEDCOM)" button; people who may be alive are left out                                             | Same file as `/app/tools/137` |
| Model and version | Shown                                 | "Made by Simple written rules, version 1"                                                                     | That is what made them        |
| Setup by chat     | Proposes settings, never applies them | **Not connected**: "needs a language engine, which is not connected"                                          | No engine                     |

## Person page and tree

| What             | Before                                             | Now                                                                                                                                                                          |
| ---------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Relatives        | Name and birth year                                | Also "Shown by <file>, page N" (a link) or "words said at 0:41 to 0:55", for links saved from the intake. A file the person may not open is named "a record you cannot open" |
| Family tree page | List and Tree diagram                              | Adds "At a glance" (people, generations, places with their years, years covered) and an "Add to your tree" button                                                            |
| Duplicate finder | Names compared within the same first three letters | Names compared by how they sound, so Walsh, Welsh and Walshe are suggested                                                                                                   |

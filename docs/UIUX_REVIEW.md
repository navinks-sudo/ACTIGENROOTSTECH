# ACTIGEN UI/UX review (report mode)

Branch `build/arch` at `7b63ea0`. Reviewed 11 Dec 2026 against `~/.claude/agents/ui-ux-reviewer.md`. No app code was changed.

**How it was checked.** A local copy ran from this worktree (`npm run setup:local`, `seed:sample`, `build`, server on 127.0.0.1:8237). Pages were driven by the repo's own CDP driver (`e2e/cdp.ts`) in headless Chrome. Every screen listed below was captured at 1440×900, 768×1024 and 375×812. Light and dark were captured where the app has them (the family/archives shell and the Studio follow the device theme). Loading (throttled network), offline error, empty, bad-id, wrong-sign-in, empty-submit, open-menu and open-dialog states were also captured. axe-core 4.x was injected into each page at 1440 and 375. A separate script measured contrast, horizontal overflow, targets under 44 px, the font sizes in use and keyboard focus. CLS and LCP came from a PerformanceObserver in the page; Lighthouse was not run. There are 171 screenshots in `evidence/screens/uiux-review/`, named `<audience>-<screen>-<width>.png`.

**What could not be reached.** The sample data has no batch yet: no `/studio/batches/:id` link exists, and runs are refused because no reading engine is connected. So Batches (S5-03) and Batch files (S5-07) were reviewed from code only. All other listed screens were seen in a browser.

## Overall verdict

The app is calm, legible and mostly honest. Wherever an engine is missing, the screen says "not connected" instead of inventing results. Error and empty states exist almost everywhere. The UI kit (`web/src/ui`) is well built: a native `<dialog>`, labelled fields, a skip link and focus moved to the h1 on route change. Reduced motion is honoured, and CLS stays at or below 0.095 with LCP under 0.9 s on every screen.

Two layout defects make it feel unfinished.

- **Tablet width (768 px) is broken.** The sign-in and sign-up form is pushed off the left edge. The family and archives top bar runs 400 px past the screen, so Add anything, the bell and the account menu cannot be reached.
- **The shared list toolbar overlaps itself on phones.** The search box sits under Sort or the view switch on Documents, Photos, Audio, Timelines, Search and Collections.

Underneath, the design foundation is split in two:

- two button systems (global `.btn` and `ui/Button`)
- two PageHeaders
- two sets of motion tokens
- 235 hard-coded hex colours
- 30 distinct font sizes, with about 13 on one screen
- no spacing or type tokens at all

On top of that, the Studio flips some pages to dark while the rest stays light.

Fix the two breakpoints, the toolbar, the accessible-name mismatches and focus return. Then fold the duplicate foundations into tokens, and the app moves from "good prototype" to "professional product".

| Area | Score /10 |
|---|---|
| Consistency | 4 |
| Hierarchy | 6 |
| States | 7 |
| Forms | 5 |
| Accessibility | 6 |
| Responsive | 3 |
| Polish | 5 |

**Automated results.**

- axe found 0 critical violations on every screen.
- axe found serious violations of two kinds. `label-content-name-mismatch` appears on every signed-in screen, 1 to 17 nodes each. `color-contrast` appears on the landing nav and on tool pages 2 and 12.
- axe found moderate violations: `region` (content outside landmarks), `landmark-unique` (two `role=search` on /app/search), and `heading-order` and `landmark-one-main` on the landing page.
- Horizontal overflow at 375 px: none. Overflow at 768 px appears on /signin, /signup, /signup/organisation and /forgot (page 799 to 843 px wide) and on every family and archives screen (1173 px).
- CLS is highest on /studio/people (0.095) and family /app/audio (0.059); everything else is ≤ 0.022. LCP is ≤ 0.9 s everywhere (local server).

---

## Design foundation (applies to every screen)

**Screen: all (web/src/tokens.css, app.css, canvas.css, styles.css, ui/*)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| High | No spacing or type tokens. There are 30 distinct `font-size` px values (9, 10, 10.5, 11, 11.5, 12, 12.5, 13, 13.5, 14, 14.5, 15, 15.5, 16, 16.5, 17, 18, 18.5, 19 …), and Home uses 13 of them on one screen. Padding and gap use 3, 5, 7, 9, 11, 22 and 26 px next to the 4/8 scale. | web/src/tokens.css:1-41 (only colours, radii, shadows, durations) | Add `--fs-12/14/16/20/24/32` and `--sp-1..8` (4 px steps) to tokens.css. Replace half-pixel sizes with the nearest step, and disallow raw px font sizes with a stylelint rule. |
| High | Two button systems: the global `.btn` / `.btn.p` / `.btn.g` (57 uses) and `ui/Button` (124 imports). They differ in height, radius and dark-theme text colour. | web/src/canvas.css:269-282, web/src/app.css:269-280, web/src/ui/Button.module.css:1-80 | Move every `className="btn …"` to `<Button variant>` and delete the global `.btn` rules once nothing uses them. |
| Medium | Two PageHeader components with the same API but different CSS; the Studio one does not set `id="page-title"`. | web/src/ui/PageHeader.tsx:12, web/src/features/studio/kit/PageHeader.tsx:5 | Delete the kit copy and re-export `ui/PageHeader` from `studio/kit`. |
| Medium | Two sets of motion tokens: `--d-fast/--e-out` in tokens.css and `--dur-fast/--ease-out` in motion.css. ui/Button uses the second set, other CSS uses the first. | web/src/tokens.css:34-40, web/src/motion/motion.css:5-9 | Keep the motion.css names, because they carry the reduced-motion multiplier `--m`. Alias or remove `--d-*` and `--e-*`. |
| Medium | 235 hard-coded hex values outside tokens.css (canvas.css 66, landing.css 40, Task.module.css 10, Home.module.css 9). Examples: `color:#fff` on teal, `#041a19`, `#00aeef` (logo blue), `#222`. | web/src/canvas.css, web/src/landing.css, web/src/features/home/Home.module.css:2-22,308-350, web/src/app.css:193,304,527,571 | Add `--on-teal`, `--brand-cyan` and `--ink-deep` tokens and replace the literals. |
| High | Primary-button text colour is keyed to a `.dk` class, not to the theme. On a light page that contains a `.dk` block the text becomes #08211e on #0e6a62 (2.61:1, axe serious on /app/tools/2). | web/src/canvas.css:274-277 | Replace with `color: var(--on-teal)`, setting `--on-teal:#fff` in light and `#08211e` in `.dark` (tokens.css:42). |
| Medium | The fixed "SAMPLE CONTENT" tag lies over page content on every signed-in screen (for example over "On this day" text on Home and the Run summary on Restoration). | web/src/app.css:92-96 | Reserve space for it (`padding-bottom: 40px` on `.app .main`), or move it into the top bar next to the space chip, where a "Family · sample" chip already exists. |
| Medium | Some elements compute to `Arial` (inputs and selects inside canvas boards) while the app font is DM Sans. | web/src/canvas.css (board form controls) | Add `button, input, select, textarea { font: inherit; }` to the base layer. |
| Low | Radii: tokens define 8/12/18, but 4, 5, 6, 9, 10, 99 and 999 px are also used. | `grep border-radius` across *.css | Use `--r1/--r2/--r3`, plus `--r-pill: 999px` for chips. |

---

## Public

**Screen: / (web/src/pages/landing.tsx, web/src/landing.css)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| Medium | The nav links are white text whose computed background is the cream page (axe 1.09:1). They only look right because the dark hero is painted behind them, so if the hero paints late or fails the links vanish. | web/src/landing.css:168 | Give `.lp nav` an explicit dark background (or `--ink-deep`) so the colours do not depend on the hero. |
| Medium | No `<main>` landmark, and 39 sections sit outside landmarks. The h4 also skips a level (heading-order). | web/src/pages/landing.tsx | Wrap the sections in `<main id="main">`, and turn the h4 in the second "how" card into an h3. |
| Low | The same action has two labels: "Get started" in the nav and "Start free" in the hero. | web/src/pages/landing.tsx | Use one label everywhere ("Start free"). |
| Low | Nav CTAs are 38 px high, under the 44 px touch target. | web/src/landing.css (nav buttons) | Set `min-height: 44px` on touch (`@media (hover:none)`). |

**Screen: /signin, /signup, /signup/organisation, /forgot (web/src/pages/authBoards.tsx, web/src/app.css)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| Critical | At 768 px the form column is about 370 px wide but the board content is 400 to 480 px, so it bleeds off the left edge. Labels read "mail" and "ssword", and "Forgot your password?" is cut off; content clipped on the left cannot be scrolled to. Screenshot `public-signin-768.png`. | web/src/app.css:521 (`.fr.as` two columns), web/src/pages/authBoards.tsx:25 (`useNarrow` switches at 700 px) | Switch to the one-column phone board below 1024 px: change the query at authBoards.tsx:25 to `(max-width: 1023px)` and add `@media (max-width:1023px){.fr.as{grid-template-columns:1fr}.as-art{display:none}}`. |
| High | Every error is shown under **Password**, even when the problem is the email. An empty submit shows "Please check what you entered (email)." under Password, and the Email field is not marked invalid. | web/src/pages/authBoards.tsx:203-204 (error only on Password), server/src/http.ts:94 (`where` text is a field key) | Return the field name from the API and put the message on that field with `aria-invalid` and `aria-describedby`. Validate empty or malformed email on the client before calling the API, with "Enter your email address". |
| High | The placeholders look like filled-in values: the email field shows "sam@example.org" and the password field shows "••••••••••". A person may think the form is pre-filled. | board S2-01/S2-07 field data, patched in web/src/pages/authBoards.tsx:201-205 | Pass `placeholder: ''` for Password and `placeholder: 'you@example.com'` for Email in the `livePatch` fields. |
| Medium | The wording changes between screens: "The e-mail or password is not right." vs "Email" on the label. | server/src/routes/auth.ts:106 | Use "email" everywhere. |
| Medium | The Show-password icon button is 18×18 px. | the S2 board password field | Pad it to a 44×44 hit area. |

**Screen: /dev/mail (web/src/pages/devMail.tsx)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| Low | The empty mailbox works and has a Refresh button, but it does not say how to trigger a mail. | web/src/pages/devMail.tsx | Add the line "Sign up or press Forgot password to see a message here". |

**Screen: first load (web/src/session.tsx)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| Medium | While the session loads, the whole screen is three thin shimmer lines in the top-left corner (`family-photos-loading-1440.png`). Nothing in it matches the final layout, so the shell appears with a jump. | web/src/session.tsx:95-99 | Render the shell skeleton instead: top bar, sidebar or rail, and an h1-height bar, using the same grid as `.fr.app`. |

---

## Individual (family) — `/app/*`

**Screen: shell on every page (web/src/shell.tsx, web/src/shell/RootsBar.tsx, web/src/canvas.css)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| Critical | At 768 px the top bar is 1173 px wide. Credits, Add anything, the bell and the **account menu (sign out)** are off-screen, and the 236 px sidebar stays open. This happens on every family and archives screen. | web/src/shell.tsx:145-200, web/src/canvas.css:942-972 (`.hide-m` only at ≤700 px) | Add a tablet step at ≤1024 px: hide RootsBar's Ctrl K, New and Help pills and the credits chip, and collapse the sidebar to the 64 px icon rail the Studio already uses. Make sure the avatar and bell always stay visible. |
| High | axe `label-content-name-mismatch` (serious, 3 to 17 nodes per page). The visible text is not part of the accessible name, which breaks voice control ("click MW"). Examples: avatar "MW" is named "Account menu for Maeve Walsh", the credits chip "186 credits" is named "Credits: 186", the space button is named "Space: Walsh family…", and the Home day bars have the same problem. | web/src/shell.tsx:176,197; web/src/shell/RootsMenus.tsx:17; web/src/features/home/TimeRibbon.tsx:90; web/src/features/studio/shell/StudioShell.tsx:163 | Start each name with the visible text: "MW, account menu for Maeve Walsh", "186 credits", "Walsh family (Sample), switch space". For the day bars, drop the aria-label and use visually hidden text. |
| Medium | Search placeholder is truncated ("Search or ask about y"). | web/src/shell.tsx:160-170 | Shorten it to "Search or ask", or widen the pill to `min-width: 280px`. |
| Medium | Four "add" entry points sit side by side on Home: New ▾, Add anything (top bar), Add anything (hero) and Choose files, with three teal fills competing. | web/src/shell.tsx:182-187, web/src/shell/RootsBar.tsx | On /app/home, hide the top-bar Add anything (the hero is the primary). Make New a quiet button. |
| Medium | Two `role="search"` landmarks on /app/search (axe landmark-unique). | web/src/shell.tsx:158, web/src/features/search/SearchPage.tsx:56 | Give them `aria-label="Site search"` and `aria-label="Search your archive"`. |
| Low | Top-bar icons on phone are under 44 px (bell 21×21, avatar 32×32). | web/src/app.css (topbar), web/src/shell.tsx:189-199 | Give `.icon-btn` and `.avatar` `min-width/height: 44px` with the icon centred. |
| Low | The phone tab bar (5 items) and the desktop sidebar (12+ items) follow different orders, and Search is not in the tab bar. | web/src/shell.tsx:144 (`tabs = …slice(0,5)`) | Choose the 5 tab items on purpose (Home, Photos, Tree, Search, More), not "first five". |

**Screen: /app/home (web/src/pages/home.tsx, web/src/features/home/*)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| Medium | The h1 "Good morning, Maeve" is pushed down to line up with the clock card, leaving about 90 px of dead space above it. Its decorative underline crosses the descender line, and the "SAMPLE" mono chip floats separately at the right. | web/src/features/home/Home.module.css (header grid) | Put the greeting at the top-left of the grid row (`align-self: start`) and drop the underline. Put the sample chip inline after the subtitle. |
| Medium | The six area tiles take the same visual weight whether they hold 0 or 23 items, and three of them say "0 files / 0 photos / 0 films" with no next step. | web/src/features/home/* tiles | For a zero count, show "Add the first one →" in place of the count line. |
| Low | The calendar legend has 4 colours for 14 bars that are almost all empty. | web/src/features/home/TimeRibbon.tsx | Show the legend only when there is data in more than one series. |

**Screen: /app/library, /app/photos, /app/audio, /app/history, /app/search (web/src/ui/Collection.tsx + page files)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| High | At 375 px the list toolbar overlaps: the search field is covered by "Sort" (Documents, Photos, Audio) or by the Grid/Thumbnails/Table switch (Timelines). The field is clipped to "Searc". Screenshots `family-documents-375.png` and `family-timelines-375.png`. | web/src/ui/Collection.module.css:8-21 and 426-440; web/src/ui/SearchBox.module.css:5,29-32 | At ≤700 px set `.bar{flex-direction:column;align-items:stretch}` and `.tools>*{flex:1 1 100%}`, and remove `min-width:220px` from SearchBox there. |
| Medium | The empty state repeats the header's primary action ("Add documents" twice, one above the other). | web/src/pages/library.tsx (FilesPage empty) | In the empty state, keep only the button inside the empty box, or make the header one quiet. |
| Medium | Every sample event and person carries "(Sample)" in its title. Lists read "Born (Sample)", "Baptised (Sample)" … | seed sample data | Mark sample rows with one chip or column, not by appending text to the title. |
| Low | Audio has a layout shift of 0.059 while the waveforms load. | web/src/features/files/* audio row | Reserve the waveform height (fixed 40 px box) before data arrives. |

**Screen: /app/albums/split and /app/tools/12 (web/src/features/photos/AlbumSplitter.tsx)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| Medium | The hint says only "Drag a rectangle…". The keyboard route (the "+ Add a rectangle" button and arrow keys) exists, but on a 1440×900 screen it sits under the tall image. | web/src/features/photos/AlbumSplitter.tsx:206-208, 256 | Put the button row above the image, and add to the hint: "or press Add a rectangle and use the arrow keys". |

**Screen: /app/tools/2 (Phone scan)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| High | The primary button has 2.61:1 contrast (dark text on teal). The sample tag is 2.25:1. | web/src/canvas.css:274-277, web/src/canvas.css:660-672 | Use the `--on-teal` token (see foundation). For `.sample`, use `color: var(--ink2)`. |

**Screen: /app/tree, /app/tree/add, /app/people/:id (web/src/features/people/*, web/src/features/person/*)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| Medium | The person breadcrumb says "People", while the menu item and page are called "Family tree". | web/src/features/person/* breadcrumb | Use "Family tree / Anne Walsh". |
| Medium | Four stat tiles all show "0" (Papers, Photos, Recordings, Films) and take a full row above the tabs. | web/src/features/person/* overview | Hide tiles that are zero, or collapse them into one line: "No papers, photos or recordings yet — Add". |
| Low | Person cards are a `div` with a stretched, empty `<button aria-label="Open Anne Walsh">`, so middle-click or "open in new tab" does not work. | web/src/features/people/* card (`_stretch`) | Use `<Link to="/app/people/:id">` as the stretched element. |

**Screen: /app/settings (web/src/features/settings/SettingsPage.tsx, Security.tsx)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| Medium | The tab (Privacy / Sign-in and security / My data) is local state, so the browser back button and shared links cannot reach "Sign-in and security". | web/src/features/settings/SettingsPage.tsx:30 | Keep the tab in the URL (`/app/settings/security`), as person tabs already do (`/app/people/:id/:tab`). |
| Medium | Two filled teal buttons are stacked (Change password, which is disabled, and Turn on two-step sign-in). The disabled one looks almost like an enabled one in dark mode. | web/src/features/settings/Security.tsx | Make "Change password" the form's only primary button. Make two-step a secondary button. Show disabled as an outline with `--mut` text. |
| Low | The password fields have no show/hide toggle and no strength or rules hint before submit. | web/src/features/settings/Security.tsx | Reuse the sign-in password field (eye toggle) and show the rule under "A new password". |

**Screen: /app/does-not-exist**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| — | Good: a plain "Page not found" page with a Home button. | — | — |

**Screen: offline and error state (any list)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| — | Good: "Cannot reach the server. Check your connection and try again." with a Try again button (`family-audio-offline-1440.png`). | — | — |

---

## Enterprise Studio — `/studio/*`

**Screen: Studio shell (web/src/features/studio/shell/StudioShell.tsx, web/src/features/studio/context.tsx)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| High | The theme changes inside one product. Restoration, the editors, Measurements and Media force the dark shell (`useDarkShell`) while every other Studio page follows the device (light). Moving from Reading to Restoration flips the whole frame. | web/src/features/studio/context.tsx:47-52; callers web/src/features/studio/measure/ScorePage.tsx:33, web/src/features/studio/editor/EditorPage.tsx:38 | Keep the frame on the user's theme and darken only the image stage (`.stage{background:var(--ink-deep)}`). |
| High | The breadcrumb is plain text and skips a level: "Harbour Lane Archive / Postcard, front.jpg". There is no way back to the project from Reading, Restoration or Album, and nothing in it can be clicked. | web/src/features/studio/shell/StudioShell.tsx:137-140 | Make crumbs a list of `{label,to}` and render links: Workspace › Projects › Family photographs › Postcard, front.jpg. |
| Medium | The rail is icon-only with no visible labels. A tooltip on hover is the only clue, and icons such as "layers" (Batches?) and "flag" (Review) are not obvious. | web/src/features/studio/shell/StudioShell.tsx (rail items) | Show labels under the icons (64 px rail, 11 px label), or let the rail expand on hover or focus. |
| Medium | Phone bottom bar has 9+ icon-only items, and the last one is cut at the right edge (`enterprise-projects-375.png`). | web/src/features/studio/shell/StudioShell.tsx (rail at ≤700 px) | Keep 5 items and put the rest under "More". Add labels like the family tab bar. |
| Low | The Projects stat-tile sparkline and dots sit outside the card's left padding at 375 px. | web/src/features/studio/kit/StatTiles.tsx / kit.module.css | Clip the mini-chart to the card (`overflow:hidden`) and right-align it. |

**Screen: /studio/projects (projects/ProjectsPage.tsx, ProjectTable.tsx, NewProject.tsx)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| Medium | In the New project inline form, the checkbox sits about 100 px left of its label, under the field label column, and reads as an empty box (`enterprise-new-project-dialog-1440.png`). | web/src/features/studio/projects/NewProject.tsx:61-62 | Put the checkbox and text in one `label` row under the input, aligned with the input's left edge. |
| Medium | "Create project" is disabled with no hint until a name is typed. | web/src/features/studio/projects/NewProject.tsx:53 | Keep it enabled and validate on submit with "Give the project a name". |
| Medium | Grid/Thumbnails/Table switch appears above lists of 0 to 6 items, here and on Exports, Intake and People. | web/src/ui/Collection.tsx | Hide the view switch when items < 2 or when the list is empty. |
| Low | The subtitle mixes status into the sentence: "Updated just now (checks again every 15 seconds)". | web/src/features/studio/projects/ProjectsPage.tsx | Move freshness into a small muted chip at the right of the header. |

**Screen: /studio/projects/:id + Settings, Tags, Exports tabs (projects/ProjectPage.tsx, SettingsPanel.tsx, TagsPanel.tsx, exports/ExportsPanel.tsx)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| Medium | The tabs "Settings" and "Configuration" mean the same thing to a user, and the Configuration panel's chip even says "Settings for this project". | web/src/features/studio/projects/ProjectPage.tsx:102-121 | Rename Configuration to "Compare versions", or merge it into Settings. |
| Medium | The Settings form is long and its only Save is at the bottom, disabled until changed. Switching tabs or leaving loses edits without a warning (no `beforeunload` anywhere in web/src). | web/src/features/studio/projects/SettingsPanel.tsx:81 | Put a sticky save bar ("Unsaved changes · Save settings / Discard") at the bottom of the panel, and guard tab and route changes when `changed`. |
| Medium | 23 language checkboxes run in one wrapping line, which is hard to scan. | web/src/features/studio/projects/SettingsForm.tsx | Use a 4-column grid with Indian languages and European languages as two labelled groups. |
| Medium | Every export option in the Exports dialog carries a green "Working" chip, which is internal maturity language. | web/src/features/studio/exports/ExportsPanel.tsx:164-182 | Remove the chip when the export works, and show a chip only for "Not available yet". |
| Medium | On a phone the Exports dialog scrolls with the Export button below the fold. | web/src/ui/Dialog.module.css | Make the footer `position: sticky; bottom: 0` inside the dialog body. |
| High | Closing the dialog with Escape (or ×) does not return focus to "New export"; focus falls to the top of the page. This happens with every `ui/Dialog`. | web/src/ui/Dialog.tsx:19-24 | Store `document.activeElement` before `showModal()` and call `.focus()` on it in `onClose`. |
| Low | Opening the dialog puts first focus on × (Close), not on the first choice. | web/src/ui/Dialog.tsx:38 | Add `autoFocus` to the first field, or focus the first radio after `showModal()`. |

**Screen: /studio/intake (intake/IntakePage.tsx)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| Medium | The "No." column shows internal feature numbers (4, 5, 9, 10, 11, 12). | web/src/features/studio/intake/IntakePage.tsx:46 | Delete the column. |
| Medium | Both an "Open" link and a chevron open the same row, and the state chip wraps onto two lines ("Needs the reading / engine"). | web/src/features/studio/intake/IntakePage.tsx | Keep the row link and chevron and drop the "Open" column. Give chips `white-space:nowrap` and shorten the text to "Needs engine". |
| Low | Four stat tiles of 0, 0, 0 and 1 take the first screen. | web/src/features/studio/intake/IntakePage.tsx | Show tiles only when any is non-zero. Otherwise, use one line. |

**Screen: /studio/batches/:id and /studio/batches/:id/files (batches/BatchPage.tsx, files/BatchFilesPage.tsx) — code only, no batch in sample**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| Medium | Batches cannot be reached from any list: the only link is the intake row's latest batch. The sample has none, so the page cannot be found. | web/src/features/studio/intake/IntakePage.tsx:67 | Add a "Batches" list on the project Overview, and add a sample batch to the seed so the page can be reviewed. |
| Low | The page states that "Restore, Tags, Faces and Export are shown as not available". That is fine, but the step strip is 7 columns and will not fit a phone. | web/src/features/studio/batches/BatchPage.tsx:32,149 | Make the strip horizontally scroll inside its container at ≤700 px. |

**Screen: /studio/review (review/ReviewPage.tsx)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| Medium | "Assign selected" is a filled primary button shown while the queue is empty and nothing can be selected (it appears disabled, at reduced opacity). | web/src/features/studio/review/ReviewPage.tsx | Hide bulk actions until at least one row is selected. |
| Low | The empty state says "Every page and result has been checked", which is true but leads nowhere. | web/src/features/studio/review/ReviewPage.tsx | Add the action "Go to Projects". |

**Screen: /studio/files/:id/read (reading/ReadingPage.tsx)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| Medium | "Mark checked" is a disabled primary button with no reason shown. | web/src/features/studio/reading/ReadingPage.tsx | Add a muted line under it: "Type or save text first". |
| Low | The Text card shows an "Empty" chip next to an empty textarea, which says the same thing twice. | web/src/features/studio/reading/ReadingPage.tsx | Drop the chip when the textarea is visible. |

**Screen: /studio/files/:id/restoration — S5-30 (measure/ScorePage.tsx)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| High | The "Run summary (sample)" shows invented numbers (0.61 → 0.86, 4 tools ran, Rounds used 2 of 5) next to real browser measurements. The amber "Tool numbers are samples" chip sits far away at the top right. | web/src/features/studio/measure/ScorePage.tsx:147, 240-270 | Do not show sample numbers. Replace the card with "Not connected — the restoring engine reports these numbers" until real ones exist. |
| Medium | The "Enhanced (sample preview)" label sits over the photo's own frame number, and the prose ("try, score, keep the best") is set in DM Mono. | web/src/features/studio/measure/ScorePage.tsx (labels), measure CSS | Put the labels outside the image (a caption row) and use the sans font for prose. |
| Medium | Forced dark frame (see shell). | web/src/features/studio/measure/ScorePage.tsx:33 | Remove `useDarkShell()`. |

**Screen: /studio/files/:id/album (files/AlbumPage.tsx)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| Medium | The same keyboard and fold issue as the family album splitter, because they share one component. | web/src/features/photos/AlbumSplitter.tsx:206-208 | See the family album splitter row above. |

**Screen: /studio/workflows (workflows/WorkflowsPage.tsx)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| High | "Who approves" is one flat table of dozens of rows that repeats each kind of work four times, with 128 targets under 44 px on a phone. The selects carry long nested labels ("The usual approver (Admin, and the person pictured if alive (consent))"), and on a phone the table is clipped mid-select. | web/src/features/studio/workflows/WorkflowsPage.tsx:69-90 | Group by kind of work: one card per kind, with four labelled selects inside (Run / Correct / Accept / Export). Shorten the option text to "Admin + the person (if alive)". |

**Screen: /studio/people (people/PeoplePage.tsx)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| Medium | The column header "Do" is unclear, and the row action "Delete face data" is a teal link-style button, the same colour as safe actions (it does ask before deleting). | web/src/features/studio/people/PeoplePage.tsx:73; web/src/features/photos/FaceRules.tsx:88-91 | Rename the column "Actions". Style Delete with `--red` text and keep the inline confirm. |
| Medium | Five header links in a row ("Family tree and at a glance · Add people from records · Research projects · Find duplicate profiles · Face settings") compete with the page title. | web/src/features/studio/people/PeoplePage.tsx | Keep one primary action ("Add people from records") and move the rest into a "More" menu. |
| Low | CLS 0.095, the highest in the app: the faces banner appears after the table has rendered. | web/src/features/studio/people/PeoplePage.tsx | Reserve the banner's height while its data loads. |

**Screen: /studio/projects/does-not-exist, /studio/files/nope/read**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| Low | Good plain error pages. The h1 of the bad file id says "This page could not load.", although the file does not exist. | web/src/features/studio/reading/ReadingPage.tsx | Use "This file is not here." and add a link back to Projects, as the project page already does. |

**Screen: Checker (priya.nair) /studio/review, /studio/projects**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| Low | Same as the Admin views. The role correctly hides New project. | — | — |

---

## Archives — `/app/home`, `/studio/collections`, `/studio/reading-room`

**Screen: archives shell (web/src/shell.tsx)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| High | One audience gets two different frames under `/studio/*`. Collections and Reading room use the family sidebar shell, while Projects uses the Studio rail shell, so the logo, search and menu all move when you switch. | web/src/app.tsx:128-129 vs web/src/features/studio/routes.ts | Render /studio/collections and /studio/reading-room inside StudioShell, or move them to /app/collections. |
| Medium | Collections and Reading room both use the generic sparkle icon, because they are missing from `ICON_FOR`; sparkle also means AI and Memory Fun. | web/src/shell.tsx:24-46, 94, 273 | Add `'nav.collections': 'layers'` and `'nav.readingroom': 'book-open'` (or similar lucide icons) to `ICON_FOR`. |
| Medium | On phones the archives top bar has no search icon; the family shell has one. | web/src/shell.tsx:158 (search shown only via `canSearch` + `.hide-m`) | Show the search icon button at ≤700 px for archives as well. |

**Screen: /studio/reading-room (web/src/features/archives/ReadingRoomPage.tsx)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| Medium | With 0 records and no search typed, the empty state says "Nothing matches. Try fewer words." | web/src/features/archives/ReadingRoomPage.tsx:99 | When the search is empty, say "No records are open yet. A record opens here once it is checked and old enough to be public." and add a link to Collections. |

**Screen: /studio/collections (web/src/features/archives/CollectionsPage.tsx)**
| Severity | Issue | Where | Fix |
|---|---|---|---|
| Low | Grid cards are 70 % placeholder icon for collections with 0 items. | web/src/features/archives/CollectionsPage.tsx | For empty collections, use a compact card (no 200 px image well). |

---

## Top 10 fixes, by impact

1. **Tablet sign-in and sign-up.** Below 1024 px use the one-column board: `web/src/pages/authBoards.tsx:25` and `web/src/app.css:521`. (Critical)
2. **Tablet family and archives shell.** Add a ≤1024 px step that collapses the sidebar to a rail and hides RootsBar pills, so the account menu, bell and Add stay on screen: `web/src/shell.tsx:145-200` and `web/src/canvas.css:942-972`. (Critical)
3. **Phone list toolbar overlap.** Stack search, Sort and the view switch at ≤700 px: `web/src/ui/Collection.module.css:8-21,426` and `web/src/ui/SearchBox.module.css:5,29`. (High)
4. **Accessible names include visible text** (axe serious on every page): `web/src/shell.tsx:176,197`, `web/src/shell/RootsMenus.tsx:17`, `web/src/features/home/TimeRibbon.tsx:90`, `web/src/features/studio/shell/StudioShell.tsx:163`. (High)
5. **Dialogs return focus to their trigger on close**: `web/src/ui/Dialog.tsx:19-24`. (High)
6. **Sign-in errors go on the right field, with client-side email validation, and the fake-value placeholders are removed**: `web/src/pages/authBoards.tsx:201-205` and `server/src/http.ts:94`. (High)
7. **One theme per product**: remove `useDarkShell()` and darken only the image stage: `web/src/features/studio/context.tsx:47`, `ScorePage.tsx:33`, `EditorPage.tsx:38`. Put the archives pages in one shell: `web/src/app.tsx:128-129`. (High)
8. **No sample numbers shown as results on Restoration**: `web/src/features/studio/measure/ScorePage.tsx:147,240-270`. (High)
9. **Clickable, complete Studio breadcrumbs**: `web/src/features/studio/shell/StudioShell.tsx:137-140`. (High)
10. **Fix `--on-teal` contrast and the overlapping sample tag**: `web/src/canvas.css:274-277` and `web/src/app.css:92-96`. (High/Medium)

## Design-system changes that fix many issues at once

- **Tokens.** Add `--fs-12/14/16/20/24/32`, `--sp-1..8` (4 px), `--r-pill`, `--on-teal`, `--brand-cyan` and `--ink-deep` to `web/src/tokens.css`. Alias `--d-*/--e-*` to motion.css's `--dur-*/--ease-*`. Add stylelint rules that reject raw hex and px font sizes outside tokens.css.
- **One Button.** Migrate the 57 `className="btn …"` uses to `ui/Button`, then delete the global `.btn` rules in canvas.css and app.css.
- **One PageHeader.** `studio/kit/PageHeader.tsx` re-exports `ui/PageHeader`.
- **Breakpoints.** Define `--bp-phone: 700px` and `--bp-tablet: 1024px` (as a documented constant, since CSS variables cannot be used in media queries). Every shell and board gets a tablet rule.
- **Collection.** Hide the view switch for fewer than 2 items. Make the empty state take `{title, body, action}` so pages cannot repeat the header button or show a search message when nothing was searched.
- **Dialog.** Restore focus, give a sticky footer on phones, and focus the first field on open.
- **Crumbs.** `useCrumb` takes a path list and StudioShell renders links.
- **Form errors.** The API returns `{field, message}`. TextInput shows `aria-invalid` and `aria-describedby`, so every form puts errors on the right field.

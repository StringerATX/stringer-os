# Stringer OS — Project Context (for Claude Code)

This file is the handoff brief. A fresh Claude Code session should read it top to
bottom and be able to continue exactly where the last one left off.

> **SECURITY:** This repo is **public**. Do **not** commit access tokens, crew
> emails, or client/financial data. Real tokens + emails live only in the deployed
> Apps Script `Code.gs` (and with Mac). The committed `Code_final.gs` has them
> replaced with `REDACTED_*` placeholders. See `.gitignore` for files kept local.

---

## What Stringer OS is

A mobile web app for **Stringer Industries LLC** (commercial general contractor,
Austin TX). It runs the field operation: projects, tasks, schedule, shopping/
materials, a people/subs CRM, personal checklist, creative ideas, and a universal
capture **Inbox with triage**.

- **Owner:** Mac (role `owner`, sees everything)
- **Crew:** Christian, Mitchell (role `crew`, see their own tasks + schedule + shopping)
- **Office/work:** Tracy (role `work`) - **access removed 2026-12-06**, no token

## Architecture

Google Sheet = database · Apps Script = JSON API · GitHub Pages = frontend host.

- **Sheet (database)** — ID `1JoUPnPHXrhj6D5XEy86vdw6iuvopk7XlDq-c9wXaNhs`
  Tabs: `PROJECTS`, `TASKS`, `SHOPPING`, `SCHEDULE`, `PEOPLE`, `VOICE_INBOX`,
  `MAC_PERSONAL`, `MAC_IDEAS`, `LIST` (hidden dropdowns), plus auto-created
  `TASKS_ARCHIVE`, `SCHEDULE_ARCHIVE`, and `TASKS_BACKUP_<stamp>` (from cleanup).
- **Apps Script (API)** — single file `Code.gs`, bound to the sheet
  (Extensions → Apps Script). Deployed as a web app, "Execute as me / Anyone can
  access". Source of truth committed here as **`Code_final.gs`** (redacted).
  The live exec URL is the `API` constant in `index.html` (source of truth).
- **Frontend** — `index.html`, vanilla JS, no framework/build. Hosted on GitHub
  Pages: `https://stringeratx.github.io/stringer-os?t=<TOKEN>`. Fetches the API on
  load, holds state in global `S`, renders via `innerHTML`, writes optimistically.

## Auth / tokens

Access is by `?t=<token>` URL param. There are three per-user tokens — owner (Mac) and
two crew (Christian, Mitchell). Tracy's work token was removed 2026-12-06. **The token values and their
format are intentionally NOT documented here** — get them from Mac or the deployed
`Code.gs` `TOKENS` map. The token is the *only* security and the exec URL is already
public in `index.html`, so never publish a token or anything that reveals its
format (it would make them guessable).

## API pattern

`GET` the exec URL with a token:
- **No `action`** → returns the full app data as JSON (`user, projects, tasks,
  shopping, schedule, personal, ideas, people, voiceInbox, tasksArchive, trades`).
- **`&action=X&...params`** → a write. Actions currently supported:
  `updateTaskStatus, updateTaskPriority, updateTaskNotes, updateTaskDescription, deleteTask,
  restoreTask, updateTaskAssignee, toggleShoppingStatus, addTask, addShoppingItem,
  updateScheduleEntry, addScheduleEntry, deleteScheduleEntry, savePersonalItems,
  saveIdeas, updateTaskToday, addPerson, updateLastContact, updatePersonType, addVoiceEntry,
  processVoiceEntry, addProject, archiveDoneTasks` (owner only, `days` param, default 30),
  `updateShoppingItem, deleteProject` (owner only), `updateProject` (owner only).

To hit the API from a script, URL-encode params (e.g. `curl -sSL -G "$EXEC"
--data-urlencode "t=$TOKEN" --data-urlencode "action=addTask" ...`).

## Deployment process

- **Frontend:** edit `index.html`, commit + push to `main`. GitHub Pages serves it.
  Pages caches hard — append `&v=<n>` to the app URL to bust cache when verifying.
- **Backend:** Apps Script → open `Code.gs`, replace all with the current
  `Code_final.gs` contents (restore the real tokens/emails first!), **Save**, then
  **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy**.
  This keeps the same exec URL. **You MUST cut a New version or the live API keeps
  running the old code.**

## Deployment gotchas (learned the hard way)

- **Row 1 is frozen on every tab.** A sort once pushed the header into the data and
  broke everything. Never unfreeze / never let headers get sorted into rows.
- **Backend edits need a New deployment version** to go live.
- **GitHub Pages caches aggressively** — bump `&v=` when verifying.
- **Exact enum case:** Priority = `HIGH/MEDIUM/LOW`; Status = `NEW/IN PROGRESS/
  ON HOLD/DONE`. The app matches exactly.
- **ASCII only when writing via the API.** Non-ASCII (em-dash `—`) got mangled to
  `�` through the curl path. Use plain hyphens.
- **Date/time cells** in SCHEDULE are plain-text formatted (`@`) so Sheets doesn't
  auto-convert them; `addScheduleEntry`/`updateScheduleEntry` set `@` before writing.
- Deleting a task/schedule entry **archives** the row (to `TASKS_ARCHIVE` /
  `SCHEDULE_ARCHIVE`) before removing — nothing is hard-deleted.

## Current feature status (as of 2026-08-31)

**MATERIAL DETAIL PAGE + PROJECT EDIT/DELETE - LIVE (Version 42, 2026-11-05 1:49 PM).**
Backend deployed by Claude patching the Monaco editor in Chrome; Mac did not touch it.
Verified live against both tokens: owner gets `not found` on `updateShoppingItem`,
`deleteProject` and `updateProject` with a bogus id (so the actions route), and a crew
token gets `owner only` on all three of `deleteProject`, `updateProject` and `addProject`
(so the gates hold). **Version 41 is the rollback.**
Mac's framing, and it is now the rule: **every tab should have a list and a tile
view, and everything you click into should behave the same way across the app.**
Build to that, not to one-off layouts.

- **`rShopping` never called `layBar()`.** The SHOPPING tab had no toggle button at
  all, so it silently inherited whatever layout was last set on another tab. That
  was the bug Mac hit when he said materials "aren't a tile right now." Fixed.
- **New material detail page** (`rMatDetail`, `openMat`/`closeMat`, `saveMat`), with
  scroll restore, same shape as the task detail page. Material, Project, Trade, Qty,
  UnitCost, Vendor and Notes are all editable, plus NEEDED/BOUGHT buttons, a line
  total, and an Open Link button when Notes holds a URL.
- **No schema change was needed.** SHOPPING already carried `UnitCost` and `Notes`;
  they were simply never surfaced. Check the sheet before assuming a migration.
- **Shopping rows now carry the project name**, colored by project, and `shX(s,hideProj)`
  takes a flag so rows inside a project detail do not repeat that project's own name.
- **Shopping filters are two dropdowns, not chips (2026-11-05).** Vendor and project
  chips were ~19 buttons that wrapped into a 440px-tall header on a phone, pushing the
  actual materials off the screen. They are now two `<select>` elements side by side.
  **They STACK rather than replace each other** — `S.sf` went from `{type,value}`
  (either/or) to `{vendor,project}` (both optional, both applied). Two dropdowns that
  silently cleared each other would read as broken. Measured on a 390x844 phone with
  8 projects and 10 vendors: first material moved from y=440 to y=239, and visible
  materials went 5 -> 7. Mac's real sheet has more projects, so the saving is larger.
- **`shList` mirrors `tiList` deliberately.** The checkbox stays its own tap so a list
  can still be ticked off in a store, and only the text opens the detail page. Do not
  "simplify" this into a plain `lrow`, it costs one-tap buy-off.
- **`updateShoppingItem` and `updateProject` look columns up from the header**, not by
  fixed index, and only write the fields actually sent. A partial call cannot blank the
  rest of the row and an inserted column cannot silently write the wrong cell.
- **`deleteProject` archives to `PROJECTS_ARCHIVE` then removes**, same as `deleteTask`.
  Tasks and materials are **deliberately not cascaded** — their rows stay in TASKS and
  SHOPPING so no work history vanishes with the project row. The confirm strip on the
  tile says how many rows will be left pointing at a gone project.
- Project delete lives **outside** the `.pcard`, because that card's own onclick opens
  the project and anything clickable inside it navigates instead of confirming.
- **SECURITY: `addProject` was never owner-gated in the backend.** The UI button has
  been owner-only since 11-03 but any crew token could post the action directly. Closed
  in this deploy, along with gates on `deleteProject` and `updateProject`. `updateProject`
  matters most: Budget and Actual are stripped from the crew payload entirely, so a crew
  token must not be able to write figures it is not allowed to read. **Any new write
  action needs its own server-side role check — the UI is not a gate.**
- People and Inbox gained the toggle. **Mac and Rhythm deliberately did not** (time-ordered
  checklists, a tile/list switch there changes nothing useful). Schedule deferred by
  agreement: doing it right means rethinking it, not bolting a toggle on.
- Verified: 44 backend logic checks against stubbed Apps Script objects (including every
  owner gate and the header-lookup behavior) and 42 checks in Chromium covering both
  layouts, the save and revert paths, and owner vs crew gating. No page errors.

**CALENDAR IS CHEAPER THAN THE ROADMAP SAYS (found 2026-11-05, not built).** Roadmap #3
and daily-plan blocker #3 both say the calendar is not connected and imply an external
server. **Apps Script has `CalendarApp` built in and this web app already runs "Execute
as me," so `getAppData_` can read Mac's calendar directly.** No OAuth dance, no hosted
service. Mac asked for Google Calendar items to show up in the app's SCHEDULE tab and
that is now a small job, not a big one. **It was deliberately NOT put in Version 42**,
because adding `CalendarApp` adds a new OAuth scope, which forces a re-authorization of
the deployed web app. If that goes wrong the exec URL starts failing for everyone, so it
deserves a deploy where the scope change is the only variable.

**CREW SEE PROJECTS, MONEY STRIPPED SERVER-SIDE - LIVE (Version 41, 2026-11-03 4:55 PM).**
Mac decided crew get every project field except the dollars.

- **Budget and Actual are removed from the PAYLOAD in `getAppData_`, not hidden in
  the UI.** This is the whole point and must not be "simplified" later. The token
  is the only security on this app and the exec URL is public in `index.html`, so
  a field left in the JSON is readable by anyone who opens the API directly. A
  frontend-only hide would protect nobody.
- Crew nav gained a PROJECTS sub-tab. They can open project detail and add tasks
  into a project. They cannot add projects - that button is owner-gated.
- `PercentComplete` used to live inside the money strip and would have vanished
  with it, so it now renders in its own strip when Budget is absent.
- Verified live against both tokens: owner gets 20 projects with Budget; Christian
  gets the same 20 with keys Client, Color, ID, InspectionsReq, Jurisdiction,
  Location, Name, PercentComplete, PermitNum, Status and no figure anywhere in the
  payload.

**Tiles/List toggle is now on every list, not just Today.** Project list, project
detail tasks and materials, shopping, and creative all route through a `tiX()`
style picker (`ti`, `tiD`, `shX`, `iX`) so the two layouts cannot drift. All of
them share one `lrow()` row shape. Remembered per device in `localStorage`
`sos_layout`. **Any new list must go through a picker, not call its tile renderer
directly.**

**`Crew` is now a real entry in `assigneeNames()` and the default in the add-task
pickers.** A task assigned to Crew already reached both Christian and Mitchell
through the server-side filter; what changed is that assigning to both is now the
default and naming one person is the deliberate act.

**THE TODAY FLAG - LIVE (frontend + backend Version 40, 2026-11-03 2:33 AM).**
Mac opened the STRINGER tab and found "100 something things". He was right, and
the view was worse than the data: it rendered every HIGH task and then every open
task underneath, so HIGH items appeared twice and the screen ran to ~150 rows
against 107 open tasks. On top of that **44 of the 107 are marked HIGH** - priority
had been used to mean "this matters", not "this is next" - so sorting by priority
moved almost nothing.

- **TASKS col 14 `Today` holds a DATE, not TRUE/FALSE.** A boolean would need
  something to clear it overnight, which is the exact trap roadmap #2 fell into. A
  date just stops matching tomorrow. **Do not "fix" this into a flag.** The column
  is auto-created on first use, same as `CompletedAt`.
- New action `updateTaskToday(id, on)`. Anything but `false`/`0`/empty sets today.
  `getAppData_` runs `Today` through `plainCell_` so a column that loses its `@`
  format and comes back as a Date still compares correctly.
- TODAY is now **Today / In progress / Everything else**, with Everything else
  collapsed into per-project groups carrying a count and a high count.
- A star on each row and a button on task detail toggle the flag. Optimistic write,
  reverts with a message on failure.
- **Tiles/List layout toggle**, remembered per device in `localStorage` key
  `sos_layout`.
- Verified: 21 backend logic checks against stubbed Apps Script objects, 23 checks
  in Chromium, and a live API probe confirming all 107 tasks carry `Today` as a
  string. Backend deployed by Claude driving the Apps Script editor in Chrome; Mac
  did not touch it.

**Who sets the flag:** Mac's intent is that he and Hazel decide together what
tomorrow looks like and mark those rows, with everything else lining up behind it.
The star is for in-the-moment changes, not the main path.

**THE DAY PLAN — LIVE (frontend + backend Version 39, 2026-11-02 11:44 PM).**
The MAC tab is now the day, not a list of responsibilities. Backend deployed by
Claude driving the Apps Script editor in Chrome; Mac did not touch it.

- **The day starts when Mac taps "Start my day", not at a fixed hour.** The wake
  stamp is `localStorage` keyed `sos_wake_<YYYY-MM-DD>`, so it is per-device and
  needs no backend. **This is also what killed roadmap #2:** a new date simply has
  no stamp, so there is nothing to reset overnight and no trigger to miss.
- **Rhythm ticks are a date, not a flag.** `isDone()` reads `LastDone === today`
  for rhythm rows, so tomorrow starts clean. Responsibilities (`p*`) are one-off
  and keep the plain `done` boolean. **Do not "fix" this by unifying them.**
- **`Slot` holds minutes after wake** (a plain number), or `CLOCK:HH:MM` for a wall
  time that does not move, or `ANYTIME` / `ONSITE` / `ASNEEDED`. `Days` blank means
  daily, otherwise a day list like `Thu`. This replaces `rhythmHour()`, which
  regexed the hour out of the description text and moved if the wording changed.
  `rhythmHour` is still used by the old RHYTHM tab and is still fragile.
- **`Active=FALSE` hides an item without deleting it.** Some rows are
  switched off on purpose. Flip them back on when they apply again. The point is
  that the day must not open with a list of failures.
- `pd1` (8am wake anchor) retired via Active=FALSE - the wake stamp replaces it.
  `pd5` reworded from "9:30am to noon" to "2.5 hours" since Slot now carries time.
  `pd23` breakfast added (Blender First shake, or 2 eggs and avocado) at +105.
- **The Work block is priority order, not today order**, and says so on screen.
  TASKS still has no date column. Giving Mac's own tasks a date or Today flag is
  the next real piece.
- Verified in Chromium against the live data shape: timeline off a 9:00 wake put
  each row at its right offset from wake,
  inactive rows hidden, day-of-week rows correct for the actual weekday, stale
  September `done` flags ignored, a LastDone of today reads done and an older one
  resets, and responsibilities kept their flag. No page errors.

**Where the live script actually is:** project `17fQKFbpZe6mdpNVl-ANQKD3LMz-AkUlFXNsI-1T6_L9WMdrioFItMqvt`,
**renamed "Stringer OS Backend" on 2026-11-05**, so it is no longer ambiguous. The
other project, still called "Untitled project" in script.google.com/home/my, is the
stale July duplicate the Aug audit said to delete. **If you see "Untitled project",
you are in the wrong one.**

**Hide-finished + archive everywhere — frontend LIVE (2026-11-02), no backend change.**
- **Project tiles carry a status badge.** `SC` gained the project statuses actually
  in use (COMPLETE, CLOSED, CANCELLED, PLANNING, SCHEDULING, ONGOING, AWAITING
  PAYMENT, COLLECTIONS); before this only task statuses were mapped, so the
  detail-page pill fell back to grey for every project status.
- **Finished projects are hidden** behind a "Show finished (n)" chip. The hidden set
  is `PDONE` = COMPLETE/CLOSED/CANCELLED/DONE. **AWAITING PAYMENT and COLLECTIONS
  are deliberately NOT in it** — a finished job you have not been paid for has to
  stay visible. Do not "tidy" them into PDONE.
- **MAC and CREATIVE items archive instead of vanishing.** Archiving prefixes the
  row's category with `archived:` (`isArch`/`baseCat` helpers), so the original
  category survives, the row is never removed from the sheet, and restore is one
  tap. Archived items drop out of MAC, RHYTHM and every creative filter chip,
  behind a "Show archived (n)" toggle. This needed no schema change because
  `savePersonalItems` and `saveIdeas` already rewrite their whole tab from the
  array the app sends.
- `rmI` (the old hard-delete for ideas) is still defined but **nothing in the UI
  calls it** — the × now calls `archI`.
- Verified in Chromium against stub data before push: cancelled project hidden then
  shown on toggle, AWAITING PAYMENT stayed visible, archived personal item hidden
  from both MAC and RHYTHM, archived idea hidden from all chips, no page errors.

**Live (frontend pushed + backend deployed):**
- Task detail page: description (editable), notes (editable, renders an "Open
  Attachment" button for URL notes), status buttons, notes preview in lists.
- Delete-with-archive + "Recently deleted" **restore** (undo) on the Today view.
- Schedule tab: day-grouped, per-person colors; owner adds/edits/deletes; owner can
  edit person/location/date/project; crew edit their own times/notes/status.
- **Inbox + triage** tab (owner): capture → triage each item into Task / Material /
  Idea / Schedule / Personal / Contact (or Dismiss). Capture tag (MAC/STRINGER/
  CREATIVE/PEOPLE) pre-selects the destination. Frontend-only (reuses add-actions).
- Shopping, projects, people CRM, personal checklist, creative ideas.

**Assignable subs — LIVE (deployed 2026-08-06).** People carry a `Type`
(Crew/Sub/Vendor/Client/Contact); assignee pickers = crew + Sub/Vendor people; task
detail has a **Reassign** control; People tab sets Type + trade. Backend has
`updateTaskAssignee`, `updatePersonType`, `addPerson` type. Tagged: Arnold=Sub/
Electrician, Josh Burleson & Mauro=Sub, Christian/Mitchell/Eric=Crew.

**Per-person task view — LIVE (deployed 2026-08-28).** In `getAppData_`, every
non-owner role is filtered to their own tasks: crew (Christian/Mitchell) see tasks
where `AssignedTo == their name` **or** `AssignedTo == "Crew"`; Tracy (`work`) sees
only her own. Deployed as a new version on 2026-08-28 and confirmed with Tracy —
she sees **8 distinct tasks** (after the Aug 31 dedupe; an earlier note said 7).
There is no UI filter control and none is needed — the filtering is server-side in
`getAppData_`. Do not "fix" this by adding a client-side assignee filter.

**Crew day view - frontend LIVE (2026-09-28), no backend change.** Phone-first
"today + next workday" view for one person, built into the existing `rToday`:
- Crew (Christian/Mitchell) now land on **MY DAY** (was MY TASKS). The owner gets a
  **CREW** sub-tab (between PROJECTS and SHOPPING) with a Christian/Mitchell picker.
- Tasks have no date column, so the SCHEDULE places them: a task on a project the
  person is booked at today goes under TODAY, the next workday's project under
  TOMORROW (Fri/Sat show NEXT WORKDAY = Monday), everything else under OPEN.
  Person match = `AssignedTo == name` or `"Crew"` (same rule as the server filter).
- 48px checkboxes write `updateTaskStatus` DONE; the row stays struck through for the
  session and a second tap restores the previous status. Failed writes revert + alert.
  Tapping the text opens the normal task detail page.
- Functions: `rCrewDay`, `crewTasks`, `crewItem`, `crewTick`, `nextWorkday`. The
  sub-nav now scrolls sideways at phone width (5 owner tabs no longer fit at 375px).
- It is only as good as the SCHEDULE: if nobody is booked, every task sits in OPEN.

**Rhythm tab + editable Priority — frontend LIVE, backend PENDING DEPLOY (2026-09-02).**
- **RHYTHM tab** (owner nav, between MAC and STRINGER) renders the MAC_PERSONAL daily
  rhythm as a time-ordered day. MAC is now "Responsibilities" and shows only the
  non-rhythm rows. A row counts as rhythm if its id starts with `pd` or its text names
  a time. Hours are parsed from the text; ones only implied ("morning", "after
  dinner") are inferred and shown with a `~`, and rows with no time at all go to an
  **Anytime** block rather than being given a made-up hour.
- **Priority is editable** in task detail, same button pattern as Status. This needed a
  new backend action `updateTaskPriority` (writes TASKS col 6). Live since the
  2026-09-16 backend redeploy. If the buttons ever revert and alert again, the
  backend is on an old version.
- **`savePersonalItems` hardened** in the same deploy (live 2026-09-16) — see the
  MAC_PERSONAL corruption note below.
- **DONE snaps back to the list (2026-09-16).** Tapping DONE on the task detail page
  closes the page and returns to the list you came from at the same scroll position,
  so the next task sits where the finished one was. Other statuses stay on the page.
  `openTask` records `S.listScroll`; `closeTask()` restores it and is also what the
  back arrow and delete use.
- **Readability pass:** the two secondary greys were failing on the dark ground
  (`#6b6860` ~3.5:1, `#3a3a36` ~1.7:1); now ~10:1 and ~6.3:1. Type scale raised
  throughout (9->13, 11->14, 13->16px). Because the palette got lighter, white-on-colour
  broke for the light badges — `onColor()` now picks dark or white per background.
- **Desktop layout** is CSS-only: at **>=720px** `body` drops its max-width entirely
  (`max-width:none`) and `.pad` becomes an auto-fill grid — 320px min columns, 400px
  above 1600px. Cards opt *in* to columns; everything else spans full width by
  default, so detail views cannot column-split. Line length is capped at 900px on
  `.td-desc`/`.td-notes` only, where long lines actually hurt.
  **Do not raise the 720px breakpoint.** It shipped at 900px on 09-02 and did not
  work: a browser window that is not maximised, or a laptop at 150% Windows display
  scaling, reports under 900px of CSS width even on a large monitor (measured: 887px),
  so those machines silently kept the 480px phone column. There is no max-width above
  the breakpoint on purpose — on a monitor this fills the screen like a spreadsheet.

**Data: synced 2026-11-02 from the Hazel ops chat, via the Sheets API rather than
this app's own actions.** What changed, so a later session is not surprised:
- **PROJECTS rewritten** (20 rows): status and percent complete brought up to date,
  Stone Oak's **duplicate row merged** (two rows shared the ID `alamo-stone-oak`), and
  four missing projects added (Wilder House, Myers Creek Building 1 and 2, Alamo
  Lakeline). Money figures live only in the sheet, never in this public repo.
- **Archive sweep run by hand**, NOT via `archiveDoneTasks`. 81 DONE rows moved
  TASKS -> TASKS_ARCHIVE (181 -> 104 live), and all 64 SCHEDULE rows (all dated
  Aug 3 - Oct 5) moved to SCHEDULE_ARCHIVE, which was nearly empty. Both stamped
  `DeletedAt` 2026-11-02 + a reason. **It ignored the 30-day rule and moved every
  DONE row regardless of date**, so "Recently deleted" on the Today view will show
  those 81 until real deletes push them down. Same cosmetic side effect as the
  09-15 sweep.
- **Two Tracy rows were marked DONE but are not done** and got swept into the
  archive. Treat DONE flags on Tracy-assigned rows as unverified.
- **4 Rosette tasks added** (rows 183-186): balcony handrail design/fab/weld/install
  broken out of the old Aug 17 install-push row; pathway lighting sample for Matt,
  consolidating four scattered stale lighting tasks; tech room door won't close
  because the hardwood is too high, trim the doors (Matt asked 11-02); schedule the
  walkthrough for the June 2027 League of Women Voters office -> control/board room
  conversion.
- SHOPPING: the plexiglass line was on `alamo-park-north` but the work was **Stone
  Oak** scope; moved and marked BOUGHT.

**Data:** synced through 2026-09-28 (evening sync from the laptop: bee-caves checklist split into
Arnold/Mac tasks, Aurora pushed to week of 10/12, 10/5 San Antonio trip for
Christian + Mitchell, Rosette/Birol/Mueller updates, admin tasks, Oct 2-8
travel on the SCHEDULE). Before that 2026-09-22 (TASKS 138 -> 149) and 2026-09-15 (housekeeping pass: archive sweep 212 -> 133 tasks,
shelving install / TW full clean / Lori 9/12 flipped DONE; Tue-night reconcile: Terrible Wine opened 9/14,
public Fri 9/18; Aurora framing day; MAC_PERSONAL regimen rewritten to pd13-pd22).
Earlier: 2026-09-10 (Thu-night reconcile via the live API: new
`aurora-bakery` project, Terrible Wine CO issued 9/8 + soft open Mon 9/14, bee-caves
pole/draw status, Metro, Rosette, Park North, admin items). TASKS went 166 -> 164 on
2026-08-31 (6 rows flipped to DONE from the ops chat, 2 duplicate Tracy rows
archived). `VOICE_INBOX` is currently empty.

**MAC_PERSONAL corruption — root cause found and fixed 2026-09-02. READ THIS.**
The tab has now been mass-deduped three times (72 -> 18 on 08-24, 18 -> 17 on 08-31,
then **41 -> 15 on 09-02**). It was never a one-off: `savePersonalItems` did
`clearContents()` followed by one `appendRow()` per item, with no lock. Every
checkbox tap posts the whole array, so two taps in quick succession interleave and
appends land against a half-cleared sheet. By 09-02 it held **41 rows across only 14
distinct ids** (`pd5` x6, `pd1`/`pd3`/`pd4` x5) and had **destroyed three rows
outright** — `pd7` Guitar practice, `pd9` Creative work or drawing, `pd12` Nina Day.
Fix (in the pending deploy): take a `LockService` document lock and write the whole
block in ONE `setValues` call; the frontend also collapses duplicates on read via
`dedupePersonal()`, so a dirty sheet can no longer reach the UI. **`saveIdeas` got
the same treatment on 2026-11-03** (Version 40) — document lock, one `setValues`,
and Body/Link read first and carried through so an archive tap cannot blank them.
The 09-02 clean-up restored the 3 lost rows, dropped `p3` and `p4` (Jul 25 originals
restated by the Jul 29 `pd*` set: `p3` reworded `pd1`, and `pd2` already contains
"property loop"), and reset the 12 rhythm rows to not-done. **Current state: 15 rows
— 12 rhythm (`pd*`) + 3 responsibilities (`p2`, `p5`, `p8`).** One detail was lost
with `p4`: its "min 2x" target for the morning property loop is not in `pd2`.

## Sheet tabs — canonical vs archive (audited 2026-08-31)

11 tabs. Know the difference before touching any:
- **TASKS** (164 rows as of 2026-08-31) = the ONE canonical task list; the app reads
  only this.
- **TASKS_ARCHIVE / SCHEDULE_ARCHIVE** = the delete-with-archive feature (soft-deleted
  rows carry `DeletedAt`/`DeletedReason`). **Keep them** — not duplicates.
- **`TASKS_BACKUP_<stamp>` is GONE.** That stale Aug-3 pre-cleanup snapshot was
  deleted 2026-08-28 via `removeStaleBackup.gs` (`listTabs()` verified first), and
  its absence was re-confirmed against the sheet on 2026-08-31. If anyone ever
  reports "two task lists" again, a leftover backup tab is the thing to look for.
- Full set: PROJECTS, TASKS, SCHEDULE, SHOPPING, PEOPLE, VOICE_INBOX, MAC_PERSONAL,
  MAC_IDEAS, LIST, TASKS_ARCHIVE, SCHEDULE_ARCHIVE.

## Source of truth

- **The ops chat is named "Hazel Jones."** It is the **source of truth for task
  status.** The sheet is the database; Hazel is where status actually changes first.
  When they disagree, Hazel wins — reconcile the sheet to the chat, not the reverse.
  Hazel also authored `idea-vault-spark-lines.md` (Drive, Writing folder), which
  holds the full descriptions behind every `MAC_IDEAS` title.

## MAC_IDEAS (idea vault)

- `MAC_IDEAS` holds 30 entries. i29 "Back to Even" was added 11-02 and i30 "Monkeys
  Figured Out Answers" on 11-05. It was **titles only** until 2026-11-03, when the
  full descriptions were lifted out of **`idea-vault-spark-lines.md`** in Drive
  into the new `Body` column. That doc is still the origin and still worth reading,
  but the sheet is no longer a list of bare names.
- Categories in use: `Film` (8), `Essay / TikTok` (10), `Art` (6),
  `Infrastructure` (2), `Venture` (3), `Music` (1). **`Venture` replaced the old
  `Business`** category. The filter chips **are** hardcoded in `index.html` as the
  `IC` array (~line 199) — adding a category to the sheet without adding it there
  leaves those ideas visible only under the "All" chip. `IC` was updated 2026-08-31.
- IDs are `i1`..`i30`. **`CreatedAt` is NOT plain `YYYY-MM-DD` in the sheet**, whatever
  an older note said: every row holds a long JS date string like
  `Thu Nov 05 2026 00:00:00 GMT-0600 (Central Standard Time)`. Match that format when
  appending, and let `plainCell_` normalize it on read. The `saveIdeas` action
  takes a JSON array in the `ideas` param and **rewrites the whole tab** — there
  is no per-row idea edit.
- **`Body` and `Link` added 2026-11-03.** `Body` holds the full idea text, `Link`
  the origin chat or a Drive doc. All 28 bodies were populated on 11-03 from
  `idea-vault-spark-lines.md`; 25 carry a link (Hazel Jones, Nina's World and
  thatdopegirl have no single source). Longest body is ~1,900 chars.
- **The creative tab is tiles now**, each opening a detail page with the full body,
  an Edit box and an Open-the-source button.
- **`ideasPayload()` is mandatory for any new `saveIdeas` caller.** `saveIdeas`
  travels as a GET query string and 28 full bodies would blow the URL length, so
  `ideasPayload()` strips every body and lets the backend carry them through from
  the sheet. The one body being edited is the exception. Calling
  `JSON.stringify(S.ideas)` instead will either truncate the request or wipe every
  idea's text.
- `rmI` is still defined, still unreachable from the UI, and is now doubly unsafe:
  it hard-deletes AND skips the carry-through. Do not wire it up.

## Operational context (drives coordination)

- **Jurisdictions differ — keep separate.** Terrible Wine = **City of Austin**.
  bee-caves (the parking-lot job / Rollingwood / Chris Francis) = **City of Westlake
  Hills** (different inspectors/permits). PROJECTS has a `Jurisdiction` column but
  there's **no `updateProject` API action yet** to set it. OPEN: verify which
  jurisdiction **Alex Sanchez** belongs to (he appears on both an Austin and a
  bee-caves item — likely a mix-up).
- **bee-caves is Arnold's crew's job**; Mac only coordinates (Arnold ↔ customer ↔
  city). Mitchell is not on it. Mac + crew "float" between projects.
- **Scheduling rule:** when sliding work, **skip weekends** — pushed Friday work
  goes to Monday unless told otherwise. When a sub no-shows, slide *that sub's*
  entries, skip weekends, and **flag conflicts** (double-bookings, weekend landings,
  city reschedules) rather than applying silently.

## Pending work / roadmap

**Backend redeploy DONE 2026-09-16** (Mac, from the laptop, paste of
`Code_DEPLOY_LOCAL.gs` built from commit 0685020 + New version). Verified: the
`updateTaskPriority` probe returns `not found`, Priority edits stick, DONE stamps
`CompletedAt`. Live backend == repo `Code_final.gs` as of that commit. Note for the
regen: the paste file needs BOTH the 4 tokens and the 4 emails in `getSessionUser_`
restored; the real values live only in the deployed `Code.gs` and the local copies.

**Leftover from the Aug 24 audit (both items themselves are DONE as of 08-28):** if
`removeStaleBackup.gs` still exists as a file in the **Apps Script project**, delete
it there. The copy in this repo is kept as a record, like the other one-time scripts.

**Still owed (as of 2026-09-28):**
- **Desktop two-folder census and cleanup is STILL OWED** (see Machines / local
  folders). Needs a desktop day; every session since 9/10 has been on the laptop.
- MAC_PERSONAL has duplicated again: 55 rows on 2026-09-28 (was 24 on 09-15), e.g.
  `pd13`/`pd14`/`pd16` x4. The frontend `dedupePersonal()` hides it; the sheet needs a
  dedupe pass and the cause needs finding (the 09-02 lock fix is live, so something
  else is appending).
- (Backend redeploy: done 2026-09-16, see above. Next time the backend changes, the
  recipe is: regenerate `~/OneDrive/Desktop/stringer-os/Code_DEPLOY_LOCAL.gs` from
  `Code_final.gs` with tokens + emails restored, paste into Code.gs, Save, Deploy >
  Manage deployments > pencil > Version: New version > Deploy, then probe
  `action=updateTaskPriority&id=__probe__&priority=HIGH` for `not found`.)
- Overnight rhythm auto-reset is still roadmap #2 below.

**Recurring monthly step: archive sweep (manual trigger for now; automation candidate
later, e.g. an Apps Script time trigger on the 1st).** Move DONE tasks completed 30+
days ago from TASKS to TASKS_ARCHIVE. Nothing is deleted: `archiveRow_` copies every
column plus `DeletedAt` and a `DeletedReason` naming the sweep and the completion date,
and the row stays readable in the Archive tab and restorable via "Recently deleted".
- After the backend redeploy: one call does it:
  `curl -sSL -G "$EXEC" --data-urlencode t=$TOKEN --data-urlencode action=archiveDoneTasks --data-urlencode days=30`
  It uses the `CompletedAt` column (col 13, auto-created and stamped by
  `updateTaskStatus` from that deploy on). Rows with no `CompletedAt` are skipped and
  reported as `skippedNoDate`; check that number the first few months.
- **First sweep ran 2026-09-15 from the laptop, before `CompletedAt` existed**, so it
  used a proxy: DONE as of the 9/10 snapshot AND `CreatedAt` <= 2026-08-16 AND no
  date after Aug 15 in the text/notes. 79 rows moved via `deleteTask`, reason
  "Archive sweep 2026-09-15: ...". TASKS 212 -> 133. Six DONE rows were deliberately
  kept because their text dated them later (bar top, FIRE inspection, TCO, the Aug 17-19
  bee-caves items). Side effect: "Recently deleted" on the Today view shows sweep rows
  (newest 30) until real deletes push them down.
- Legacy DONE rows that never get a `CompletedAt` (the ones done before the deploy) will
  need one more proxy sweep or a hand-entered date; after that the column carries it.

**Roadmap:**
1. ~~**Rotate the owner token**~~ **DONE 2026-12-06 (Version 48).** Needs Mac present. Change the owner token string in
   the live `Code.gs` `TOKENS` map, **redeploy as a New version**, then update
   anywhere Mac's app bookmark embeds `?t=`. Crew/work tokens are unaffected unless
   rotated too. Do not do this without Mac, or he loses app access from his phone.
2. ~~**Rhythm items should reset each morning**~~ **SOLVED 2026-11-02.** No trigger
   was needed in the end. Rhythm done-state is now `LastDone === today`, and the
   day itself only exists once Mac taps the wake stamp, which is per-date. A missed
   night cannot leave a stale tick because there is no nightly job to miss.
3. **AI-assisted triage + connector** — the big one. Goal: Mac tells Claude
   ("Arnold's guys no-showed at bee-caves, slide it") and Claude proposes the shifts
   + conflicts before touching anything. Preferred delivery: a **connector (MCP)**
   wrapping this API so it works from any Claude chat (needs a small hosted server).
   Optional in-app AI suggestions would need an Anthropic API key in Apps Script.
4. **`updateProject` action** — so jurisdiction/other project fields can be set via API.
5. **Per-user personal/creative tabs for crew** (independent).

**THE DAILY PLAN — the thing Mac actually wants (spec'd 2026-11-02).**
Mac opens the app on MAC and wants one ordered list for the whole day, woven from
the rhythm, his own to-dos, his project tasks and his calendar. His framing, in his
words: it is **the framework and the goal for the day, not a contract.** Falling
short is fine; what didn't happen moves and everything behind it shifts. Build for
that, not for a plan that scolds him.

Four things block it today, in the order they have to be fixed:
**Items 1 and 2 below are now SOLVED** — 1 by the wake stamp on 11-02, 2 by the
TASKS `Today` column on 11-03. What is left of this list is 3 and 4, the calendar
and the rhythm times.

1. **Rhythm items never reset** (roadmap #2 above). Nothing flips `done` back, so a
   stale tick makes a whole day read complete. **Nothing else here works until this
   does.** Preferred fix: a `LastDone` date per row compared against today, not a
   nightly trigger that clears flags — it survives a missed trigger and it gives
   Mac a streak history. Reset target is ~3am local.
2. **TASKS has no date column**, so nothing can say "this task is for today." The
   crew day view dodges this by reading SCHEDULE bookings; Mac is not booked on the
   SCHEDULE the way crew are, so he needs a real date or Today flag.
3. **Calendar is not connected at all** — nothing in the API reads it, so
   appointments are invisible to the app.
4. **Rhythm times are regex'd out of the description text** (`rhythmHour`), with
   "morning" -> 7am and so on. Too fragile to sequence a day on. Needs a real time
   field.

Distinction to preserve: **rhythm items reset, to-dos push.** "Drink water" is
recurring and simply comes back tomorrow; an unfinished to-do moves to tomorrow and
shifts the rest. Do not treat them the same.

Mac also wants **Google Calendar to hold the record of what actually happened** —
what got done, pushed or resolved each day — not just the forward plan. Open design
question flagged to him: read-only for appointments plus ONE end-of-day summary
entry is far more likely to survive than writing 8 generated blocks a day onto his
real calendar.

**Architecture note:** the endgame is NOT a smarter app. It is roadmap #3, the MCP
connector — Mac tells Claude "plan my day" in the ops chat, where the calendar, the
board, his personal items and what he is behind on are all already visible, and the
finished plan lands in the app as today's list. The app is the display surface. An
auto-generating app will be wrong often enough that he stops trusting it, and the
day he stops trusting it he stops opening it.

Still needed from Mac before this can be built: the real fixed sequence of his
morning (he gave an example, not the list), roughly how many working hours a day
the plan should assume, and whether Spanish and guitar are daily rhythm items or
goals with milestones.

## Capture and the "Now" list — `NowSync.gs` (2026-11-06)

**Neither of these is in the web app.** They live in a SEPARATE standalone Apps
Script project, **"Stringer OS Now Sync"**, id
`1CagPX1BUsVDGmIEAYrqMfHErBSo6khRniPAM-ISSu4yenPoUCBPeQdQo`. That separation is
the whole point: the Tasks API adds an OAuth scope, and a new scope inside the web
app project forces a re-authorization of the live exec URL. **Do not move this code
into `Code.gs`.** Two time triggers, both every 5 minutes, both created by `setup()`,
which is safe to re-run.

- **`pullInbox()` is the capture half.** Reads every Google Tasks list, appends each
  new open task to `VOICE_INBOX` as PENDING with Source=`Voice`, then marks the
  Google Task completed. This is what finally feeds triage — before it, the Inbox
  tab worked but nothing wrote to it except `addVoiceEntry` (Source=`App`, typed by
  hand). Mac's path is "OK Google" from the truck -> Google Tasks -> here.
- **`syncNow()` is the push half**, built 11-05 by a parallel session. It wipes and
  rewrites a Tasks list named **"Now"** from TASKS every 5 minutes, and marks
  anything ticked there as DONE in the sheet.
- **THE COLLISION: `pullInbox` must never read the "Now" list.** `syncNow` destroys
  and recreates it on a 5-minute cycle, so a capture landing there dies within five
  minutes. It is skipped by id AND by title in `CAP.SKIP`. **Do not collapse that to
  one check, and add any future script-owned list to `CAP.SKIP`.**
- **It reads every OTHER list on purpose,** not just `@default`. Which list Assistant
  drops a spoken task into depends on the phrasing, so watching them all means a
  capture cannot strand itself in a list nothing was reading.
- **Order inside `pullInbox` is deliberate: sheet write FIRST, complete second.** If
  the append throws, nothing is marked complete and the next run retries. The other
  order drops the capture silently, which is the one failure that makes Mac stop
  trusting the inbox.
- A `pulled` id list in Script Properties (capped at 100) blocks a re-pull when the
  complete call fails. Belt and suspenders on top of `showCompleted:false`.
- `appendInbox_` looks columns up from the VOICE_INBOX header and writes the whole
  block in ONE `setValues`, same rule as everywhere else in this project.
- Untagged entries route to `task` by default (`routeDefault` in `index.html`), which
  is the right default for a spoken capture. No tag needed.
- Verified: 28 logic checks against stubbed Apps Script objects, covering the Now-list
  skip both ways, the no-double-pull guard, a failed sheet write losing nothing, the
  per-run cap, blank titles, and an inserted VOICE_INBOX column.

## NEXT BUILDS - photos (LIVE) and Ask Hazel (spec'd 2026-12-04, Mac approved)

**PHOTOS - LIVE (backend Version 43 + frontend, 2026-12-04 6:59 PM).** Version 42 is the rollback.
- Backend: `doPost` + `uploadPhoto_`, GET `getPhotos`, `getPhoto`, `deletePhoto` (owner
  only). Files land in the project's `Folder` from PROJECTS; each upload logs a `PHOTOS`
  row (ID, ProjectID, TaskID, FileID, URL, Name, Mime, By, CreatedAt, Thumb). Remove
  archives the row to `PHOTOS_ARCHIVE` and sends the file to Drive trash.
- Verified LIVE: owner photo upload and Mitchell video upload into the Circle Drive
  folder, crew getPhotos sees both with thumbs, crew getPhoto gets the full image, crew
  deletePhoto gets `owner only`, owner delete removed both test files. Owner and crew
  app loads unchanged (crew still has no Budget). 22 stub checks + 17 Chromium checks.
- **Gotcha that cost a round trip:** Google's consent screen has per-scope checkboxes.
  The first grant left Drive unticked, so the editor runs passed but every upload failed
  with "permission to call DriveApp". `checkDriveAccess()` exists to re-trigger consent;
  tell Mac to tick Select all. It is in the editor head and `Code_final.gs` but not in
  Version 43 (it is only ever run from the editor, so that does not matter).
- Crew can upload photos and video and see every photo in the app. Video plays only
  from Drive; Mac's call is to share project folders with crew if they need that.
- Frontend: Photos section on task detail and project detail (Take photo / From phone),
  shrink to 1600px JPEG 0.8, 320px thumb in PHOTOS.Thumb (<=45k chars), video <=30MB.

**LIST CHECK + JOB_MONEY - 2027-01-01 (frontend only, backend unchanged).** Rollback tag
`before-list-check-2027-01-01`.
- The NEXT screen shows when the list was last checked. It reads the AREAS row named
  `List check` (Kind `system`), whose Next step is an ISO time with offset. The hourly
  scheduled task "Keep the list true" writes it. Over 100 minutes old reads as late.
  That row is filtered out of the areas strip and is not a real area.
- Left open, NEXT refetches every 3 minutes, never while he is typing or talking.
- New sheet tab `JOB_MONEY`, one line per job. **The backend does not read it, on purpose.**
  If it ever goes into the app it must be owner only in `getAppData_`, not hidden in the UI.
- Tasks a chat thinks of get AssignedTo `Hazel`. She hands them to Mac only if they need
  him. Things Mac says himself go straight on his list.

**NEXT SCREEN - LIVE, ONE-WEEK TEST (backend Version 51 + frontend, 2027-01-01).** Version 50
and git tag `before-hazel-2027-01-01` are the rollback. Mac was promised "put it back" works:
reset `index.html` to the tag, and point the deployment at Version 50. The old screen also
works with Version 51, so putting back `index.html` alone is enough.
- Owner only. New first nav button NEXT, and the app opens there. Card one is the one task to
  do now (starred today first, then HIGH, never ON HOLD), then every open question on the
  WAITING tab, one at a time with the next two showing. MAC and HAZEL tabs are unchanged.
- Mac's design calls, don't undo: her face opens it and does not talk, no counts on screen,
  nothing ever hidden ("Show me everything" is always there), Not now goes to the back of the line.
- New WAITING columns: `Not now`, `Picks` (answers split by |), `Picks for` (exact copy of the
  question), `Rank` (1 first). Picks only show while `Picks for` equals the question, so a chat
  that changes its question can't show old buttons. `Not now` works the same way.
- `answerWaiting` / `skipWaiting` are owner-gated, find the row by ID, and refuse if the
  question changed. Answers land in the same Answer column the phone widget uses, and the
  scheduled "act on widget answers" run (every 2 hours, 7 AM to 11 PM) passes them on.
- `waiting` and `hazelLink` are empty for crew. The Hazel note column is never sent to the app.
- `?go=day` lands on NEXT inside the installed app and on MAC from the Home screen widget. Both
  still start the day. `?go=hazel` works for a phone shortcut.

**LOCKDOWN 12-27 (backend Version 50, 2026-12-27 5:40 PM).** Version 49 is the rollback.
- The old June 16 deployment (Version 2, "Untitled") is ARCHIVED after checking nothing
  used it. The only active deployment is the one in `API` in index.html.
- Christian and Mitchell each have a new link in the live `TOKENS` map, marked
  `// new link 12-27`. Their old links still work until both are moved over; then
  delete the two old crew lines and cut a New version. Values live only in live `Code.gs`.
- Job billing and Mac's health details were taken out of this file and out of the
  repo history. Do not write dollar amounts, invoice numbers, tax, medication or
  health details into this public repo.
- **History was rewritten 12-27** to scrub those details from old versions. Any
  clone made before 7 PM 12-27 is stale: re-clone before working, and never push from
  an old clone, or the scrubbed commits come back.

**ANDROID HOME SCREEN WIDGET "Stringer Today" (2026-12-17).** A Claude Android widget
artifact (claude.ai/artifact/7pSAc96JLyX74ZqeXdDHTu), not part of this repo. Reads the
sheet through Mac's Google Sheets connector (TASKS!A1:G, TASKS!N1:N, AREAS!A1:G), no
app token. Shows today's starred tasks (Today == today's date), the AREAS rows, and "N on
you" (open starred tasks + AREAS rows where Who is Mac). Strips dollar amounts and
money-shaped numbers from every text. A tick writes `DONE` to TASKS col G of that row,
after re-reading col A to confirm the row still holds that task ID. **It does NOT stamp
CompletedAt** (col M), so `archiveDoneTasks` will report those rows as `skippedNoDate`.
If TASKS columns ID/Description/Status or N1 "Today" move, the widget stops with
"TASKS columns moved". Rows open the bare app URL; `getToken()` in index.html now
remembers the token in `localStorage` `sos_t` the first time a full `?t=` link is opened
on a device, so the bare URL works after that.
**2026-12-17 follow-up:** the widget opens the phone's default browser, which had never
seen the full link, so Mac got "No access token". The no-token screen now shows a
"Paste your Stringer OS link" box (`askLink`/`saveLink`) that saves the token in that
browser and reloads. A saved token that the API rejects (HTML instead of JSON, a
SyntaxError) clears itself and shows the box again. A network failure does NOT clear it.

**WIDGET V2 (2026-12-18).** Same artifact, redesigned as a full home screen: clock and
date on top, red Start my day (opens `?go=day`), the to-do list (tasks starred today OR
assigned to Mac, open only, max 30) with a Done on every row, then up to 8 active project
rows opening `?p=<id>`. Large adds a now/hi/med/low tally. Reads TASKS!A1:G, TASKS!N1:N and
PROJECTS!A1:C only (no Budget/Actual). Done now writes G:M in one call (DONE + CompletedAt as
yyyy-mm-dd, nulls skip H-L) when M1 is "CompletedAt"; a done row shows Undo, which puts the
old status back and clears CompletedAt.

**TOKEN KEEPS (2026-12-18 1:45 AM).** Mac got the paste-link screen on every widget tap.
Cause: any HTML reply from Apps Script (a hiccup, rate limit) was read as a dead token and
`askLink` wiped `sos_t`. Now the token lives in localStorage AND a 10-year cookie
(`keepToken`/`savedToken`), nothing clears it except pasting a new link, and a failed load
retries once then shows Try again / Use a different link (`loadFail`). If it still asks every
time, the widget is opening a browser that keeps no storage at all; find out which one.

**TASK TEXT FORMAT + CLEANUP (2026-12-18 2 AM).** Descriptions can hold line breaks: first line
is the headline, then `- ` bullet lines. Lists (`dHead`) show only the first line; the task
page renders the whole text with `pre-line` and turns `- ` into bullets. Write new long tasks
this way (Hazel too). Cleanup pass the same night: 5 past rows DONE, 19 duplicates or
replaced rows CANCELLED with a "12-18 cleanup:" note naming the row that replaced them,
12 long rows rewritten as bullets. Nothing deleted.

**INSTALLABLE APP (2026-12-18 1:50 AM).** The token fix above did not stop the paste screen,
so the browser the widget opens keeps no storage at all. The app now has
`manifest.webmanifest` (start_url `./?go=day`, red theme), `icon-192/512.png` and a
do-nothing `sw.js` (caches nothing). Installed from Chrome it becomes a WebAPK that shares
Chrome's storage and catches links to its scope, so widget taps land in the installed app
where the saved token lives. Do not add caching to sw.js: the app must always be current.

**WIDGET V3 + APP NORMALIZER (2026-12-18 1:20 AM).** Widget large = clock/date, refresh, +,
Start my day; "Big one" card (top starred task) with Star/Unstar and Done; then tiles in 2
columns with Star/Unstar and Done. Small/wide/tall show tiles with Done only. Every write
mirrors the app's cells: Done/Undo = G+M (status + CompletedAt), Star = N (today ISO or blank),
+ Add = a full new TASKS row A:N (id `w...`, Project blank, Trade General, AssignedTo Mac,
MEDIUM, NEW, Source Widget, CreatedAt today, Today today). Widget writes do NOT reach the
CHANGES log (that is server-side; the widget only has the Sheets connector).
App: `fixTask()` normalizes hand-typed Priority/Status on load (High/MED -> HIGH/MEDIUM,
OPEN/TODO -> NEW, Waiting -> ON HOLD, In progress -> IN PROGRESS), and `isClosed()` treats
CANCELLED like DONE in every open-list filter. Before this, ~20 rows sorted as NaN and 23
CANCELLED tasks showed as open.

**RED ACCENT + DEEP LINKS (2026-12-18).** Accent changed from amber `#f0a03f` to the
website/logo red `#ff3600` everywhere except `PC.MEDIUM` (priority colors stay as they
were). New URL params, read once after load and then stripped from the address bar:
`?go=day` opens the MAC tab and stamps the wake time if today has none (never moves an
existing wake time), `?p=<project id>` opens that project, `?task=<task id>` opens that
task. The Home screen widget uses all three.

**OWNER TOKEN ROTATED + TRACY REMOVED - LIVE (Version 48, 2026-12-06 8:21 PM).** Mac
is ending the Tracy/BizStreamlined arrangement. Her token AND her email entry in
`getSessionUser_` are gone, from the live script and from `Code_final.gs`. Owner token
replaced with a new random value (only in the live `Code.gs` and Mac's phone bookmark).
Verified live: new owner token loads as owner; old owner token and Tracy's token both get
the HTML page, not JSON (rejected); Mitchell unchanged. **Rolling back to Version 47
brings back the OLD owner token and Tracy's access** - if you must roll back, re-apply
this change. Any local `Code_DEPLOY_LOCAL.gs` holds the dead old tokens; regenerate from
the live editor, not from it. Tasks still assigned to Tracy stay in TASKS.

**AREAS STRIP - LIVE (backend Version 47 + frontend, 2026-12-06 7:51 PM).** Version 46 is the rollback.
- New sheet tab `AREAS` (Area, Kind, Chat, Next step, Who, Last moved, Notes). Kind is
  push / rhythm / done. `readAreas_` skips blank Area and Kind=done; columns by header.
- `areas` in `getAppData_` is **owner only** (crew get `[]`, it names personal areas),
  wrapped in try/catch so a bad AREAS tab cannot stop the app loading.
- `updateArea(area, nextStep)` is owner-gated, finds the row by Area name, writes Next
  step and stamps Last moved = today as plain text. Logged to CHANGES.
- Frontend: `areaStrip()` at the top of the MAC tab. Row = name, days since Last moved
  ('today' / 'Nd' / '-'), next step. Day count goes red at 5+ only for Kind=push. Tap
  opens an edit box; save is optimistic, reverts and keeps the typed draft on failure.
- Verified live: owner gets 6 areas, Mitchell gets `areas: []`, no Budget, no calendar;
  Mitchell `updateArea` -> `owner only`; owner probe -> `not found`; owner rewrite of
  "Stringer + the app" with its same text moved Last moved 12-04 -> 12-06. 15 stub + 15
  Chromium checks.

**CALENDAR + HAZEL TAB - LIVE (backend Version 44 + frontend, 2026-12-04 7:15 PM).** Version 43 is the rollback.
- Verified live: owner payload carries 22 calendar events from Myer's Creek, MAC -
  Personal, Stringer, Finances; Mitchell gets `calendar: []`, no Budget, 12 tasks. Photos
  still answer. `askHazel` answers "not switched on" until Mac adds `ANTHROPIC_KEY`.
- **HAZEL LIVE (Version 45, 2026-12-04 7:29 PM).** Key added by Mac via Script
  Properties (Claude Console, plan-included API credit, key set to never expire).
  Version 44 returned "Done." with no text for Mac: the model thinks first and
  `max_tokens: 1024` was all spent on thinking against Mac's ~16.5k-token board
  (`stop_reason: max_tokens`, `thinking_tokens: 1024`). Fixed with 4096 plus a fallback
  reply. Verified live: Mac gets real answers (task count + Monday calendar), Mitchell
  is refused the budget and sees only his tasks, all three asks logged in ASKS.
  Owner questions take ~15s; crew ~5s (smaller board).
- **PERSONAL + IDEAS OWNER ONLY - LIVE (Version 49, 2026-12-27 5:19 PM).** `getAppData_`
  used `role !== 'work'`, so MAC_PERSONAL and MAC_IDEAS went out in the crew payload even
  though no crew screen shows them. Now owner only. `savePersonalItems` and `saveIdeas`
  are owner only too: both rewrite their whole tab from what the app sends, so a crew
  login with empty lists could have wiped them. Edited in place in the live Code.gs, so
  live == repo `Code_final.gs` apart from tokens and emails.
- **CHANGES LOG - LIVE (Version 46, 2026-12-04 7:42 PM).** `logChange_` writes every
  app write (doGet actions, photo uploads, and each in-app Hazel tool call as
  "<name> via Hazel") to a `CHANGES` tab: When, By, Action, Detail, Result. Reads
  (`getPhotos`, `getPhoto`) are skipped; whole-list saves are summarized; logging is
  wrapped so it can never fail the write. Verified live with a Mitchell write to a
  nonexistent task (logged as FAILED not found, nothing changed). The Hazel chat's
  sweep reads CHANGES and cross-checks crew edits against email/chats/memory.
- The hazel-ops skill was updated (Mac to save the card) so every full sweep reads
  ASKS, PHOTOS and pending VOICE_INBOX and reports a FROM THE APP section.
- Calendar: `calendarEvents_()` reads every OWNED calendar except "MAC's DAY" (the
  rhythm blocks the MAC tab already shows), holidays and moon phases, today + 14 days.
  Sent as `calendar` in `getAppData_` **owner only** (crew get `[]`, Mac's calendar has
  personal appointments). Wrapped in try/catch so a Calendar failure can never stop the
  app loading. Schedule tab merges it in, read-only, all-day first, by time.
- Hazel tab REPLACES the INBOX nav button (`switchTab('inbox')` now renders `rHazel`,
  label HAZEL with the inbox count). Voice inbox items still show at the top with
  "Hazel, sort them" and "Sort by hand" (old triage). Crew get a HAZEL sub-tab. Project
  detail has "Ask Hazel about this job". Mic = Web Speech API, talk-back =
  speechSynthesis, toggle in `localStorage` `sos_hzspeak`.
- Backend `askHazel_` via doPost: Anthropic Messages API, model in `HZ.MODEL`, key ONLY
  in Script Properties `ANTHROPIC_KEY`. Board context from `getAppData_(user)` so crew
  context has no money, no inbox, no calendar, only their tasks. 8 tools mapped to
  existing writes; every tool re-checks role + ids in `hzRun_`. Daily cap per person in
  Script Properties (`hzcap_<name>_<date>`). Every Q/A logged to `ASKS`.
- Tests: 23 stub checks (`h.js`) + 15/17 Chromium (mic untestable headless; "asking
  about" text matched in screenshot). Photo tests still 22 + 17.
- Mac is told: in-app Hazel is the hands on the board, NOT the Hazel Jones chat (no
  memory, no Gmail).

Mac's order: **photos first, then calendar, then Ask Hazel.** All three built 2026-12-04.

**Project folders already exist (2026-12-04).** PROJECTS has a new column `Folder`
(col M) holding each active project's Google Drive folder URL. Hazel's morning sweep
files email attachments into those folders. The app's photos go to the same folder,
so one job has one place for everything. If a project row has no Folder, create one
in Drive root named after the project and write the URL back.

**1. Photos (and short video) on tasks and projects**
- A camera button on task detail and project detail. `<input type=file
  accept="image/*,video/*" capture="environment">` so the phone opens the camera,
  and a second path to pick from the gallery.
- Shrink photos in the browser before upload (canvas, ~1600px long edge, JPEG ~0.8).
  Crew are on cell data in the field.
- Upload must be a **POST** (`doPost`), not the usual GET. A photo blows the URL
  length the GET actions live under. Body: token, action `uploadPhoto`, projectId,
  optional taskId, filename, mime, base64.
- Backend reads the project's `Folder` URL, pulls the folder ID, and saves the file
  with `DriveApp.getFolderById(id).createFile(blob)`. Name: `YYYY-MM-DD project
  task-or-note`. Role check server-side: any valid token may upload, the folder is
  chosen by the server from the project row, never from a client-sent folder ID.
- Record each upload in a new `PHOTOS` tab (ID, ProjectID, TaskID, URL, By,
  CreatedAt), header-lookup and one `setValues` like everywhere else. Task and
  project detail show thumbnails from it, newest first, tap to open in Drive.
- **DriveApp adds an OAuth scope**, which forces re-authorization of the live web app
  (same warning as the calendar note). Give it a deploy where the scope change is the
  thing being tested, keep the current version as the rollback, and verify both
  owner and crew tokens after.
- Video: Apps Script POST bodies cap out around 50MB, so allow short clips only and
  say so on screen when a file is too big. Long video is a later problem.

**2. Google Calendar into SCHEDULE** - already spec'd in the calendar note above.
Small job, its own scope change, its own deploy.

**3. Ask Hazel inside the app (for the crew)**
- A box on project detail and in MY DAY: crew types a question ("36x80 exterior
  door, which one at Home Depot"), optionally attaches a photo, gets an answer.
- Backend action `askHazel` calls the Anthropic Messages API with `UrlFetchApp`.
  The API key lives in **Script Properties only**, never in this public repo or
  `Code_final.gs`.
- Context sent with each question: the project row (no Budget/Actual for crew
  tokens, same rule as the payload), its open tasks and materials, and the photo.
  Answers should lead with local Austin suppliers Mac can drive to, plain words.
- Per-user daily cap so a stuck loop can't run up the bill. Log each question and
  answer to an `ASKS` tab so Mac can see what the crew asked.
- **Needs from Mac first:** an Anthropic API key from console.anthropic.com with
  billing set up. Nothing else can start this one.

**Lane 2 queue — batch these into ONE Apps Script deploy, do not redeploy per item:**
- ~~`deleteProject`~~ ~~`updateProject`~~ **DONE in Version 42, 2026-11-05.** `updateProject`
  now unblocks the per-project "keep visible" pin, which is why the 11-02 hide-finished
  toggle is still global-only — the backend no longer stops that, only the UI does.
- **Google Calendar into the SCHEDULE tab via `CalendarApp`.** Mac asked for this 11-05.
  Small job, but it adds an OAuth scope and forces re-authorization, so give it a deploy
  of its own where that is the only change. See the calendar note above.
- The remaining daily-plan items above (3 and 4).
- ~~Google Tasks -> VOICE_INBOX puller~~ **BUILT 2026-11-06, in `NowSync.gs`
  (`pullInbox`), NOT in the web app.** See the capture note below.
- Follow-ups Mac owns: confirm Alex Sanchez's jurisdiction; check with Arnold whether
  the two bee-caves concrete pours can have a weekend gap.

## Machines / local folders

- Desktop machine has two project folders touching Stringer OS; census and cleanup owed
  next desktop session (9/10/26).
- Laptop folder `~/OneDrive/Desktop/stringer-os` is **not a git clone** (no `.git`; its
  `index.html` is the Aug 3 build). Confirmed 9/10/26. Re-clone before any local edits
  there; the API URL it holds is still the live one.

## Google Drive layout (2026-09-28)

- Drive root holds exactly one Stringer ops file: the Google Sheet **Stringer Final
  Ops 2026** (the database, ID above).
- Every old xlsx copy of STRINGER OS / STRINGER 2026 OS / CONSTRUCTION OS / Final Ops
  now lives in root folder **OLD - DO NOT USE** (70 files moved 09-22, 32 more on
  09-28 from folders `1IR3IVV...` and `1GNdvKBd...`). Moves only, nothing deleted.
- Deliberately left in place: `Myer's Creek 2026 OS.xlsx` (different project, just
  matches "OS"), `Stringer_Reconciliation_2025-2026` (bookkeeping, not an OS copy).

## Files in this repo

- `index.html` — the frontend (live on GitHub Pages).
- `Code_final.gs` — backend source, **tokens/emails REDACTED**. Restore real values
  before deploying.
- `createScheduleTab.gs`, `cleanupData.gs`, `addPeopleType.gs`, `removeStaleBackup.gs`
  — one-time migration/seed/cleanup scripts (run once in Apps Script, then delete).
- `.gitignore` — keeps sensitive/local files out of this public repo.

Kept **local, not committed** (sensitive): `CLAUDE_CODE_HANDOFF.md`,
`CLAUDE_CODE_UPDATE_AUG3.md`, `DEPLOY_NEXT_STEPS.md`, `files.zip`, `.claude/`.

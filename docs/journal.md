# Journal

One entry per working session, newest first. What changed, what was decided and why, what is still open. Open items also live in [TODO.md](../TODO.md).

## 2026-12-02 — Usability audit, fewer weekly chores

**Goal:** the fewer jobs left to the teacher, the better. Audited every job from setup to the weekly loop.

**Decided**
- The app is **only for the teacher**; other teachers using RPH Mate is not a goal. Yearly setup done with Claude's help is acceptable.
- The app grows into the teacher's **teaching dashboard**: marks, class dashboard, students.
- Weekly chores first: direct save and print all.

**Built**
- **Save rekod writes into the Rekod folder** (`app/export.js`, File System Access API). The first click asks for the folder; after that every mark is written at once while the browser allows it. No downloads, no re-pick conflicts. Browsers without folder access keep the old download.
- **Print all subjects** on the Week tab: `runWeek` returns `rphAll`, the whole week in one document.

- **Marks and students** (`app/markah-view.js`, `app/logic/markah.js`): one card per class × subject from the class file (students, latest average, grade bar, pass rate, change since the earlier test); a grid per class to type raw marks per paper and TP, with % and grade worked out (SPM / PT3 / UASA-24 / SMLY-MR). Class list pasted once per class (`murid-<kelas>.md`, IC numbers dropped). Marks in `markah-<kelas>-<subjek>.md`. Both written to the Rekod folder. The marks spec §10 was answered; deviations are listed at the top of the spec.

- **Timetable tab** (`app/timetable-view.js`, `app/logic/timetable-edit.js`): each version as a grid; **New timetable from a date** (copies the version in force, writes `jwg-<date>.md`, adds it to the class file's Jadual line) and **Edit this timetable** (same file). Lessons are rows of choices; Masa is worked out; overlaps are refused; planning runs with the new files before anything is kept. Checked headless: a Monday move showed from M41 on, earlier weeks unchanged.
- **Save writes each file into its own folder** (rekod folder, sample folder…); the first Save for a folder asks for it, and the button names the folder.

- **Cancel day / Mark event** on the Week tab (`app/week-view.js`, `app/logic/day-events.js`): a row per day with its cancellations and events (✕ removes a future one). A future day goes into the class file's Batal / Hari acara table and is planned again; today or a past day cannot be re-planned, so Cancel day marks each of its lessons Cancelled with the reason.
- **Fixed in `rekod-sync.js`:** a future week that lost all its rows (a cancelled day) while later weeks had rows was never planned again; planning now also starts from the first week after today. Found while testing ✕; regression test in `test/rekod-sync.js`.

- **Workflow crosschecked** (Claude makes takwim, timetable, RPTs (with the generator, for the Peruntukan SP table), DSKPs and the class file; one Google Drive folder per year; weekly RPH paced by the RPT but following each class's real progress). Then built:
  - **Activities template per lesson**: rekod column 13 `Aktiviti` (optional; older files load); a lesson card's Activities select; `runWeek` uses the lesson's template. Draft `sample/aktiviti-pdpr.md`.
  - **Edit classes** on the Classes tab (`app/logic/class-edit.js`): writes the class table and Guru / Takwim lines, keeps the rest; Bil. murid can take the class list's count.
  - **Expected vs real progress** chart per class (`progress()` in `position.js`): SPs finished per week, RPT plan vs rekod, with hover and a table view.
  - **The app reads its folder directly** (Pick a folder = read + write access) and re-reads it on opening and on return. A changed rekod is a conflict only when the app has unsaved changes to it.

- **Weekend RPH reminder** (`app/logic/reminder.js`): the teacher saves the week's RPH PDF into the Drive year folder and uploads it to Google Classroom. Friday–Sunday a banner asks for next week's RPH (saved = its PDF is in the folder, found by name `… - RPH - M42.pdf`); Monday–Thursday the current week is overdue until **Uploaded to Classroom** is pressed, logged in `rph-dihantar.md` in the year folder. One-subject prints are named `… - RPH - M42 - M3`.
- **Saturday agent:** cloud scheduled task "Saturday RPH reminder" (`trig_01Njx9x7RYxgh1emSN7CwyTQ`), Saturdays 09:00 MYT. Reads the year folder on Drive (shared with the Gmail account): takwim week number of the coming Monday, RPH PDF names, `rph-dihantar.md`. If next week is not saved and uploaded (or last week not marked uploaded), it adds one Calendar event (Sunday 20:00, no duplicates) and sends a phone notification; it also notifies if a 2027+ year folder has no takwim. Looks only inside the year folder, read-only. Before 2027, holiday weeks and all-done weeks: silent.

**Decided:** markdown stays as the storage format under the hood (backup, readable, free sync through a Drive/OneDrive folder); the goal is that the teacher never edits it. RPH pages are never stored; they are rebuilt from the rekod.

**Open** (ranked by the teacher's time saved): RPT button in the app; classes form; Bil. murid from the class list instead of the class file. Folder writing still to be checked by hand in a real browser.

## 2026-11-24 — Simplify the project

**Goal:** make the project smaller and easier to run. Started with an over-engineering audit; the code was already lean (about 2,800 lines, no dependencies), so most of the weight was docs, generated files and duplicate ways of doing the same job.

**Cut (about 9,000 tracked lines and 7 MB)**
- Planning docs and specs already executed (`docs/superpowers/plans/`, the two 2026-10-03 specs), and all of `docs/product/` with its infographic PNGs. Kept the marks-entry spec because that feature is not built.
- `graphify-out/` is no longer tracked (ignored, regenerated on demand).
- `apps-script/` (Sheets stopgap), generated RPT `.html` files, `output/ref/`, `rpt-pjpk-t2`.
- `docs/next-session.md` and `sample/ref/dskp-mat-t4-t5.md`. `TODO.md` is now the only "what's next" list.
- The weekly RPH command line (`rph.js`, `simulate.js`, `text.js`, `test/cli.js`). The web app is the one front end. `rpt.js` stays because the app cannot generate RPTs.
- The susunan RPT generator and its sample file. The class file uses the difficulty-based PJ and PK RPTs, so nothing read its output.

**Merged**
- The RPT tab reads the RPT through the core `parseRpt` (it now also returns `topics` and `rows`); the duplicate `app/logic/rpt-view.js` is gone.
- `app/logic/status.js` folded into `words.js`.
- The events file is now part of the class file: the **Hari acara** and **Batal** tables sit under the class table. No `- Acara:` line and no events file role any more. The old events file is kept as a test fixture in `test/data/`.

**Fixed (from the audit)**
- Fixed-week topics (`2.0 (tetap)`) showed `NaN` weeks in the RPT tab.
- Re-importing a rekod ignored `Refleksi` and could overwrite it silently.
- A week with no PdP gave its SPs 0 minutes, and one lesson swallowed all of them (19 SPs in one PJ lesson). An SP now costs at least 15 minutes when lessons are packed.
- A topic with 0 fixed weeks is rejected with a clear message.
- `npm test` and `npm run serve` work; the README documents `--revision-weeks` and `--end`; `rekod/`, `output/rph/` and `sample/ref/*.pdf` are ignored.

**Decided**
- Did not merge the other `app/logic/` files into the view files: every one is shared by several modules or imported by tests.
- Did not merge the activities and difficulty files into other files. The saving was small and the risk was on real weekly data.
- The audit marked security items (`serve.js`, `esc()`, iframe sandbox) as high. Downgraded: the server is local-only and the inputs are your own files.

**Open** (also in `TODO.md`)
- Peeking at a future week may write its rekod rows to IndexedDB. Unconfirmed in the browser.
- Weeks before the earliest timetable error in the app.
- No way to remove a stored file on the Files screen.
- `tools/serve.js` path check and `esc()` quote escaping.
- The repo is public and holds your name, school and timetable. Make it private or move the real data out.
- Regression test for the zero-minute PJ week.
- Considering Vercel instead of GitHub Pages. Connect the public `rph-mate` repo, not this one, so `sample/` is never deployed. Not started.

**State:** 12 test files pass. The graph in `graphify-out/` was rebuilt from code only; docs were not re-read.

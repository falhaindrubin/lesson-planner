# Journal

One entry per working session, newest first. What changed, what was decided and why, what is still open. Open items also live in [TODO.md](../TODO.md).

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

# TODO

Things for **me (the teacher)** to do. Decisions and background: [docs/discussion.md](docs/discussion.md).

## From the 2026-12-02 usability audit
- [ ] In Chrome / Edge: press **Save**, pick the folder it names (`2026` for rekod, `sample` for timetables), choose **Allow on every visit**; mark a lesson and check the file changes on disk with no download
- [ ] Create the **2027 folder** in Google Drive (Drive for desktop) and tell Claude its path; Claude puts the takwim, timetable, DSKPs, RPTs and class file there
- [ ] Review the draft **`sample/aktiviti-pdpr.md`** (PdPR activities) and correct it
- [x] **Saturday agent** set up 2026-12-02 (cloud scheduled task "Saturday RPH reminder", Sat 09:00): check its first real alert in January; manage at https://claude.ai/code/routines/trig_01Njx9x7RYxgh1emSN7CwyTQ
- [ ] **Cancel day / Mark event** on the Week tab: use them instead of editing the Batal / Hari acara tables; say what is awkward
- [ ] **Timetable tab**: next time the school changes the timetable, use **New timetable from a date…** instead of sending it to Claude; say what is awkward
- [ ] Press **Print all subjects** on the Week tab and check one PDF holds every subject's RPH
- [ ] **Marks tab**: open a class, paste its names (Students), add a test (Tests: e.g. PPSA, out of 40+100), type marks; say what the cards or grid lack

## From the 2026-11-24 audit (not done yet)
- [ ] Peeking at a future week writes its rekod rows to IndexedDB (`recalc` -> `keepRekod`); confirm in the browser, then make preview not persist
- [ ] Weeks before the earliest timetable error in the app (`No timetable in force`); use the earliest-timetable fallback in `syncRekod` / `classSummary`
- [ ] Files screen has no way to remove a stored file: add a "Clear stored files" button
- [ ] `tools/serve.js`: add a path separator to the root check and catch `decodeURIComponent` errors; `app/preview.js` `esc()` should escape `"`
- [ ] Repo is public and holds your name, school and timetable (`sample/`): make it private or move real data out
- [ ] Add a regression test for the PJ zero-minute week (many SPs in one lesson)

## Next session (2026-11-05)
- [ ] **Read the marks design** (docs/superpowers/specs/2026-11-05-marks-entry-dashboard-design.md) and answer section 10; approve or correct it
- [ ] Check the new RPTs (MAT T4, ASK T1, SK T4, PJPK T2) and confirm the PK 4.0 week

## Earlier (2026-11-03, second session)
- [ ] **Print one week to PDF** and check the suggested file name is `FALHAIND RUBIN - RPH - M..`
- [ ] Try the **week panel** (click "M.. ▾" in the week bar) and the **Today timetable** on a school morning; say what feels wrong
- [ ] For **ASK 1S**: tell Claude Bil. murid and the current SP, so Claude can add the row, draft the difficulty ratings and build its RPT
- [ ] Send the new timetable when it changes (Claude makes the `jwg-<date>.md` file)

## Earlier (2026-11-03 first session)
- [ ] **Try the live app** (Marks tab and the Files checklist are new): make a real `markah-<kelas>-<kod>.md` (see `test/data/markah-4S-M3.md`), pick it in Files, and tell Claude what the Marks dashboard lacks
- [ ] Try Today, Week, RPT and Print week too; tell Claude what feels wrong
- [x] Red holiday colour released 2026-11-03

## Earlier (2026-10-31 summary)
- [ ] **Try the live app** (https://falhaindrubin.github.io/rph-mate/): install it as a PWA, pick `sample/` and `output/`, try Today, Week and Print week, and tell Claude what still feels wrong or confusing
- [ ] Tell Claude **4S's current SP** (to set Mula for a real week of use)
- [ ] Choose **UI pass 2**: guided first-run setup, phone layout, Malay labels, or plainer wording than "SP"
- [x] UI pass 1 released 2026-11-02

## Now
- [x] Add the **DSKP for Matematik T4** to `sample/` (converted: `sample/ref/dskp-mat-t4.md`)
- [ ] Add the **DSKP for PJPK T2** to `sample/`
- [ ] Add **one week of RPH** for Matematik and PJPK (PDF or Sheet link) to check the layout matches ASK
- [ ] Share the **Google Sheets for SK, MAT and PJPK** (the links file was removed from the repo on 2026-10-30; send them again when ready) for the history import
- [x] Decide: **M31 → final exam** (Form 1–4) — revision before PAT is a must
- [x] Decide: default RPT end — final exam minus **2 revision weeks**, every form
- [ ] Add the other classes from `test/data/kelas-semua.md` to `sample/kelas-2026-sebenar.md` with Bil. murid and Mula (ASK 1S, SK 4H, PK/PJ 2D 2J) — PK/PJ run without SP until their DSKP is added
- [ ] Check the **Hari acara** and **Batal** tables at the end of `sample/kelas-2026-sebenar.md` and add Batal days you already know
- [ ] Optional: copy `sample/aktiviti-umum.md` per subject and point the Aktiviti column at it

## RPH pipeline (built 2026-10-03, branch `rph-pipeline`)
- [x] Say **"go"** for the design spec — RPH pipeline spec, plan and code done
- [x] `rph-pipeline` merged to `main` (PR #1)
- [x] Decide the **next sub-project** — the **web app** (see below)
- [ ] Decide on the deferred minors if any bother you: e.g. blank Status on a lesson counts as "not taught"; text typed in Kehadiran is reduced to its number
- [ ] Switch to real use in a new week: set Rekod/Output to `../rekod/2026` and `../output/rph`, Mula to 4S's current SP

## Web app (first slice built and merged to `main` 2026-10-03)
- [x] **Try the app in the browser**: checked headless on 2026-10-29. Everything passed except offline after a first visit. Fixed and verified 2026-10-30 (the page hands the service worker its loaded files; one online visit now caches 41 files).
- [ ] Optional: click through it yourself (`node tools/serve.js` → http://localhost:8080/app/) and try **Print week** to a real PDF
- [x] Repo is **public**; public **rph-mate** repo created (2026-10-30)
- [x] Released `20261030-cc0d3a1` to https://falhaindrubin.github.io/rph-mate/ (GitHub Pages on); offline after one visit checked headless on the live URL (41 files cached)
- [ ] **Install it as a PWA** in Chrome/Edge from https://falhaindrubin.github.io/rph-mate/, pick `sample/` and `output/`, and try it (a new release now applies after you close all app windows)
- [x] UI pass 1 done 2026-10-31 (clean light theme, Today tab); released 2026-11-02
- [x] RPT tab (read-only topic strip and week list) released 2026-11-02
- [ ] Decide the next sub-project: Phase 4 RPT in the app (suggested, for the 2027 RPTs) or Phase 2 Progress, then Drive sync

## After the spec
- [x] Convert **one of each** input to markdown and drop it in `sample/` (done early, 2026-10-02; recheck once the spec fixes the formats):
  - [x] ASK T1 DSKP → `sample/dskp-ask-t1.md`
  - [x] Timetable 5.10.2026 → `sample/jwg-20261005.md`
  - [x] Takwim 2026 → `sample/takwim-smly-2026.md`
- [ ] Review the test results, then convert the rest (other DSKPs, older timetable)

## Not needed
- Converting RPT, RPH PDF or the KPM calendar to markdown — reference only

## Later (next year)
- [x] 2027 KPM calendar → `sample/takwim-kpm-2027.md` (draft; some leave days estimated)
- [x] 2027: **Lampiran C** checked (2026-12-02): every estimated day was right; `takwim-kpm-2027.md` is final for the KPM layer and copied to the 2027 Drive folder
- [ ] 2027: the school takwim (exam weeks) is still needed before any 2027 RPT can be generated
- [ ] 2027 rollover: school takwim (exam weeks) + class list; add **Matematik T5 DSKP** if teaching Form 5

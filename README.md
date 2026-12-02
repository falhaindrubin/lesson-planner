# Lesson Planner

A lesson-plan generator for a KSSM teacher (Malaysia). It turns the curriculum
(DSKP), the school calendar and the timetable into a yearly teaching plan (RPT)
and per-lesson plans (RPH), with a dashboard showing topic completion.

**Status:** RPT generator, weekly RPH pipeline and the web app's first slice (Week, Classes, Files; offline PWA) built; next is a browser check, the first release as RPH Mate and a real week. Stack: plain JavaScript (Node 24), no dependencies (see [docs/architecture.md](docs/architecture.md) §9).
Decisions so far live in [docs/discussion.md](docs/discussion.md).

## The idea
```
DSKP.md ──► SP list ──(AI rates difficulty)──► RPT per subject ──► RPH per lesson ──► PDF
                                                  ▲                    ▲
                                    KPM calendar + school takwim   timetable versions
                                                                   + actual progress
```

- **Timetable versions** have an effective-from date, so a timetable change never means re-typing dates and times.
- **RPT** is generated once per subject from DSKP difficulty and teaching weeks, then fixed as the yardstick.
- **RPH** follows each class's actual progress; postponed lessons carry their SP forward.
- **Dashboard** shows % of SPs done and weeks ahead/behind the RPT.
- Planned as an installable web app (PWA) that works offline and syncs across laptop, desktop and tablet.

## Repository layout
| Path | What |
|---|---|
| [TODO.md](TODO.md) | What I (the teacher) need to do next |
| [docs/architecture.md](docs/architecture.md) | Components, data model, rules and where they live, tech choices |
| [docs/journal.md](docs/journal.md) | Session journal: what changed, decided and is still open |
| [docs/discussion.md](docs/discussion.md) | Living log of every decision, findings from samples, open questions |
| [src/core/](src/core/) | App core (pure functions): parsers, calendar engine, RPT planner, renderers |
| [src/cli/](src/cli/) | Command-line tools over the core (RPT generator, weekly RPH, year simulation) |
| [test/](test/) | Tests against the real files in `sample/` |
| [output/](output/) | Generated RPTs (markdown + printable HTML) and RPH pages |
| [sample/](sample/) | Real inputs used for analysis: DSKPs, aSc timetables, RPT, RPH PDF, school takwim, KPM academic calendar |

## Web app (Lesson Planner; published as RPH Mate)
```
node tools/serve.js            # http://localhost:8080/app/
node tools/release.js ../rph-mate   # copy the app into the public rph-mate checkout
```
Pick your `sample/` and `output/` folders once on the Files screen and type your name in Profile. The Week tab shows the week's lessons and RPH pages; mark Done / Postponed / Cancelled (a reason is required for the last two), and **Print all subjects** prints the whole week at once. Every change is written back into the file's own folder: the first **Save** for a folder asks for it once (the button names it), and after that changes are written straight away (Chrome / Edge on a computer; elsewhere it downloads the file). Pick your year folder once (e.g. Google Drive › `RPH 2027`, with Google Drive for desktop): the app reads it again whenever it opens, so files Claude adds there appear by themselves. From Friday a banner reminds you to save next week's RPH as a PDF into the year folder (Print all suggests `NAME - RPH - M42`) and upload it to Google Classroom; **Uploaded to Classroom** logs it in `rph-dihantar.md`. A lesson card's **Activities** picks another template (e.g. `aktiviti-pdpr.md`) for that lesson. **Classes › Edit classes** edits the class file; the Classes tab also charts each class's RPT plan against its real progress. Each day on the Week tab has **Cancel day** (a future day: no lessons, SPs move on; today or earlier: its lessons are marked Cancelled) and **Mark event**. The **Timetable** tab shows each timetable version; **New timetable from a date…** starts a change (past weeks keep the old one) and **Edit this timetable** fixes a mistake. The **Marks** tab shows a card per class; open one to paste the class list and type marks (two papers: out of `40+100`), with % and grade worked out.

## Weekly RPH
Use the web app: the Week tab plans each week, you mark lessons Done / Postponed / Cancelled, and the app writes `rekod-<kelas>-<subjek>.md` into your Rekod folder. Tests: `npm test`.

## RPT generator
```
node src/cli/rpt.js --dskp sample/dskp-mat-t4.md --takwim sample/takwim-smly-2026.md   --difficulty sample/kesukaran-mat-t4.md --form 4 --out output/rpt-mat-t4-2026
node test/rpt.js
```
SPs are spread up to the form's final exam (PAT / UASA / Percubaan SPM), keeping the last
2 weeks for revision (Form 4 2026: teach to M34, revise M35–M36). Change with `--revision-weeks <n>`,
or fix the last teaching week with `--end <week>`.
Always applied: half the topics before the mid-year exam (PPT); fixed weeks per topic
from the difficulty file (e.g. Matematik T4 topic 10.0 = 2 weeks).
Open the `.html` in a browser and print to PDF (A4 landscape).

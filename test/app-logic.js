// node test/app-logic.js — the app's pure modules (paths, statuses, wording, marking, rekod diff)
import assert from 'node:assert';
import { dirOf, baseName, resolvePath, findFile, importKey } from '../app/logic/paths.js';
import { STATUS_OPTIONS, statusLabel, needsReason } from '../app/logic/words.js';
import { classLabel, positionWords, rptWeeksWords, percentDone, fitWords } from '../app/logic/words.js';
import { applyMark } from '../app/logic/marking.js';
import { parseRpt } from '../src/core/parse/rpt.js';
import { diffRekod, diffSummary } from '../app/logic/rekod-diff.js';
import { weekChip, weekGroups } from '../app/logic/week-pick.js';
import { clock, time24, dayNameOf, timetableGrid } from '../app/logic/timetable-grid.js';

// paths
assert.strictEqual(dirOf('sample/kelas-2026.md'), 'sample');
assert.strictEqual(dirOf('kelas-2026.md'), '');
assert.strictEqual(baseName('output/simulasi-4S-M3/rekod-4S-M3.md'), 'rekod-4S-M3.md');
assert.strictEqual(resolvePath('sample', '../output/rpt-mat-t4-2026.md'), 'output/rpt-mat-t4-2026.md');
assert.strictEqual(resolvePath('sample', 'takwim-smly-2026.md'), 'sample/takwim-smly-2026.md');
assert.strictEqual(resolvePath('sample', '..\\output\\x.md'), 'output/x.md');
assert.strictEqual(resolvePath('', '../../x.md'), 'x.md'); // climbs above the picked folders: dropped
const stored = ['sample/kelas-2026.md', 'output/rpt-mat-t4-2026.md', 'x/rekod-4S-M3.md', 'y/rekod-4S-M3.md', 'acara-2026.md'];
assert.strictEqual(findFile(stored, 'output/rpt-mat-t4-2026.md'), 'output/rpt-mat-t4-2026.md');
assert.strictEqual(findFile(stored, 'sample/acara-2026.md'), 'acara-2026.md'); // dropped without a folder
assert.strictEqual(findFile(stored, 'sample/none.md'), null);
assert.throws(() => findFile(stored, 'z/rekod-4S-M3.md'), /More than one file named rekod-4S-M3\.md: x\/rekod-4S-M3\.md, y\/rekod-4S-M3\.md/);
assert.strictEqual(findFile(stored, 'x/rekod-4S-M3.md'), 'x/rekod-4S-M3.md'); // exact match wins over a clash

// importKey: a folder file whose name matches the only dropped (bare-name) file updates that file in place
assert.strictEqual(importKey(['rekod-4S-M3.md'], 'output/sim/rekod-4S-M3.md'), 'rekod-4S-M3.md');
assert.strictEqual(importKey(['rekod-4S-M3.md', 'x/rekod-4S-M3.md'], 'output/sim/rekod-4S-M3.md'), 'output/sim/rekod-4S-M3.md'); // ambiguous: keep own path
assert.strictEqual(importKey(['output/sim/rekod-4S-M3.md'], 'output/sim/rekod-4S-M3.md'), 'output/sim/rekod-4S-M3.md');
assert.strictEqual(importKey(['a.md'], 'sample/b.md'), 'sample/b.md');
assert.strictEqual(importKey(['x/rekod-4S-M3.md'], 'rekod-4S-M3.md'), 'x/rekod-4S-M3.md'); // dropped file replaces the one stored copy
assert.strictEqual(importKey([], 'new.md'), 'new.md');

// status
assert.deepStrictEqual(STATUS_OPTIONS.map(statusLabel), ['Done', 'Postponed', 'Cancelled']);
assert.strictEqual(statusLabel(''), '');
assert.deepStrictEqual(STATUS_OPTIONS.map(needsReason), [false, true, true]);

// words
const S = o => ({ classCode: '4S', subject: 'M3', subjectName: 'MATEMATIK', hasDskp: true, hasRpt: true, spTotal: 70, spDone: 49,
  currentSp: '8.2.1', finished: false, rptEnd: 34, position: { status: 'onTrack', sp: '8.2.1', rptWeeks: [31, 31], weeks: 0 }, fit: null, ...o });
assert.strictEqual(classLabel(S()), '4S Matematik');
assert.strictEqual(classLabel(S({ subjectName: 'SAINS KOMPUTER' })), '4S Sains Komputer');
assert.deepStrictEqual(positionWords(S()), { text: 'On track', tone: 'ok' });
assert.deepStrictEqual(positionWords(S({ position: { status: 'behind', sp: 'x', rptWeeks: [1, 1], weeks: 1 } })), { text: '1 week behind', tone: 'warn' });
assert.deepStrictEqual(positionWords(S({ position: { status: 'behind', sp: 'x', rptWeeks: [1, 1], weeks: 3 } })), { text: '3 weeks behind', tone: 'bad' });
assert.deepStrictEqual(positionWords(S({ position: { status: 'ahead', sp: 'x', rptWeeks: [1, 1], weeks: 5 } })), { text: '5 weeks ahead', tone: 'ahead' });
assert.deepStrictEqual(positionWords(S({ finished: true, position: { status: 'finished' } })), { text: 'DSKP finished · revision', tone: 'ok' });
assert.deepStrictEqual(positionWords(S({ position: { status: 'notInRpt', sp: '9.9.9' } })), { text: 'SP 9.9.9 not in RPT', tone: 'warn' });
assert.deepStrictEqual(positionWords(S({ hasRpt: false, position: null })), { text: 'No RPT', tone: 'none' });
assert.deepStrictEqual(positionWords(S({ hasDskp: false, position: null })), { text: 'No DSKP', tone: 'none' });
assert.strictEqual(rptWeeksWords(S()), 'M31');
assert.strictEqual(rptWeeksWords(S({ position: { status: 'behind', sp: 'x', rptWeeks: [30, 31], weeks: 1 } })), 'M30–M31');
assert.strictEqual(rptWeeksWords(S({ hasRpt: false, position: null })), '');
assert.strictEqual(percentDone(S()), 70);
assert.strictEqual(percentDone(S({ spTotal: 0, spDone: 0 })), 0);
assert.strictEqual(fitWords(S()), null);
assert.strictEqual(fitWords(S({ fit: { need: 1240.4, have: 1050, endWeek: 34 } })),
  '4S Matematik: needs 1,240 min for the remaining SPs, has 1,050 min until M34 — consider combining SPs');

// marking
const rekod = [
  '# Rekod 4S M3 2026', '',
  '| Minggu | Tarikh | Hari | Waktu | Masa | Jenis | Acara | SP | Status | Kehadiran | Catatan |',
  '|---|---|---|---|---|---|---|---|---|---|---|',
  '| M35 | 2026-10-05 | Isnin | 2–3 | 7:30–8:30 | pdp |  | 7.1.1 | diajar | 35 |  |',
  '| M35 | 2026-10-06 | Selasa | 1–2 | 7:00–8:00 | pdp |  | 7.1.2 | diajar | 35 |  |',
].join('\n') + '\n';
const tue = { date: '2026-10-06', periods: '1–2' };
const m1 = applyMark(rekod, tue, { status: 'ditunda', attendance: 35, note: 'Mesyuarat | guru' });
assert.ok(m1.includes('| M35 | 2026-10-06 | Selasa | 1–2 | 7:00–8:00 | pdp |  | 7.1.2 | ditunda | 35 | Mesyuarat / guru |'));
assert.ok(m1.includes('| M35 | 2026-10-05 | Isnin | 2–3 | 7:30–8:30 | pdp |  | 7.1.1 | diajar | 35 |  |')); // other rows untouched
assert.throws(() => applyMark(rekod, tue, { status: 'batal', attendance: 35, note: '' }), /A reason is required for Postponed and Cancelled/);
assert.throws(() => applyMark(rekod, tue, { status: 'ditunda', attendance: 35, note: '   ' }), /A reason is required/);
assert.ok(applyMark(rekod, tue, { status: 'diajar', attendance: 30, note: '' }).includes('| 7.1.2 | diajar | 30 |  |'));
assert.ok(applyMark(rekod, tue, { status: 'diajar', attendance: null, note: 'Baik' }).includes('| 7.1.2 | diajar |  | Baik |'));
assert.throws(() => applyMark(rekod, { date: '2026-10-09', periods: '1–2' }, { status: 'diajar', attendance: 1, note: '' }), /No lesson on 2026-10-09 at period 1 in this rekod/);
// CRLF file (saved on Windows): the mark still applies
const crlf = rekod.replace(/\n/g, '\r\n');
assert.ok(applyMark(crlf, tue, { status: 'batal', attendance: 0, note: 'Cuti' }).includes('| 7.1.2 | batal | 0 | Cuti |'));
// A note with a line break is kept on one line
assert.ok(applyMark(rekod, tue, { status: 'diajar', attendance: 35, note: 'a\nb' }).includes('| 35 | a b |'));

// rekod diff
assert.deepStrictEqual(diffRekod(rekod, rekod, 'f.md'), []);
assert.deepStrictEqual(diffRekod(rekod, crlf, 'f.md'), []); // same rows, Windows line endings
const changed = rekod.replace('| 7.1.2 | diajar | 35 |  |', '| 7.1.2 | ditunda | 35 | Mesyuarat |')
  + '| M36 | 2026-10-12 | Isnin | 2–3 | 7:30–8:30 | pdp | X-Break | 7.1.3 | diajar | 35 |  |\n';
const d = diffRekod(rekod, changed, 'f.md');
assert.deepStrictEqual(d.map(x => x.label), ['M35 Tue', 'M36 Mon']);
assert.deepStrictEqual(d[0].stored, { status: 'diajar', sp: '7.1.2', attendance: 35, note: '', refleksi: '', activity: '' });
assert.deepStrictEqual(d[0].file, { status: 'ditunda', sp: '7.1.2', attendance: 35, note: 'Mesyuarat', refleksi: '', activity: '' });
// Aktiviti column: a mark sets this lesson's template; a mark without one keeps it; the diff sees it
const pdpr = applyMark(rekod, tue, { status: 'diajar', attendance: 35, note: '', activity: 'aktiviti-pdpr.md' });
assert.ok(pdpr.includes('| 7.1.2 | diajar | 35 |  |  | aktiviti-pdpr.md |'));
assert.ok(applyMark(pdpr, tue, { status: 'diajar', attendance: 30, note: '' }).includes('| 30 |  |  | aktiviti-pdpr.md |'));
assert.strictEqual(diffRekod(rekod, pdpr, 'f.md').length, 1);
assert.strictEqual(diffRekod(rekod, pdpr, 'f.md', '2026-10-01').length, 1); // a future lesson with a template is an edit
assert.strictEqual(d[1].stored, null);
assert.strictEqual(diffSummary(d), '2 lessons differ: M35 Tue, M36 Mon');
assert.strictEqual(diffSummary(d.slice(0, 1)), '1 lesson differs: M35 Tue');
assert.throws(() => diffRekod(rekod, rekod.replace('| diajar | 35 |  |', '| tunda | 35 |  |'), 'f.md'), /f\.md:5: Status "tunda" not recognised/);

// diff with today: rows rebuilt by runWeek (future, not edited) are not differences; a future row's SP / attendance are not compared
const extra = '| M36 | 2026-10-12 | Isnin | 2–3 | 7:30–8:30 | pdp | X-Break | 7.1.3 | diajar | 35 |  |\n';
assert.strictEqual(diffRekod(rekod + extra, rekod, 'f.md').length, 1); // no today: strict
assert.deepStrictEqual(diffRekod(rekod + extra, rekod, 'f.md', '2026-10-07'), []);
assert.deepStrictEqual(diffRekod(rekod, rekod + extra, 'f.md', '2026-10-07'), []);
assert.strictEqual(diffRekod(rekod + extra, rekod, 'f.md', '2026-10-12').length, 1); // not future any more
const futureSp = rekod + extra.replace('7.1.3', '7.1.4').replace('| 35 |', '| 30 |');
assert.deepStrictEqual(diffRekod(rekod + extra, futureSp, 'f.md', '2026-10-07'), []);
const futureEdited = rekod + extra.replace('| diajar | 35 |  |', '| ditunda | 35 | Kursus |');
assert.strictEqual(diffRekod(rekod + extra, futureEdited, 'f.md', '2026-10-07').length, 1); // an edited future row still differs
assert.strictEqual(diffRekod(rekod, futureEdited, 'f.md', '2026-10-07').length, 1); // one-sided but edited
assert.strictEqual(diffRekod(rekod, rekod.replace('| 7.1.2 | diajar | 35 |  |', '| 7.1.2 | ditunda | 35 | Y |'), 'f.md', '2026-10-07').length, 1); // past rows always compared

// Week bar jump list
{
  const day = (date, holiday = '') => ({ date, holiday });
  const weeks = [
    { n: 12, days: [day('2026-03-23'), day('2026-03-27')] },
    { n: 13, days: [day('2026-03-30'), day('2026-04-03')] },
    { n: 14, days: [day('2026-04-06', 'Cuti'), day('2026-04-07', 'Cuti')] },
  ];
  assert.deepStrictEqual(weekChip(weeks[1], 13), { n: 13, dates: '30 Mar–3 Apr', holiday: false, today: true });
  assert.deepStrictEqual(weekChip(weeks[2], 13), { n: 14, dates: '6–7 Apr', holiday: true, today: false });
  // Grouped by the month a week starts in (M13 starts in March)
  assert.deepStrictEqual(weekGroups(weeks, 13).map(g => [g.month, g.weeks.map(w => w.n)]), [['Mar', [12, 13]], ['Apr', [14]]]);
}

// Today timetable grid
{
  assert.deepStrictEqual(['2026-11-02', '2026-11-03', '2026-11-06', '2026-11-07'].map(dayNameOf), ['Isnin', 'Selasa', 'Jumaat', '']);
  const v = { effectiveFrom: '2026-10-05', slots: [
    { dayName: 'Isnin', periods: [2, 3], time: '7:30–8:30', subject: 'M3', classCode: '4S', room: '' },
    { dayName: 'Selasa', periods: [1, 2], time: '7:00–8:00', subject: 'M3', classCode: '4S', room: '' },
    { dayName: 'Selasa', periods: [5, 5], time: '9:00–9:30', subject: 'PK', classCode: '2J', room: '' },
  ] };
  const g = timetableGrid(v, '2026-11-03');
  assert.deepStrictEqual(g.periods, [1, 2, 3, 4, 5]);
  // Six boundary times for five periods, 24-hour, ending at the end of the last period
  assert.deepStrictEqual(g.marks.map(m => m.time), ['7:00', '7:30', '8:00', '8:30', '9:00', '9:30']);
  assert.deepStrictEqual(g.days.map(d => d.today), [false, true, false, false, false]);
  // Selasa: 1–2 one block at column 1 spanning 2, then PK at column 5; times are the real start and end
  assert.deepStrictEqual(g.days[1].blocks.map(b => [b.col, b.span, b.from, b.to, b.slot.subject]), [[1, 2, '7:00', '8:00', 'M3'], [5, 1, '9:00', '9:30', 'PK']]);
  // A class ending at period 14 ends at 14:00
  assert.strictEqual(clock(840), '14:00');
  // Card times from the aSc 12-hour style
  assert.strictEqual(time24('12:30–2:00'), '12:30–14:00');
  assert.strictEqual(time24('7:00–8:00'), '7:00–8:00');
}

// RPT view
{
  const md = ['- Sukatan tamat: M7', '', '## Peruntukan SP', '', '| SP | Minggu |', '|---|---|', '| 1.1.1 | 1.0 |', '', '## Ringkasan', '', '| Tajuk | SP | Kesukaran | Agihan (minggu) | Minggu takwim |', '|---|---|---|---|---|',
    '| 1.0 Ubahan | 9 | 18 | 5.0 | M1–M5 |', '| 2.0 Tetap | 4 | 8 | 2.0 (tetap) | M6–M7 |', '', '## Rancangan', '',
    '| Minggu | Tarikh | Tajuk | Standard Kandungan | Standard Pembelajaran | Catatan |', '|---|---|---|---|---|---|',
    '| M1 | 12–16 Jan | 1.0 Ubahan | 1.1 Ubahan Langsung | 1.1.1 A.<br>1.1.2 B. |  |',
    '| M6 | 16–20 Feb | **CUTI — TIADA PdP** |  |  | 16 Feb: CUTI |',
    '|  | 23–27 Mac | **CUTI PENGGAL 1** |  |  |  |'].join('\n');
  const v = parseRpt(md);
  assert.deepStrictEqual(v.topics.map(t => t.weeks), [5, 2]); // "2.0 (tetap)" is a number too
  assert.strictEqual(v.rows.length, 3);
  assert.deepStrictEqual(v.rows[0], { n: 1, dates: '12–16 Jan', off: '', topics: ['1.0 Ubahan'], standards: ['1.1 Ubahan Langsung'], sp: ['1.1.1 A.', '1.1.2 B.'], note: [] });
  assert.strictEqual(v.rows[1].off, 'CUTI — TIADA PdP');
  assert.strictEqual(v.rows[2].n, null);
  assert.deepStrictEqual(v.weeks, [{ n: 1, sp: ['1.1.1', '1.1.2'] }, { n: 6, sp: [] }]); // the planner's view of the same table
  assert.throws(() => parseRpt('# empty'), /Sukatan tamat/);
}

// markah (Marks tab)
import fs from 'node:fs';
import * as MK from '../app/logic/markah.js';
{
  const text = fs.readFileSync(new URL('./data/markah-4S-M3.md', import.meta.url), 'utf8');
  const mk = MK.parseMarkah(text, 'm.md');
  assert.deepStrictEqual(mk.tests.map(t => [t.code, t.outOf, t.scale]), [['PPSA', [40, 100], 'SPM'], ['PAT', [40, 80], '']]);
  assert.deepStrictEqual(MK.paperCols(mk.tests[0]), ['PPSA K1', 'PPSA K2']);
  assert.deepStrictEqual(MK.paperCols({ code: 'UJ', outOf: [70] }), ['UJ']);
  // Two papers: % = total ÷ 140 (Ali 30 + 70 = 100 → 71.4% = A- on SPM)
  const ali = MK.result(mk.tests[0], mk.rows[0], 4);
  assert.strictEqual(ali.pct.toFixed(1), '71.4');
  assert.strictEqual(ali.grade, 'A-');
  assert.deepStrictEqual(MK.result(mk.tests[0], mk.rows[3], 4), { pct: null, absent: true, grade: 'TH' }); // TH on every paper
  assert.strictEqual(MK.result(mk.tests[1], mk.rows[4], 4).pct, null); // no marks yet
  // Blank scale: SPM for Form 4–5, PT3 for Forms 1–3
  assert.strictEqual(MK.result(mk.tests[1], mk.rows[2], 4).grade, 'G'); // 28 / 120 = 23%
  assert.strictEqual(MK.result(mk.tests[1], mk.rows[2], 2).grade, 'F');
  // Class list order first; Lama has marks but is not on the list → extra at the end
  const names = ['Siti', 'Ali', 'Chong', 'Devi', 'Baru'];
  assert.deepStrictEqual(MK.gridRows(mk, names).map(r => r.name + (r.extra ? '*' : '')), ['Siti', 'Ali', 'Chong', 'Devi', 'Baru', 'Lama*']);
  const sm = MK.summarise(mk, names, 4);
  assert.strictEqual(sm.students, 6);
  assert.deepStrictEqual([sm.per[0].sat, sm.per[0].absent, sm.per[0].below], [4, 1, 1]); // Chong 40/140 = 28.6%
  assert.strictEqual(sm.latest.test.code, 'PAT');
  assert.strictEqual(sm.per[1].sat, 4);
  assert.ok(Math.abs(sm.change - (sm.per[1].avg - sm.per[0].avg)) < 1e-9);
  // Round trip: render then parse gives the same tests and rows
  const again = MK.parseMarkah(MK.renderMarkah(mk, { classCode: '4S', subject: 'M3', year: 2026 }), 'r.md');
  assert.deepStrictEqual(again, mk);
  // Grades on band edges, per scale
  assert.strictEqual(MK.gradeOf(89.5) + MK.gradeOf(90) + MK.gradeOf(39), 'AA+G');
  assert.strictEqual(['PT3', 'UASA-24', 'SMLY-MR'].map(s => MK.gradeOf(85, s) + MK.gradeOf(20, s)).join(' '), 'AF AE AG');
  // Typed marks
  assert.strictEqual(MK.checkMark(' th ', 40), 'TH');
  assert.strictEqual(MK.checkMark('40', 40), '40');
  assert.throws(() => MK.checkMark('41', 40), /not between 0 and 40/);
  assert.throws(() => MK.checkMark('abc', 40), /not a mark/);
  assert.throws(() => MK.checkTp('7'), /not 1 to 6/);
  assert.throws(() => MK.parseOutOf('40+'), /not an "out of"/);
  assert.throws(() => MK.parseMarkah(text.replace('| 38 | 92 |', '| 41 | 92 |'), 'm.md'), /m\.md:\d+: Siti, PPSA K1: 41 is not between 0 and 40/);
  assert.throws(() => MK.parseMarkah(text.replace('| SPM |', '| XYZ |'), 'm.md'), /Skala "XYZ"/);
  // Class list file and pasted names (IC numbers, Bil and headers dropped)
  assert.deepStrictEqual(MK.parseMurid(MK.renderMurid('4S', 2026, ['Ali', 'Siti'])), ['Ali', 'Siti']);
  const pasted = MK.cleanNames('BIL\tNAMA\tNO KP\n1\tALI BIN ABU\t090101-12-1234\n2\tSITI AMINAH\t090202121234\n\n3  ALI BIN ABU');
  assert.deepStrictEqual(pasted, { names: ['ALI BIN ABU', 'SITI AMINAH'], droppedIc: 2 });
}

// Timetable screen
import * as TE from '../app/logic/timetable-edit.js';
import { parseTimetable } from '../src/core/parse/timetable.js';
{
  const realText = fs.readFileSync(new URL('../sample/jwg-20261005.md', import.meta.url), 'utf8');
  const real = parseTimetable(realText, 'jwg');
  // Written again in the frozen format: the parser reads back the same slots; '## Bukan kelas' is kept
  const out = TE.renderTimetable({ effectiveFrom: '2027-01-11', slots: real.slots.slice().reverse() }, { teacher: 'CIKGU', base: realText });
  const back = parseTimetable(out, 'out');
  assert.strictEqual(back.effectiveFrom, '2027-01-11');
  assert.deepStrictEqual(back.slots, real.slots);
  assert.ok(out.includes('## Bukan kelas') && out.includes('| Jumaat | 9 | 11:00–11:30 | B |'));
  assert.deepStrictEqual(TE.slotProblems(real.slots), []);
  // Overlap, end before start, no class
  const isnin = real.slots.find(s => s.dayName === 'Isnin');
  assert.deepStrictEqual(TE.slotProblems([isnin, { ...isnin, classCode: '1S', subject: 'ASK', periods: [3, 4] }]),
    ['Isnin: 4S M3 (2–3) and 1S ASK (3–4) overlap']);
  assert.deepStrictEqual(TE.slotProblems([{ dayName: 'Isnin', periods: [5, 4], classCode: '', subject: '' }]),
    ['Lesson 1: choose the class', 'Lesson 1: ends before it starts']);
  // Class file: the new version joins the Jadual line once
  const kelas = '- Tahun: 2026\n- Jadual: jwg-20261005.md\n- Rekod: r\n';
  assert.strictEqual(TE.addJadual(kelas, 'jwg-20270111.md'), '- Tahun: 2026\n- Jadual: jwg-20261005.md, jwg-20270111.md\n- Rekod: r\n');
  assert.strictEqual(TE.addJadual(TE.addJadual(kelas, 'x.md'), 'x.md'), TE.addJadual(kelas, 'x.md'));
  assert.throws(() => TE.addJadual('- Tahun: 2026', 'x.md'), /no "- Jadual:" line/);
  assert.strictEqual(TE.fileFor('2027-01-11'), 'jwg-20270111.md');
  // Choices: class file pairs, the tutorial code, and a timetable pair not in the class file
  const ch = TE.lessonChoices([{ classCode: '4H', subject: 'SK', subjectName: 'SAINS KOMPUTER', tutorial: 'TUTORIAL' }], [{ classCode: '5A', subject: 'M3' }]);
  assert.deepStrictEqual(ch.map(c => c.value), ['4H|SK', '4H|TUTORIAL', '5A|M3']);
  assert.strictEqual(TE.endLabel(3), '3 · 8:30');
}

// Week view day buttons: Batal / Hari acara rows in the class file
import * as DE from '../app/logic/day-events.js';
import { parseEvents, parseClasses } from '../src/core/index.js';
{
  const real = fs.readFileSync(new URL('../sample/kelas-2026-sebenar.md', import.meta.url), 'utf8');
  // Empty Batal table (header only): the row goes under its header
  const t1 = DE.addDayRow(real, 'Batal', ['2026-11-20', '4', 'Ujian | SEGAK']);
  assert.deepStrictEqual(parseEvents(t1, 'k').cancellations, [{ date: '2026-11-20', target: '4', reason: 'Ujian / SEGAK' }]);
  // In date order, before a later row
  const t2 = DE.addDayRow(t1, 'Batal', ['2026-11-18', '', 'Mesyuarat']);
  assert.deepStrictEqual(parseEvents(t2, 'k').cancellations.map(c => c.date), ['2026-11-18', '2026-11-20']);
  const t3 = DE.addDayRow(t2, 'Hari acara', ['2026-11-25', 'Hari Sukan', '1, 2']);
  const ev = parseEvents(t3, 'k').eventDays;
  assert.strictEqual(ev.length, 28);
  assert.deepStrictEqual(ev.find(e => e.date === '2026-11-25'), { date: '2026-11-25', name: 'Hari Sukan', forms: [1, 2] });
  assert.ok(ev.findIndex(e => e.date === '2026-11-25') < ev.findIndex(e => e.date === '2026-12-03')); // date order
  // The class rows are untouched; removing gives back the events as before
  assert.deepStrictEqual(parseClasses(t3, 'k'), parseClasses(real, 'k'));
  const back = DE.removeDayRow(DE.removeDayRow(DE.removeDayRow(t3, 'Hari acara', '2026-11-25', 'Hari Sukan'), 'Batal', '2026-11-18', ''), 'Batal', '2026-11-20', '4');
  assert.deepStrictEqual(parseEvents(back, 'k'), parseEvents(real, 'k'));
  assert.throws(() => DE.removeDayRow(real, 'Batal', '2026-01-01', ''), /No Batal row for 2026-01-01/);
  // A class file without the sections: added at the end with headers
  const bare = '- Tahun: 2026\n\n| Kelas |\n';
  assert.deepStrictEqual(parseEvents(DE.addDayRow(bare, 'Batal', ['2026-11-20', '4S', 'Kursus']), 'k').cancellations, [{ date: '2026-11-20', target: '4S', reason: 'Kursus' }]);
  assert.strictEqual(DE.targetWords('') + '/' + DE.targetWords('4') + '/' + DE.targetWords('4S'), 'all classes/Form 4/4S');
  assert.ok(DE.covers('', '4S', 4) && DE.covers('4', '4S', 4) && DE.covers('4S', '4S', 4) && !DE.covers('2', '4S', 4));
}

// Edit classes screen: the class table and header lines are rewritten, the rest is kept
import * as CE from '../app/logic/class-edit.js';
{
  const real = fs.readFileSync(new URL('../sample/kelas-2026-sebenar.md', import.meta.url), 'utf8');
  const K0 = parseClasses(real, 'k');
  const rows = K0.classes.map(({ line, ...c }) => c);
  // Unchanged rows: same classes, events and other lines
  const same = CE.writeClasses(real, { teacher: K0.teacher, takwim: K0.takwim }, rows);
  assert.deepStrictEqual(parseClasses(same, 'k').classes.map(({ line, ...c }) => c), rows);
  assert.deepStrictEqual(parseEvents(same, 'k'), parseEvents(real, 'k'));
  assert.ok(same.includes('Kelas sebenar guru, bermula M39'));
  // A change, a new class and a new teacher name
  const changed = CE.writeClasses(real, { teacher: 'CIKGU BARU', takwim: 'takwim-2027.md' },
    [{ ...rows[0], pupils: 33 }, ...rows.slice(1), { ...CE.emptyClass(), classCode: '5A', fullName: '5 AMANAH', form: 5, subject: 'M3', subjectName: 'MATEMATIK', activities: 'aktiviti-umum.md', pupils: 30, start: '1.1.1' }]);
  const K2 = parseClasses(changed, 'k');
  assert.deepStrictEqual([K2.teacher, K2.takwim, K2.classes.length, K2.classes[0].pupils, K2.classes.at(-1).classCode], ['CIKGU BARU', 'takwim-2027.md', 8, 33, '5A']);
  assert.strictEqual(parseEvents(changed, 'k').eventDays.length, 27);
  // Paths from the class file's folder
  assert.strictEqual(CE.relPath('sample', 'output/rpt.md'), '../output/rpt.md');
  assert.strictEqual(CE.relPath('sample', 'sample/dskp.md'), 'dskp.md');
  assert.strictEqual(CE.relPath('', 'dskp.md'), 'dskp.md');
  assert.strictEqual(CE.relPath('a/b', 'a/c/x.md'), '../c/x.md');
}

// Weekend RPH reminder
import * as RM from '../app/logic/reminder.js';
import { buildCalendar, parseTakwim } from '../src/core/index.js';
{
  const cal = buildCalendar(parseTakwim(fs.readFileSync(new URL('../sample/takwim-smly-2026.md', import.meta.url), 'utf8')));
  const T = 'FALHAIND RUBIN - RPH - ';
  // Friday 13 Nov (M40): next week M41 is due; not saved yet
  assert.deepStrictEqual(RM.rphDue({ calendar: cal, today: '2026-11-13' }), { week: 41, saved: false, overdue: false });
  // Saturday: the whole-week PDF is in the folder → saved; per-subject PDFs count only when every subject has one
  assert.strictEqual(RM.rphDue({ calendar: cal, today: '2026-11-14', pdfNames: [`RPH 2026/${T}M41.pdf`] }).saved, true);
  assert.strictEqual(RM.rphDue({ calendar: cal, today: '2026-11-14', pdfNames: [`${T}M41 - M3.pdf`], subjects: ['M3', 'ASK'] }).saved, false);
  assert.strictEqual(RM.rphDue({ calendar: cal, today: '2026-11-14', pdfNames: [`${T}M41 - M3.pdf`, `${T}M41 - ASK.pdf`], subjects: ['M3', 'ASK'] }).saved, true);
  assert.strictEqual(RM.rphDue({ calendar: cal, today: '2026-11-14', pdfNames: [`${T}M14.pdf`] }).saved, false); // another week
  // Uploaded → no reminder; Monday not uploaded → overdue for the current week
  assert.strictEqual(RM.rphDue({ calendar: cal, today: '2026-11-14', uploaded: new Map([[41, '2026-11-14']]) }), null);
  assert.deepStrictEqual(RM.rphDue({ calendar: cal, today: '2026-11-16' }), { week: 41, saved: false, overdue: true });
  // Log file round trip
  const log = RM.renderSent(2026, new Map([[41, '2026-11-14'], [40, '2026-11-07']]));
  assert.deepStrictEqual([...RM.parseSent(log)], [[40, '2026-11-07'], [41, '2026-11-14']]);
}

// A Refleksi edit is a difference (re-importing must not overwrite it silently)
assert.strictEqual(diffRekod(rekod, rekod.replace('| 7.1.2 | diajar | 35 |  |', '| 7.1.2 | diajar | 35 |  | 2'), 'f.md').length, 1);
import { parseDifficulty } from '../src/core/parse/difficulty.js';
assert.throws(() => parseDifficulty('| 3.0 | 0 |'), /more than 0 fixed weeks/);

console.log('app-logic: all tests passed');

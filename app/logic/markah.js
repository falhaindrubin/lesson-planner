// Marks: pure logic for the Marks tab.
// murid-<kelas>.md = the class list (one per class, shared by its subjects).
// markah-<kelas>-<subjek>.md = the tests (code, name, "out of" per paper, scale) and raw marks per paper + TP.
// A test with papers "40+100" has columns "PPSA K1", "PPSA K2"; one paper = column "PPSA". % = total ÷ total out of.
import { cells, stripBom } from '../../src/core/util.js';

const PASS = 40; // % — a pass on every scale (teacher, 2026-12-02)
const SCALES = { // minimum % → grade, high to low (the Sheet's data tab)
  SPM: [[90, 'A+'], [80, 'A'], [70, 'A-'], [65, 'B+'], [60, 'B'], [55, 'C+'], [50, 'C'], [45, 'D'], [40, 'E'], [0, 'G']],
  PT3: [[85, 'A'], [70, 'B'], [60, 'C'], [50, 'D'], [40, 'E'], [0, 'F']],
  'UASA-24': [[82, 'A'], [66, 'B'], [50, 'C'], [35, 'D'], [20, 'E'], [0, 'F']],
  'SMLY-MR': [[85, 'A'], [70, 'B'], [60, 'C'], [50, 'D'], [40, 'E'], [0, 'G']],
};
const defaultScale = form => (form >= 4 ? 'SPM' : 'PT3');
const scaleOf = (test, form) => test.scale || defaultScale(form);
const gradeOf = (pct, scale = 'SPM') => SCALES[scale].find(([min]) => pct >= min)[1];
const gradesLowToHigh = scale => SCALES[scale].map(([, g]) => g).reverse();

const paperCols = t => (t.outOf.length === 1 ? [t.code] : t.outOf.map((_, i) => `${t.code} K${i + 1}`));
const tpCol = t => `${t.code} TP`;
const parseOutOf = s => {
  const n = String(s).split('+').map(x => Number(x.trim()));
  if (!n.length || n.some(x => !(x > 0 && Number.isInteger(x)))) throw new Error(`"${s}" is not an "out of" value (e.g. 70, or 40+100 for two papers)`);
  return n;
};
const isAbsent = v => /^(th|-)$/i.test(v);

// A typed mark: '' (none), 'TH' (absent) or a number from 0 to outOf
function checkMark(v, outOf) {
  v = String(v ?? '').trim();
  if (v === '') return '';
  if (isAbsent(v)) return 'TH';
  const n = Number(v);
  if (v === '' || Number.isNaN(n)) throw new Error(`"${v}" is not a mark (type a number, or TH if absent)`);
  if (n < 0 || n > outOf) throw new Error(`${v} is not between 0 and ${outOf}`);
  return String(n);
}
function checkTp(v) {
  v = String(v ?? '').trim();
  if (v !== '' && !/^[1-6]$/.test(v)) throw new Error(`TP "${v}" is not 1 to 6`);
  return v;
}

// Tables under each "## " heading, header row first, separator rows dropped
function sections(md) {
  const out = {};
  let cur = null;
  stripBom(md).split(/\r?\n/).forEach((line, i) => {
    const h = line.match(/^## +(.+?)\s*$/);
    if (h) { cur = out[h[1]] = []; return; }
    if (cur && /^\|/.test(line) && !/^\|[\s:|-]+\|?\s*$/.test(line)) cur.push({ c: cells(line), line: i + 1 });
  });
  return out;
}

function parseMarkah(md, file = 'markah') {
  const s = sections(md);
  const tests = (s.Ujian || []).slice(1).map(({ c, line }) => {
    const [code, name = '', outOf = '', scale = ''] = c;
    if (!code) throw new Error(`${file}:${line}: Kod is required`);
    if (scale && !SCALES[scale]) throw new Error(`${file}:${line}: Skala "${scale}" is not one of ${Object.keys(SCALES).join(', ')}`);
    try { return { code, name, outOf: parseOutOf(outOf), scale }; } catch (e) { throw new Error(`${file}:${line}: ${e.message}`); }
  });
  const [head, ...body] = s.Markah || [];
  const cols = head ? head.c.slice(1) : [];
  const limit = new Map(tests.flatMap(t => [...paperCols(t).map((c, i) => [c, t.outOf[i]]), [tpCol(t), 'tp']]));
  const rows = body.map(({ c, line }) => {
    const marks = {};
    cols.forEach((col, i) => {
      const lim = limit.get(col);
      if (lim == null) return; // a column of no test: dropped
      try { marks[col] = lim === 'tp' ? checkTp(c[i + 1]) : checkMark(c[i + 1], lim); } catch (e) { throw new Error(`${file}:${line}: ${c[0]}, ${col}: ${e.message}`); }
    });
    return { name: c[0], marks };
  }).filter(r => r.name);
  return { tests, rows };
}

function renderMarkah({ tests, rows }, { classCode, subject, year }) {
  const cols = tests.flatMap(t => [...paperCols(t), tpCol(t)]);
  const line = xs => `| ${xs.join(' | ')} |`;
  return [
    `# Markah ${classCode} ${subject} ${year}`, '',
    '- Daripada: markah penuh; dua kertas ditulis `40+100` (lajur K1, K2), peratus = jumlah markah ÷ jumlah penuh.',
    `- Skala: ${Object.keys(SCALES).join(' / ')}; kosong = SPM (T4–5) atau PT3 (T1–3). Lulus = ${PASS}%. TH = tidak hadir. TP 1–6.`, '',
    '## Ujian', '', line(['Kod', 'Nama', 'Daripada', 'Skala']), line(['---', '---', '---', '---']),
    ...tests.map(t => line([t.code, t.name, t.outOf.join('+'), t.scale])), '',
    '## Markah', '', line(['Nama', ...cols]), line(['---', ...cols.map(() => '---')]),
    ...rows.map(r => line([r.name, ...cols.map(c => r.marks[c] ?? '')])), '',
  ].join('\n');
}

// One student's result in one test: % (null if a paper has no mark yet), absent when every paper is TH
function result(test, row, form) {
  const v = paperCols(test).map(c => (row && row.marks[c]) || '');
  if (v.every(x => x === 'TH')) return { pct: null, absent: true, grade: 'TH' };
  if (v.some(x => x === '' || x === 'TH')) return { pct: null, absent: false, grade: '' };
  const pct = (v.reduce((a, x) => a + Number(x), 0) / test.outOf.reduce((a, x) => a + x, 0)) * 100;
  return { pct, absent: false, grade: gradeOf(pct, scaleOf(test, form)) };
}

// Grid rows: the class list in order, then names with marks that are not on the list (extra)
function gridRows({ rows }, names) {
  const byName = new Map(rows.map(r => [r.name, r]));
  const listed = names.map(name => ({ name, marks: (byName.get(name) || { marks: {} }).marks, extra: false }));
  const extra = rows.filter(r => !names.includes(r.name) && Object.values(r.marks).some(v => v !== '')).map(r => ({ ...r, extra: true }));
  return [...listed, ...extra];
}

// Per test: sat, absent, average, pass share, grade counts; the latest test with marks; change since the one before
function summarise(data, names, form) {
  const rows = gridRows(data, names);
  const per = data.tests.map(t => {
    const r = rows.map(x => result(t, x, form));
    const pcts = r.filter(x => x.pct != null).map(x => x.pct);
    const grades = {};
    for (const x of r) if (x.pct != null) grades[x.grade] = (grades[x.grade] || 0) + 1;
    return {
      test: t, scale: scaleOf(t, form), sat: pcts.length, absent: r.filter(x => x.absent).length,
      avg: pcts.length ? pcts.reduce((a, b) => a + b, 0) / pcts.length : null,
      pass: pcts.length ? pcts.filter(p => p >= PASS).length / pcts.length : null,
      below: pcts.filter(p => p < PASS).length, grades,
    };
  });
  const withMarks = per.filter(p => p.sat);
  const latest = withMarks.at(-1) || null;
  const before = withMarks.at(-2) || null;
  return { per, latest, change: latest && before ? latest.avg - before.avg : null, students: rows.length };
}

// murid-<kelas>.md: | Bil | Nama |
function parseMurid(md) {
  return stripBom(md).split(/\r?\n/).filter(l => /^\|/.test(l)).map(cells)
    .filter(c => c.length >= 2 && /^\d+$/.test(c[0]) && c[1]).map(c => c[1]);
}
function renderMurid(classCode, year, names) {
  return [`# Murid ${classCode} ${year}`, '', '| Bil | Nama |', '|---|---|', ...names.map((n, i) => `| ${i + 1} | ${n} |`), ''].join('\n');
}

// Pasted names (one per line, or columns copied from a sheet): IC numbers, Bil numbers and header words are dropped
const IC = /^\d{6}-?\d{2}-?\d{4}$/;
function cleanNames(text) {
  const names = [], seen = new Set();
  let droppedIc = 0;
  for (const line of String(text).split(/\r?\n/)) {
    let name = '';
    for (const p of line.split(/\t|\||\s{2,}/).map(x => x.trim()).filter(Boolean)) {
      if (IC.test(p.replace(/\s/g, ''))) { droppedIc++; continue; }
      if (/^\d+\.?$/.test(p) || /^(bil\.?|nama|no\.? ?kp|kelas)$/i.test(p)) continue;
      if (p.length > name.length) name = p;
    }
    name = name.replace(/\s+/g, ' ');
    if (name && !seen.has(name)) { seen.add(name); names.push(name); }
  }
  return { names, droppedIc };
}

export {
  PASS, SCALES, defaultScale, scaleOf, gradeOf, gradesLowToHigh, paperCols, tpCol, parseOutOf, checkMark, checkTp,
  parseMarkah, renderMarkah, result, gridRows, summarise, parseMurid, renderMurid, cleanNames,
};

// Timetable screen: pure helpers to edit a timetable version and write it in the frozen jwg format
// (sample/jwg-20261005.md), and to add a new version to the class file's "- Jadual:" line.
import { WEEKDAYS, periodTime, periodStart, fmtPeriods } from '../../src/core/util.js';
import { clock } from './timetable-grid.js';

const PERIODS = Array.from({ length: 21 }, (_, n) => n); // 6:30 … 16:30
const startLabel = n => `${n} · ${clock(periodStart(n))}`;
const endLabel = n => `${n} · ${clock(periodStart(n + 1))}`;

const byDayTime = (a, b) => WEEKDAYS.indexOf(a.dayName) - WEEKDAYS.indexOf(b.dayName) || a.periods[0] - b.periods[0];

// Problems that would make a wrong timetable: missing class, end before start, two lessons at once
function slotProblems(slots) {
  const out = [];
  slots.forEach((s, i) => {
    if (!s.classCode || !s.subject) out.push(`Lesson ${i + 1}: choose the class`);
    if (s.periods[1] < s.periods[0]) out.push(`Lesson ${i + 1}: ends before it starts`);
  });
  const sorted = slots.filter(s => s.periods[1] >= s.periods[0]).slice().sort(byDayTime);
  for (let i = 1; i < sorted.length; i++) {
    const a = sorted[i - 1], b = sorted[i];
    if (a.dayName === b.dayName && b.periods[0] <= a.periods[1])
      out.push(`${a.dayName}: ${a.classCode} ${a.subject} (${fmtPeriods(a.periods)}) and ${b.classCode} ${b.subject} (${fmtPeriods(b.periods)}) overlap`);
  }
  return out;
}

// The jwg file: header, '## Kelas' table (Masa worked out from Waktu), then the base file from '## Bukan kelas'
// to the end (B marks, codes, period times) kept as it is
function renderTimetable({ effectiveFrom, slots }, { teacher = '', base = '' } = {}) {
  const keep = (base.match(/^## Bukan kelas[\s\S]*$/m) || [''])[0].trimEnd();
  const rows = slots.slice().sort(byDayTime)
    .map(s => `| ${s.dayName} | ${fmtPeriods(s.periods)} | ${periodTime(s.periods)} | ${s.subject} | ${s.classCode} | ${(s.room || '').replace(/\|/g, '/')} |`);
  return [
    `# Jadual Waktu Guru: ${teacher}`, '',
    `- Berkuat kuasa: ${effectiveFrom}`,
    '- Satu waktu = 30 minit. Waktu 0 bermula 6:30.',
    '- Disunting dalam aplikasi (skrin Timetable).', '',
    '## Kelas', '',
    '| Hari | Waktu | Masa | Subjek | Kelas | Bilik |',
    '|---|---|---|---|---|---|',
    ...rows, '',
    ...(keep ? [keep, ''] : []),
  ].join('\n');
}

const fileFor = date => `jwg-${date.replace(/-/g, '')}.md`;

// Add a file to the class file's "- Jadual:" line (kept in date order of the file names)
function addJadual(classText, file) {
  let done = false;
  const out = classText.replace(/^(- Jadual:)(.*)$/m, (_, head, list) => {
    done = true;
    const files = list.split(',').map(s => s.trim()).filter(Boolean);
    if (!files.includes(file)) files.push(file);
    return `${head} ${files.join(', ')}`;
  });
  if (!done) throw new Error('The class file has no "- Jadual:" line');
  return out;
}

// What a timetable row can be: every class × subject in the class file, its tutorial code,
// and any pair already in the timetable (so editing never drops a lesson of a class not in the class file)
function lessonChoices(classes, slots = []) {
  const out = new Map();
  for (const c of classes) {
    out.set(`${c.classCode}|${c.subject}`, `${c.classCode} · ${c.subjectName}`);
    if (c.tutorial) out.set(`${c.classCode}|${c.tutorial}`, `${c.classCode} · ${c.tutorial}`);
  }
  for (const s of slots) if (!out.has(`${s.classCode}|${s.subject}`)) out.set(`${s.classCode}|${s.subject}`, `${s.classCode} · ${s.subject} (not in class file)`);
  return [...out].map(([value, label]) => ({ value, label }));
}

export { PERIODS, startLabel, endLabel, slotProblems, renderTimetable, fileFor, addJadual, lessonChoices };

// Weekend RPH reminder. From Friday to Sunday the RPH of the next school week is due; Monday to Thursday
// the current week's RPH is overdue if it was not uploaded. "Saved" = its PDF is in the folder (Print all:
// '… - RPH - M42.pdf', or every subject's '… - RPH - M42 - M3.pdf'). "Uploaded" = the teacher pressed
// Uploaded to Classroom, logged in rph-dihantar.md (in the year folder, so the other computer and the
// Saturday agent see it too).
import { cells } from '../../src/core/util.js';

const pad = n => String(n).padStart(2, '0');
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function rphDue({ calendar, today, pdfNames = [], uploaded = new Map(), subjects = [] }) {
  const school = calendar.weeks.filter(w => w.days.some(d => !d.holiday));
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay();
  const weekend = dow === 0 || dow === 5 || dow === 6;
  let target, overdue = false;
  if (weekend) target = school.find(w => w.days[0].date > today);
  else {
    target = school.find(w => w.days.some(d => d.date === today));
    overdue = true;
  }
  if (!target || uploaded.has(target.n)) return null;
  const whole = new RegExp(`RPH - M${pad(target.n)}\\.pdf$`, 'i');
  const one = s => new RegExp(`RPH - M${pad(target.n)} - ${esc(s)}\\.pdf$`, 'i');
  const saved = pdfNames.some(f => whole.test(f)) || (subjects.length > 0 && subjects.every(s => pdfNames.some(f => one(s).test(f))));
  return { week: target.n, saved, overdue };
}

// rph-dihantar.md: | Minggu | Dimuat naik | -> Map(week -> date)
function parseSent(md) {
  const out = new Map();
  for (const line of String(md || '').split(/\r?\n/)) {
    const m = line.match(/^\| *M(\d+) *\|/);
    if (m) out.set(Number(m[1]), cells(line)[1] || '');
  }
  return out;
}
function renderSent(year, sent) {
  return [`# RPH dihantar ${year}`, '', '- Minggu yang RPH-nya sudah dimuat naik ke Google Classroom (ditanda dalam aplikasi).', '',
    '| Minggu | Dimuat naik |', '|---|---|',
    ...[...sent].sort((a, b) => a[0] - b[0]).map(([n, d]) => `| M${n} | ${d} |`), ''].join('\n');
}

export { rphDue, parseSent, renderSent };

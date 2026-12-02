// Week view day buttons: add or remove a row in the class file's "## Batal" / "## Hari acara" tables
// (read by src/core/parse/events.js), and say who a day entry is for.
const HEADERS = {
  Batal: ['| Tarikh | Sasaran | Sebab |', '|---|---|---|'],
  'Hari acara': ['| Tarikh | Acara | Tingkatan |', '|---|---|---|'],
};
const cell = s => String(s ?? '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
const isRow = line => /^\| *\d{4}-\d\d-\d\d *\|/.test(line);

// The line range of a section's date rows: { head, rows: [line index] }, or null if there is no such section
function sectionOf(lines, name) {
  const head = lines.findIndex(l => l.trim() === `## ${name}`);
  if (head < 0) return null;
  const rows = [];
  for (let i = head + 1; i < lines.length && !/^## /.test(lines[i]); i++) if (isRow(lines[i])) rows.push(i);
  return { head, rows };
}

// Add [date, a, b] to the section, in date order; a missing section is added at the end with its header
function addDayRow(text, section, [date, a, b]) {
  const lines = text.replace(/\s+$/, '').split(/\r?\n/);
  const row = `| ${date} | ${cell(a)} | ${cell(b)} |`;
  const s = sectionOf(lines, section);
  if (!s) return [...lines, '', `## ${section}`, '', ...HEADERS[section], row, ''].join('\n');
  const after = s.rows.find(i => lines[i].split('|')[1].trim() > date);
  if (after != null) lines.splice(after, 0, row);
  else {
    // after the last row, or after the table header when the table is empty
    let at = s.rows.length ? s.rows.at(-1) + 1 : s.head + 1;
    if (!s.rows.length) {
      const sep = lines.findIndex((l, i) => i > s.head && /^\|[\s:|-]+\|?\s*$/.test(l));
      const next = lines.findIndex((l, i) => i > s.head && /^## /.test(l));
      if (sep > 0 && (next < 0 || sep < next)) at = sep + 1;
      else { lines.splice(at, 0, '', ...HEADERS[section]); at += 3; }
    }
    lines.splice(at, 0, row);
  }
  return `${lines.join('\n')}\n`;
}

// Remove the section's row for this date whose second cell is `a`
function removeDayRow(text, section, date, a) {
  const lines = text.split(/\r?\n/);
  const s = sectionOf(lines, section);
  const i = s && s.rows.find(k => { const c = lines[k].split('|').map(x => x.trim()); return c[1] === date && c[2] === a; });
  if (i == null) throw new Error(`No ${section} row for ${date} (${a})`);
  lines.splice(i, 1);
  return lines.join('\n');
}

// Who a Batal target / event forms mean, in words
const targetWords = t => (!t ? 'all classes' : /^[1-5]$/.test(t) ? `Form ${t}` : t);
const formsWords = forms => (!forms.length ? 'all forms' : `Form ${forms.join(', ')}`);

// Does a Batal target cover a lesson of this class?
const covers = (target, classCode, form) => !target || target === classCode || target === String(form);

export { addDayRow, removeDayRow, targetWords, formsWords, covers };

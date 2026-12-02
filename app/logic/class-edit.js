// Edit classes screen: write the class file's header lines (Guru, Takwim) and its class table,
// keeping everything else (notes, Hari acara / Batal tables) as it is. Read back by parseClasses.
const COLUMNS = ['Kelas', 'Nama penuh', 'Tingkatan', 'Subjek', 'Nama subjek', 'DSKP', 'Aktiviti', 'RPT', 'Tutorial', 'Bil. murid', 'Mula'];
const FIELDS = ['classCode', 'fullName', 'form', 'subject', 'subjectName', 'dskp', 'activities', 'rpt', 'tutorial', 'pupils', 'start'];
const cell = v => String(v ?? '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim();

function writeClasses(text, { teacher, takwim }, rows) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const setMeta = (key, value) => {
    const i = lines.findIndex(l => new RegExp(`^- ${key}:`).test(l));
    if (value == null) return;
    if (i >= 0) lines[i] = `- ${key}: ${cell(value)}`;
    else lines.splice(lines.findIndex(l => /^- Tahun:/.test(l)) + 1, 0, `- ${key}: ${cell(value)}`);
  };
  setMeta('Guru', teacher);
  setMeta('Takwim', takwim);
  // The class table: from its header row to its last row, before the first "## " heading
  const end = lines.findIndex(l => /^## /.test(l));
  const top = end < 0 ? lines.length : end;
  const head = lines.findIndex((l, i) => i < top && /^\| *Kelas *\|/.test(l));
  const table = [
    `| ${COLUMNS.join(' | ')} |`, `|${COLUMNS.map(() => '---').join('|')}|`,
    ...rows.map(r => `| ${FIELDS.map(f => cell(r[f])).join(' | ')} |`),
  ];
  if (head < 0) lines.splice(top, 0, ...table, '');
  else {
    let last = head;
    while (last + 1 < top && /^\|/.test(lines[last + 1])) last++;
    lines.splice(head, last - head + 1, ...table);
  }
  return lines.join('\n');
}

// A path from the class file's folder to a stored file ('sample' + 'output/rpt.md' -> '../output/rpt.md')
function relPath(fromDir, path) {
  const a = fromDir ? fromDir.split('/') : [], b = path.split('/');
  let i = 0;
  while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++;
  return [...a.slice(i).map(() => '..'), ...b.slice(i)].join('/');
}

const emptyClass = () => ({ classCode: '', fullName: '', form: 1, subject: '', subjectName: '', dskp: '', activities: '', rpt: '', tutorial: '', pupils: '', start: '' });

export { writeClasses, relPath, emptyClass, FIELDS };

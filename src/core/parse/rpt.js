// RPT.md (output of src/cli/rpt.js) -> { end, weeks: [{ n, sp: [code] }], allocation: Map(code -> weeks), topics, rows }
// topics and rows are for the RPT tab: the Ringkasan table and every row of the Rancangan table, as written.
// The RPT is a frozen copy: the RPH generator reads this file, it does not plan the RPT again.
import { stripBom, cells } from '../util.js';
const list = c => (c ? c.split('<br>').map(x => x.trim()).filter(Boolean) : []);
const SP_IN_CELL = /(?:\| |<br>)(\d+\.\d+\.\d+) /g;

function parseRpt(md, file = 'rpt') {
  md = stripBom(md);
  const t = md.match(/^- Sukatan tamat: M(\d+)/m);
  if (!t) throw new Error(`${file}: missing line "- Sukatan tamat: M…"`);
  const weeks = [], allocation = new Map(), topics = [], rows = [];
  let section = '';
  for (const line of md.split(/\r?\n/)) {
    const h = line.match(/^## (.+)/);
    if (h) { section = h[1].trim(); continue; }
    let m;
    if (section === 'Ringkasan' && line.startsWith('|')) {
      const c = cells(line);
      if (/^\d+\.\d+ /.test(c[0])) {
        const span = (c[4] || '').match(/M(\d+)/);
        topics.push({ name: c[0], sp: Number(c[1]), weeks: parseFloat(c[3]) || 0, first: span ? Number(span[1]) : null, span: c[4] });
      }
    } else if (section === 'Rancangan' && line.startsWith('|')) {
      if ((m = line.match(/^\| M(\d+) \|/))) weeks.push({ n: Number(m[1]), sp: [...line.matchAll(SP_IN_CELL)].map(x => x[1]) });
      const c = cells(line);
      if (/^(M\d+)?$/.test(c[0]) && c.length >= 6 && c[1]) {
        const off = /^\*\*(.+)\*\*$/.exec(c[2]);
        rows.push({ n: c[0] ? Number(c[0].slice(1)) : null, dates: c[1], off: off ? off[1] : '', topics: list(c[2]), standards: list(c[3]), sp: list(c[4]), note: list(c[5]) });
      }
    } else if (section === 'Peruntukan SP' && (m = line.match(/^\| (\d+\.\d+\.\d+) \| ([\d.]+) \|/)))
      allocation.set(m[1], Number(m[2]));
  }
  if (!allocation.size) throw new Error(`${file}: no "## Peruntukan SP" table; generate the RPT again with src/cli/rpt.js`);
  return { end: Number(t[1]), weeks, allocation, topics, rows };
}

export { parseRpt };

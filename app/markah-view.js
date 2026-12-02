// Marks tab. Dashboard: one card per class × subject you teach (from the class file). A card opens the
// class grid: type raw marks per paper and TP, like the Sheet; % and grade are worked out.
// Files, both in the Rekod folder and written there like the rekod: murid-<kelas>.md (the class list,
// shared by the class's subjects) and markah-<kelas>-<subjek>.md.
import { state, read, classes, saveText } from './state.js';
import { titleCase } from './logic/words.js';
import * as M from './logic/markah.js';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pctText = p => (p == null ? '' : `${Number.isInteger(Math.round(p * 10) / 10) ? Math.round(p) : p.toFixed(1)}%`);
let open = null;   // 'classCode|subject' of the grid shown; null = dashboard
let panel = '';    // '' | 'students' | 'tests'
let bad = {};      // cell → { value, error } for a refused entry (not stored)
let notice = '';

const markahRel = (K, c) => `${K.rekod}/markah-${c.classCode}-${c.subject}.md`;
const muridRel = (K, code) => `${K.rekod}/murid-${code}.md`;

function loadClass(K, c) {
  const mt = read(markahRel(K, c)), ut = read(muridRel(K, c.classCode));
  return {
    data: mt == null ? { tests: [], rows: [] } : M.parseMarkah(mt, `markah-${c.classCode}-${c.subject}.md`),
    names: ut == null ? null : M.parseMurid(ut),
  };
}
const saveMarkah = (K, c, data) => saveText(markahRel(K, c), M.renderMarkah(data, { classCode: c.classCode, subject: c.subject, year: K.year }));

// Grade bar: one segment per grade, low (red) to high (green), width = count
function gradeBar(p) {
  const gs = M.gradesLowToHigh(p.scale);
  return `<div class="gbar">${gs.map((g, i) => (p.grades[g] ? `<span style="flex:${p.grades[g]};background:hsl(${(i / (gs.length - 1)) * 130},62%,46%)" title="${g}: ${p.grades[g]}">${g} ${p.grades[g]}</span>` : '')).join('')}</div>`;
}

function card(K, c) {
  const key = `${c.classCode}|${c.subject}`;
  let body;
  try {
    const { data, names } = loadClass(K, c);
    const s = M.summarise(data, names || [], c.form);
    const count = names ? `${names.length} students` : `${c.pupils ?? '?'} students · <i>no class list yet</i>`;
    const L = s.latest;
    body = `<div class="sub">${count}</div>${L ? `
<div class="big">${pctText(L.avg)} <small>average · ${esc(L.test.code)}${s.change == null ? '' : ` <span class="${s.change >= 0 ? 'up' : 'down'}">${s.change >= 0 ? '▲' : '▼'} ${Math.abs(s.change).toFixed(1)}</span>`}</small></div>
${gradeBar(L)}
<div class="sub">${Math.round(L.pass * 100)}% passed · ${L.sat} sat${L.absent ? ` · ${L.absent} TH` : ''}${L.below ? ` · <b class="err">${L.below} below ${M.PASS}%</b>` : ''}</div>
${s.per.at(-1) !== L ? `<div class="sub">${esc(s.per.at(-1).test.code)} not taken yet</div>` : ''}` : '<div class="sub">No marks yet</div>'}`;
  } catch (e) { body = `<div class="err">${esc(e.message)}</div>`; }
  return `<button class="mcard" data-open="${esc(key)}"><b>${esc(c.classCode)} · ${esc(titleCase(c.subjectName))}</b>${body}</button>`;
}

function dashboard(K) {
  const list = [...K.classes].sort((a, b) => a.form - b.form || a.classCode.localeCompare(b.classCode) || a.subject.localeCompare(b.subject));
  return `<h2>Marks ${K.year}</h2><div class="mcards">${list.map(c => card(K, c)).join('')}</div>`;
}

function grid(K, c) {
  let data, names;
  try { ({ data, names } = loadClass(K, c)); } catch (e) { return `<p><button data-act="back">◀ All classes</button></p><div class="errorbar">${esc(e.message)}</div>`; }
  const rows = M.gridRows(data, names || []);
  const s = M.summarise(data, names || [], c.form);
  const cell = (r, col, value, kind) => {
    const k = `${r}|${col}`, b = bad[k];
    return `<td><input data-cell="${esc(k)}" data-r="${r}" data-c="${esc(col)}" class="${kind}${b ? ' bad' : ''}" value="${esc(b ? b.value : value)}" ${b ? `title="${esc(b.error)}"` : ''}></td>`;
  };
  const head1 = data.tests.map(t => `<th colspan="${M.paperCols(t).length + 3}">${esc(t.code)} <small>${esc(t.name)} · /${t.outOf.join('+')} · ${M.scaleOf(t, c.form)}</small></th>`).join('');
  const head2 = data.tests.map(t => `${M.paperCols(t).map(p => `<th>${t.outOf.length > 1 ? esc(p.slice(t.code.length + 1)) : 'Mark'}</th>`).join('')}<th>%</th><th>Gred</th><th>TP</th>`).join('');
  const body = rows.map((row, r) => `<tr class="${row.extra ? 'extra' : ''}"><td>${row.extra ? '' : r + 1}</td><td class="name">${esc(row.name)}${row.extra ? ' <small>(not in class list)</small>' : ''}</td>
${data.tests.map(t => { const x = M.result(t, row, c.form); return `${M.paperCols(t).map(p => cell(r, p, row.marks[p] ?? '', 'mark')).join('')}<td class="pct">${pctText(x.pct)}</td><td class="${x.pct != null && x.pct < M.PASS ? 'err' : ''}">${esc(x.grade)}</td>${cell(r, M.tpCol(t), row.marks[M.tpCol(t)] ?? '', 'tp')}`; }).join('')}</tr>`).join('');
  const foot = s.per.map(p => `<p><b>${esc(p.test.code)}</b>: ${p.sat} sat${p.absent ? ` · ${p.absent} TH` : ''}${p.sat ? ` · average ${pctText(p.avg)} · ${Math.round(p.pass * 100)}% passed · ${M.gradesLowToHigh(p.scale).slice().reverse().filter(g => p.grades[g]).map(g => `${g} ${p.grades[g]}`).join(', ')}` : ''}</p>`).join('');
  const errors = Object.values(bad).map(b => `<p class="err">${esc(b.error)}</p>`).join('');

  const testsPanel = `<div class="mpanel"><h3>Tests</h3><table class="classes"><tr><th>Code</th><th>Name</th><th>Out of (40+100 = two papers)</th><th>Scale</th><th></th></tr>
${data.tests.map((t, i) => `<tr><td><input data-test="${i}" data-f="code" value="${esc(t.code)}" size="6"></td><td><input data-test="${i}" data-f="name" value="${esc(t.name)}" size="34"></td>
<td><input data-test="${i}" data-f="outOf" value="${t.outOf.join('+')}" size="8"></td>
<td><select data-test="${i}" data-f="scale"><option value="">Default (${M.defaultScale(c.form)})</option>${Object.keys(M.SCALES).map(k => `<option ${t.scale === k ? 'selected' : ''}>${k}</option>`).join('')}</select></td>
<td><button data-act="removeTest" data-i="${i}">Remove</button></td></tr>`).join('')}</table>
<p><button data-act="addTest">Add a test</button></p></div>`;
  const studentsPanel = `<div class="mpanel"><h3>Class list · ${esc(c.classCode)}</h3>
<p class="note">Paste the names, one per line, or columns copied from your sheet. IC numbers and Bil are dropped. Shared by every subject of ${esc(c.classCode)}.</p>
<textarea id="names" rows="12">${esc((names || []).join('\n'))}</textarea>
<p><button data-act="saveNames">Save the list</button></p></div>`;

  return `<p><button data-act="back">◀ All classes</button></p>
<h2>${esc(c.classCode)} · ${esc(titleCase(c.subjectName))} <small>${K.year} · ${names ? `${names.length} students` : 'no class list yet'}</small></h2>
<p><button data-act="panel" data-p="students" class="${panel === 'students' ? 'on' : ''}">Students</button> <button data-act="panel" data-p="tests" class="${panel === 'tests' ? 'on' : ''}">Tests</button></p>
${notice ? `<p class="note">${esc(notice)}</p>` : ''}
${panel === 'students' ? studentsPanel : ''}${panel === 'tests' ? testsPanel : ''}
${!names ? '<p class="note">Add the class list first (Students).</p>' : !data.tests.length ? '<p class="note">Add a test (Tests), e.g. PPSA out of 40+100.</p>' : ''}
${errors}
${rows.length && data.tests.length ? `<div class="mgrid"><table class="classes"><thead><tr><th rowspan="2">Bil</th><th rowspan="2">Nama</th>${head1}</tr><tr>${head2}</tr></thead><tbody>${body}</tbody></table></div>
<p class="note">Enter or ↓ moves down the column. TH = absent.</p><div class="msum">${foot}</div>` : ''}`;
}

function renderMarkah(view) {
  view.dataset.screen = 'markah';
  const K = classes();
  const c = open && K.classes.find(x => `${x.classCode}|${x.subject}` === open);
  const focus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.cell : null;
  view.innerHTML = c ? grid(K, c) : dashboard(K);
  if (focus) { const el = view.querySelector(`[data-cell="${CSS.escape(focus)}"]`); if (el) { el.focus(); el.select(); } }

  view.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.open) { open = b.dataset.open; panel = ''; bad = {}; notice = ''; renderMarkah(view); return; }
    const act = b.dataset.act;
    if (act === 'back') { open = null; bad = {}; notice = ''; renderMarkah(view); return; }
    if (act === 'panel') { panel = panel === b.dataset.p ? '' : b.dataset.p; notice = ''; renderMarkah(view); return; }
    const { data } = loadClass(K, c);
    if (act === 'saveNames') {
      const { names, droppedIc } = M.cleanNames(view.querySelector('#names').value);
      notice = `${names.length} students saved.${droppedIc ? ` ${droppedIc} IC number${droppedIc === 1 ? '' : 's'} dropped.` : ''}`;
      panel = '';
      saveText(muridRel(K, c.classCode), M.renderMurid(c.classCode, K.year, names));
    }
    if (act === 'addTest') {
      let n = data.tests.length + 1;
      while (data.tests.some(t => t.code === `U${n}`)) n++;
      data.tests.push({ code: `U${n}`, name: '', outOf: [100], scale: '' });
      saveMarkah(K, c, data);
    }
    if (act === 'removeTest') {
      const t = data.tests[Number(b.dataset.i)];
      const cols = [...M.paperCols(t), M.tpCol(t)];
      if (data.rows.some(r => cols.some(k => r.marks[k])) && !confirm(`Remove ${t.code} and all its marks?`)) return;
      for (const r of data.rows) for (const k of cols) delete r.marks[k];
      data.tests.splice(Number(b.dataset.i), 1);
      saveMarkah(K, c, data);
    }
  };

  view.onchange = e => {
    if (!c) return;
    const el = e.target;
    const { data, names } = loadClass(K, c);
    if (el.dataset.cell) {
      const row = M.gridRows(data, names || [])[Number(el.dataset.r)], col = el.dataset.c;
      const t = data.tests.find(x => M.paperCols(x).includes(col) || M.tpCol(x) === col);
      try {
        const v = col === M.tpCol(t) ? M.checkTp(el.value) : M.checkMark(el.value, t.outOf[M.paperCols(t).indexOf(col)]);
        delete bad[el.dataset.cell];
        let r = data.rows.find(x => x.name === row.name);
        if (!r) data.rows.push((r = { name: row.name, marks: {} }));
        r.marks[col] = v;
        saveMarkah(K, c, data);
      } catch (err) {
        bad[el.dataset.cell] = { value: el.value, error: `${row.name}, ${col}: ${err.message}` };
        renderMarkah(view);
      }
      return;
    }
    if (el.dataset.test != null) {
      const t = data.tests[Number(el.dataset.test)], f = el.dataset.f;
      try {
        if (f === 'name') t.name = el.value.replace(/\|/g, '/').trim();
        if (f === 'scale') t.scale = el.value;
        if (f === 'code' || f === 'outOf') {
          const next = { ...t };
          if (f === 'code') {
            next.code = el.value.trim().replace(/\|/g, '');
            if (!next.code || data.tests.some(x => x !== t && x.code === next.code)) throw new Error(`Code "${next.code}" is empty or already used`);
          } else next.outOf = M.parseOutOf(el.value);
          // Marks move to the new columns paper by paper, TP with the code; a mark that no longer fits is refused
          const from = M.paperCols(t), to = M.paperCols(next);
          for (const r of data.rows) from.forEach((k, i) => {
            const v = r.marks[k];
            if (v && v !== 'TH' && (i >= to.length || Number(v) > next.outOf[i])) throw new Error(`${r.name} has ${v} in ${k}, which does not fit /${next.outOf.join('+')}`);
          });
          for (const r of data.rows) {
            const moved = from.map(k => r.marks[k] ?? ''), tp = r.marks[M.tpCol(t)] ?? '';
            for (const k of [...from, M.tpCol(t)]) delete r.marks[k];
            to.forEach((k, i) => { if (moved[i]) r.marks[k] = moved[i]; });
            if (tp) r.marks[M.tpCol(next)] = tp;
          }
          Object.assign(t, next);
        }
        notice = '';
        saveMarkah(K, c, data);
      } catch (err) { notice = err.message; renderMarkah(view); }
    }
  };

  // Enter / ↓ / ↑ move down or up the same column
  view.onkeydown = e => {
    const el = e.target;
    if (!el.dataset || el.dataset.r == null || !['Enter', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    const next = view.querySelector(`[data-r="${Number(el.dataset.r) + (e.key === 'ArrowUp' ? -1 : 1)}"][data-c="${CSS.escape(el.dataset.c)}"]`);
    if (next) { next.focus(); next.select(); } else el.blur();
  };
}

export { renderMarkah };

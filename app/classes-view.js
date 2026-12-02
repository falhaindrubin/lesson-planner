// Classes tab: one row per class × subject as of the start of the week on the Week tab; under it, a chart per
// class of expected (RPT) vs real progress. "Edit classes" edits the class file's class table in the app.
import { state, setTab, goToday, read, classes, classDir, saveSetup } from './state.js';
import { classLabel, positionWords, rptWeeksWords, percentDone, fitWords } from './logic/words.js';
import { baseName } from './logic/paths.js';
import { writeClasses, relPath, emptyClass, FIELDS } from './logic/class-edit.js';
import { parseMurid } from './logic/markah.js';
import { parseDskp } from '../src/core/index.js';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
let editing = null; // { teacher, takwim, rows } while editing
let error = '';

function row(s, i) {
  const p = positionWords(s);
  const numbers = s.hasDskp && s.hasRpt && !s.finished;
  const pct = percentDone(s);
  return `<tr data-row="${i}">
<td>${esc(classLabel(s))}</td>
<td>${numbers ? esc(s.currentSp) : ''}</td>
<td>${s.hasDskp ? `<span class="bar"><span style="width:${pct}%"></span></span>${pct}%` : ''}</td>
<td>${numbers ? esc(rptWeeksWords(s)) : ''}</td>
<td><span class="badge tone-${p.tone}">${esc(p.text)}</span></td>
<td>${s.rptEnd ? `M${s.rptEnd}` : ''}</td></tr>`;
}

// Expected (RPT, series 1 blue) vs actual (series 2 orange): SPs finished by the end of each week.
// Light-mode reference palette; orange is under 3:1 on white, so both lines carry direct labels and a table.
const W = 340, H = 170, M = { l: 30, r: 52, t: 10, b: 22 };
function chart(s, k) {
  const p = s.progress;
  const n = p.weeks.length, x = i => M.l + (i / (n - 1)) * (W - M.l - M.r), y = v => H - M.b - (v / p.total) * (H - M.t - M.b);
  const path = vals => vals.map((v, i) => (v == null ? null : [x(i), y(v)])).reduce((d, pt, i, all) => (pt ? `${d}${all[i - 1] ? 'L' : 'M'}${pt[0].toFixed(1)},${pt[1].toFixed(1)}` : d), '');
  const lastA = p.actual.reduce((a, v, i) => (v == null ? a : i), -1);
  const ticks = p.weeks.map((w, i) => [w, i]).filter(([w]) => w === 1 || w % 10 === 0);
  const grid = [0, Math.round(p.total / 2), p.total];
  // End labels; when the two ends meet (a class on its plan), RPT goes above and Actual below
  const close = lastA >= 0 && Math.abs(x(n - 1) - x(lastA)) < 44 && Math.abs(y(p.expected[n - 1]) - y(p.actual[lastA])) < 13;
  const endLabel = (i, v, text) => `<text x="${x(i) + 6}" y="${y(v) + 4 + (close ? (text === 'RPT' ? -7 : 8) : 0)}" class="lbl">${text}</text>`;
  return `<figure class="pchart" data-k="${k}"><figcaption><b>${esc(classLabel(s))}</b> <span class="keys"><i class="k1"></i>RPT plan <i class="k2"></i>Actual</span></figcaption>
<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${classLabel(s)}: SPs finished per week, RPT plan and actual`)}">
${grid.map(v => `<line x1="${M.l}" x2="${W - M.r}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${M.l - 6}" y="${y(v) + 4}" class="ax" text-anchor="end">${v}</text>`).join('')}
${ticks.map(([w, i]) => `<text x="${x(i)}" y="${H - 6}" class="ax" text-anchor="middle">M${w}</text>`).join('')}
<path d="${path(p.expected)}" class="s1"/>${endLabel(n - 1, p.expected[n - 1], 'RPT')}
${lastA >= 0 ? `<path d="${path(p.actual)}" class="s2"/><circle cx="${x(lastA)}" cy="${y(p.actual[lastA])}" r="4" class="dot2"/>${endLabel(lastA, p.actual[lastA], 'Actual')}` : ''}
<line class="cross" y1="${M.t}" y2="${H - M.b}" x1="0" x2="0" visibility="hidden"/>
<rect class="hit" x="${M.l}" y="0" width="${W - M.l - M.r}" height="${H}" data-k="${k}"/>
</svg><div class="tip" hidden></div>
<details><summary>Table</summary><table class="classes"><tr><th>Week</th><th>RPT plan</th><th>Actual</th></tr>
${p.weeks.map((w, i) => `<tr><td>M${w}</td><td>${p.expected[i]}</td><td>${p.actual[i] ?? ''}</td></tr>`).join('')}</table></details></figure>`;
}

function editor(K) {
  const files = prefix => [...state.files.keys()].filter(f => new RegExp(`^${prefix}-.*\\.md$`).test(baseName(f))).sort();
  const pick = (i, field, prefix, value, none) => {
    const cur = value ? [...state.files.keys()].find(f => baseName(f) === baseName(value)) : null;
    return `<select data-i="${i}" data-f="${field}">${none ? `<option value="">${none}</option>` : ''}
${files(prefix).map(f => `<option value="${esc(relPath(classDir(), f))}" ${f === cur ? 'selected' : ''}>${esc(baseName(f))}</option>`).join('')}
${value && !cur ? `<option selected value="${esc(value)}">${esc(value)} (missing)</option>` : ''}</select>`;
  };
  const spList = dskp => { try { const t = dskp && read(dskp); return t ? parseDskp(t).map(s => s.code) : []; } catch { return []; } };
  const listCount = code => { const t = read(`${K.rekod}/murid-${code}.md`); return t == null ? null : parseMurid(t).length; };
  const rows = editing.rows.map((r, i) => {
    const n = listCount(r.classCode);
    return `<tr>
<td><input data-i="${i}" data-f="classCode" value="${esc(r.classCode)}" size="4"></td>
<td><input data-i="${i}" data-f="fullName" value="${esc(r.fullName)}" size="12"></td>
<td><select data-i="${i}" data-f="form">${[1, 2, 3, 4, 5].map(f => `<option ${Number(r.form) === f ? 'selected' : ''}>${f}</option>`).join('')}</select></td>
<td><input data-i="${i}" data-f="subject" value="${esc(r.subject)}" size="4"></td>
<td><input data-i="${i}" data-f="subjectName" value="${esc(r.subjectName)}" size="16"></td>
<td>${pick(i, 'dskp', 'dskp', r.dskp, 'None yet')}</td>
<td>${pick(i, 'activities', 'aktiviti', r.activities, 'Choose…')}</td>
<td>${pick(i, 'rpt', 'rpt', r.rpt, 'None')}</td>
<td><input data-i="${i}" data-f="tutorial" value="${esc(r.tutorial)}" size="7" placeholder="—"></td>
<td><input data-i="${i}" data-f="pupils" value="${esc(r.pupils)}" size="3">${n != null && Number(r.pupils) !== n ? ` <button data-act="useList" data-i="${i}" data-n="${n}" title="Number of names in the class list">${n} in list</button>` : ''}</td>
<td><input data-i="${i}" data-f="start" value="${esc(r.start)}" size="6" list="sp-${i}" placeholder="1.1.1"><datalist id="sp-${i}"><option>tamat</option>${spList(r.dskp).map(c => `<option>${c}</option>`).join('')}</datalist></td>
<td><button data-act="remove" data-i="${i}">Remove</button></td></tr>`;
  }).join('');
  return `<h2>Edit classes</h2>
<p><label>Teacher (NAMA GURU) <input data-f="teacher" value="${esc(editing.teacher)}" size="24"></label>
<label>Takwim ${pick('', 'takwim', 'takwim', editing.takwim, '')}</label></p>
<div class="mgrid"><table class="classes ttedit"><thead><tr><th>Class</th><th>Full name</th><th>Form</th><th>Subject code</th><th>Subject name</th><th>DSKP</th><th>Activities</th><th>RPT</th><th>Tutorial code</th><th>Pupils</th><th>Starting SP</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">Subject code and Tutorial code are as on the timetable (e.g. M3, TUTORIAL). Starting SP is only used while a class's rekod is empty; "tamat" = syllabus finished.</p>
<p><button data-act="add">Add a class</button></p>
${error ? `<div class="errorbar">${esc(error)}</div>` : ''}
<p><button class="save" data-act="save">Save classes</button> <button data-act="cancel">Cancel</button></p>`;
}

function renderClasses(view) {
  view.dataset.screen = 'classes';
  const K = classes();
  if (editing) view.innerHTML = editor(K);
  else {
    const list = state.result ? state.result.classes : [];
    const fits = list.map(fitWords).filter(Boolean);
    const charts = list.map((s, k) => (s.progress ? chart(s, k) : '')).join('');
    view.innerHTML = `<h2>Classes — as of Week ${state.week} (start of week) <button data-act="edit">Edit classes</button></h2>
${state.error ? `<div class="errorbar">${esc(state.error)}</div>` : ''}
<table class="classes"><thead><tr><th>Class</th><th>Current SP</th><th>DSKP done</th><th>RPT week of SP</th><th>Position</th><th>Ends</th></tr></thead>
<tbody>${list.map(row).join('')}</tbody></table>
${fits.map(f => `<p class="err">⚠ ${esc(f)}</p>`).join('')}
${charts ? `<h3 class="ptitle">Progress: SPs finished, RPT plan vs actual</h3><div class="pcharts">${charts}</div>` : ''}`;
  }

  view.onclick = async e => {
    const b = e.target.closest('button');
    const tr = e.target.closest('tr[data-row]');
    if (!b) { if (tr && !editing) { setTab('week'); goToday(); } return; }
    const act = b.dataset.act;
    if (act === 'edit') editing = { teacher: K.teacher, takwim: K.takwim, rows: K.classes.map(({ line, ...c }) => ({ ...c, pupils: c.pupils ?? '' })) };
    if (act === 'cancel') { editing = null; error = ''; }
    if (act === 'add') editing.rows.push(emptyClass());
    if (act === 'remove') editing.rows.splice(Number(b.dataset.i), 1);
    if (act === 'useList') editing.rows[Number(b.dataset.i)].pupils = b.dataset.n;
    if (act === 'save') {
      try {
        await saveSetup([[baseName(state.classFile), writeClasses(state.files.get(state.classFile), { teacher: editing.teacher, takwim: editing.takwim }, editing.rows)]]);
        editing = null; error = '';
      } catch (err) { error = err.message; }
    }
    renderClasses(view);
  };
  view.onchange = e => {
    const el = e.target, f = el.dataset.f;
    if (!editing || !f) return;
    if (f === 'teacher' || f === 'takwim') editing[f] = el.value;
    else if (FIELDS.includes(f)) editing.rows[Number(el.dataset.i)][f] = el.value.trim();
    error = '';
    if (['dskp', 'classCode'].includes(f)) renderClasses(view); // the SP list / class list count follow
  };
  // Crosshair + tooltip on the progress charts
  view.onmousemove = e => {
    const hit = e.target.closest && e.target.closest('rect.hit');
    view.querySelectorAll('.pchart').forEach(fig => {
      const on = hit && fig.dataset.k === hit.dataset.k;
      fig.querySelector('.cross').setAttribute('visibility', on ? 'visible' : 'hidden');
      if (!on) fig.querySelector('.tip').hidden = true;
    });
    if (!hit) return;
    const s = state.result.classes[Number(hit.dataset.k)], p = s.progress;
    const svg = hit.ownerSVGElement, box = svg.getBoundingClientRect();
    const sx = ((e.clientX - box.left) / box.width) * W;
    const i = Math.max(0, Math.min(p.weeks.length - 1, Math.round(((sx - M.l) / (W - M.l - M.r)) * (p.weeks.length - 1))));
    const cx = M.l + (i / (p.weeks.length - 1)) * (W - M.l - M.r);
    const cross = svg.querySelector('.cross');
    cross.setAttribute('x1', cx); cross.setAttribute('x2', cx);
    const tip = svg.parentNode.querySelector('.tip');
    tip.hidden = false;
    tip.innerHTML = `<b>M${p.weeks[i]}</b><span><i class="k1"></i>RPT plan ${p.expected[i]} SP</span>${p.actual[i] != null ? `<span><i class="k2"></i>Actual ${p.actual[i]} SP</span>` : ''}`;
    tip.style.left = `${box.left - svg.parentNode.getBoundingClientRect().left + (cx / W) * box.width}px`;
  };
}

export { renderClasses };

// Timetable tab: every timetable version as a grid; edit one (to fix a mistake) or start a new one from a
// date (a timetable change). Each lesson is a row of choices (day, from, to, class); Masa is worked out.
// Saving writes jwg-<date>.md in the frozen format and, for a new version, adds it to the class file's
// Jadual line. Planning runs again at once; past lessons are never re-planned.
import { state, read, classes, saveSetup } from './state.js';
import { baseName } from './logic/paths.js';
import { timetableGrid } from './logic/timetable-grid.js';
import * as TE from './logic/timetable-edit.js';
import { parseTimetable, versionFor, WEEKDAYS } from '../src/core/index.js';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const TT_COLORS = ['#3b82f6', '#16a34a', '#d97706', '#7c3aed', '#0891b2', '#e11d48', '#4f46e5', '#64748b'];
let shown = null;  // file of the version on screen
let draft = null;  // { mode: 'edit' | 'new', file, effectiveFrom, slots, base }
let error = '';

// The timetable as a grid on a time axis; live = Today screen (today's row stands out, now / next outlined, past faded)
function ttGridHtml(v, today, live = false) {
  if (!v.slots.length) return '<p class="note">No lessons yet.</p>';
  const g = timetableGrid(v, today);
  const subjects = [...new Set(v.slots.map(s => s.subject))];
  const d = new Date(), now = d.getHours() * 60 + d.getMinutes();
  const todayRow = live && g.days.find(x => x.today);
  const upNext = todayRow && todayRow.blocks.find(b => b.end > now);
  const cols = `grid-template-columns: 76px repeat(${g.periods.length}, minmax(0, 1fr))`;
  const block = (b, day) => {
    const cls = ['blk', b === upNext && 'next', live && day.today && b.end <= now && 'past'].filter(Boolean).join(' ');
    const s = b.slot;
    return `<div class="${cls}" style="grid-column:${b.col + 1} / span ${b.span};--c:${TT_COLORS[subjects.indexOf(s.subject) % TT_COLORS.length]}" title="${esc(`${s.classCode} ${s.subject} · ${b.from}–${b.to}${s.room ? ` · ${s.room}` : ''}`)}"><b>${esc(s.classCode)} ${esc(s.subject)}</b><small>${b.from}–${b.to}${s.room ? ` · ${esc(s.room)}` : ''}</small></div>`;
  };
  const head = `<div class="tt-axis" style="${cols}">${g.periods.map((n, i) => `<span class="p" style="grid-column:${i + 2}">${n}</span>`).join('')}
${g.marks.map(m => `<i style="grid-column:${Math.min(m.col, g.periods.length) + 1}" class="${m.col > g.periods.length ? 'end' : ''}">${m.time}</i>`).join('')}</div>`;
  const rows = g.days.map(day => `<div class="tt-row${live && day.today ? ' on' : ''}" style="${cols}"><span class="day">${esc(day.name)}${live && day.today ? '<small>Today</small>' : ''}</span>
${g.periods.map((n, i) => `<span class="cellbg" style="grid-column:${i + 2}"></span>`).join('')}${day.blocks.map(b => block(b, day)).join('')}</div>`).join('');
  return `<div class="tt">${head}${rows}</div>`;
}

function versions(K) {
  return K.timetables.map(file => ({ file, ...parseTimetable(read(file), file) })).sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
}

// The Monday after today, as yyyy-mm-dd
function nextMonday(today) {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7 || 7));
  return d.toISOString().slice(0, 10);
}
const fmtDay = iso => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
const copySlots = slots => slots.map(s => ({ ...s, periods: [...s.periods] }));

function editor(K) {
  const choices = TE.lessonChoices(K.classes, draft.slots);
  const opt = (value, label, on) => `<option value="${esc(value)}" ${on ? 'selected' : ''}>${esc(label)}</option>`;
  const rows = draft.slots.map((s, i) => `<tr>
<td><select data-i="${i}" data-f="day">${WEEKDAYS.map(d => opt(d, d, d === s.dayName)).join('')}</select></td>
<td><select data-i="${i}" data-f="from">${TE.PERIODS.map(n => opt(n, TE.startLabel(n), n === s.periods[0])).join('')}</select></td>
<td><select data-i="${i}" data-f="to">${TE.PERIODS.map(n => opt(n, TE.endLabel(n), n === s.periods[1])).join('')}</select></td>
<td><select data-i="${i}" data-f="lesson">${s.classCode ? '' : opt('', 'Choose…', true)}${choices.map(c => opt(c.value, c.label, c.value === `${s.classCode}|${s.subject}`)).join('')}</select></td>
<td><input data-i="${i}" data-f="room" value="${esc(s.room)}" size="6"></td>
<td><button data-act="remove" data-i="${i}">Remove</button></td></tr>`).join('');
  const problems = TE.slotProblems(draft.slots);
  const valid = draft.slots.filter(s => s.classCode && s.periods[1] >= s.periods[0]);
  return `<h3>${draft.mode === 'new' ? 'New timetable' : `Edit the timetable from ${esc(fmtDay(draft.effectiveFrom))}`}</h3>
${draft.mode === 'new' ? `<p><label>In force from <input type="date" data-f="date" value="${esc(draft.effectiveFrom)}"></label>
<span class="note">Lessons before this date keep the old timetable.</span></p>` : '<p class="note">For a change from a date (a new timetable from the school), use New timetable instead, so past weeks keep the old one.</p>'}
<table class="classes ttedit"><thead><tr><th>Day</th><th>From (period · starts)</th><th>To (period · ends)</th><th>Class</th><th>Room</th><th></th></tr></thead><tbody>${rows}</tbody></table>
<p><button data-act="add">Add a lesson</button></p>
${problems.map(p => `<p class="err">${esc(p)}</p>`).join('')}
${error ? `<div class="errorbar">${esc(error)}</div>` : ''}
<h3>Preview</h3>${ttGridHtml({ slots: valid }, state.today)}
<p><button class="save" data-act="save" ${problems.length ? 'disabled' : ''}>Save timetable</button> <button data-act="cancel">Cancel</button></p>`;
}

function renderTimetable(view) {
  view.dataset.screen = 'timetable';
  const K = classes();
  let list;
  try { list = versions(K); } catch (e) { view.innerHTML = `<h2>Timetable</h2><div class="errorbar">${esc(e.message)}</div>`; return; }
  let now = null;
  try { now = versionFor(list, state.today); } catch { /* today is before every version */ }
  if (!list.some(v => v.file === shown)) shown = (now || list[list.length - 1]).file;
  const v = list.find(x => x.file === shown);
  const focus = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.f
    ? `[data-i="${document.activeElement.dataset.i}"][data-f="${document.activeElement.dataset.f}"]` : null;

  view.innerHTML = `<h2>Timetable</h2>
<p class="chips">${list.map(x => `<button data-show="${esc(x.file)}" class="${x.file === shown && !draft ? 'on' : ''}">From ${esc(fmtDay(x.effectiveFrom))}${x === now ? ' · in force' : ''}</button>`).join(' ')}</p>
${draft ? editor(K) : `${ttGridHtml(v, state.today)}
<p class="note">${esc(baseName(v.file))} · in force from ${esc(fmtDay(v.effectiveFrom))}${v === now ? ' (today)' : ''}. ${v.slots.length} lessons a week.</p>
<p><button data-act="new">New timetable from a date…</button> <button data-act="edit">Edit this timetable</button></p>`}`;
  if (focus) { const el = view.querySelector(focus); if (el) el.focus(); }

  view.onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.show) { if (!draft) { shown = b.dataset.show; renderTimetable(view); } return; }
    const act = b.dataset.act;
    error = '';
    if (act === 'edit') draft = { mode: 'edit', file: v.file, effectiveFrom: v.effectiveFrom, slots: copySlots(v.slots), base: read(v.file) };
    if (act === 'new') {
      const date = nextMonday(state.today);
      let from = now || v;
      try { from = versionFor(list, date); } catch { /* keep */ }
      draft = { mode: 'new', file: null, effectiveFrom: date, slots: copySlots(from.slots), base: read(from.file) };
    }
    if (act === 'cancel') draft = null;
    if (act === 'add') draft.slots.push({ dayName: 'Isnin', periods: [1, 2], classCode: '', subject: '', room: '' });
    if (act === 'remove') draft.slots.splice(Number(b.dataset.i), 1);
    if (act === 'save') {
      try {
        const text = TE.renderTimetable(draft, { teacher: K.teacher || state.profile, base: draft.base });
        parseTimetable(text, 'new timetable'); // the frozen format must read back
        if (draft.mode === 'edit') await saveSetup([[draft.file, text]]);
        else {
          const file = TE.fileFor(draft.effectiveFrom);
          if (list.some(x => x.effectiveFrom === draft.effectiveFrom || baseName(x.file) === file))
            throw new Error(`There is already a timetable from ${fmtDay(draft.effectiveFrom)}: edit that one instead.`);
          await saveSetup([[file, text], [baseName(state.classFile), TE.addJadual(state.files.get(state.classFile), file)]]);
          shown = file;
        }
        draft = null;
      } catch (err) { error = err.message; }
    }
    renderTimetable(view);
  };

  view.onchange = e => {
    const el = e.target, f = el.dataset.f;
    if (!draft || !f) return;
    if (f === 'date') draft.effectiveFrom = el.value;
    else {
      const s = draft.slots[Number(el.dataset.i)];
      if (f === 'day') s.dayName = el.value;
      if (f === 'from') { s.periods[0] = Number(el.value); if (s.periods[1] < s.periods[0]) s.periods[1] = s.periods[0]; }
      if (f === 'to') s.periods[1] = Number(el.value);
      if (f === 'lesson') [s.classCode, s.subject] = el.value.split('|');
      if (f === 'room') s.room = el.value.trim();
    }
    error = '';
    renderTimetable(view);
  };
}

export { renderTimetable, ttGridHtml };

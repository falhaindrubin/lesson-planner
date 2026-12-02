// Week screen (layout A): lesson cards on the left, RPH preview on the right.
// Cards redraw at once after a mark; the preview follows (W13).
import { state, mark, setTab, timetableOn, classes, saveSetup } from './state.js';
import { parseEvents } from '../src/core/index.js';
import { baseName } from './logic/paths.js';
import * as DE from './logic/day-events.js';
import { STATUS_OPTIONS, statusLabel, needsReason, positionWords } from './logic/words.js';
import { updatePreview, scrollToLesson } from './preview.js';
import { time24 } from './logic/timetable-grid.js';
import { ttGridHtml } from './timetable-view.js';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const dayDate = iso => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
const keyOf = l => `${l.rekod}|${l.row.date}|${l.row.periods}`;

let pendingReason = null;   // { key, status } while a Postponed / Cancelled reason is being typed
let cardError = null;       // { key, message }
let lastWeek = null, lastSp = new Map(), moved = new Set();

// Activities templates: every stored aktiviti-*.md (by file name); shown by their "# " title
let templates = [];
const templateName = f => {
  const k = [...state.files.keys()].find(p => baseName(p) === baseName(f || ''));
  const t = k && (state.files.get(k).match(/^# +(.+)$/m) || [])[1];
  return (t || baseName(f || '')).replace(/^Aktiviti PdP\s*[—-]\s*/i, '');
};
const refreshTemplates = () => { templates = [...new Set([...state.files.keys()].map(baseName).filter(n => /^aktiviti-.*\.md$/.test(n)))].sort(); };

// opts.today: omit the date (Today screen); opts.next: eyebrow text for the next lesson; opts.chip: position pill
function card(l, i, opts = {}) {
  const r = l.row, k = keyOf(l);
  const when = `<b>${opts.today ? '' : `${esc(dayDate(r.date))} · `}${esc(time24(r.time))}</b>`;
  const who = `${esc(l.classCode)} ${esc(l.subjectName)}${r.kind === 'tutorial' ? ' · Tutorial' : ''}`;
  const head = `<div class="card-head"><span>${when}</span><span class="who">${who}</span></div>${r.event ? `<div class="event">${esc(r.event)}</div>` : ''}`;
  if (r.kind === 'peperiksaan') return `<div class="card exam">${head}<div class="sp">Exam: ${esc(r.event)}</div></div>`;
  const status = pendingReason && pendingReason.key === k ? pendingReason.status : r.status;
  const reason = needsReason(status);
  const btn = s => `<button data-i="${i}" data-status="${s}" class="${status === s ? `on ${s}` : ''}">${statusLabel(s)}</button>`;
  const err = cardError && cardError.key === k ? `<div class="err">${esc(cardError.message)}</div>` : '';
  return `<div class="card ${esc(r.status)}${opts.next ? ' next' : ''}" data-i="${i}">
${opts.next ? `<div class="eyebrow">${esc(opts.next)}</div>` : ''}${head}
<div class="sp">SP ${esc(r.sp.join(', ') || '—')}${moved.has(k) ? ' <small>← SPs moved since last view</small>' : ''}${opts.chip ? ` <span class="badge tone-${opts.chip.tone}">${esc(opts.chip.text)}</span>` : ''}</div>
<div class="buttons">${STATUS_OPTIONS.map(btn).join('')}</div>
<div class="fields"><label>Attendance <input type="number" min="0" data-i="${i}" data-field="attendance" value="${r.attendance ?? ''}"> / ${l.pupils ?? ''}</label>
<label class="grow">${reason ? 'Reason (required)' : 'Notes'} <input data-i="${i}" data-field="note" value="${esc(r.note)}" ${reason ? 'placeholder="Type the reason"' : 'placeholder="optional"'}></label>
<label class="grow">Refleksi <select data-i="${i}" data-field="refleksi" ${status === 'ditunda' ? 'disabled' : ''}><option value="">Objektif tercapai. Semua murid mampu menguasai kemahiran yang dipelajari.</option><option value="2" ${r.refleksi === '2' ? 'selected' : ''}>Objektif tercapai oleh ___ orang murid sahaja. ___ orang murid diberikan latihan pengukuhan.</option>${status === 'ditunda' ? '<option selected>PdP ditunda kerana: (Reason)</option>' : ''}</select></label>
${templates.length > 1 || r.activity ? `<label>Activities <select data-i="${i}" data-field="activity"><option value="">Class template (${esc(templateName(l.activities))})</option>
${templates.filter(t => t !== baseName(l.activities)).map(t => `<option value="${esc(t)}" ${r.activity === t ? 'selected' : ''}>${esc(templateName(t))}</option>`).join('')}
${r.activity && !templates.includes(r.activity) ? `<option selected>${esc(r.activity)}</option>` : ''}</select></label>` : ''}
${pendingReason && pendingReason.key === k ? `<button data-i="${i}" data-act="saveReason">Save</button>` : ''}</div>
${err}</div>`;
}

function trackMoves(lessons) {
  if (lastWeek !== state.week) { lastWeek = state.week; lastSp = new Map(); moved = new Set(); }
  for (const l of lessons) {
    const k = keyOf(l), sp = l.row.sp.join(', ');
    if (lastSp.has(k) && lastSp.get(k) !== sp) moved.add(k);
    lastSp.set(k, sp);
  }
}

function drawCards(cards) {
  refreshTemplates();
  const r = state.result;
  const lessons = r ? r.lessons : [];
  trackMoves(lessons);
  cards.innerHTML = `${state.error ? `<div class="errorbar">${esc(state.error)}</div>` : ''}
${dayStrip(r)}
${lessons.length ? lessons.map(card).join('') : '<p class="note">No lessons this week.</p>'}
${r && r.warnings.length ? `<div class="warnings">${r.warnings.map(w => `<div>⚠ ${esc(w)}</div>`).join('')}</div>` : ''}`;
}

// mark() redraws synchronously on success, so clear the pending reason first and restore it on failure
function doMark(l, change) {
  const keep = pendingReason;
  pendingReason = null;
  cardError = null;
  const res = mark(l, change);
  if (!res.ok) {
    pendingReason = keep;
    cardError = { key: keyOf(l), message: res.error };
    redraw(); // a refused mark changes nothing else
  }
}

const refl = cardEl => cardEl.querySelector('[data-field="refleksi"]').value;
// The card's template choice ({} when the card has no selector, so the lesson keeps its template)
const activityOf = cardEl => { const el = cardEl.querySelector('[data-field="activity"]'); return el ? { activity: el.value } : {}; };

// One row per school day above the cards: holiday, or its cancellations and events (✕ removes a future one),
// with Cancel day / Mark event. A future day goes in the class file's Batal / Hari acara table and is
// planned again; today or a past day cannot be re-planned, so Cancel day marks each of its lessons Cancelled.
let dayForm = null; // { date, kind: 'cancel' | 'event', error }

function dayStrip(r) {
  if (!r) return '';
  let ev = { eventDays: [], cancellations: [] };
  try { ev = parseEvents(state.files.get(state.classFile), 'class file'); } catch { /* shown by the setup check */ }
  const K = classes();
  const forms = [...new Set(K.classes.map(c => c.form))].sort();
  const codes = [...new Set(K.classes.map(c => c.classCode))];
  const chip = (section, date, a, text, removable) => `<span class="chip">${esc(text)}${removable ? ` <button data-rm="${esc(section)}" data-date="${date}" data-a="${esc(a)}" title="Remove">✕</button>` : ''}</span>`;
  const form = d => {
    const cancel = dayForm.kind === 'cancel', future = d.date > state.today;
    return `<div class="dayform"><label>For <select data-df="target"><option value="">${cancel ? 'All classes' : 'All forms'}</option>
${forms.map(f => `<option value="${f}">Form ${f}</option>`).join('')}${cancel ? codes.map(c => `<option>${esc(c)}</option>`).join('') : ''}</select></label>
<label class="grow">${cancel ? 'Reason' : 'Event'} <input data-df="text" placeholder="${cancel ? 'e.g. Mesyuarat, Ujian SEGAK' : 'e.g. Hari Sukan'}"></label>
<button data-act="dayOk">${cancel ? 'Cancel the lessons' : 'Mark the day'}</button> <button data-act="dayBack">Back</button>
<p class="note">${cancel ? (future ? 'No lessons that day; their SPs move to the next lessons.' : 'That day\'s lessons are marked Cancelled with this reason.') : 'Lessons still happen, flagged with the event; cancel them if they do not.'}</p>
${dayForm.error ? `<p class="err">${esc(dayForm.error)}</p>` : ''}</div>`;
  };
  return `<div class="daystrip">${r.days.map(d => {
    const future = d.date > state.today;
    const chips = [
      ...ev.cancellations.filter(c => c.date === d.date).map(c => chip('Batal', c.date, c.target, `Cancelled · ${DE.targetWords(c.target)}${c.reason ? ` · ${c.reason}` : ''}`, future)),
      ...ev.eventDays.filter(e => e.date === d.date).map(e => chip('Hari acara', e.date, e.name, `${e.name} · ${DE.formsWords(e.forms)}`, future)),
    ];
    const open = r.lessons.some(l => l.row.date === d.date && l.row.status !== 'batal' && l.row.kind !== 'peperiksaan');
    const buttons = d.holiday ? '' : `${future || open ? `<button data-day="${d.date}" data-kind="cancel">Cancel day</button>` : ''}${future ? ` <button data-day="${d.date}" data-kind="event">Mark event</button>` : ''}`;
    return `<div class="dayrow${d.holiday ? ' off' : ''}"><div class="dayhead"><b>${esc(dayDate(d.date))}</b> ${d.holiday ? esc(d.holiday) : chips.join(' ')}<span class="spacer"></span>${buttons}</div>
${dayForm && dayForm.date === d.date ? form(d) : ''}</div>`;
  }).join('')}</div>`;
}

const editClassFile = fn => saveSetup([[baseName(state.classFile), fn(state.files.get(state.classFile))]]);

// Day strip clicks; true when handled
async function onDayClick(e) {
  const b = e.target.closest('button');
  if (!b || !e.target.closest('.daystrip')) return false;
  const redrawDays = () => drawCards(document.getElementById('cards'));
  if (b.dataset.day) {
    dayForm = { date: b.dataset.day, kind: b.dataset.kind };
    redrawDays();
    const input = document.querySelector('.dayform [data-df="text"]');
    if (input) input.focus();
    return true;
  }
  if (b.dataset.act === 'dayBack') { dayForm = null; redrawDays(); return true; }
  try {
    if (b.dataset.rm) await editClassFile(t => DE.removeDayRow(t, b.dataset.rm, b.dataset.date, b.dataset.a));
    if (b.dataset.act === 'dayOk') {
      const box = b.closest('.dayform');
      const text = box.querySelector('[data-df="text"]').value.trim(), target = box.querySelector('[data-df="target"]').value;
      const { date, kind } = dayForm;
      if (!text) throw new Error(kind === 'cancel' ? 'Type the reason.' : 'Type the event name.');
      if (kind === 'event') await editClassFile(t => DE.addDayRow(t, 'Hari acara', [date, text, target]));
      else if (date > state.today) await editClassFile(t => DE.addDayRow(t, 'Batal', [date, target, text]));
      else {
        const formOf = code => (classes().classes.find(c => c.classCode === code) || {}).form;
        const todo = state.result.lessons.filter(l => l.row.date === date && l.row.status !== 'batal' && l.row.kind !== 'peperiksaan' && DE.covers(target, l.classCode, formOf(l.classCode)));
        if (!todo.length) throw new Error('No lessons to cancel for that choice.');
        for (const l of todo) {
          const res = mark(l, { status: 'batal', attendance: l.row.attendance, note: text, refleksi: '' });
          if (!res.ok) throw new Error(res.error);
        }
      }
      dayForm = null;
    }
  } catch (err) {
    if (dayForm) dayForm.error = err.message; else state.error = err.message;
  }
  redrawDays();
  return true;
}

function onClick(e) {
  if (e.target.closest('.daystrip')) { onDayClick(e); return; }
  const b = e.target.closest('button');
  const cardEl = e.target.closest('.card[data-i]');
  if (!cardEl) return;
  const l = state.result.lessons[Number(cardEl.dataset.i)];
  const noteInput = cardEl.querySelector('[data-field="note"]');
  const att = cardEl.querySelector('[data-field="attendance"]').value;
  const attendance = att === '' ? null : Number(att);
  if (b && b.dataset.status) {
    const s = b.dataset.status;
    if (needsReason(s)) {
      pendingReason = { key: keyOf(l), status: s };
      cardError = null;
      redraw();
      document.querySelector(`.card[data-i="${cardEl.dataset.i}"] [data-field="note"]`).focus();
      return;
    }
    pendingReason = null;
    doMark(l, { status: s, attendance, note: noteInput.value, refleksi: refl(cardEl) });
    return;
  }
  if (b && b.dataset.act === 'toWeek') { setTab('week'); return; }
  if (b && b.dataset.act === 'saveReason') {
    doMark(l, { status: pendingReason.status, attendance, note: noteInput.value, refleksi: refl(cardEl) });
    return;
  }
  if (!b && !e.target.closest('input')) {
    // Clicking a card scrolls the preview to its page
    const index = state.result.lessons
      .filter(x => x.subject === l.subject && x.row.status !== 'batal')
      .indexOf(l);
    const pv = document.getElementById('previews');
    if (index >= 0 && pv) scrollToLesson(pv, l.subject, index);
  }
}

function onChangeField(e) {
  const input = e.target.closest('[data-field]');
  if (!input) return;
  const l = state.result.lessons[Number(input.dataset.i)];
  const cardEl = input.closest('.card');
  if (pendingReason && pendingReason.key === keyOf(l)) return; // saved with the Save button
  const att = cardEl.querySelector('[data-field="attendance"]').value;
  doMark(l, { status: l.row.status, attendance: att === '' ? null : Number(att), note: cardEl.querySelector('[data-field="note"]').value, refleksi: refl(cardEl), ...activityOf(cardEl) });
}

// Redraw whichever lesson list is on screen
const redraw = () => (document.getElementById('todaycards') ? drawToday(document.getElementById('todaycards')) : drawCards(document.getElementById('cards')));

// A button press must not blur the focused input first: the blur would commit and redraw the cards
// under the pointer, and the click would be lost. onClick reads the typed values itself.
function bindCards(box) {
  box.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
  box.addEventListener('click', onClick);
  box.addEventListener('change', onChangeField);
}

// '7:30–8:30' -> [450, 510]; school times below 6 are afternoon
const minutes = t => { const [h, m] = t.split(':').map(Number); return (h < 6 ? h + 12 : h) * 60 + m; };
const span = time => time.split('–').map(minutes);
const wait = m => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`);

function drawToday(box) {
  refreshTemplates();
  const r = state.result;
  trackMoves(r ? r.lessons : []);
  const todays = r ? r.lessons.map((l, i) => [l, i]).filter(([l]) => l.row.date === state.today) : [];
  const d = new Date(), now = d.getHours() * 60 + d.getMinutes();
  const nextAt = todays.findIndex(([l]) => span(l.row.time)[1] > now);
  const title = new Date(`${state.today}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
  const chipFor = l => { const s = r.classes.find(c => c.classCode === l.classCode && c.subject === l.subject); return s ? positionWords(s) : null; };
  const one = ([l, i], opts) => card(l, i, { today: true, ...opts });
  let body;
  if (!todays.length) {
    const off = r && r.days.find(x => x.date === state.today && x.holiday);
    const later = r && r.lessons.find(l => l.row.date > state.today);
    body = `<div class="empty${off ? ' holiday' : ''}"><b>${off ? esc(off.holiday) : 'No lessons today'}</b>${off ? '<br>No lessons today.' : ''}
${later ? `<p class="note">Next lesson: ${esc(dayDate(later.row.date))} · ${esc(time24(later.row.time))} · ${esc(later.classCode)} ${esc(later.subjectName)}</p>` : ''}</div>`;
  } else {
    const l0 = nextAt >= 0 ? todays[nextAt][0] : null;
    const [start, end] = l0 ? span(l0.row.time) : [0, 0];
    const label = !l0 ? '' : start > now ? `Next · in ${wait(start - now)}` : `Now · ends in ${wait(end - now)}`;
    const before = nextAt < 0 ? todays : todays.slice(0, nextAt);
    const after = nextAt < 0 ? [] : todays.slice(nextAt + 1);
    body = `${before.length ? `<div class="section-label">${nextAt < 0 ? 'Today · all lessons are over' : 'Earlier today'}</div>${before.map(x => one(x)).join('')}` : ''}
${l0 ? one(todays[nextAt], { next: label, chip: chipFor(l0) }) : ''}
${l0 ? '<div class="links"><button data-act="toWeek">Open the week and RPH preview</button></div>' : ''}
${after.length ? `<div class="section-label">Later today</div>${after.map(x => one(x)).join('')}` : ''}`;
  }
  box.innerHTML = `${state.error ? `<div class="errorbar">${esc(state.error)}</div>` : ''}
<h2>${esc(title)}</h2><div class="sub">Week ${state.week} · ${todays.length} lesson${todays.length === 1 ? '' : 's'} today</div>
${body}
${r && r.warnings.length ? `<div class="warnings">${r.warnings.map(w => `<div>⚠ ${esc(w)}</div>`).join('')}</div>` : ''}`;
}

// The week's timetable beside the Today cards (the grid is shared with the Timetable tab)
function drawTimetable(box) {
  const v = timetableOn(state.today);
  if (!v) { box.innerHTML = ''; return; }
  box.innerHTML = `<h3>Timetable</h3>${ttGridHtml(v, state.today, true)}
<p class="note">In force from ${esc(v.effectiveFrom)}. Numbers are periods (waktu); times mark where each period starts and ends.</p>`;
}

function renderToday(view) {
  if (view.dataset.screen !== 'today') {
    view.dataset.screen = 'today';
    view.innerHTML = '<div class="today two"><section id="todaycards"></section><aside id="todaytt"></aside></div>';
    bindCards(view.querySelector('#todaycards'));
  }
  drawToday(view.querySelector('#todaycards'));
  drawTimetable(view.querySelector('#todaytt'));
}

function renderWeek(view) {
  if (view.dataset.screen !== 'week') {
    view.dataset.screen = 'week';
    view.innerHTML = '<div class="week"><section id="cards"></section><section id="previews"></section></div>';
    bindCards(view.querySelector('#cards'));
  }
  drawCards(view.querySelector('#cards'));
  updatePreview(view.querySelector('#previews'), state.result ? state.result.rph.filter(p => p.week === state.week) : [], state.result && state.result.rphAll);
}

export { renderWeek, renderToday };

// Start-up, top bar, banners and screen switching. Screens: Today, Week, RPT, Classes, Marks, Files.
import { APP_NAME } from './config.js';
import { state, onChange, load, ready, weekInfo, recalc, setWeek, goToday, setTab, refreshToday, importFiles, classes, read, saveText } from './state.js';
import { rphDue, parseSent, renderSent } from './logic/reminder.js';
import { renderFiles, esc } from './inputs.js';
import { renderWeek, renderToday } from './week-view.js';
import { renderClasses } from './classes-view.js';
import { renderRpt } from './rpt-view.js';
import { renderMarkah } from './markah-view.js';
import { save, autoSave, folderToAsk, loadDirs, refreshFromFolders } from './export.js';
import { renderTimetable } from './timetable-view.js';
import { positionWords, classLabel } from './logic/words.js';
import { weekChip, weekGroups } from './logic/week-pick.js';
import { daysBetween } from '../src/core/index.js';

document.title = APP_NAME;
const top = document.getElementById('top');
const banner = document.getElementById('banner');
const view = document.getElementById('view');

// Week bar: "M12 · 23–27 Mar ▾" opens a panel with every week as a chip, one row per month
let pickerOpen = false;
function weekPicker(info) {
  const w = info.calendarWeeks.find(x => x.n === state.week);
  const cur = w ? weekChip(w, info.todayWeek) : { n: state.week, dates: '' };
  const chip = c => `<button data-week="${c.n}" title="M${c.n} · ${esc(c.dates)}${c.holiday ? ' · holiday' : ''}" class="${[c.n === state.week && 'on', c.today && 'today', c.holiday && 'hol'].filter(Boolean).join(' ')}">${c.n}</button>`;
  return `<span class="picker"><button data-act="pick" class="pick-label" aria-expanded="${pickerOpen}">M${cur.n} <span>· ${esc(cur.dates)}</span> ▾</button>
${pickerOpen ? `<div class="pick-panel">${weekGroups(info.calendarWeeks, info.todayWeek).map(g => `<div class="pick-row"><span>${esc(g.month)}</span>${g.weeks.map(chip).join('')}</div>`).join('')}
<p class="pick-key"><span><i class="today"></i>this week</span><span><i class="hol"></i>holiday</span></p></div>` : ''}</span>`;
}

function renderTop() {
  const info = weekInfo();
  const unsaved = Object.values(state.unsaved);
  const oldest = unsaved.length ? unsaved.sort()[0] : null;
  const old = oldest && daysBetween(oldest, state.today) > 7;
  const shown = ready() ? state.tab : 'files'; // until the setup is complete, Files is the only screen
  const tab = (id, label) => `<button data-tab="${id}" class="${shown === id ? 'current' : ''}">${label}</button>`;
  top.innerHTML = `<div class="topbar"><span class="name">${esc(APP_NAME)}</span>
<nav>${tab('today', 'Today')}${tab('week', 'Week')}${tab('rpt', 'RPT')}${tab('classes', 'Classes')}${tab('timetable', 'Timetable')}${tab('markah', 'Marks')}${tab('files', 'Files')}</nav>
<span class="spacer"></span>
${(state.result ? state.result.classes : []).map(s => { const p = positionWords(s); return `<span class="badge tone-${p.tone}">${esc(classLabel(s))}: ${esc(p.text)}</span>`; }).join(' ')}
${unsaved.length ? `<span class="unsaved ${old ? 'old' : ''}">● Unsaved changes</span>` : ''}
<button class="save" data-act="save" ${unsaved.length ? '' : 'disabled'}>Save${unsaved.length > 1 ? ` (${unsaved.length} files)` : ''}${folderToAsk() ? ` → choose the “${esc(folderToAsk())}” folder` : ''}</button></div>
${info && ['week', 'classes'].includes(state.tab) ? `<div class="weekbar"><button data-act="prev" title="Previous week">◀</button>
${weekPicker(info)}
<button data-act="next" title="Next week">▶</button> <button data-act="today">Today</button>
${info.todayWeek == null ? `<span class="note">Today is not in the ${info.year} takwim</span>` : ''}</div>` : ''}`;
}


// A rejected storage write (import, profile, class file...) would otherwise vanish into the console
let fault = '';
window.addEventListener('unhandledrejection', e => { fault = `Could not store that change: ${(e.reason && e.reason.message) || e.reason}`; draw(); });

// Weekend RPH reminder (app/logic/reminder.js); the upload log sits in the year (Rekod) folder
const sentRel = K => `${K.rekod}/rph-dihantar.md`;
function rphReminder() {
  const info = weekInfo();
  if (!info) return null;
  try {
    const K = classes();
    return rphDue({ calendar: { weeks: info.calendarWeeks }, today: state.today, pdfNames: state.pdfs,
      uploaded: parseSent(read(sentRel(K))), subjects: [...new Set(K.classes.map(c => c.subject))] });
  } catch { return null; }
}
banner.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.act === 'openWeek') { setTab('week'); setWeek(Number(b.dataset.week)); }
  if (b.dataset.act === 'uploaded') {
    const K = classes();
    const sent = parseSent(read(sentRel(K))).set(Number(b.dataset.week), state.today);
    saveText(sentRel(K), renderSent(K.year, sent));
  }
});

function renderBanner() {
  const out = [];
  if (fault) out.push(`<p class="banner-warn">${esc(fault)}</p>`);
  const due = rphReminder();
  if (due) {
    const m = `M${due.week}`;
    out.push(`<p class="banner-${due.overdue ? 'error' : 'warn'} remind">📄 <b>RPH ${m}</b> ${due.overdue ? 'has not been uploaded to Google Classroom' : 'for next week'}: ${due.saved
      ? 'PDF saved in your folder ✓. Upload it to Google Classroom, then press'
      : `PDF not in your folder yet. <button data-act="openWeek" data-week="${due.week}">Open ${m}</button>, press <b>Print all subjects</b> and save the PDF into your year folder; upload it to Google Classroom, then press`}
<button data-act="uploaded" data-week="${due.week}">Uploaded to Classroom</button></p>`);
  }
  const imp = state.lastImport;
  if (imp && (imp.conflicts.length || imp.rejected.length) && state.tab !== 'files')
    out.push(`<p class="banner-warn">${imp.conflicts.length ? `${imp.conflicts.length} rekod file(s) changed in the folder while the app had unsaved changes. ` : ''}${imp.rejected.length ? `${imp.rejected.length} file(s) in the folder could not be read. ` : ''}See the Files tab.</p>`);
  if (!state.persisted) out.push('<p class="banner-warn">This browser may clear the app\'s data. Use Save after each session.</p>');
  banner.innerHTML = out.join('');
}

function draw() {
  renderTop();
  renderBanner();
  if (state.tab === 'files' || !ready()) renderFiles(view);
  else if (state.tab === 'classes') renderClasses(view);
  else if (state.tab === 'rpt') renderRpt(view);
  else if (state.tab === 'markah') renderMarkah(view);
  else if (state.tab === 'timetable') renderTimetable(view);
  else if (state.tab === 'today') renderToday(view);
  else renderWeek(view);
}

// Keep the focus where it is on press; the click then commits a half-typed field itself (see below)
top.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
top.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const { tab, act } = b.dataset;
  if (act === 'pick') { pickerOpen = !pickerOpen; renderTop(); return; }
  if (b.dataset.week) { pickerOpen = false; setWeek(Number(b.dataset.week)); return; }
  pickerOpen = false;
  // Commit a half-typed field first (its change event redraws the screen), then act
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  const info = weekInfo();
  if (tab) {
    setTab(tab);
    if (tab === 'today' && info && info.todayWeek != null && state.week !== info.todayWeek) goToday();
  }
  else if (act === 'today') goToday();
  else if (act === 'save') save();
  else if (info && (act === 'prev' || act === 'next')) {
    const i = info.weeks.indexOf(state.week) + (act === 'next' ? 1 : -1);
    if (i >= 0 && i < info.weeks.length) setWeek(info.weeks[i]);
  }
});

// Close the week panel on Escape or a click anywhere outside it
const closePicker = () => { if (pickerOpen) { pickerOpen = false; renderTop(); } };
document.addEventListener('keydown', e => { if (e.key === 'Escape') closePicker(); });
document.addEventListener('click', e => { if (!e.target.closest('.picker')) closePicker(); });

async function start() {
  try { await load(); } catch (e) {
    document.body.innerHTML = `<p class="fatal">This browser cannot store data here (${esc(e.message)}). Open the app in a normal Chrome or Edge window, not a private one.</p>`;
    return;
  }
  if (navigator.storage && navigator.storage.persist) state.persisted = await navigator.storage.persist();
  await loadDirs();
  // No service worker in development (it would serve stale files); '?sw=1' turns it on for an offline check
  const local = ['localhost', '127.0.0.1'].includes(location.hostname) && !location.search.includes('sw=1');
  if ('serviceWorker' in navigator && !local) {
    navigator.serviceWorker.register('sw.js');
    // First visit: the worker missed this page's own loads, so hand it the list to cache for offline
    navigator.serviceWorker.ready.then(reg => reg.active.postMessage(
      [location.href, ...performance.getEntriesByType('resource').map(r => r.name)]));
  }
  // Open on the week containing today (§5.3); otherwise the last week shown
  const info = weekInfo();
  if (info && info.todayWeek != null) { state.week = info.todayWeek; state.tab = 'today'; }
  onChange(draw);
  onChange(autoSave); // a marked lesson goes straight to the Rekod folder once it may be written
  recalc();
  // Files added or changed in the folder (by Claude, or saved on the other computer) come in on opening and on return
  const reread = () => refreshFromFolders(importFiles).catch(e => { fault = `Could not read the folder: ${e.message}`; draw(); });
  reread();
  window.addEventListener('focus', reread);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reread(); });
  setInterval(refreshToday, 60e3);
}

start();

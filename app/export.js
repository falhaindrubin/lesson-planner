// Save: write every changed file back into its own folder (Chrome / Edge on a computer): rekod, marks and
// class lists into the Rekod folder, the class file and timetables into the sample folder.
// The first Save for a folder asks for it once (one folder per click); the browser remembers it
// ("Allow on every visit"), and from then on each change is written at once (autoSave).
// No folder access (tablet, Firefox): download one file per click, as before (W2). A flag is cleared
// only for a file that was written or handed to the browser, so nothing unsaved is reported as saved.
import { state, emit } from './state.js';
import { getSetting, setSetting } from './store.js';
import { baseName, dirOf } from './logic/paths.js';

const canWrite = typeof showDirectoryPicker === 'function';
const RW = { mode: 'readwrite' };
let dirs = null; // stored folder of each file folder: { 'rekod/2026': FileSystemDirectoryHandle, … }
let busy = false;

const folderLabel = k => (k ? k.split('/').pop() : 'files');
async function loadDirs() { if (!dirs) dirs = (await getSetting('dirs')) || {}; return dirs; }

function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// Ask for the folder that holds the files under k (needs a click); a folder with another name is confirmed
async function chooseFolder(k) {
  await loadDirs();
  const d = await showDirectoryPicker({ id: folderLabel(k).replace(/[^\w-]/g, '_').slice(0, 32) || 'files', ...RW });
  if (k && d.name !== folderLabel(k) && !confirm(`You chose "${d.name}", but these files came from "${folderLabel(k)}". Save them into "${d.name}"?`)) return null;
  dirs[k] = d;
  await setSetting('dirs', dirs);
  emit();
  return d;
}

// The folder for files under k: chosen for k itself, or a sub-folder of a picked folder
const rootOf = k => Object.keys(dirs).find(r => k.startsWith(`${r}/`));
async function handleFor(k) {
  if (dirs[k]) return dirs[k];
  const root = rootOf(k);
  if (root == null) return null;
  let d = dirs[root];
  for (const part of k.slice(root.length + 1).split('/')) d = await d.getDirectoryHandle(part, { create: true });
  return d;
}

// The unsaved files, grouped by folder
function pending() {
  const by = new Map();
  for (const p of Object.keys(state.unsaved)) {
    if (!state.files.has(p)) { delete state.unsaved[p]; continue; }
    if (!by.has(dirOf(p))) by.set(dirOf(p), []);
    by.get(dirOf(p)).push(p);
  }
  return by;
}

// ask = called from a click: may show one browser prompt (a folder picker or a permission request)
async function writeAll(ask) {
  await loadDirs();
  let asked = false;
  for (const [k, paths] of pending()) {
    let d = await handleFor(k);
    let ok = !!d && (await d.queryPermission(RW)) === 'granted';
    if (!ok && ask && !asked) {
      asked = true;
      if (d) ok = (await d.requestPermission(RW)) === 'granted';
      else ok = !!(d = await chooseFolder(k));
    }
    if (!ok) continue;
    for (const path of paths) {
      const text = state.files.get(path);
      const w = await (await d.getFileHandle(baseName(path), { create: true })).createWritable();
      await w.write(text);
      await w.close();
      if (state.files.get(path) === text) delete state.unsaved[path]; // changed while writing: keep the flag
    }
  }
  await setSetting('unsaved', state.unsaved);
  emit();
}

function downloadOne() {
  const path = Object.keys(state.unsaved).find(p => state.files.has(p));
  if (path) download(baseName(path), state.files.get(path));
  if (path) delete state.unsaved[path];
  else state.unsaved = {};
  return setSetting('unsaved', state.unsaved).then(emit);
}

// The Save button
async function save() {
  if (!canWrite) return downloadOne();
  try { await writeAll(true); } catch (e) {
    if (e.name !== 'AbortError') throw e; // the folder picker was closed
  }
}

// After any change: write at once to every folder that may be written without asking
async function autoSave() {
  if (!canWrite || busy || !Object.keys(state.unsaved).length) return;
  busy = true;
  try { await writeAll(false); } finally { busy = false; }
}

// For the top bar: the folder the next Save will ask for ('' if none). Call loadDirs() once at start.
function folderToAsk() {
  if (!canWrite || !dirs) return '';
  const k = [...new Set(Object.keys(state.unsaved).map(dirOf))].find(x => !dirs[x] && rootOf(x) == null);
  return k === undefined ? '' : folderLabel(k);
}

// For the Files screen: [{ key, name }] of the folders chosen so far (null when this browser cannot write folders)
async function folders() {
  if (!canWrite) return null;
  return Object.entries(await loadDirs()).map(([key, d]) => ({ key, name: d.name }));
}

// Every .md file under a folder (sub-folders up to 3 deep; dot-folders skipped), keyed '<prefix>/<path>';
// the names of PDFs go to `pdfs` (the weekend reminder looks for the week's RPH PDF)
async function scan(dir, prefix, out = [], depth = 0, pdfs = []) {
  for await (const [name, h] of dir.entries()) {
    if (name.startsWith('.')) continue;
    if (h.kind === 'file' && name.endsWith('.md')) out.push({ path: `${prefix}/${name}`, text: await (await h.getFile()).text() });
    else if (h.kind === 'file' && /\.pdf$/i.test(name)) pdfs.push(`${prefix}/${name}`);
    else if (h.kind === 'directory' && depth < 3) await scan(h, `${prefix}/${name}`, out, depth + 1, pdfs);
  }
  return out;
}

// "Pick a folder": open the folder itself (read and write), remember it, and return its files
async function pickFolder() {
  await loadDirs();
  const d = await showDirectoryPicker({ id: 'files', ...RW });
  dirs[d.name] = d;
  await setSetting('dirs', dirs);
  return scan(d, d.name);
}

// On opening and on coming back to the app: read every remembered folder again and take in what changed
// (new RPTs or timetables from Claude, rekod saved on the other computer). Folders not allowed yet are skipped.
let reading = false;
async function refreshFromFolders(importFiles) {
  if (!canWrite || reading) return;
  reading = true;
  try {
    await loadDirs();
    const keys = Object.keys(dirs).filter(k => !Object.keys(dirs).some(o => o !== k && k.startsWith(`${o}/`)));
    const changed = [], pdfs = [];
    for (const k of keys) {
      if ((await dirs[k].queryPermission(RW)) !== 'granted') continue;
      for (const f of await scan(dirs[k], k || dirs[k].name, [], 0, pdfs)) if (state.files.get(f.path) !== f.text) changed.push(f);
    }
    const pdfsChanged = pdfs.join('|') !== state.pdfs.join('|');
    state.pdfs = pdfs;
    if (changed.length) await importFiles(changed);
    else if (pdfsChanged) emit();
  } finally { reading = false; }
}

export { save, autoSave, chooseFolder, folders, folderToAsk, loadDirs, canWrite, pickFolder, refreshFromFolders };

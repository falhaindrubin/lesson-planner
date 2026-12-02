// RPH preview: one iframe per subject with the real printable HTML (what you see is what prints).
// Redrawn after the cards, so clicks stay fast (W13); unchanged HTML is not reloaded.
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
let shown = new Map(); // subject → html
let shownAll = null;    // html of the whole week (all subjects), for one print
let pending = 0;

function updatePreview(box, rph, all) {
  clearTimeout(pending);
  pending = setTimeout(() => draw(box, rph, all), 0);
}

// Print a frame's document; Chrome suggests the PDF file name from a title, so lend the RPH's title
// ("NAME - RPH - M01") to the app page too
function printFrame(f) {
  const was = document.title;
  document.title = (f.contentDocument && f.contentDocument.title) || was;
  f.contentWindow.focus(); f.contentWindow.print();
  setTimeout(() => { document.title = was; }, 1000);
}

function draw(box, rph, all) {
  if (!rph.length) { box.innerHTML = '<p class="note">No RPH pages this week.</p>'; box.dataset.subjects = ''; shown = new Map(); shownAll = null; return; }
  const subjects = rph.map(p => p.subject).join('|');
  if (box.dataset.subjects !== subjects) {
    box.dataset.subjects = subjects;
    shownAll = null;
    // More than one subject: one button prints the whole week (an off-screen frame holds it)
    box.innerHTML = (rph.length > 1 ? `<div class="pv-all"><button data-printall>Print all subjects</button>
<iframe title="RPH all subjects" tabindex="-1" aria-hidden="true" style="position:absolute;width:0;height:0;border:0"></iframe></div>` : '')
      + rph.map(p => `<div class="pv" data-subject="${esc(p.subject)}">
<header><b>RPH preview · ${esc(p.subject)}</b><span class="spacer"></span>
<button data-print="${esc(p.subject)}">Print week</button> <button data-open="${esc(p.subject)}">Open in new tab</button></header>
<iframe title="RPH ${esc(p.subject)}"></iframe></div>`).join('');
    shown = new Map();
    box.onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.printall != null) { printFrame(box.querySelector('.pv-all iframe')); return; }
      const subject = b.dataset.print || b.dataset.open;
      const html = shown.get(subject);
      if (b.dataset.print) printFrame(frame(box, subject));
      if (b.dataset.open && html) {
        const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
        window.open(url, '_blank');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      }
    };
  }
  for (const p of rph) {
    if (shown.get(p.subject) === p.html) continue;
    frame(box, p.subject).srcdoc = p.html;
    shown.set(p.subject, p.html);
  }
  const allFrame = box.querySelector('.pv-all iframe');
  if (allFrame && all && shownAll !== all) { allFrame.srcdoc = all; shownAll = all; }
}

const frame = (box, subject) => box.querySelector(`.pv[data-subject="${CSS.escape(subject)}"] iframe`);

// Scroll a subject's preview to its index-th page (cancelled lessons have no page)
function scrollToLesson(box, subject, index) {
  const f = frame(box, subject);
  const page = f && f.contentDocument && f.contentDocument.querySelectorAll('section.rph')[index];
  if (page) page.scrollIntoView({ block: 'start' });
}

export { updatePreview, scrollToLesson };

// Tickets & Dokumente: PDFs oder Fotos hochladen, jede Person sieht ihre eigenen und die ihres Paars.
// Damit es am Einlass ohne Netz klappt: Seiten werden beim Hochladen zu Bildern (gut scannbar)
// und liegen danach im Handy-Speicher (Cache „docs-insel").
import { esc, dialog, toast } from './ui.js?v=0.8.1';
import { ctx, me } from './ctx.js?v=0.8.1';
import { store } from './store.js?v=0.8.1';
import { callRaw, call, newId, ApiError } from './api.js?v=0.8.1';

const CACHE = 'docs-insel';
const MAX_PAGES = 6;
const cacheKey = (id, part) => new Request(new URL(`doc-cache/${id}/${part}`, location.href).href);

const list = () => store.getJson('docs') || [];
const nameOf = (id) => ctx.people?.persons.find((p) => p.id === id)?.name || id;
function myPair() {
  const m = me();
  if (!m) return [];
  return [m, ...(ctx.people?.persons || []).filter((p) => p.couple === m.couple && p.id !== m.id)];
}

// ---------- Abgleich: Liste holen, fehlende Dateien aufs Handy laden ----------
let syncing = null;
export function syncDocs() {
  if (!syncing) syncing = doSync().finally(() => { syncing = null; });
  return syncing;
}
async function doSync() {
  let docs;
  try { ({ docs } = await call('/api/docs')); } catch { return false; }
  store.setJson('docs', docs);
  if (!('caches' in window)) return true;
  const c = await caches.open(CACHE);
  const stamps = store.getJson('docsStamp') || {};
  for (const d of docs) {
    if (stamps[d.id] === d.updated) continue;
    try {
      for (let i = 0; i < d.pages; i++) await c.put(cacheKey(d.id, `p${i}`), new Response(await callRaw(`/api/docs/${d.id}/p${i}`)));
      await c.put(cacheKey(d.id, 'file'), new Response(await callRaw(`/api/docs/${d.id}/file`)));
      stamps[d.id] = d.updated;
      store.setJson('docsStamp', stamps);
    } catch { /* später nochmal */ }
  }
  // Gelöschte auch vom Handy entfernen
  for (const id of Object.keys(stamps)) {
    if (docs.some((d) => d.id === id)) continue;
    for (let i = 0; i < MAX_PAGES; i++) await c.delete(cacheKey(id, `p${i}`));
    await c.delete(cacheKey(id, 'file'));
    delete stamps[id];
  }
  store.setJson('docsStamp', stamps);
  return true;
}

async function getPart(id, part) {
  if ('caches' in window) {
    const hit = await (await caches.open(CACHE)).match(cacheKey(id, part));
    if (hit) return hit.blob();
  }
  return callRaw(`/api/docs/${id}/${part}`); // nicht auf dem Handy → aus dem Netz
}
const isOffline = (d) => (store.getJson('docsStamp') || {})[d.id] === d.updated;

// ---------- Seite ----------
export function renderDocs(view) {
  view.innerHTML = `
    <section class="page docs">
      <p><a href="#/" class="back">← Start</a></p>
      <h1 class="title title-sm">Tickets & Dokumente</h1>
      <p class="hint">Nur für dich und ${esc(myPair()[1]?.name || 'deinem Partner')} sichtbar. Liegt auf dem Handy – geht am Einlass auch ohne Netz.</p>
      <div id="dc-list"></div>
      <button type="button" class="btn btn-wide" data-act="add">+ Ticket oder Dokument hinzufügen</button>
    </section>`;
  const sec = view.querySelector('.docs');
  sec.addEventListener('click', (e) => {
    if (e.target.closest('[data-act=add]')) return addDialog(view);
    const o = e.target.closest('[data-open]');
    if (o) openDoc(o.dataset.open, view);
  });
  paint(view);
  syncDocs().then(() => { if (view.querySelector('.docs')) paint(view); });
}

function paint(view) {
  const box = view.querySelector('#dc-list');
  if (!box) return;
  const docs = list();
  const pair = myPair();
  box.innerHTML = pair.map((p) => {
    const mine = docs.filter((d) => d.owner === p.id);
    return `
      <h3 class="dc-head">${esc(p.name)}</h3>
      ${mine.length ? mine.map((d) => `
        <button type="button" class="dc-item" data-open="${esc(d.id)}">
          <span class="dc-icon" aria-hidden="true">${d.mime === 'application/pdf' ? '🎫' : '🖼️'}</span>
          <span class="dc-text"><strong>${esc(d.title)}</strong><span>${isOffline(d) ? 'auf dem Handy ✓' : 'noch nicht auf dem Handy – kurz Netz nötig'}</span></span>
          <span aria-hidden="true">›</span>
        </button>`).join('') : '<p class="empty">Noch nichts abgelegt.</p>'}`;
  }).join('');
}

// ---------- Ansehen ----------
async function openDoc(id, view) {
  const d = list().find((x) => x.id === id);
  if (!d) return;
  const urls = [];
  let html = '';
  try {
    for (let i = 0; i < Math.max(1, d.pages); i++) {
      const u = URL.createObjectURL(await getPart(id, `p${i}`));
      urls.push(u);
      html += `<img class="dc-page" src="${u}" alt="Seite ${i + 1}">`;
    }
  } catch (ex) {
    toast(ex instanceof ApiError && ex.status === 0 ? 'Noch nicht auf dem Handy und gerade kein Netz.' : `Klappt gerade nicht: ${ex.message}`, 4000);
    urls.forEach(URL.revokeObjectURL);
    return;
  }
  const res = await dialog({
    title: d.title,
    body: `
      <p class="hint">Für den Scanner am Einlass: Bildschirm ganz hell stellen.</p>
      <div class="dc-pages">${html}</div>
      <p class="hint">Für ${esc(nameOf(d.owner))}${d.by && d.by !== d.owner ? ` · abgelegt von ${esc(nameOf(d.by))}` : ''}</p>`,
    buttons: [
      { label: 'Löschen', value: 'del' },
      ...(d.mime === 'application/pdf' ? [{ label: 'PDF öffnen', value: 'pdf' }] : []),
      { label: 'Schließen', value: 'close', primary: true },
    ],
  });
  urls.forEach(URL.revokeObjectURL);
  if (res?.value === 'pdf') {
    try {
      const u = URL.createObjectURL(await getPart(id, 'file'));
      const a = Object.assign(document.createElement('a'), { href: u, download: `${d.title}.pdf`, target: '_blank', rel: 'noopener' });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 60000);
    } catch (ex) { toast(`Klappt gerade nicht: ${ex.message}`, 4000); }
  }
  if (res?.value === 'del') {
    const ok = await dialog({
      title: `${d.title} löschen?`,
      body: '<p>Das Dokument verschwindet aus der App – auch bei deinem Partner bzw. deiner Partnerin. Dein Original (z. B. in der Mail) bleibt natürlich.</p>',
      buttons: [{ label: 'Abbrechen', value: 'no' }, { label: 'Löschen', value: 'yes', primary: true }],
    });
    if (ok?.value !== 'yes') return;
    try {
      await call(`/api/docs/${id}`, { method: 'DELETE' });
      toast('Gelöscht.');
      await syncDocs();
      paint(view);
    } catch (ex) { toast(ex.status === 0 ? 'Zum Löschen braucht es Netz.' : ex.message, 4000); }
  }
}

// ---------- Hinzufügen ----------
async function addDialog(view) {
  if (!navigator.onLine) { toast('Zum Hochladen braucht es Netz.'); return; }
  const pair = myPair();
  const res = await dialog({
    title: 'Ticket oder Dokument',
    body: `
      <div class="form">
        <label for="dc-file">Datei (PDF oder Foto)</label>
        <input id="dc-file" name="file" type="file" accept="application/pdf,image/*">
        <label for="dc-owner">Für wen?</label>
        <select id="dc-owner" name="owner">${pair.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select>
        <label for="dc-title">Name</label>
        <input id="dc-title" name="title" maxlength="80" autocomplete="off" placeholder="z. B. 5-Tage-Pass">
        <p class="hint">Mehrere Tickets? Einfach nacheinander hinzufügen.</p>
      </div>`,
    buttons: [{ label: 'Abbrechen', value: 'no' }, { label: 'Hochladen', value: 'ok', primary: true }],
    validate: () => {
      const f = document.querySelector('dialog[open] #dc-file')?.files?.[0];
      if (!f) return 'Bitte eine Datei auswählen.';
      if (!/^application\/pdf$|^image\//.test(f.type)) return 'Nur PDF oder Foto.';
      if (f.size > 8 * 1024 * 1024) return 'Die Datei ist zu groß (höchstens 8 MB).';
      return '';
    },
    onOpen: (d) => {
      const file = d.querySelector('#dc-file');
      const title = d.querySelector('#dc-title');
      file.addEventListener('change', () => {
        if (!title.value && file.files[0]) title.value = guessTitle(file.files[0].name);
      });
    },
  });
  if (res?.value !== 'ok') return;
  const file = res.fields.file;
  const title = (res.fields.title || '').trim() || guessTitle(file.name);
  toast('Wird vorbereitet …', 8000);
  try {
    const isPdf = file.type === 'application/pdf';
    const pages = isPdf ? await pdfPages(file) : [await imageToJpeg(file)];
    const id = 'd-' + newId().replace(/-/g, '').slice(0, 20);
    await call(`/api/docs/${id}`, { method: 'PUT', body: { owner: res.fields.owner, title, mime: isPdf ? 'application/pdf' : 'image/jpeg', pages: pages.length } });
    for (let i = 0; i < pages.length; i++) await callRaw(`/api/docs/${id}/p${i}`, { method: 'PUT', data: pages[i], type: 'image/jpeg' });
    await callRaw(`/api/docs/${id}/file`, { method: 'PUT', data: isPdf ? file : pages[0], type: isPdf ? 'application/pdf' : 'image/jpeg' });
    toast('Abgelegt – und aufs Handy gespeichert.');
    await syncDocs();
    paint(view);
  } catch (ex) {
    toast(ex instanceof ApiError ? ex.message : 'Diese Datei konnte nicht gelesen werden.', 5000);
  }
}

function guessTitle(name) {
  const n = name.replace(/\.[^.]+$/, '').toLowerCase();
  if (/camping|ville|lodge|hut|tent|zelt/.test(n)) return 'Camping';
  if (/voucher|ticket|pass/.test(n)) return 'Ticket';
  return name.replace(/\.[^.]+$/, '').slice(0, 60);
}

// PDF → Bilder der Seiten (max. 6), breit genug, dass der QR-Code sauber scannt
async function pdfPages(file) {
  const pdfjs = await import('../vendor/pdf.min.js');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.js', import.meta.url).href;
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
  const out = [];
  for (let n = 1; n <= Math.min(pdf.numPages, MAX_PAGES); n++) {
    const page = await pdf.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: Math.min(3, 1400 / base.width) });
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(vp.width), height: Math.round(vp.height) });
    const g = canvas.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: g, viewport: vp }).promise;
    out.push(await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.9)));
  }
  return out;
}

// Foto → JPEG ohne Zusatzdaten (z. B. Standort), höchstens 2000 px
async function imageToJpeg(file) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.9));
}

// Für die Startseite: wie viele Dokumente gibt es für mich?
export const myDocCount = () => list().filter((d) => d.owner === me()?.id).length;

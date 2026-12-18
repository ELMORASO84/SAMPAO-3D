// SAMPAO 3D · Utilidades de interfaz: campos, enlaces de datos, avisos, descargas.
import { esc } from './format.js';
import { get, setPath, getPath } from './store.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function seps() {
  const c = (get() && get().settings.currency) || { decimalSep: ',' };
  return c.decimalSep === ',' ? { dec: ',', thou: '.' } : { dec: '.', thou: ',' };
}

/** Lee un número escrito por el usuario respetando el separador decimal elegido. */
export function parseNum(str) {
  if (typeof str === 'number') return str;
  let s = String(str ?? '').trim().replace(/\s/g, '');
  if (!s) return 0;
  const { dec, thou } = seps();
  if (s.includes(dec)) {
    s = s.split(thou).join('').replace(dec, '.');
  } else if (dec === ',' && /^\d+\.\d{1,2}$/.test(s)) {
    // "2.5" escrito con punto aunque el separador sea coma: se entiende como decimal.
  } else {
    s = s.split(thou).join('');
  }
  const x = parseFloat(s);
  return Number.isFinite(x) ? x : 0;
}

/** Muestra un número en un campo editable (sin separador de miles). */
export function numStr(v) {
  if (v === null || v === undefined || v === '') return '';
  const x = Number(v);
  if (!Number.isFinite(x)) return '';
  const s = String(Math.round(x * 10000) / 10000);
  return seps().dec === ',' ? s.replace('.', ',') : s;
}

/**
 * Campo de formulario.
 * opts: { label, bind, value, kind: 'num'|'int'|'text'|'date'|'area', prefix, suffix, hint, placeholder, cls }
 */
export function field(o) {
  const kind = o.kind || 'num';
  const id = 'f_' + (o.bind || Math.random().toString(36).slice(2)).replace(/\W/g, '_');
  let input;
  const common = `id="${id}" data-bind="${esc(o.bind || '')}" data-kind="${kind}" ${o.placeholder ? `placeholder="${esc(o.placeholder)}"` : ''}`;
  if (kind === 'area') {
    input = `<textarea ${common} rows="3">${esc(o.value ?? '')}</textarea>`;
  } else if (kind === 'text') {
    input = `<input type="text" ${common} value="${esc(o.value ?? '')}" autocomplete="off">`;
  } else if (kind === 'date') {
    input = `<input type="date" ${common} value="${esc(o.value ?? '')}">`;
  } else {
    const mode = kind === 'int' ? 'numeric' : 'decimal';
    input = `<input type="text" inputmode="${mode}" ${common} value="${esc(numStr(o.value))}" autocomplete="off" enterkeyhint="next">`;
  }
  const affix = o.prefix || o.suffix
    ? `<div class="affix">${o.prefix ? `<span class="pre">${esc(o.prefix)}</span>` : ''}${input}${o.suffix ? `<span class="suf">${esc(o.suffix)}</span>` : ''}</div>`
    : input;
  return `<label class="field ${o.cls || ''}" for="${id}"><span class="lbl">${esc(o.label)}</span>${affix}${o.hint ? `<span class="hint">${esc(o.hint)}</span>` : ''}</label>`;
}

/** Selector (select) enlazado. options: [{value,label}] */
export function select(o) {
  const id = 'f_' + (o.bind || '').replace(/\W/g, '_');
  const opts = o.options.map((op) => `<option value="${esc(op.value)}" ${String(op.value) === String(o.value) ? 'selected' : ''}>${esc(op.label)}</option>`).join('');
  return `<label class="field ${o.cls || ''}" for="${id}"><span class="lbl">${esc(o.label)}</span><select id="${id}" data-bind="${esc(o.bind)}" data-kind="${o.kind || 'text'}" ${o.action ? `data-action="${o.action}"` : ''}>${opts}</select>${o.hint ? `<span class="hint">${esc(o.hint)}</span>` : ''}</label>`;
}

/** Interruptor sí/no enlazado. */
export function toggle(o) {
  return `<label class="toggle"><input type="checkbox" data-bind="${esc(o.bind)}" data-kind="bool" ${o.value ? 'checked' : ''} ${o.action ? `data-action="${o.action}"` : ''}><span class="track"></span><span class="tlbl">${esc(o.label)}${o.hint ? `<small>${esc(o.hint)}</small>` : ''}</span></label>`;
}

/** Botones segmentados. Al tocar uno se dispara data-action con data-value. */
export function segmented(action, value, options, extra = '') {
  return `<div class="seg" role="radiogroup">${options.map((o) => `<button type="button" role="radio" aria-checked="${o.value === value}" class="${o.value === value ? 'on' : ''}" data-action="${action}" data-value="${esc(o.value)}" ${extra}>${esc(o.label)}${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</button>`).join('')}</div>`;
}

/**
 * Enlaza todos los [data-bind] dentro de root con el objeto target.
 * onInput(path) se llama tras cada cambio (para recalcular sin redibujar el formulario).
 */
export function bindInputs(root, target, onInput) {
  const handler = (e) => {
    const el = e.target;
    const path = el.dataset && el.dataset.bind;
    if (!path) return;
    const scope = el.closest('[data-own-bind]');
    if (scope && scope !== root) return; // ese bloque tiene su propio enlace
    const kind = el.dataset.kind;
    let v;
    if (kind === 'bool') v = el.checked;
    else if (kind === 'num') v = parseNum(el.value);
    else if (kind === 'int') v = Math.round(parseNum(el.value));
    else v = el.value;
    setPath(target, path, v);
    onInput && onInput(path, v, el, e.type);
  };
  root.addEventListener('input', handler);
  root.addEventListener('change', (e) => {
    if (e.target.tagName === 'SELECT' || e.target.type === 'checkbox' || e.target.type === 'date') handler(e);
  });
}

export { getPath };

// ---------- Avisos ----------
let toastTimer = null;
export function toast(msg, kind = '') {
  let t = $('#toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    t.setAttribute('role', 'status');
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.className = `show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = ''; }, 2600);
}

export function confirmBox(msg) {
  return window.confirm(msg);
}

// ---------- Archivos ----------
export async function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const file = new File([blob], filename, { type: mime });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) {
    try {
      await navigator.share({ files: [file], title: filename });
      return true;
    } catch (e) {
      if (e && e.name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}

export async function shareText(text, title) {
  if (navigator.share) {
    try { await navigator.share({ text, title }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(text);
    toast('Texto copiado. Pégalo en WhatsApp o en un correo.');
  } catch {
    window.prompt('Copia este texto:', text);
  }
}

export function pickFile(accept) {
  return new Promise((resolve) => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = accept;
    inp.onchange = () => resolve(inp.files && inp.files[0]);
    inp.click();
  });
}

export function icon(name) {
  const paths = {
    home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    wallet: '<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a1 1 0 0 1-1-1z"/><path d="M4 7V6a2 2 0 0 1 2-2h10"/><circle cx="16" cy="13.5" r="1.2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    share: '<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 20h14"/>',
    alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.5"/>',
  };
  return `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name] || ''}</svg>`;
}

// SAMPAO 3D · Respaldo: exportar e importar JSON y CSV.
import { get, save, replaceAll, migrate, paidAmount, uid, SCHEMA_VERSION } from './store.js';
import { calcQuote } from './calc.js';
import { downloadFile, parseNum } from './ui.js';
import { todayISO } from './format.js';

const STATUS_ES = { quoted: 'Cotizado', printing: 'En impresión', delivered: 'Entregado', paid: 'Pagado' };

function csvSep() { return get().settings.currency.decimalSep === ',' ? ';' : ','; }
function csvNum(v) {
  const s = (Math.round((Number(v) || 0) * 100) / 100).toFixed(2);
  return get().settings.currency.decimalSep === ',' ? s.replace('.', ',') : s;
}
function csvCell(v) {
  const s = String(v ?? '');
  return /[";,\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function toCSV(rows) {
  const sep = csvSep();
  return '\uFEFF' + rows.map((r) => r.map(csvCell).join(sep)).join('\r\n');
}

export async function exportJSON() {
  const st = get();
  const data = { app: 'SAMPAO 3D', exportedAt: new Date().toISOString(), ...st, version: SCHEMA_VERSION };
  const ok = await downloadFile(`sampao3d-respaldo-${todayISO()}.json`, JSON.stringify(data, null, 2), 'application/json');
  if (ok) { st.settings.lastBackupAt = new Date().toISOString(); save(); }
  return ok;
}

export function exportProjectsCSV() {
  const st = get();
  const rows = [['Fecha', 'Trabajo', 'Cliente', 'Estado', 'Piezas', 'Gramos', 'Costo base', 'Diseño', 'Precio total', 'Precio por unidad', 'Cobrado', 'Pendiente', 'Ganancia estimada', 'Entrega', 'Notas']];
  for (const p of st.projects) {
    const q = calcQuote(p, p.designCfg || st.settings.design);
    const paid = paidAmount(p);
    rows.push([p.date, p.name, p.client, STATUS_ES[p.status] || p.status, q.qty, Math.round(q.grams), csvNum(q.baseCost), csvNum(q.design.total), csvNum(q.total), csvNum(q.unitPrice), csvNum(paid), csvNum(Math.max(0, q.total - paid)), csvNum(q.profit), p.deliveryDate || '', p.notes || '']);
  }
  return downloadFile(`sampao3d-proyectos-${todayISO()}.csv`, toCSV(rows), 'text/csv');
}

export function exportExpensesCSV() {
  const st = get();
  const rows = [['Fecha', 'Categoría', 'Monto', 'Nota']];
  for (const e of st.expenses) rows.push([e.date, e.category, csvNum(e.amount), e.note || '']);
  return downloadFile(`sampao3d-gastos-${todayISO()}.csv`, toCSV(rows), 'text/csv');
}

function readFile(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsText(file);
  });
}

/** Importa un respaldo JSON. mode: 'replace' (reemplaza todo) o 'merge' (agrega lo que no exista). */
export async function importJSON(file, mode) {
  const text = await readFile(file);
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('El archivo no es un JSON válido.'); }
  if (!data || typeof data !== 'object' || (!Array.isArray(data.projects) && !data.settings)) {
    throw new Error('El archivo no parece un respaldo de SAMPAO 3D.');
  }
  delete data.app; delete data.exportedAt;
  const incoming = migrate(data);
  if (mode === 'replace') {
    replaceAll(incoming);
    return { projects: incoming.projects.length, expenses: incoming.expenses.length };
  }
  const st = get();
  let added = { projects: 0, expenses: 0, materials: 0, printers: 0 };
  for (const key of Object.keys(added)) {
    const ids = new Set(st[key].map((x) => x.id));
    for (const x of incoming[key]) if (x && !ids.has(x.id)) { st[key].push(x); added[key]++; }
  }
  save();
  return added;
}

function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '');
  const first = text.split(/\r?\n/)[0] || '';
  const sep = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : ',';
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c;
    } else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

/** Importa gastos desde CSV con columnas Fecha, Categoría, Monto, Nota (como los exporta la app). */
export async function importExpensesCSV(file) {
  const rows = parseCSV(await readFile(file));
  if (!rows.length) throw new Error('El archivo está vacío.');
  const head = rows[0].map((h) => h.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
  const idx = (names) => head.findIndex((h) => names.includes(h));
  const iDate = idx(['fecha', 'date']), iCat = idx(['categoria', 'category']), iAmt = idx(['monto', 'amount', 'valor']), iNote = idx(['nota', 'note', 'notas']);
  if (iDate < 0 || iAmt < 0) throw new Error('El CSV necesita al menos las columnas Fecha y Monto.');
  const st = get();
  let n = 0;
  for (const r of rows.slice(1)) {
    const amount = parseNum(r[iAmt]);
    const date = (r[iDate] || '').trim();
    if (!(amount > 0) || !/^\d{4}-\d{2}-\d{2}/.test(date)) continue;
    st.expenses.push({ id: uid(), date: date.slice(0, 10), category: (iCat >= 0 && r[iCat]) || 'Otros', amount, note: (iNote >= 0 && r[iNote]) || '' });
    n++;
  }
  save();
  return n;
}

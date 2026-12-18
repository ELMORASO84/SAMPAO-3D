// SAMPAO 3D · Estado y almacenamiento local (localStorage).
// Todos los valores iniciales son editables en Ajustes; aquí solo se siembran la primera vez.

export const STORAGE_KEY = 'sampao3d:v1';
export const SCHEMA_VERSION = 1;

export const STATUSES = [
  { id: 'quoted', label: 'Cotizado' },
  { id: 'printing', label: 'En impresión' },
  { id: 'delivered', label: 'Entregado' },
  { id: 'paid', label: 'Pagado' },
];

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function defaultSettings() {
  return {
    currency: { symbol: '$', decimals: 2, decimalSep: ',', thousandSep: '.', symbolAfter: false },
    theme: 'auto',
    kwhPrice: 0.2,
    laborRate: 6,
    designRate: 10,
    rateHelper: { monthlyIncome: 800, billableHours: 80 },
    wastePct: 5,
    failPct: 10,
    marginPct: 30,
    pricingMode: 'margin',
    commissionPct: 0,
    taxName: 'IVA',
    taxPct: 0,
    applyTaxDefault: false,
    rounding: 0,
    prepMinutesDefault: 15,
    laborMinutesDefault: 10,
    suppliesDefault: 0,
    applyVolumeDefault: true,
    volumeTiers: [{ minQty: 10, pct: 5 }, { minQty: 50, pct: 10 }],
    design: {
      complexity: {
        basic: { label: 'Básico', hint: 'Geométrico, letreros, soportes simples', factor: 1, hoursMin: 0.5, hoursMax: 2 },
        medium: { label: 'Medio', hint: 'Con medidas, encastres, tolerancias', factor: 1.3, hoursMin: 2, hoursMax: 6 },
        high: { label: 'Alto', hint: 'Orgánico, mecanismos, ingeniería', factor: 1.7, hoursMin: 6, hoursMax: 20 },
      },
      license: { catalog: 0.8, standard: 1, exclusive: 1.75 },
      urgency: { normal: 1, fast: 1.25, urgent: 1.5 },
      revisionsIncluded: 2,
      revisionHours: 0.5,
      minimum: 0,
    },
    expenseCategories: ['Filamento', 'Repuestos', 'Electricidad', 'Herramientas', 'Envíos', 'Publicidad', 'Otros'],
    backupReminderDays: 14,
    lastBackupAt: null,
    setupDone: false,
    installHintHidden: false,
  };
}

function seed() {
  return {
    version: SCHEMA_VERSION,
    settings: defaultSettings(),
    materials: [
      { id: uid(), name: 'PLA genérico 1 kg', type: 'PLA', spoolPrice: 20, spoolGrams: 1000 },
    ],
    printers: [
      { id: uid(), name: 'Mi impresora', watts: 150, hourlyWear: 0.3 },
    ],
    projects: [],
    expenses: [],
    draft: null,
    createdAt: new Date().toISOString(),
  };
}

// Completa claves que falten (por ejemplo, ajustes nuevos en versiones futuras) sin pisar lo del usuario.
function deepFill(target, defaults) {
  for (const k of Object.keys(defaults)) {
    if (target[k] === undefined || target[k] === null && defaults[k] !== null) {
      target[k] = structuredClone(defaults[k]);
    } else if (defaults[k] && typeof defaults[k] === 'object' && !Array.isArray(defaults[k]) && typeof target[k] === 'object') {
      deepFill(target[k], defaults[k]);
    }
  }
  return target;
}

export function migrate(data) {
  const d = data && typeof data === 'object' ? data : {};
  if (!d.version) d.version = SCHEMA_VERSION;
  // Aquí irán las migraciones: if (d.version < 2) { ...; d.version = 2; }
  d.settings = deepFill(d.settings || {}, defaultSettings());
  for (const key of ['materials', 'printers', 'projects', 'expenses']) if (!Array.isArray(d[key])) d[key] = [];
  if (d.draft === undefined) d.draft = null;
  // Proyectos importados o antiguos: completa lo que falte para que se puedan abrir y editar.
  for (const p of d.projects) {
    if (!p.id) p.id = uid();
    if (!Array.isArray(p.items)) p.items = [];
    if (!Array.isArray(p.payments)) p.payments = [];
    p.params = { ...paramsFromSettings(d.settings), ...(p.params || {}) };
    p.design = { mode: 'none', complexity: 'basic', hours: 0, revisions: 0, revisionHours: 0, tests: 0, testCost: null, license: 'standard', urgency: 'normal', ...(p.design || {}) };
    p.oneTime = { prepMinutes: 0, otherCost: 0, ...(p.oneTime || {}) };
    p.extras = { shipping: 0, ...(p.extras || {}) };
    if (!p.status) p.status = 'quoted';
  }
  for (const e of d.expenses) if (!e.id) e.id = uid();
  return d;
}

let state = null;
const listeners = new Set();

export function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    state = raw ? migrate(JSON.parse(raw)) : seed();
  } catch (e) {
    console.error('No se pudieron leer los datos', e);
    state = seed();
  }
  save();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  return state;
}

export function get() { return state; }

export function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error('No se pudo guardar', e);
    alert('No se pudo guardar en el teléfono. Exporta un respaldo desde Ajustes.');
  }
  listeners.forEach((fn) => fn(state));
}

export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function replaceAll(data) {
  state = migrate(data);
  save();
}

export function resetAll() {
  state = seed();
  save();
}

// ---------- Rutas tipo "items.0.grams" ----------
export function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

export function setPath(obj, path, value) {
  const keys = path.split('.');
  let o = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    if (o[keys[i]] == null) o[keys[i]] = /^\d+$/.test(keys[i + 1]) ? [] : {};
    o = o[keys[i]];
  }
  o[keys[keys.length - 1]] = value;
}

// ---------- Proyectos ----------
export function paramsFromSettings(s) {
  return {
    kwhPrice: s.kwhPrice, laborRate: s.laborRate, designRate: s.designRate,
    wastePct: s.wastePct, failPct: s.failPct, marginPct: s.marginPct, pricingMode: s.pricingMode,
    commissionPct: s.commissionPct, taxPct: s.taxPct, applyTax: s.applyTaxDefault, rounding: s.rounding,
    applyVolume: s.applyVolumeDefault, volumeTiers: structuredClone(s.volumeTiers), extraDiscountPct: 0,
  };
}

export function newItem(s, materials, printers) {
  const m = materials[0] || {};
  const p = printers[0] || {};
  return {
    id: uid(), name: '', materialId: m.id || '', spoolPrice: m.spoolPrice ?? 0, spoolGrams: m.spoolGrams ?? 1000,
    grams: 0, hours: 0, minutes: 0, printerId: p.id || '', watts: p.watts ?? 0, hourlyWear: p.hourlyWear ?? 0,
    qty: 1, laborMinutes: s.laborMinutesDefault, suppliesCost: s.suppliesDefault,
  };
}

export function newProject() {
  const s = state.settings;
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: null, name: '', client: '', date: today, deliveryDate: '', status: 'quoted', notes: '',
    items: [newItem(s, state.materials, state.printers)],
    design: {
      mode: 'none', complexity: 'basic', hours: s.design.complexity.basic ? (s.design.complexity.basic.hoursMin + s.design.complexity.basic.hoursMax) / 2 : 1,
      revisions: s.design.revisionsIncluded, revisionHours: s.design.revisionHours, tests: 0, testCost: null,
      license: 'standard', urgency: 'normal',
    },
    oneTime: { prepMinutes: s.prepMinutesDefault, otherCost: 0 },
    extras: { shipping: 0 },
    params: paramsFromSettings(s),
    payments: [],
    result: null,
  };
}

export function upsertProject(p) {
  const now = new Date().toISOString();
  if (!p.id) {
    p.id = uid();
    p.createdAt = now;
    state.projects.unshift(p);
  } else {
    const i = state.projects.findIndex((x) => x.id === p.id);
    if (i >= 0) state.projects[i] = p; else state.projects.unshift(p);
  }
  p.updatedAt = now;
  save();
  return p;
}

export function findProject(id) { return state.projects.find((p) => p.id === id); }

export function deleteProject(id) {
  state.projects = state.projects.filter((p) => p.id !== id);
  save();
}

export function paidAmount(p) {
  return (p.payments || []).reduce((a, b) => a + (Number(b.amount) || 0), 0);
}

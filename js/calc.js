// SAMPAO 3D · Motor de cálculo
// Funciones puras: reciben datos y parámetros, devuelven números. Nada de DOM ni de almacenamiento.

const n = (v) => {
  const x = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : Number(v);
  return Number.isFinite(x) ? x : 0;
};

/** Horas decimales a partir de horas + minutos. */
export function toHours(hours, minutes) {
  return n(hours) + n(minutes) / 60;
}

/**
 * Costo de UNA unidad de una pieza.
 * Material = precio rollo / peso rollo × gramos × (1 + %desperdicio)
 * Energía  = W / 1000 × horas × precio kWh
 * Desgaste = horas × costo por hora de máquina
 * Riesgo   = (material + energía + desgaste) × %fallo
 * Mano de obra = minutos / 60 × tarifa operativa
 */
export function calcItem(item, p) {
  const spoolGrams = n(item.spoolGrams);
  const pricePerGram = spoolGrams > 0 ? n(item.spoolPrice) / spoolGrams : 0;
  const material = pricePerGram * n(item.grams) * (1 + n(p.wastePct) / 100);
  const hours = toHours(item.hours, item.minutes);
  const energy = (n(item.watts) / 1000) * hours * n(p.kwhPrice);
  const wear = hours * n(item.hourlyWear);
  const machine = material + energy + wear;
  const risk = machine * (n(p.failPct) / 100);
  const labor = (n(item.laborMinutes) / 60) * n(p.laborRate);
  const supplies = n(item.suppliesCost);
  const unit = machine + risk + labor + supplies;
  const qty = Math.max(0, Math.round(n(item.qty)));
  return {
    pricePerGram, material, energy, wear, risk, labor, supplies, unit,
    hours, qty, grams: n(item.grams), total: unit * qty,
  };
}

/** Horas sugeridas (punto medio) para un nivel de complejidad. */
export function suggestedHours(cfg, complexity) {
  const c = cfg && cfg.complexity && cfg.complexity[complexity];
  if (!c) return 0;
  return (n(c.hoursMin) + n(c.hoursMax)) / 2;
}

/**
 * Asistente de diseño.
 * Diseño = max(mínimo, [h × T × Fc + R × hr × T + P × Cprueba] × Fe × Fu)
 */
export function calcDesign(d, cfg, rate, autoTestCost = 0) {
  const empty = { mode: d ? d.mode : 'none', base: 0, revisions: 0, tests: 0, subtotal: 0, fc: 1, fe: 1, fu: 1, adjusted: 0, minimumApplied: false, testCost: 0, total: 0 };
  if (!d || d.mode !== 'custom') return empty;
  const T = n(rate);
  const cx = (cfg.complexity && cfg.complexity[d.complexity]) || { factor: 1 };
  const fc = n(cx.factor) || 1;
  const fe = n(cfg.license && cfg.license[d.license]) || 1;
  const fu = n(cfg.urgency && cfg.urgency[d.urgency]) || 1;
  const base = n(d.hours) * T * fc;
  const revisions = n(d.revisions) * n(d.revisionHours) * T;
  const testCost = d.testCost === null || d.testCost === undefined || d.testCost === '' ? n(autoTestCost) : n(d.testCost);
  const tests = n(d.tests) * testCost;
  const subtotal = base + revisions + tests;
  const adjusted = subtotal * fe * fu;
  const minimum = n(cfg.minimum);
  const minimumApplied = adjusted < minimum;
  const total = Math.max(minimum, adjusted);
  return { mode: 'custom', base, revisions, tests, testCost, subtotal, fc, fe, fu, adjusted, minimumApplied, total };
}

/** Porcentaje de descuento por volumen según la cantidad total. */
export function volumePct(tiers, qty) {
  let pct = 0;
  let best = -1;
  for (const t of tiers || []) {
    const min = n(t.minQty);
    if (qty >= min && min > best) { best = min; pct = n(t.pct); }
  }
  return pct;
}

/** Convierte un costo en precio según el modo: margen sobre venta o recargo sobre costo. */
export function applyMargin(cost, pct, mode) {
  const m = n(pct) / 100;
  if (mode === 'markup') return cost * (1 + m);
  const safe = Math.min(m, 0.95);
  return cost / (1 - safe);
}

/** Redondea hacia arriba al múltiplo de `step` (0 = sin redondeo). */
export function roundUp(value, step) {
  const s = n(step);
  if (s <= 0) return Math.round(value * 100) / 100;
  return Math.ceil(value / s - 1e-9) * s;
}

/**
 * Cotización completa de un proyecto.
 * project: { items[], design, oneTime: { prepMinutes, otherCost }, extras: { shipping }, params }
 * designCfg: ajustes del asistente de diseño.
 */
export function calcQuote(project, designCfg) {
  const p = project.params || {};
  const items = (project.items || []).map((it) => ({ id: it.id, name: it.name, ...calcItem(it, p) }));
  const variableCost = items.reduce((a, b) => a + b.total, 0);
  const qty = items.reduce((a, b) => a + b.qty, 0);
  const grams = items.reduce((a, b) => a + b.grams * b.qty, 0);
  const machineHours = items.reduce((a, b) => a + b.hours * b.qty, 0);

  const autoTestCost = items.length ? items[0].unit : 0;
  const design = calcDesign(project.design, designCfg || {}, p.designRate, autoTestCost);

  const oneTime = project.oneTime || {};
  const prep = (n(oneTime.prepMinutes) / 60) * n(p.laborRate);
  const otherOneTime = n(oneTime.otherCost);
  const oneTimeCost = design.total + prep + otherOneTime;
  const baseCost = variableCost + oneTimeCost;

  // Margen: sobre la producción (variable + preparación + otros únicos). El diseño se cobra tal cual.
  const variablePrice = applyMargin(variableCost, p.marginPct, p.pricingMode);
  const setupPrice = applyMargin(prep + otherOneTime, p.marginPct, p.pricingMode);
  const vPct = p.applyVolume ? volumePct(p.volumeTiers, qty) : 0;
  const volumeDiscount = variablePrice * (vPct / 100);
  const beforeExtra = variablePrice - volumeDiscount + setupPrice + design.total;
  const extraDiscount = beforeExtra * (n(p.extraDiscountPct) / 100);
  const subtotal = beforeExtra - extraDiscount;

  const shipping = n((project.extras || {}).shipping);
  const c = Math.min(n(p.commissionPct) / 100, 0.95);
  const withCommission = (subtotal + shipping) / (1 - c);
  const commission = withCommission - (subtotal + shipping);
  const tax = p.applyTax ? withCommission * (n(p.taxPct) / 100) : 0;
  const raw = withCommission + tax;
  const total = roundUp(raw, p.rounding);
  const roundingAdj = total - raw;

  const netRevenue = total - tax - commission - shipping;
  const profit = netRevenue - baseCost;
  const effectiveMargin = netRevenue > 0 ? (profit / netRevenue) * 100 : 0;

  return {
    items, qty, grams, machineHours,
    variableCost, unitCost: qty ? variableCost / qty : 0,
    design, prep, otherOneTime, oneTimeCost, baseCost,
    variablePrice, setupPrice, volumePct: vPct, volumeDiscount, extraDiscount, subtotal,
    shipping, commission, tax, roundingAdj, total,
    unitPrice: qty ? total / qty : 0,
    profit, effectiveMargin,
    belowCost: profit < -0.005,
  };
}

/** Sugerencia de tarifa por hora: ingreso mensual deseado ÷ horas facturables. */
export function hourlyRate(monthlyIncome, billableHours) {
  const h = n(billableHours);
  return h > 0 ? n(monthlyIncome) / h : 0;
}

/** Costo por hora de máquina: (precio impresora + repuestos al año × años) ÷ horas de vida útil. */
export function machineHourly(printerPrice, yearlyParts, lifeYears, hoursPerYear) {
  const years = n(lifeYears);
  const hours = years * n(hoursPerYear);
  if (hours <= 0) return 0;
  return (n(printerPrice) + n(yearlyParts) * years) / hours;
}

export const _n = n;

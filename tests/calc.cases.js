// Casos de prueba del motor de cálculo. Los usan calc.test.html (navegador) y node-runner.mjs (terminal).
import { calcItem, calcDesign, calcQuote, applyMargin, roundUp, volumePct, hourlyRate, machineHourly } from '../js/calc.js';

const close = (a, b, eps = 0.005) => Math.abs(a - b) <= eps;
const eq = (name, got, want) => ({ name, ok: close(got, want), got, want });

// Ejemplo del documento de propuesta: pieza de 50 g y 3 h.
const params = { wastePct: 5, kwhPrice: 0.2, failPct: 10, laborRate: 6, designRate: 10, marginPct: 30, pricingMode: 'margin', commissionPct: 0, taxPct: 0, applyTax: false, rounding: 0, applyVolume: false, volumeTiers: [], extraDiscountPct: 0 };
const item = { spoolPrice: 20, spoolGrams: 1000, grams: 50, hours: 3, minutes: 0, watts: 150, hourlyWear: 0.3, laborMinutes: 10, suppliesCost: 0.5, qty: 20 };
const designCfg = {
  complexity: { basic: { factor: 1, hoursMin: 0.5, hoursMax: 2 }, medium: { factor: 1.3, hoursMin: 2, hoursMax: 6 }, high: { factor: 1.7, hoursMin: 6, hoursMax: 20 } },
  license: { catalog: 0.8, standard: 1, exclusive: 1.75 },
  urgency: { normal: 1, fast: 1.25, urgent: 1.5 },
  minimum: 0,
};
const design = { mode: 'custom', complexity: 'medium', hours: 3, revisions: 2, revisionHours: 0.5, tests: 1, testCost: 3.74, license: 'exclusive', urgency: 'normal' };

export function runCases() {
  const r = [];
  const it = calcItem(item, params);
  r.push(eq('material', it.material, 1.05));
  r.push(eq('energía', it.energy, 0.09));
  r.push(eq('desgaste', it.wear, 0.9));
  r.push(eq('riesgo', it.risk, 0.204));
  r.push(eq('mano de obra', it.labor, 1));
  r.push(eq('costo unitario', it.unit, 3.744));
  r.push(eq('total 20 uds', it.total, 74.88));
  r.push(eq('minutos cuentan', calcItem({ ...item, hours: 2, minutes: 30 }, params).hours, 2.5));
  r.push(eq('rollo 0 g no rompe', calcItem({ ...item, spoolGrams: 0 }, params).material, 0));

  const d = calcDesign(design, designCfg, 10);
  r.push(eq('diseño base', d.base, 39));
  r.push(eq('diseño revisiones', d.revisions, 10));
  r.push(eq('diseño subtotal', d.subtotal, 52.74));
  r.push(eq('diseño exclusivo', d.total, 92.295));
  r.push(eq('diseño catálogo', calcDesign({ ...design, license: 'catalog' }, designCfg, 10).total, 42.192));
  r.push(eq('diseño urgente', calcDesign({ ...design, license: 'standard', urgency: 'urgent' }, designCfg, 10).total, 79.11));
  r.push(eq('mínimo de diseño', calcDesign({ ...design, hours: 0, revisions: 0, tests: 0 }, { ...designCfg, minimum: 15 }, 10).total, 15));
  r.push(eq('plantilla = 0', calcDesign({ ...design, mode: 'template' }, designCfg, 10).total, 0));
  r.push(eq('prueba automática', calcDesign({ ...design, testCost: null }, designCfg, 10, 5).tests, 5));

  r.push(eq('margen 30 %', applyMargin(70, 30, 'margin'), 100));
  r.push(eq('recargo 30 %', applyMargin(70, 30, 'markup'), 91));
  r.push(eq('redondeo 0,5', roundUp(10.01, 0.5), 10.5));
  r.push(eq('redondeo exacto', roundUp(10.5, 0.5), 10.5));
  r.push(eq('escalón volumen', volumePct([{ minQty: 10, pct: 5 }, { minQty: 50, pct: 10 }], 60), 10));
  r.push(eq('sin escalón', volumePct([{ minQty: 10, pct: 5 }], 3), 0));
  r.push(eq('tarifa horaria', hourlyRate(800, 80), 10));
  r.push(eq('costo hora máquina', machineHourly(600, 100, 3, 1000), 0.3));

  const q = calcQuote({ items: [item], design: { mode: 'none' }, oneTime: { prepMinutes: 0, otherCost: 0 }, extras: { shipping: 0 }, params }, designCfg);
  r.push(eq('precio lote', q.total, 106.97));
  r.push(eq('precio unitario', q.unitPrice, 5.349));
  r.push(eq('ganancia', q.profit, 32.09));

  const q2 = calcQuote({ items: [item], design, oneTime: { prepMinutes: 30, otherCost: 0 }, extras: { shipping: 5 }, params: { ...params, commissionPct: 4, applyTax: true, taxPct: 12, applyVolume: true, volumeTiers: [{ minQty: 10, pct: 5 }], rounding: 1 } }, designCfg);
  const variablePrice = 74.88 / 0.7;
  const setup = 3 / 0.7;
  const sub = variablePrice * 0.95 + setup + 92.295;
  const withC = (sub + 5) / 0.96;
  r.push(eq('lote completo con todo', q2.total, Math.ceil(withC * 1.12)));
  r.push(eq('comisión', q2.commission, withC - sub - 5));
  r.push({ name: 'no queda bajo costo', ok: q2.belowCost === false, got: q2.belowCost, want: false });

  const q3 = calcQuote({ items: [item], design: { mode: 'none' }, oneTime: {}, extras: {}, params: { ...params, extraDiscountPct: 50 } }, designCfg);
  r.push({ name: 'aviso bajo costo', ok: q3.belowCost === true, got: q3.belowCost, want: true });
  return r;
}

// SAMPAO 3D · Pantalla Cotizar
import { get, save, newProject, newItem, paramsFromSettings, upsertProject, uid, STATUSES } from '../store.js';
import { calcQuote } from '../calc.js';
import { field, select, toggle, segmented, bindInputs, toast, icon, $, $$, confirmBox, numStr } from '../ui.js';
import { money, number, pct, esc, hoursLabel } from '../format.js';
import { renderWizard, renderDesignResult } from '../design-wizard.js';

let saveTimer = null;
const persist = () => { clearTimeout(saveTimer); saveTimer = setTimeout(save, 400); };

function draft() {
  const st = get();
  if (!st.draft) { st.draft = newProject(); save(); }
  if (!st.draft.designCfg) st.draft.designCfg = structuredClone(st.settings.design);
  return st.draft;
}

export function startNew() {
  const st = get();
  st.draft = newProject();
  st.draft.designCfg = structuredClone(st.settings.design);
  save();
}

export function editProject(p, asCopy = false) {
  const st = get();
  const copy = structuredClone(p);
  if (asCopy) {
    copy.id = null;
    copy.name = p.name ? `${p.name} (copia)` : '';
    copy.status = 'quoted';
    copy.payments = [];
    copy.date = new Date().toISOString().slice(0, 10);
    copy.deliveryDate = '';
    copy.items.forEach((it) => { it.id = uid(); });
  }
  st.draft = copy;
  save();
}

function itemCard(it, i, st) {
  const mats = [...st.materials.map((m) => ({ value: m.id, label: m.name })), { value: '', label: 'Otro (manual)' }];
  const prns = [...st.printers.map((p) => ({ value: p.id, label: p.name })), { value: '', label: 'Otra (manual)' }];
  const b = (k) => `items.${i}.${k}`;
  return `<div class="item" data-index="${i}">
    <div class="item-head">
      <span class="badge">Pieza ${i + 1}</span>
      <button type="button" class="icon-btn danger" data-action="remove-item" data-index="${i}" aria-label="Quitar pieza">${icon('trash')}</button>
    </div>
    ${field({ label: 'Nombre de la pieza', bind: b('name'), value: it.name, kind: 'text', placeholder: 'Ej. Llavero logo' })}
    <div class="grid2">
      ${select({ label: 'Material', bind: b('materialId'), value: it.materialId, options: mats, action: 'pick-material' })}
      ${field({ label: 'Cantidad', bind: b('qty'), value: it.qty, kind: 'int', suffix: 'uds' })}
    </div>
    <div class="grid3">
      ${field({ label: 'Gramos', bind: b('grams'), value: it.grams, suffix: 'g', hint: 'Por pieza, con soportes' })}
      ${field({ label: 'Horas', bind: b('hours'), value: it.hours, kind: 'int', suffix: 'h' })}
      ${field({ label: 'Minutos', bind: b('minutes'), value: it.minutes, kind: 'int', suffix: 'min' })}
    </div>
    <details class="more">
      <summary>Rollo, impresora y mano de obra</summary>
      <div class="grid2">
        ${field({ label: 'Precio del rollo', bind: b('spoolPrice'), value: it.spoolPrice })}
        ${field({ label: 'Peso del rollo', bind: b('spoolGrams'), value: it.spoolGrams, suffix: 'g' })}
      </div>
      ${select({ label: 'Impresora', bind: b('printerId'), value: it.printerId, options: prns, action: 'pick-printer' })}
      <div class="grid2">
        ${field({ label: 'Consumo', bind: b('watts'), value: it.watts, suffix: 'W' })}
        ${field({ label: 'Desgaste por hora', bind: b('hourlyWear'), value: it.hourlyWear, suffix: '/h' })}
        ${field({ label: 'Post-proceso', bind: b('laborMinutes'), value: it.laborMinutes, suffix: 'min', hint: 'Soportes, lijado y empaque, por pieza' })}
        ${field({ label: 'Insumos', bind: b('suppliesCost'), value: it.suppliesCost, hint: 'Pegamento, laca, bolsa; por pieza' })}
      </div>
    </details>
    <div class="item-sub" id="item-sub-${i}"></div>
  </div>`;
}

function paramsSection(d, s) {
  const p = d.params;
  const tiers = (p.volumeTiers || []).map((t) => `${numStr(t.minQty)}+ uds: −${numStr(t.pct)} %`).join(' · ') || 'Sin escalones (configúralos en Ajustes)';
  return `
    <div class="grid2">
      ${field({ label: p.pricingMode === 'markup' ? 'Recargo sobre costo' : 'Margen de ganancia', bind: 'params.marginPct', value: p.marginPct, suffix: '%' })}
      ${select({ label: 'Cómo se aplica', bind: 'params.pricingMode', value: p.pricingMode, action: 'rerender', options: [{ value: 'margin', label: 'Margen sobre precio' }, { value: 'markup', label: 'Recargo sobre costo' }] })}
      ${field({ label: 'Riesgo de fallo', bind: 'params.failPct', value: p.failPct, suffix: '%', hint: 'Sobre material, luz y máquina' })}
      ${field({ label: 'Desperdicio', bind: 'params.wastePct', value: p.wastePct, suffix: '%', hint: 'Purga, brim, pruebas' })}
      ${field({ label: 'Precio del kWh', bind: 'params.kwhPrice', value: p.kwhPrice })}
      ${field({ label: 'Tarifa operativa', bind: 'params.laborRate', value: p.laborRate, suffix: '/h', hint: 'Post-proceso y preparación' })}
      ${field({ label: 'Comisión de pago', bind: 'params.commissionPct', value: p.commissionPct, suffix: '%', hint: 'Tarjeta o plataforma' })}
      ${field({ label: 'Descuento adicional', bind: 'params.extraDiscountPct', value: p.extraDiscountPct, suffix: '%' })}
    </div>
    ${toggle({ label: 'Descuento por volumen', bind: 'params.applyVolume', value: p.applyVolume, hint: tiers })}
    ${toggle({ label: `Cobrar ${s.taxName || 'impuesto'}`, bind: 'params.applyTax', value: p.applyTax, action: 'rerender' })}
    ${p.applyTax ? field({ label: `${s.taxName || 'Impuesto'}`, bind: 'params.taxPct', value: p.taxPct, suffix: '%' }) : ''}
    ${select({ label: 'Redondear el total hacia arriba', bind: 'params.rounding', value: p.rounding, kind: 'num', options: [0, 0.1, 0.5, 1, 5, 10, 50, 100, 500, 1000].map((v) => ({ value: v, label: v ? `A múltiplos de ${numStr(v)}` : 'Sin redondeo' })) })}
    <button type="button" class="btn ghost small" data-action="reset-params">Usar los valores de mis Ajustes</button>`;
}

export function renderQuote(root) {
  const st = get();
  const s = st.settings;
  const d = draft();
  root.innerHTML = `
  <header class="top"><h1>${d.id ? 'Editar cotización' : 'Cotizar'}</h1>
    <button type="button" class="btn ghost small" data-action="new-quote">${icon('plus')} Nueva</button></header>

  <section class="card">
    <h2>Proyecto</h2>
    ${field({ label: 'Nombre del trabajo', bind: 'name', value: d.name, kind: 'text', placeholder: 'Ej. 50 llaveros evento' })}
    ${field({ label: 'Cliente', bind: 'client', value: d.client, kind: 'text', placeholder: 'Nombre o empresa' })}
    <div class="grid2">
      ${field({ label: 'Fecha', bind: 'date', value: d.date, kind: 'date' })}
      ${field({ label: 'Entrega', bind: 'deliveryDate', value: d.deliveryDate, kind: 'date' })}
    </div>
  </section>

  <section class="card">
    <h2>Piezas</h2>
    <p class="muted small">Agrega una pieza por cada modelo distinto. Si son iguales, usa la cantidad.</p>
    <div id="items">${d.items.map((it, i) => itemCard(it, i, st)).join('')}</div>
    <button type="button" class="btn ghost block" data-action="add-item">${icon('plus')} Agregar otra pieza</button>
  </section>

  <section class="card">
    <h2>Diseño</h2>
    ${renderWizard(d.design, d.designCfg, d.params.designRate)}
  </section>

  <section class="card">
    <h2>Costos únicos y envío</h2>
    <p class="muted small">Se cobran una sola vez, sin importar la cantidad de piezas.</p>
    <div class="grid2">
      ${field({ label: 'Preparación', bind: 'oneTime.prepMinutes', value: d.oneTime.prepMinutes, suffix: 'min', hint: 'Laminado y orientación del archivo' })}
      ${field({ label: 'Otros costos únicos', bind: 'oneTime.otherCost', value: d.oneTime.otherCost, hint: 'Ej. compra de un inserto' })}
      ${field({ label: 'Envío', bind: 'extras.shipping', value: d.extras.shipping, hint: 'Se suma al total' })}
    </div>
  </section>

  <details class="card" id="params-card">
    <summary><h2>Margen, riesgo y ajustes</h2><span class="muted small" id="params-sum"></span></summary>
    ${paramsSection(d, s)}
  </details>

  <section class="card">
    <h2>Resultado</h2>
    <div id="result"></div>
    ${select({ label: 'Estado', bind: 'status', value: d.status, options: STATUSES.map((x) => ({ value: x.id, label: x.label })) })}
    ${field({ label: 'Notas', bind: 'notes', value: d.notes, kind: 'area', placeholder: 'Colores, acabados, dirección de entrega…' })}
  </section>

  <div class="sticky-bar">
    <div><span class="muted small" id="sticky-label">Total</span><strong id="sticky-total"></strong><span class="small muted" id="sticky-unit"></span></div>
    <button type="button" class="btn primary" data-action="save-quote">Guardar</button>
  </div>`;

  bindInputs(root, d, (path, v, el, type) => {
    if (type === 'change' && el.dataset.action) return; // lo maneja onAction
    recalc(root);
    persist();
  });
  root.addEventListener('change', (e) => {
    const a = e.target.dataset.action;
    if (!a) return;
    if (a === 'pick-material') {
      const i = Number(e.target.closest('.item').dataset.index);
      const m = st.materials.find((x) => x.id === e.target.value);
      if (m) { d.items[i].spoolPrice = m.spoolPrice; d.items[i].spoolGrams = m.spoolGrams; }
    } else if (a === 'pick-printer') {
      const i = Number(e.target.closest('.item').dataset.index);
      const p = st.printers.find((x) => x.id === e.target.value);
      if (p) { d.items[i].watts = p.watts; d.items[i].hourlyWear = p.hourlyWear; }
    }
    save();
    rerender(root);
  });
  root.addEventListener('click', (e) => onClick(e, root));
  recalc(root);
}

function rerender(root) {
  const y = window.scrollY;
  const open = $('#params-card', root) && $('#params-card', root).open;
  const openItems = $$('.item details.more', root).map((x) => x.open);
  const fresh = root.cloneNode(false);
  root.replaceWith(fresh);
  renderQuote(fresh);
  if (open) $('#params-card', fresh).open = true;
  $$('.item details.more', fresh).forEach((x, i) => { if (openItems[i]) x.open = true; });
  window.scrollTo(0, y);
}

function onClick(e, root) {
  const btn = e.target.closest('[data-action]');
  if (!btn || btn.tagName === 'SELECT' || btn.type === 'checkbox') return;
  const st = get();
  const d = st.draft;
  const a = btn.dataset.action;
  switch (a) {
    case 'add-item': d.items.push(newItem(st.settings, st.materials, st.printers)); break;
    case 'remove-item': {
      if (d.items.length === 1) { toast('La cotización necesita al menos una pieza'); return; }
      d.items.splice(Number(btn.dataset.index), 1);
      break;
    }
    case 'design-mode': d.design.mode = btn.dataset.value; break;
    case 'design-complexity': {
      d.design.complexity = btn.dataset.value;
      const c = d.designCfg.complexity[btn.dataset.value];
      if (c) d.design.hours = (Number(c.hoursMin) + Number(c.hoursMax)) / 2;
      break;
    }
    case 'design-license': d.design.license = btn.dataset.value; break;
    case 'design-urgency': d.design.urgency = btn.dataset.value; break;
    case 'reset-params':
      d.params = paramsFromSettings(st.settings);
      d.designCfg = structuredClone(st.settings.design);
      toast('Valores actualizados con tus Ajustes');
      break;
    case 'new-quote':
      if (!confirmBox('¿Empezar una cotización nueva? Lo que no guardaste se perderá.')) return;
      st.draft = null;
      break;
    case 'save-quote': return saveQuote();
    case 'rerender': break;
    default: return;
  }
  save();
  rerender(root);
}

function saveQuote() {
  const st = get();
  const d = st.draft;
  if (!d.name && !d.client) { toast('Escribe al menos el nombre del trabajo o del cliente', 'warn'); $('[data-bind="name"]').focus(); return; }
  const q = calcQuote(d, d.designCfg);
  d.result = snapshot(q);
  const p = upsertProject(structuredClone(d));
  st.draft = null;
  save();
  toast('Cotización guardada');
  location.hash = `#/proyecto/${p.id}`;
}

export function snapshot(q) {
  return {
    total: q.total, unitPrice: q.unitPrice, baseCost: q.baseCost, variableCost: q.variableCost,
    profit: q.profit, qty: q.qty, grams: q.grams, machineHours: q.machineHours, design: q.design.total,
    tax: q.tax, commission: q.commission, shipping: q.shipping,
  };
}

function sumBy(items, key) { return items.reduce((a, b) => a + b[key] * b.qty, 0); }

export function breakdownHTML(q, d) {
  const it = q.items;
  const row = (l, v, cls = '') => `<tr class="${cls}"><td>${l}</td><td>${v}</td></tr>`;
  const mode = d.params.pricingMode === 'markup' ? 'Recargo' : 'Margen';
  return `
  ${q.belowCost ? `<div class="alert danger">${icon('alert')} El precio queda por debajo del costo. Revisa descuentos o margen.</div>` : ''}
  <div class="hero">
    <div><span class="muted small">Precio total</span><strong>${money(q.total)}</strong></div>
    <div><span class="muted small">Por unidad (${q.qty})</span><strong>${money(q.unitPrice)}</strong></div>
    <div><span class="muted small">Ganancia</span><strong class="${q.profit < 0 ? 'neg' : 'pos'}">${money(q.profit)}</strong></div>
  </div>
  <p class="muted small">${number(q.grams, 0)} g de material · ${hoursLabel(q.machineHours)} de máquina · costo por unidad ${money(q.unitCost)} · margen real ${pct(q.effectiveMargin)}</p>
  <table class="kv">
    <tr class="head"><td colspan="2">Producción (${q.qty} uds)</td></tr>
    ${row('Material', money(sumBy(it, 'material')))}
    ${row('Energía', money(sumBy(it, 'energy')))}
    ${row('Desgaste de máquina', money(sumBy(it, 'wear')))}
    ${row(`Riesgo de fallo (${pct(d.params.failPct, 0)})`, money(sumBy(it, 'risk')))}
    ${row('Mano de obra por pieza', money(sumBy(it, 'labor')))}
    ${row('Insumos', money(sumBy(it, 'supplies')))}
    ${row('Costo variable del lote', money(q.variableCost), 'sub')}
    <tr class="head"><td colspan="2">Costos únicos</td></tr>
    ${row('Diseño', money(q.design.total))}
    ${row('Preparación del archivo', money(q.prep))}
    ${q.otherOneTime ? row('Otros', money(q.otherOneTime)) : ''}
    ${row('Costo base total', money(q.baseCost), 'sub')}
    <tr class="head"><td colspan="2">Precio</td></tr>
    ${row(`Producción con ${mode.toLowerCase()} (${pct(d.params.marginPct, 0)})`, money(q.variablePrice + q.setupPrice))}
    ${q.volumeDiscount ? row(`Descuento por volumen (−${pct(q.volumePct, 0)})`, '−' + money(q.volumeDiscount)) : ''}
    ${row('Diseño', money(q.design.total))}
    ${q.extraDiscount ? row(`Descuento adicional (−${pct(d.params.extraDiscountPct, 0)})`, '−' + money(q.extraDiscount)) : ''}
    ${q.shipping ? row('Envío', money(q.shipping)) : ''}
    ${q.commission ? row(`Comisión de pago (${pct(d.params.commissionPct, 1)})`, money(q.commission)) : ''}
    ${q.tax ? row(`${esc(get().settings.taxName || 'Impuesto')} (${pct(d.params.taxPct, 0)})`, money(q.tax)) : ''}
    ${Math.abs(q.roundingAdj) > 0.004 ? row('Redondeo', money(q.roundingAdj)) : ''}
    ${row('Total al cliente', money(q.total), 'total')}
  </table>
  ${it.length > 1 ? `<table class="kv"><tr class="head"><td colspan="2">Por pieza (costo unitario × cantidad)</td></tr>${it.map((x, i) => row(`${esc(x.name || `Pieza ${i + 1}`)}: ${money(x.unit)} × ${x.qty}`, money(x.total))).join('')}</table>` : ''}`;
}

function recalc(root) {
  const d = get().draft;
  if (!d) return;
  const q = calcQuote(d, d.designCfg);
  const res = $('#result', root);
  if (res) res.innerHTML = breakdownHTML(q, d);
  q.items.forEach((x, i) => {
    const el = $(`#item-sub-${i}`, root);
    if (el) el.innerHTML = `<span>Costo por unidad <b>${money(x.unit)}</b></span><span>${x.qty} × = <b>${money(x.total)}</b></span>`;
  });
  const dr = $('#design-result', root);
  if (dr) dr.innerHTML = renderDesignResult(q.design);
  $('#sticky-total', root).textContent = money(q.total);
  $('#sticky-unit', root).textContent = q.qty > 1 ? ` · ${money(q.unitPrice)} c/u` : '';
  const ps = $('#params-sum', root);
  if (ps) ps.textContent = `${d.params.pricingMode === 'markup' ? 'Recargo' : 'Margen'} ${numStr(d.params.marginPct)} % · riesgo ${numStr(d.params.failPct)} %`;
}

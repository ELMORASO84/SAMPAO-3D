// SAMPAO 3D · Asistente de primera configuración.
// Pregunta, paso a paso, los datos que la app necesita para calcular precios reales.
import { get, save, uid } from '../store.js';
import { machineHourly, hourlyRate } from '../calc.js';
import { field, bindInputs, numStr, toast, $, icon } from '../ui.js';
import { money, number, setCurrency, esc } from '../format.js';
import { installBlockHTML, promptInstall, onInstallChange } from '../install.js';
import { startNew } from './quote.js';

let step = 0;
let w = null;

function initValues() {
  const st = get();
  const s = st.settings;
  const m = st.materials[0] || {};
  const p = st.printers[0] || {};
  return {
    symbol: s.currency.symbol, decimalSep: s.currency.decimalSep,
    matName: m.name || 'PLA', spoolPrice: m.spoolPrice ?? 0, spoolGrams: m.spoolGrams ?? 1000,
    printerName: p.name || 'Mi impresora', watts: p.watts ?? 0, hourlyWear: p.hourlyWear ?? 0,
    printerPrice: 0, yearlyParts: 0, lifeYears: 3, hoursPerYear: 1000,
    kwhPrice: s.kwhPrice, billTotal: 0, billKwh: 0,
    laborRate: s.laborRate, designRate: s.designRate,
    monthlyIncome: s.rateHelper.monthlyIncome, billableHours: s.rateHelper.billableHours,
    marginPct: s.marginPct, failPct: s.failPct,
  };
}

const quick = (target, values, suffix = '') => `<div class="quick">${values.map((v) => `<button type="button" class="pill" data-action="quick" data-target="${target}" data-value="${v}">${numStr(v)}${suffix}</button>`).join('')}</div>`;

const STEPS = [
  {
    title: 'Hola, configuremos tus precios',
    body: () => `<p>Te haré unas preguntas rápidas sobre <b>lo que te cuesta imprimir</b>: el filamento, la luz, tu impresora y tu tiempo. Con eso la app calcula cuánto cobrar.</p>
      <p class="muted">Toma 2 minutos. Todo se puede cambiar después en Ajustes.</p>
      <h3>¿Qué moneda usas?</h3>
      <div class="grid2">
        ${field({ label: 'Símbolo', bind: 'symbol', value: w.symbol, kind: 'text', hint: 'Ej. $, S/, Q, €' })}
        <label class="field"><span class="lbl">Decimales con</span><select data-bind="decimalSep" data-kind="text"><option value="," ${w.decimalSep === ',' ? 'selected' : ''}>Coma (10,50)</option><option value="." ${w.decimalSep === '.' ? 'selected' : ''}>Punto (10.50)</option></select></label>
      </div>`,
    apply: (st) => {
      st.settings.currency.symbol = w.symbol || '$';
      st.settings.currency.decimalSep = w.decimalSep;
      st.settings.currency.thousandSep = w.decimalSep === ',' ? '.' : ',';
      setCurrency(st.settings.currency);
    },
  },
  {
    title: '¿Cuánto te cuesta el filamento?',
    body: () => `<p>Piensa en el rollo que más usas.</p>
      ${field({ label: 'Nombre del filamento', bind: 'matName', value: w.matName, kind: 'text', placeholder: 'Ej. PLA negro Marca X' })}
      ${field({ label: '¿Cuánto pagaste por el rollo?', bind: 'spoolPrice', value: w.spoolPrice, prefix: w.symbol })}
      ${field({ label: '¿Cuántos gramos trae el rollo?', bind: 'spoolGrams', value: w.spoolGrams, suffix: 'g', hint: 'Lo dice la etiqueta. 1 kg = 1000 g' })}
      ${quick('spoolGrams', [250, 500, 750, 1000], ' g')}
      <p class="calc-line" id="per-gram"></p>
      <p class="small muted">Puedes agregar más filamentos después en Ajustes → Materiales.</p>`,
    live: () => { const el = $('#per-gram'); if (el) el.innerHTML = w.spoolGrams > 0 && w.spoolPrice > 0 ? `Cada gramo te cuesta <b>${esc(w.symbol)}${number(w.spoolPrice / w.spoolGrams, 3)}</b> (${money((w.spoolPrice / w.spoolGrams) * 1000)} por kilo)` : ''; },
    valid: () => (w.spoolPrice > 0 && w.spoolGrams > 0) || 'Escribe el precio y los gramos del rollo.',
    apply: (st) => {
      const m = st.materials[0] || (st.materials[0] = { id: uid(), type: '' });
      m.name = w.matName || 'Filamento';
      m.spoolPrice = w.spoolPrice;
      m.spoolGrams = w.spoolGrams;
      if (!m.type) m.type = (w.matName.match(/PLA|PETG|ABS|TPU|ASA|NYLON/i) || [''])[0].toUpperCase();
    },
  },
  {
    title: '¿Cuánto cuesta la luz?',
    body: () => `<p>Busca tu último recibo de luz. Ahí aparece el <b>total a pagar</b> y los <b>kWh consumidos</b> en el mes.</p>
      <div class="grid2">
        ${field({ label: 'Total del recibo', bind: 'billTotal', value: w.billTotal || '', prefix: w.symbol })}
        ${field({ label: 'kWh consumidos', bind: 'billKwh', value: w.billKwh || '', suffix: 'kWh' })}
      </div>
      <p class="calc-line" id="kwh-calc"></p>
      ${field({ label: 'Precio de 1 kWh', bind: 'kwhPrice', value: w.kwhPrice, prefix: w.symbol, hint: 'Se llena solo con el recibo, o escríbelo si ya lo sabes' })}`,
    live: (path) => {
      if ((path === 'billTotal' || path === 'billKwh') && w.billTotal > 0 && w.billKwh > 0) {
        w.kwhPrice = Math.round((w.billTotal / w.billKwh) * 10000) / 10000;
        const inp = $('[data-bind="kwhPrice"]');
        if (inp) inp.value = numStr(w.kwhPrice);
      }
      const el = $('#kwh-calc');
      if (el) el.innerHTML = w.billTotal > 0 && w.billKwh > 0 ? `${money(w.billTotal)} ÷ ${numStr(w.billKwh)} kWh = <b>${money(w.kwhPrice)}</b> por kWh` : '';
    },
    valid: () => w.kwhPrice > 0 || 'Escribe el precio del kWh (o los datos del recibo).',
    apply: (st) => { st.settings.kwhPrice = w.kwhPrice; },
  },
  {
    title: 'Tu impresora',
    body: () => `${field({ label: 'Nombre', bind: 'printerName', value: w.printerName, kind: 'text', placeholder: 'Ej. Ender 3, Bambu A1' })}
      ${field({ label: '¿Cuántos watts gasta mientras imprime?', bind: 'watts', value: w.watts || '', suffix: 'W', hint: 'Mira la etiqueta de la fuente o el manual. Muchas impresoras de escritorio gastan en promedio entre 100 y 250 W.' })}
      ${quick('watts', [100, 150, 200, 250], ' W')}
      <h3>Desgaste de la impresora</h3>
      <p class="small muted">Cada hora de uso gasta un poco la máquina (boquillas, correas, la impresora misma). Lo calculamos así:</p>
      <div class="grid2">
        ${field({ label: 'Precio de la impresora', bind: 'printerPrice', value: w.printerPrice || '', prefix: w.symbol })}
        ${field({ label: 'Repuestos al año', bind: 'yearlyParts', value: w.yearlyParts || '', prefix: w.symbol, hint: 'Boquillas, correas, cama' })}
        ${field({ label: 'Años que la usarás', bind: 'lifeYears', value: w.lifeYears })}
        ${field({ label: 'Horas que imprime al año', bind: 'hoursPerYear', value: w.hoursPerYear, suffix: 'h', hint: '1000 h ≈ 3 h al día' })}
      </div>
      <p class="calc-line" id="wear-calc"></p>
      ${field({ label: 'Desgaste por hora', bind: 'hourlyWear', value: w.hourlyWear, prefix: w.symbol, suffix: '/h', hint: 'Se llena solo, o escríbelo si ya lo sabes' })}`,
    live: (path) => {
      if (['printerPrice', 'yearlyParts', 'lifeYears', 'hoursPerYear'].includes(path) && w.printerPrice > 0) {
        w.hourlyWear = Math.round(machineHourly(w.printerPrice, w.yearlyParts, w.lifeYears, w.hoursPerYear) * 1000) / 1000;
        const inp = $('[data-bind="hourlyWear"]');
        if (inp) inp.value = numStr(w.hourlyWear);
      }
      const el = $('#wear-calc');
      if (el) el.innerHTML = w.printerPrice > 0 ? `Desgaste: <b>${money(w.hourlyWear)}</b> por hora de impresión` : '';
    },
    valid: () => w.watts > 0 || 'Escribe cuántos watts gasta tu impresora (si no sabes, usa 150).',
    apply: (st) => {
      const p = st.printers[0] || (st.printers[0] = { id: uid() });
      p.name = w.printerName || 'Mi impresora';
      p.watts = w.watts;
      p.hourlyWear = w.hourlyWear;
    },
  },
  {
    title: '¿Cuánto vale tu tiempo?',
    body: () => `<p>Tu trabajo también se cobra: quitar soportes, lijar, empacar y diseñar.</p>
      <div class="helper"><h3>Si no sabes tu tarifa</h3>
        <div class="grid2">
          ${field({ label: '¿Cuánto quieres ganar al mes?', bind: 'monthlyIncome', value: w.monthlyIncome, prefix: w.symbol })}
          ${field({ label: '¿Cuántas horas trabajas al mes?', bind: 'billableHours', value: w.billableHours, suffix: 'h' })}
        </div>
        <p class="calc-line" id="rate-calc"></p>
        <button type="button" class="btn ghost small" data-action="use-rate">Usar esta tarifa</button>
      </div>
      <div class="grid2">
        ${field({ label: 'Tarifa por hora de trabajo', bind: 'laborRate', value: w.laborRate, prefix: w.symbol, suffix: '/h', hint: 'Post-proceso y empaque' })}
        ${field({ label: 'Tarifa por hora de diseño', bind: 'designRate', value: w.designRate, prefix: w.symbol, suffix: '/h', hint: 'Modelado 3D' })}
      </div>`,
    live: () => { const el = $('#rate-calc'); if (el) el.innerHTML = `${money(w.monthlyIncome)} ÷ ${numStr(w.billableHours)} h = <b>${money(hourlyRate(w.monthlyIncome, w.billableHours))}</b> por hora`; },
    valid: () => (w.laborRate >= 0 && w.designRate >= 0) || 'Revisa las tarifas.',
    apply: (st) => {
      st.settings.laborRate = w.laborRate;
      st.settings.designRate = w.designRate;
      st.settings.rateHelper = { monthlyIncome: w.monthlyIncome, billableHours: w.billableHours };
    },
  },
  {
    title: '¿Cuánto quieres ganar?',
    body: () => `${field({ label: 'Margen de ganancia', bind: 'marginPct', value: w.marginPct, suffix: '%' })}
      ${quick('marginPct', [20, 30, 40, 50], ' %')}
      <p class="small muted">Con 30 %, de cada ${money(100)} que cobras, ${money(30)} son ganancia después de pagar todos los costos.</p>
      ${field({ label: 'Riesgo de fallo', bind: 'failPct', value: w.failPct, suffix: '%' })}
      ${quick('failPct', [5, 10, 15, 20], ' %')}
      <p class="small muted">Cubre impresiones que salen mal. Si 1 de cada 10 falla, usa 10 %.</p>`,
    valid: () => (w.marginPct >= 0 && w.marginPct < 95) || 'El margen debe estar entre 0 y 94 %.',
    apply: (st) => { st.settings.marginPct = w.marginPct; st.settings.failPct = w.failPct; },
  },
  {
    title: '¡Listo! Instala la app',
    body: () => `<p>Tus precios quedaron guardados. Ahora cada cotización usará tus costos reales.</p>
      <div class="summary">
        <div><span>Filamento</span><b>${money(w.spoolPrice)} / ${numStr(w.spoolGrams)} g</b></div>
        <div><span>Luz</span><b>${money(w.kwhPrice)} / kWh</b></div>
        <div><span>Impresora</span><b>${numStr(w.watts)} W · ${money(w.hourlyWear)}/h</b></div>
        <div><span>Tu tiempo</span><b>${money(w.laborRate)}/h</b></div>
        <div><span>Ganancia</span><b>${numStr(w.marginPct)} %</b></div>
      </div>
      <h3>Tenla como app en tu celular</h3>
      <div id="install-block">${installBlockHTML()}</div>`,
    apply: () => {},
  },
];

export function renderSetup(root) {
  const st = get();
  if (!w) w = initValues();
  const total = STEPS.length;
  const S = STEPS[step];
  const last = step === total - 1;
  document.body.classList.add('wizard-mode');
  root.innerHTML = `
    <div class="setup">
      <div class="setup-top">
        <span class="small muted">Paso ${step + 1} de ${total}</span>
        ${!last ? `<button type="button" class="link-btn" data-action="skip">Saltar</button>` : ''}
      </div>
      <div class="progress"><span style="width:${((step + 1) / total) * 100}%"></span></div>
      <h1>${esc(S.title)}</h1>
      <div class="setup-body">${S.body()}</div>
    </div>
    <div class="setup-nav">
      ${step > 0 ? `<button type="button" class="btn ghost" data-action="back">${icon('back')} Atrás</button>` : '<span></span>'}
      <button type="button" class="btn primary" data-action="${last ? 'finish' : 'next'}">${last ? 'Empezar a cotizar' : 'Siguiente'}</button>
    </div>`;
  bindInputs(root, w, (path) => S.live && S.live(path));
  S.live && S.live('');
  const off = onInstallChange(() => { const b = $('#install-block', root); if (b) b.innerHTML = installBlockHTML(); });

  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    const a = b.dataset.action;
    if (a === 'quick') {
      const t = b.dataset.target;
      w[t] = Number(b.dataset.value);
      const inp = $(`[data-bind="${t}"]`, root);
      if (inp) inp.value = numStr(w[t]);
      S.live && S.live(t);
      return;
    }
    if (a === 'use-rate') {
      const r = Math.round(hourlyRate(w.monthlyIncome, w.billableHours) * 100) / 100;
      w.laborRate = r; w.designRate = r;
      $('[data-bind="laborRate"]', root).value = numStr(r);
      $('[data-bind="designRate"]', root).value = numStr(r);
      toast('Tarifa aplicada');
      return;
    }
    if (a === 'install-app') {
      const r = await promptInstall();
      if (r === 'accepted') toast('¡App instalada!');
      const blk = $('#install-block', root); if (blk) blk.innerHTML = installBlockHTML();
      return;
    }
    if (a === 'skip') {
      st.settings.setupDone = true;
      save();
      off();
      finish('#/inicio');
      return;
    }
    if (a === 'back') { step = Math.max(0, step - 1); }
    else if (a === 'next') {
      const ok = S.valid ? S.valid() : true;
      if (ok !== true) { toast(ok, 'warn'); return; }
      S.apply(st);
      save();
      step++;
    } else if (a === 'finish') {
      st.settings.setupDone = true;
      save();
      off();
      startNew();
      finish('#/cotizar');
      return;
    } else return;
    off();
    const f = root.cloneNode(false);
    root.replaceWith(f);
    renderSetup(f);
    window.scrollTo(0, 0);
  });
}

function finish(hash) {
  document.body.classList.remove('wizard-mode');
  step = 0;
  w = null;
  location.hash = hash;
}

export function restartSetup() {
  step = 0;
  w = null;
}

// SAMPAO 3D · Pantalla Ajustes
import { get, save, uid, resetAll } from '../store.js';
import { hourlyRate, machineHourly } from '../calc.js';
import { field, select, toggle, segmented, bindInputs, toast, icon, $, confirmBox, pickFile, numStr } from '../ui.js';
import { money, setCurrency, esc, dateLabel } from '../format.js';
import { exportJSON, exportProjectsCSV, exportExpensesCSV, importJSON, importExpensesCSV } from '../backup.js';
import { applyTheme, APP_VERSION } from '../app.js';
import { installBlockHTML, promptInstall } from '../install.js';
import { restartSetup } from './setup.js';

const helper = { printerPrice: 0, yearlyParts: 0, lifeYears: 3, hoursPerYear: 1000, printerIndex: 0 };
const openState = {};

function sec(id, title, body, sub = '') {
  return `<details class="card" id="${id}" ${openState[id] ? 'open' : ''}><summary><h2>${title}</h2>${sub ? `<span class="muted small">${sub}</span>` : ''}</summary>${body}</details>`;
}

export function renderSettings(root) {
  const st = get();
  const s = st.settings;
  const c = s.currency;
  const dz = s.design;
  const rate = hourlyRate(s.rateHelper.monthlyIncome, s.rateHelper.billableHours);
  const mh = machineHourly(helper.printerPrice, helper.yearlyParts, helper.lifeYears, helper.hoursPerYear);

  root.innerHTML = `
  <header class="top"><h1>Ajustes</h1></header>
  <p class="muted small pad">Estos son los valores por defecto de cada cotización nueva. Puedes cambiarlos también al cotizar.</p>
  <button type="button" class="btn ghost block setup-again" data-action="setup-again">Repetir la configuración guiada</button>

  ${sec('moneda', 'Moneda y formato', `
    <div class="grid2">
      ${field({ label: 'Símbolo', bind: 'settings.currency.symbol', value: c.symbol, kind: 'text' })}
      ${field({ label: 'Decimales', bind: 'settings.currency.decimals', value: c.decimals, kind: 'int' })}
      ${select({ label: 'Separador decimal', bind: 'settings.currency.decimalSep', value: c.decimalSep, action: 'sep', options: [{ value: ',', label: 'Coma (1.234,56)' }, { value: '.', label: 'Punto (1,234.56)' }] })}
      ${select({ label: 'Posición del símbolo', bind: 'settings.currency.symbolAfter', value: String(c.symbolAfter), action: 'symbol-pos', options: [{ value: 'false', label: 'Antes ($10)' }, { value: 'true', label: 'Después (10 €)' }] })}
    </div>
    <p class="muted small">Ejemplo: <span id="money-sample">${money(1234.5)}</span></p>`, money(1234.5))}

  ${sec('tarifas', 'Tarifas y energía', `
    <div class="grid2">
      ${field({ label: 'Precio del kWh', bind: 'settings.kwhPrice', value: s.kwhPrice, hint: 'Según tu factura de luz' })}
      ${field({ label: 'Tarifa operativa', bind: 'settings.laborRate', value: s.laborRate, suffix: '/h', hint: 'Post-proceso, empaque, preparación' })}
      ${field({ label: 'Tarifa de diseño', bind: 'settings.designRate', value: s.designRate, suffix: '/h', hint: 'Modelado 3D' })}
    </div>
    <div class="helper">
      <h3>¿No sabes tu tarifa por hora?</h3>
      <p class="muted small">Divide cuánto quieres ganar al mes entre las horas que realmente cobras.</p>
      <div class="grid2">
        ${field({ label: 'Ingreso al mes', bind: 'settings.rateHelper.monthlyIncome', value: s.rateHelper.monthlyIncome })}
        ${field({ label: 'Horas que cobras', bind: 'settings.rateHelper.billableHours', value: s.rateHelper.billableHours, suffix: 'h' })}
      </div>
      <p>Tarifa sugerida: <strong id="rate-out">${money(rate)}</strong> por hora</p>
      <div class="actions"><button type="button" class="btn ghost small" data-action="use-rate" data-target="designRate">Usar en diseño</button><button type="button" class="btn ghost small" data-action="use-rate" data-target="laborRate">Usar en operativa</button></div>
    </div>`)}

  ${sec('cotizacion', 'Margen, riesgo e impuestos', `
    <div class="grid2">
      ${field({ label: 'Margen de ganancia', bind: 'settings.marginPct', value: s.marginPct, suffix: '%' })}
      ${select({ label: 'Cómo se aplica', bind: 'settings.pricingMode', value: s.pricingMode, options: [{ value: 'margin', label: 'Margen sobre precio' }, { value: 'markup', label: 'Recargo sobre costo' }] })}
      ${field({ label: 'Riesgo de fallo', bind: 'settings.failPct', value: s.failPct, suffix: '%' })}
      ${field({ label: 'Desperdicio', bind: 'settings.wastePct', value: s.wastePct, suffix: '%' })}
      ${field({ label: 'Comisión de pago', bind: 'settings.commissionPct', value: s.commissionPct, suffix: '%' })}
      ${select({ label: 'Redondear total', bind: 'settings.rounding', value: s.rounding, kind: 'num', options: [0, 0.1, 0.5, 1, 5, 10, 50, 100, 500, 1000].map((v) => ({ value: v, label: v ? `A múltiplos de ${numStr(v)}` : 'Sin redondeo' })) })}
      ${field({ label: 'Nombre del impuesto', bind: 'settings.taxName', value: s.taxName, kind: 'text' })}
      ${field({ label: 'Impuesto', bind: 'settings.taxPct', value: s.taxPct, suffix: '%' })}
    </div>
    ${toggle({ label: 'Cobrar impuesto por defecto', bind: 'settings.applyTaxDefault', value: s.applyTaxDefault })}
    <p class="muted small">Margen sobre precio: con 30 %, de cada 100 cobrados 30 son ganancia. Recargo sobre costo: costo × 1,30.</p>
    <h3>Valores por defecto de cada pieza</h3>
    <div class="grid3">
      ${field({ label: 'Mano de obra', bind: 'settings.laborMinutesDefault', value: s.laborMinutesDefault, suffix: 'min' })}
      ${field({ label: 'Insumos', bind: 'settings.suppliesDefault', value: s.suppliesDefault })}
      ${field({ label: 'Preparación', bind: 'settings.prepMinutesDefault', value: s.prepMinutesDefault, suffix: 'min' })}
    </div>`)}

  ${sec('volumen', 'Descuentos por volumen', `
    ${toggle({ label: 'Aplicar por defecto', bind: 'settings.applyVolumeDefault', value: s.applyVolumeDefault })}
    <p class="muted small">Se aplican solo a la producción, nunca al diseño. Gana el escalón más alto que se alcance.</p>
    ${s.volumeTiers.map((t, i) => `<div class="row-fields">${field({ label: 'Desde', bind: `settings.volumeTiers.${i}.minQty`, value: t.minQty, kind: 'int', suffix: 'uds' })}${field({ label: 'Descuento', bind: `settings.volumeTiers.${i}.pct`, value: t.pct, suffix: '%' })}<button type="button" class="icon-btn danger" data-action="del-tier" data-index="${i}" aria-label="Quitar escalón">${icon('trash')}</button></div>`).join('')}
    <button type="button" class="btn ghost small" data-action="add-tier">${icon('plus')} Agregar escalón</button>`)}

  ${sec('materiales', 'Materiales', `
    ${st.materials.map((m, i) => `<div class="sub-card">
      <div class="row-fields">${field({ label: 'Nombre', bind: `materials.${i}.name`, value: m.name, kind: 'text', cls: 'grow' })}<button type="button" class="icon-btn danger" data-action="del-material" data-index="${i}" aria-label="Borrar material">${icon('trash')}</button></div>
      <div class="grid3">${field({ label: 'Tipo', bind: `materials.${i}.type`, value: m.type, kind: 'text', placeholder: 'PLA, PETG…' })}${field({ label: 'Precio rollo', bind: `materials.${i}.spoolPrice`, value: m.spoolPrice })}${field({ label: 'Peso rollo', bind: `materials.${i}.spoolGrams`, value: m.spoolGrams, suffix: 'g' })}</div>
      <p class="muted small">Precio por gramo: ${money(m.spoolGrams > 0 ? m.spoolPrice / m.spoolGrams : 0)}</p>
    </div>`).join('')}
    <button type="button" class="btn ghost small" data-action="add-material">${icon('plus')} Agregar material</button>`, `${st.materials.length}`)}

  ${sec('impresoras', 'Impresoras', `
    ${st.printers.map((p, i) => `<div class="sub-card">
      <div class="row-fields">${field({ label: 'Nombre', bind: `printers.${i}.name`, value: p.name, kind: 'text', cls: 'grow' })}<button type="button" class="icon-btn danger" data-action="del-printer" data-index="${i}" aria-label="Borrar impresora">${icon('trash')}</button></div>
      <div class="grid2">${field({ label: 'Consumo', bind: `printers.${i}.watts`, value: p.watts, suffix: 'W' })}${field({ label: 'Desgaste por hora', bind: `printers.${i}.hourlyWear`, value: p.hourlyWear, suffix: '/h' })}</div>
    </div>`).join('')}
    <button type="button" class="btn ghost small" data-action="add-printer">${icon('plus')} Agregar impresora</button>
    <div class="helper" id="mh-helper" data-own-bind>
      <h3>Calcular el desgaste por hora</h3>
      <p class="muted small">(precio de la impresora + repuestos al año × años) ÷ horas de vida útil.</p>
      <div class="grid2">
        ${field({ label: 'Precio impresora', bind: 'printerPrice', value: helper.printerPrice })}
        ${field({ label: 'Repuestos al año', bind: 'yearlyParts', value: helper.yearlyParts, hint: 'Boquillas, correas, lubricante, cama' })}
        ${field({ label: 'Años de vida útil', bind: 'lifeYears', value: helper.lifeYears })}
        ${field({ label: 'Horas de uso/año', bind: 'hoursPerYear', value: helper.hoursPerYear, suffix: 'h' })}
      </div>
      <p>Desgaste: <strong id="mh-out">${money(mh)}</strong> por hora</p>
      ${st.printers.length ? `<div class="actions">${select({ label: 'Aplicar a', bind: 'printerIndex', value: helper.printerIndex, kind: 'int', options: st.printers.map((p, i) => ({ value: i, label: p.name || `Impresora ${i + 1}` })) })}<button type="button" class="btn ghost small" data-action="use-mh">Aplicar</button></div>` : ''}
    </div>`, `${st.printers.length}`)}

  ${sec('diseno', 'Asistente de diseño', `
    <p class="muted small">Diseño = máx(mínimo, [horas × tarifa × complejidad + revisiones × horas × tarifa + pruebas × costo] × licencia × urgencia)</p>
    ${Object.keys(dz.complexity).map((k) => `<h3>${esc(dz.complexity[k].label)}</h3><div class="grid3">
      ${field({ label: 'Factor', bind: `settings.design.complexity.${k}.factor`, value: dz.complexity[k].factor, prefix: '×' })}
      ${field({ label: 'Horas mín.', bind: `settings.design.complexity.${k}.hoursMin`, value: dz.complexity[k].hoursMin, suffix: 'h' })}
      ${field({ label: 'Horas máx.', bind: `settings.design.complexity.${k}.hoursMax`, value: dz.complexity[k].hoursMax, suffix: 'h' })}</div>`).join('')}
    <h3>Licencia</h3><div class="grid3">
      ${field({ label: 'Catálogo', bind: 'settings.design.license.catalog', value: dz.license.catalog, prefix: '×' })}
      ${field({ label: 'Estándar', bind: 'settings.design.license.standard', value: dz.license.standard, prefix: '×' })}
      ${field({ label: 'Exclusivo', bind: 'settings.design.license.exclusive', value: dz.license.exclusive, prefix: '×' })}</div>
    <h3>Urgencia</h3><div class="grid3">
      ${field({ label: 'Normal', bind: 'settings.design.urgency.normal', value: dz.urgency.normal, prefix: '×' })}
      ${field({ label: 'Rápido', bind: 'settings.design.urgency.fast', value: dz.urgency.fast, prefix: '×' })}
      ${field({ label: 'Urgente', bind: 'settings.design.urgency.urgent', value: dz.urgency.urgent, prefix: '×' })}</div>
    <h3>Revisiones y mínimo</h3><div class="grid3">
      ${field({ label: 'Revisiones', bind: 'settings.design.revisionsIncluded', value: dz.revisionsIncluded, kind: 'int' })}
      ${field({ label: 'Horas c/u', bind: 'settings.design.revisionHours', value: dz.revisionHours, suffix: 'h' })}
      ${field({ label: 'Precio mínimo', bind: 'settings.design.minimum', value: dz.minimum })}</div>`)}

  ${sec('categorias', 'Categorías de gastos', `
    ${field({ label: 'Una categoría por línea', bind: '_cats', value: s.expenseCategories.join('\n'), kind: 'area' })}`)}

  ${sec('apariencia', 'Apariencia', segmented('theme', s.theme, [{ value: 'auto', label: 'Automático' }, { value: 'light', label: 'Claro' }, { value: 'dark', label: 'Oscuro' }]))}

  ${sec('instalar', 'Instalar la app', `<div id="install-block">${installBlockHTML()}</div>`)}

  ${sec('respaldo', 'Respaldo de datos', `
    <p class="muted small">Tus datos viven solo en este teléfono. Exporta un respaldo seguido y guárdalo en tu nube o correo.${s.lastBackupAt ? ` Último respaldo: ${dateLabel(s.lastBackupAt.slice(0, 10))}.` : ' Aún no has hecho un respaldo.'}</p>
    <div class="stack">
      <button type="button" class="btn primary block" data-action="export-json">Exportar respaldo completo (JSON)</button>
      <button type="button" class="btn ghost block" data-action="import-json">Importar respaldo (JSON)</button>
      <button type="button" class="btn ghost block" data-action="export-projects">Exportar proyectos (CSV para Excel)</button>
      <button type="button" class="btn ghost block" data-action="export-expenses">Exportar gastos (CSV)</button>
      <button type="button" class="btn ghost block" data-action="import-expenses">Importar gastos (CSV)</button>
    </div>
    ${field({ label: 'Recordarme exportar cada', bind: 'settings.backupReminderDays', value: s.backupReminderDays, kind: 'int', suffix: 'días', hint: '0 = no recordar' })}
    <button type="button" class="btn danger-ghost block" data-action="wipe">${icon('trash')} Borrar todos los datos</button>`)}

  <footer class="about">
    <p><strong>SAMPAO 3D</strong> · versión ${APP_VERSION}</p>
    <p>Calculadora de costos y gestor de proyectos de impresión 3D. Funciona sin internet; tus datos no salen del teléfono.</p>
    <p class="credit">Desarrollado por Edder Mora</p>
  </footer>`;

  let t = null;
  bindInputs(root, st, (path) => {
    if (path === '_cats') {
      st.settings.expenseCategories = String(st._cats || '').split('\n').map((x) => x.trim()).filter(Boolean);
      delete st._cats;
    }
    if (path.startsWith('settings.currency')) {
      if (path === 'settings.currency.symbolAfter') st.settings.currency.symbolAfter = st.settings.currency.symbolAfter === 'true' || st.settings.currency.symbolAfter === true;
      setCurrency(st.settings.currency);
      const ms = $('#money-sample', root);
      if (ms) ms.textContent = money(1234.5);
    }
    if (path.startsWith('settings.rateHelper')) $('#rate-out', root).textContent = money(hourlyRate(s.rateHelper.monthlyIncome, s.rateHelper.billableHours));
    clearTimeout(t);
    t = setTimeout(save, 300);
  });
  const mhRoot = $('#mh-helper', root);
  // Los campos del asistente de desgaste no son ajustes: se enlazan a un objeto local.
  bindInputs(mhRoot, helper, () => { $('#mh-out', root).textContent = money(machineHourly(helper.printerPrice, helper.yearlyParts, helper.lifeYears, helper.hoursPerYear)); });

  root.addEventListener('toggle', (e) => { if (e.target.tagName === 'DETAILS') openState[e.target.id] = e.target.open; }, true);

  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-action]');
    if (!b || b.tagName === 'SELECT') return;
    const a = b.dataset.action;
    const i = Number(b.dataset.index);
    try {
      switch (a) {
        case 'setup-again': restartSetup(); s.setupDone = false; save(); location.hash = '#/configurar'; return;
        case 'install-app': await promptInstall(); break;
        case 'theme': s.theme = b.dataset.value; applyTheme(s.theme); break;
        case 'use-rate': s[b.dataset.target] = Math.round(hourlyRate(s.rateHelper.monthlyIncome, s.rateHelper.billableHours) * 100) / 100; toast('Tarifa actualizada'); break;
        case 'use-mh': {
          const p = st.printers[helper.printerIndex];
          if (p) { p.hourlyWear = Math.round(machineHourly(helper.printerPrice, helper.yearlyParts, helper.lifeYears, helper.hoursPerYear) * 1000) / 1000; toast(`Desgaste aplicado a ${p.name || 'la impresora'}`); }
          break;
        }
        case 'add-tier': s.volumeTiers.push({ minQty: 0, pct: 0 }); break;
        case 'del-tier': s.volumeTiers.splice(i, 1); break;
        case 'add-material': st.materials.push({ id: uid(), name: 'Nuevo material', type: '', spoolPrice: 0, spoolGrams: 1000 }); break;
        case 'del-material': if (!confirmBox('¿Borrar este material? Las cotizaciones guardadas no cambian.')) return; st.materials.splice(i, 1); break;
        case 'add-printer': st.printers.push({ id: uid(), name: 'Nueva impresora', watts: 0, hourlyWear: 0 }); break;
        case 'del-printer': if (!confirmBox('¿Borrar esta impresora? Las cotizaciones guardadas no cambian.')) return; st.printers.splice(i, 1); break;
        case 'export-json': await exportJSON(); toast('Respaldo exportado'); break;
        case 'export-projects': await exportProjectsCSV(); break;
        case 'export-expenses': await exportExpensesCSV(); break;
        case 'import-json': {
          const f = await pickFile('application/json,.json');
          if (!f) return;
          const replace = confirmBox('¿Reemplazar TODOS tus datos con este respaldo?\n\nAceptar = reemplazar todo.\nCancelar = solo agregar lo que no tengas.');
          const r = await importJSON(f, replace ? 'replace' : 'merge');
          setCurrency(get().settings.currency);
          applyTheme(get().settings.theme);
          toast(replace ? `Respaldo restaurado: ${r.projects} proyectos` : `Agregados ${r.projects} proyectos y ${r.expenses} gastos`);
          break;
        }
        case 'import-expenses': {
          const f = await pickFile('text/csv,.csv');
          if (!f) return;
          const n = await importExpensesCSV(f);
          toast(`Se importaron ${n} gastos`);
          break;
        }
        case 'wipe':
          if (!confirmBox('¿Borrar TODOS los datos de la app? Exporta un respaldo antes. Esto no se puede deshacer.')) return;
          if (!confirmBox('Confirma otra vez: se borrarán proyectos, gastos y ajustes.')) return;
          resetAll();
          setCurrency(get().settings.currency);
          toast('Datos borrados');
          break;
        default: return;
      }
    } catch (err) {
      toast(err.message || 'Algo salió mal', 'warn');
      return;
    }
    save();
    const y = window.scrollY;
    const f = root.cloneNode(false);
    root.replaceWith(f);
    renderSettings(f);
    window.scrollTo(0, y);
  });
}

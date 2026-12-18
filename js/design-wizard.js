// SAMPAO 3D · Asistente de costo de diseño (interfaz).
// La fórmula vive en calc.js → calcDesign().
import { field, segmented, numStr } from './ui.js';
import { money, number, esc } from './format.js';

export const LICENSES = [
  { value: 'catalog', label: 'Catálogo', sub: 'Lo conservo y lo vendo después' },
  { value: 'standard', label: 'Estándar', sub: 'El cliente lo usa, no lo revendo' },
  { value: 'exclusive', label: 'Exclusivo', sub: 'El archivo es solo del cliente' },
];

export const URGENCIES = [
  { value: 'normal', label: 'Normal' },
  { value: 'fast', label: 'Rápido' },
  { value: 'urgent', label: 'Urgente' },
];

/** HTML de la sección de diseño. d = draft.design, cfg = settings.design, rate = tarifa de diseño */
export function renderWizard(d, cfg, rate) {
  const modes = segmented('design-mode', d.mode, [
    { value: 'none', label: 'Sin diseño', sub: 'Archivo del cliente' },
    { value: 'template', label: 'Plantilla', sub: 'Descargada, $0' },
    { value: 'custom', label: 'Diseño propio', sub: 'Usar asistente' },
  ]);
  if (d.mode !== 'custom') {
    return `${modes}<p class="muted small">${d.mode === 'template'
      ? 'Plantilla descargada: el diseño no se cobra. Revisa la licencia del modelo antes de venderlo.'
      : 'No se cobra diseño. La preparación del archivo se cobra abajo, en costos únicos.'}</p>`;
  }
  const cx = cfg.complexity;
  const levels = Object.keys(cx).map((k) => ({ value: k, label: cx[k].label, sub: `${numStr(cx[k].hoursMin)}–${numStr(cx[k].hoursMax)} h · ×${numStr(cx[k].factor)}` }));
  const lic = LICENSES.map((l) => ({ ...l, label: `${l.label} ×${numStr(cfg.license[l.value])}` }));
  const urg = URGENCIES.map((u) => ({ ...u, label: `${u.label} ×${numStr(cfg.urgency[u.value])}` }));
  const cur = cx[d.complexity] || {};
  return `${modes}
  <div class="wizard">
    <div class="step"><span class="num">1</span><div><h4>¿Qué tan complejo es?</h4>${segmented('design-complexity', d.complexity, levels)}
      <p class="muted small">${esc(cur.hint || '')}</p></div></div>
    <div class="step"><span class="num">2</span><div><h4>¿Cuántas horas de modelado?</h4>
      <div class="grid2">${field({ label: 'Horas estimadas', bind: 'design.hours', value: d.hours, suffix: 'h', hint: `Sugerido: ${numStr(cur.hoursMin)} a ${numStr(cur.hoursMax)} h` })}
      ${field({ label: 'Tu tarifa de diseño', bind: 'params.designRate', value: rate, suffix: '/h', hint: 'Cámbiala en Ajustes para todas' })}</div></div></div>
    <div class="step"><span class="num">3</span><div><h4>Revisiones y pruebas de ajuste</h4>
      <div class="grid3">${field({ label: 'Revisiones', bind: 'design.revisions', value: d.revisions, kind: 'int' })}
      ${field({ label: 'Horas c/u', bind: 'design.revisionHours', value: d.revisionHours, suffix: 'h' })}
      ${field({ label: 'Pruebas', bind: 'design.tests', value: d.tests, kind: 'int' })}</div>
      ${field({ label: 'Costo por prueba', bind: 'design.testCost', value: d.testCost, placeholder: 'Automático: costo de la 1.ª pieza', hint: 'Déjalo vacío para usar el costo calculado de la primera pieza' })}</div></div>
    <div class="step"><span class="num">4</span><div><h4>¿Quién se queda con el archivo?</h4>${segmented('design-license', d.license, lic)}</div></div>
    <div class="step"><span class="num">5</span><div><h4>¿Para cuándo?</h4>${segmented('design-urgency', d.urgency, urg)}</div></div>
    <div id="design-result" class="design-result"></div>
  </div>`;
}

/** Desglose del valor del diseño. r = resultado de calcDesign */
export function renderDesignResult(r) {
  if (!r || r.mode !== 'custom') return '';
  return `<table class="kv">
    <tr><td>Modelado (horas × tarifa × ${number(r.fc, 2)})</td><td>${money(r.base)}</td></tr>
    <tr><td>Revisiones</td><td>${money(r.revisions)}</td></tr>
    <tr><td>Pruebas de ajuste</td><td>${money(r.tests)}</td></tr>
    <tr class="sub"><td>Subtotal</td><td>${money(r.subtotal)}</td></tr>
    <tr><td>Licencia ×${number(r.fe, 2)} · urgencia ×${number(r.fu, 2)}</td><td>${money(r.adjusted)}</td></tr>
    ${r.minimumApplied ? `<tr><td>Se aplicó el precio mínimo de diseño</td><td>${money(r.total)}</td></tr>` : ''}
    <tr class="total"><td>Valor del diseño</td><td>${money(r.total)}</td></tr>
  </table>`;
}

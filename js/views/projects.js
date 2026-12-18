// SAMPAO 3D · Pantalla Proyectos (lista y detalle)
import { get, save, findProject, deleteProject, paidAmount, STATUSES, uid } from '../store.js';
import { calcQuote } from '../calc.js';
import { field, segmented, toast, icon, $, confirmBox, shareText, parseNum, bindInputs } from '../ui.js';
import { money, dateLabel, esc, todayISO, number } from '../format.js';
import { editProject, breakdownHTML, snapshot } from './quote.js';

const ui = { filter: 'all', q: '' };

export const statusLabel = (id) => (STATUSES.find((s) => s.id === id) || {}).label || id;

function totalOf(p) {
  return p.result ? p.result.total : calcQuote(p, p.designCfg || get().settings.design).total;
}

function card(p) {
  const total = totalOf(p);
  const paid = paidAmount(p);
  const due = Math.max(0, total - paid);
  return `<a class="proj" href="#/proyecto/${p.id}">
    <div class="row"><strong>${esc(p.name || 'Sin nombre')}</strong><span class="chip st-${p.status}">${statusLabel(p.status)}</span></div>
    <div class="row muted small"><span>${esc(p.client || 'Sin cliente')} · ${dateLabel(p.date)}</span><span class="amt">${money(total)}</span></div>
    ${p.status !== 'quoted' && due > 0.005 ? `<div class="small warn-text">Por cobrar ${money(due)}</div>` : ''}
    ${p.deliveryDate && p.status !== 'paid' && p.status !== 'delivered' ? `<div class="small muted">Entrega ${dateLabel(p.deliveryDate)}</div>` : ''}
  </a>`;
}

export function renderProjects(root) {
  const st = get();
  const counts = Object.fromEntries(STATUSES.map((s) => [s.id, st.projects.filter((p) => p.status === s.id).length]));
  const opts = [{ value: 'all', label: `Todos ${st.projects.length}` }, ...STATUSES.map((s) => ({ value: s.id, label: `${s.label} ${counts[s.id]}` }))];
  const draw = () => {
    const q = ui.q.trim().toLowerCase();
    const list = st.projects
      .filter((p) => ui.filter === 'all' || p.status === ui.filter)
      .filter((p) => !q || `${p.name} ${p.client} ${p.notes}`.toLowerCase().includes(q))
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    $('#plist', root).innerHTML = list.length ? list.map(card).join('') : `<p class="empty">${st.projects.length ? 'Nada coincide con el filtro.' : 'Aún no tienes proyectos. Crea tu primera cotización en la pestaña Cotizar.'}</p>`;
  };
  root.innerHTML = `
  <header class="top"><h1>Proyectos</h1><a class="btn primary small" href="#/cotizar?nuevo=1">${icon('plus')} Cotizar</a></header>
  <input type="search" class="search" placeholder="Buscar por nombre, cliente o nota" value="${esc(ui.q)}" id="psearch">
  <div class="scroll-x">${segmented('filter', ui.filter, opts)}</div>
  <div id="plist"></div>`;
  $('#psearch', root).addEventListener('input', (e) => { ui.q = e.target.value; draw(); });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action="filter"]');
    if (!b) return;
    ui.filter = b.dataset.value;
    root.querySelectorAll('[data-action="filter"]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); });
    draw();
  });
  draw();
}

export function quoteText(p, q) {
  const lines = [
    `*Cotización SAMPAO 3D*`,
    p.name ? `Trabajo: ${p.name}` : '',
    p.client ? `Cliente: ${p.client}` : '',
    `Fecha: ${dateLabel(p.date)}`,
    '',
    ...q.items.map((it, i) => `• ${it.name || `Pieza ${i + 1}`}: ${it.qty} ${it.qty === 1 ? 'unidad' : 'unidades'}`),
    '',
    q.design.total ? `Diseño 3D incluido` : '',
    q.shipping ? `Envío incluido` : '',
    q.qty > 1 ? `Precio por unidad: ${money(q.unitPrice)}` : '',
    `*Total: ${money(q.total)}*`,
    q.tax ? `(Incluye ${get().settings.taxName || 'impuestos'})` : '',
    p.deliveryDate ? `Entrega estimada: ${dateLabel(p.deliveryDate)}` : '',
  ];
  return lines.filter((l, i, arr) => l !== '' || (arr[i - 1] !== '' && i > 0)).join('\n').trim();
}

export function renderProjectDetail(root, id) {
  const st = get();
  const p = findProject(id);
  if (!p) { root.innerHTML = `<header class="top"><a class="icon-btn" href="#/proyectos">${icon('back')}</a><h1>No encontrado</h1></header><p class="empty">Este proyecto ya no existe.</p>`; return; }
  const q = calcQuote(p, p.designCfg || st.settings.design);
  const paid = paidAmount(p);
  const due = q.total - paid;
  const pay = { date: todayISO(), amount: Math.max(0, Math.round(due * 100) / 100), note: '' };
  root.innerHTML = `
  <header class="top"><a class="icon-btn" href="#/proyectos" aria-label="Volver">${icon('back')}</a><h1 class="ellipsis">${esc(p.name || 'Sin nombre')}</h1></header>
  <section class="card">
    <p class="muted">${esc(p.client || 'Sin cliente')} · ${dateLabel(p.date)}${p.deliveryDate ? ` · entrega ${dateLabel(p.deliveryDate)}` : ''}</p>
    <div class="scroll-x">${segmented('status', p.status, STATUSES.map((s) => ({ value: s.id, label: s.label })))}</div>
    <div class="actions">
      <button type="button" class="btn ghost small" data-action="edit">${icon('edit')} Editar</button>
      <button type="button" class="btn ghost small" data-action="dup">${icon('copy')} Duplicar</button>
      <button type="button" class="btn ghost small" data-action="share">${icon('share')} Enviar al cliente</button>
    </div>
  </section>
  <section class="card">
    <h2>Pagos</h2>
    <div class="hero">
      <div><span class="muted small">Total</span><strong>${money(q.total)}</strong></div>
      <div><span class="muted small">Cobrado</span><strong class="pos">${money(paid)}</strong></div>
      <div><span class="muted small">Pendiente</span><strong class="${due > 0.005 ? 'warn-text' : ''}">${money(Math.max(0, due))}</strong></div>
    </div>
    ${(p.payments || []).length ? `<ul class="list">${p.payments.map((x) => `<li><span>${dateLabel(x.date)}${x.note ? ` · ${esc(x.note)}` : ''}</span><span>${money(x.amount)} <button class="icon-btn danger" data-action="del-pay" data-id="${x.id}" aria-label="Borrar pago">${icon('trash')}</button></span></li>`).join('')}</ul>` : '<p class="muted small">Sin pagos registrados.</p>'}
    <div id="payform" class="grid3">
      ${field({ label: 'Monto', bind: 'amount', value: pay.amount })}
      ${field({ label: 'Fecha', bind: 'date', value: pay.date, kind: 'date' })}
      ${field({ label: 'Nota', bind: 'note', value: '', kind: 'text', placeholder: 'Anticipo, saldo…' })}
    </div>
    <button type="button" class="btn ghost block" data-action="add-pay">${icon('plus')} Registrar pago</button>
  </section>
  <section class="card"><h2>Desglose</h2>${breakdownHTML(q, p)}</section>
  ${p.notes ? `<section class="card"><h2>Notas</h2><p class="pre">${esc(p.notes)}</p></section>` : ''}
  <button type="button" class="btn danger-ghost block" data-action="delete">${icon('trash')} Eliminar proyecto</button>`;

  bindInputs($('#payform', root), pay);

  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    const a = b.dataset.action;
    if (a === 'status') {
      p.status = b.dataset.value;
      if (p.status === 'paid' && q.total - paidAmount(p) > 0.005) {
        p.payments = p.payments || [];
        p.payments.push({ id: uid(), date: todayISO(), amount: Math.round((q.total - paidAmount(p)) * 100) / 100, note: 'Saldo al marcar Pagado' });
        toast('Se registró el saldo pendiente como pago de hoy');
      }
      p.updatedAt = new Date().toISOString();
      save();
      return renderProjectDetail(fresh(root), id);
    }
    if (a === 'add-pay') {
      const amount = parseNum(pay.amount);
      if (!(amount > 0)) { toast('Escribe un monto mayor que cero', 'warn'); return; }
      p.payments = p.payments || [];
      p.payments.push({ id: uid(), date: pay.date || todayISO(), amount, note: pay.note || '' });
      if (paidAmount(p) >= q.total - 0.005) p.status = 'paid';
      save();
      toast('Pago registrado');
      return renderProjectDetail(fresh(root), id);
    }
    if (a === 'del-pay') {
      if (!confirmBox('¿Borrar este pago?')) return;
      p.payments = p.payments.filter((x) => x.id !== b.dataset.id);
      save();
      return renderProjectDetail(fresh(root), id);
    }
    if (a === 'edit') { editProject(p); location.hash = '#/cotizar'; }
    if (a === 'dup') { editProject(p, true); toast('Copia lista para editar'); location.hash = '#/cotizar'; }
    if (a === 'share') shareText(quoteText(p, q), 'Cotización');
    if (a === 'delete') {
      if (!confirmBox(`¿Eliminar "${p.name || 'este proyecto'}"? No se puede deshacer.`)) return;
      deleteProject(id);
      toast('Proyecto eliminado');
      location.hash = '#/proyectos';
    }
  });
}

function fresh(root) {
  const f = root.cloneNode(false);
  root.replaceWith(f);
  return f;
}

export { snapshot };

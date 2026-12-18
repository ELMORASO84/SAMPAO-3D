// SAMPAO 3D · Pantalla Inicio (dashboard)
import { get, paidAmount, STATUSES } from '../store.js';
import { calcQuote } from '../calc.js';
import { icon, $ } from '../ui.js';
import { money, monthKey, monthLabel, shiftMonth, todayISO, dateLabel, esc } from '../format.js';
import { statusLabel } from './projects.js';
import { isInstalled, installBlockHTML, promptInstall, onInstallChange } from '../install.js';
import { save } from '../store.js';

let month = monthKey(todayISO());

function totalOf(p, st) {
  return p.result ? p.result.total : calcQuote(p, p.designCfg || st.settings.design).total;
}
function profitOf(p, st) {
  return p.result ? p.result.profit : calcQuote(p, p.designCfg || st.settings.design).profit;
}

function monthIncome(st, key) {
  let s = 0;
  for (const p of st.projects) for (const x of p.payments || []) if (monthKey(x.date) === key) s += Number(x.amount) || 0;
  return s;
}
function monthExpenses(st, key) {
  return st.expenses.filter((e) => monthKey(e.date) === key).reduce((a, b) => a + (Number(b.amount) || 0), 0);
}

export function backupDue(st) {
  const hasData = st.projects.length || st.expenses.length;
  if (!hasData) return false;
  const days = Number(st.settings.backupReminderDays) || 0;
  if (!days) return false;
  if (!st.settings.lastBackupAt) return true;
  return (Date.now() - Date.parse(st.settings.lastBackupAt)) / 864e5 >= days;
}

export function renderDashboard(root) {
  const st = get();
  const income = monthIncome(st, month);
  const spent = monthExpenses(st, month);
  const net = income - spent;
  const sold = st.projects.filter((p) => p.status !== 'quoted' && monthKey(p.date) === month);
  const soldTotal = sold.reduce((a, p) => a + totalOf(p, st), 0);
  const soldProfit = sold.reduce((a, p) => a + profitOf(p, st), 0);
  const quotedOpen = st.projects.filter((p) => p.status === 'quoted');
  const receivable = st.projects.filter((p) => p.status !== 'quoted').reduce((a, p) => a + Math.max(0, totalOf(p, st) - paidAmount(p)), 0);
  const today = todayISO();
  const upcoming = st.projects
    .filter((p) => (p.status === 'quoted' || p.status === 'printing') && p.deliveryDate)
    .sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate))
    .slice(0, 5);

  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5));
  const series = months.map((k) => ({ k, inc: monthIncome(st, k), exp: monthExpenses(st, k) }));
  const max = Math.max(1, ...series.map((x) => Math.max(x.inc, x.exp)));

  const cats = {};
  st.expenses.filter((e) => monthKey(e.date) === month).forEach((e) => { cats[e.category || 'Otros'] = (cats[e.category || 'Otros'] || 0) + (Number(e.amount) || 0); });
  const catList = Object.entries(cats).sort((a, b) => b[1] - a[1]);

  root.innerHTML = `
  <header class="top brand"><div class="logo"><img src="icons/favicon.svg" alt="" width="28" height="28"><h1>SAMPAO 3D</h1></div></header>
  ${!isInstalled() && !st.settings.installHintHidden ? `<section class="card install-card" id="install-card"><div class="row"><h2>Instala SAMPAO 3D en tu celular</h2><button type="button" class="icon-btn" data-action="hide-install" aria-label="Ocultar">✕</button></div><div id="install-block">${installBlockHTML()}</div></section>` : ''}
  ${backupDue(st) ? `<a class="alert warn" href="#/ajustes#respaldo">${icon('alert')} ${st.settings.lastBackupAt ? 'Hace tiempo que no exportas un respaldo.' : 'Aún no has exportado un respaldo de tus datos.'} Tócalo para hacerlo ahora.</a>` : ''}
  <div class="month-nav">
    <button type="button" class="icon-btn" data-action="prev" aria-label="Mes anterior">${icon('left')}</button>
    <strong>${monthLabel(month)}</strong>
    <button type="button" class="icon-btn" data-action="next" aria-label="Mes siguiente">${icon('right')}</button>
  </div>
  <section class="stats">
    <div class="stat"><span>Ingresos cobrados</span><strong class="pos">${money(income)}</strong></div>
    <div class="stat"><span>Gastos</span><strong class="neg">${money(spent)}</strong></div>
    <div class="stat wide ${net < 0 ? 'bad' : 'good'}"><span>Ganancia neta real</span><strong>${money(net)}</strong><small>Cobrado menos gastos del mes</small></div>
    <div class="stat"><span>Vendido en el mes</span><strong>${money(soldTotal)}</strong><small>${sold.length} proyecto${sold.length === 1 ? '' : 's'}</small></div>
    <div class="stat"><span>Ganancia estimada</span><strong>${money(soldProfit)}</strong><small>De lo vendido</small></div>
    <div class="stat"><span>Por cobrar</span><strong class="${receivable > 0.005 ? 'warn-text' : ''}">${money(receivable)}</strong><small>Todos los meses</small></div>
    <div class="stat"><span>Cotizaciones abiertas</span><strong>${quotedOpen.length}</strong><small>${money(quotedOpen.reduce((a, p) => a + totalOf(p, st), 0))}</small></div>
  </section>

  <section class="card">
    <h2>Últimos 6 meses</h2>
    <div class="bars" role="img" aria-label="Ingresos y gastos de los últimos seis meses">
      ${series.map((x) => `<div class="bar-col ${x.k === month ? 'cur' : ''}">
        <div class="bar-pair"><span class="bar inc" style="height:${(x.inc / max) * 100}%" title="Ingresos ${money(x.inc)}"></span><span class="bar exp" style="height:${(x.exp / max) * 100}%" title="Gastos ${money(x.exp)}"></span></div>
        <small>${monthLabel(x.k).slice(0, 3)}</small></div>`).join('')}
    </div>
    <div class="legend small"><span><i class="dot inc"></i>Ingresos</span><span><i class="dot exp"></i>Gastos</span></div>
  </section>

  <section class="card">
    <h2>Proyectos por estado</h2>
    <div class="status-grid">${STATUSES.map((s) => `<a href="#/proyectos" class="st st-${s.id}"><strong>${st.projects.filter((p) => p.status === s.id).length}</strong><span>${s.label}</span></a>`).join('')}</div>
  </section>

  ${upcoming.length ? `<section class="card"><h2>Próximas entregas</h2><ul class="list">${upcoming.map((p) => `<li><a href="#/proyecto/${p.id}"><span>${esc(p.name || 'Sin nombre')}<small class="muted"> · ${statusLabel(p.status)}</small></span><span class="${p.deliveryDate < today ? 'neg' : ''}">${dateLabel(p.deliveryDate)}</span></a></li>`).join('')}</ul></section>` : ''}

  ${catList.length ? `<section class="card"><h2>Gastos por categoría</h2><ul class="list">${catList.map(([c, v]) => `<li><span>${esc(c)}</span><span>${money(v)}</span></li>`).join('')}</ul></section>` : ''}

  ${!st.projects.length ? `<section class="card welcome"><h2>Bienvenido</h2><p>1. Revisa tus tarifas, materiales e impresora en <a href="#/ajustes">Ajustes</a>.</p><p>2. Crea tu primera cotización en <a href="#/cotizar">Cotizar</a>.</p><p>3. Registra tus compras en <a href="#/gastos">Gastos</a> para ver tu ganancia real.</p></section>` : ''}`;

  const offInstall = onInstallChange(() => { const x = $('#install-block', root); if (x) x.innerHTML = installBlockHTML(); else offInstall(); });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    if (b.dataset.action === 'install-app') {
      promptInstall().then(() => { const x = $('#install-block', root); if (x) x.innerHTML = installBlockHTML(); });
      return;
    }
    if (b.dataset.action === 'hide-install') {
      st.settings.installHintHidden = true;
      save();
      const c = $('#install-card', root); if (c) c.remove();
      return;
    }
    if (b.dataset.action === 'prev') month = shiftMonth(month, -1);
    else if (b.dataset.action === 'next') month = shiftMonth(month, 1);
    else return;
    const f = root.cloneNode(false);
    root.replaceWith(f);
    renderDashboard(f);
  });
}

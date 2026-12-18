// SAMPAO 3D · Arranque, navegación y actualización de la app.
import { load, get } from './store.js';
import { setCurrency } from './format.js';
import { icon } from './ui.js';
import { renderDashboard } from './views/dashboard.js';
import { renderQuote, startNew } from './views/quote.js';
import { renderProjects, renderProjectDetail } from './views/projects.js';
import { renderExpenses } from './views/expenses.js';
import { renderSettings } from './views/settings.js';
import { renderSetup } from './views/setup.js';
import './install.js';

export const APP_VERSION = '1.1.0';

const TABS = [
  { route: 'inicio', label: 'Inicio', icon: 'home' },
  { route: 'cotizar', label: 'Cotizar', icon: 'calc' },
  { route: 'proyectos', label: 'Proyectos', icon: 'folder' },
  { route: 'gastos', label: 'Gastos', icon: 'wallet' },
  { route: 'ajustes', label: 'Ajustes', icon: 'gear' },
];

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme || 'auto';
  const dark = theme === 'dark' || (theme !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? '#0f1418' : '#f4f6f8';
}

function renderNav() {
  const nav = document.getElementById('tabbar');
  nav.innerHTML = TABS.map((t) => `<a href="#/${t.route}" data-route="${t.route}">${icon(t.icon)}<span>${t.label}</span></a>`).join('');
}

function freshView() {
  const old = document.getElementById('view');
  const v = old.cloneNode(false);
  old.replaceWith(v);
  return v;
}

function route() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [pathPart, anchor] = raw.split('#');
  const [path, query] = pathPart.split('?');
  const [name, id] = path.split('/');
  if (!get().settings.setupDone && name !== 'configurar') {
    location.replace('#/configurar');
    return;
  }
  if (name !== 'configurar') document.body.classList.remove('wizard-mode');
  const view = freshView();
  let tab = name || 'inicio';

  if (name === 'cotizar' && query && query.includes('nuevo=1')) {
    startNew();
    history.replaceState(null, '', '#/cotizar');
  }
  switch (name) {
    case 'cotizar': renderQuote(view); break;
    case 'proyectos': renderProjects(view); break;
    case 'proyecto': renderProjectDetail(view, id); tab = 'proyectos'; break;
    case 'gastos': renderExpenses(view); break;
    case 'ajustes': renderSettings(view); break;
    case 'configurar': renderSetup(view); break;
    default: renderDashboard(view); tab = 'inicio';
  }
  document.querySelectorAll('#tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.route === tab));
  if (anchor) {
    const el = document.getElementById(anchor);
    if (el) { if (el.tagName === 'DETAILS') el.open = true; el.scrollIntoView({ block: 'start' }); return; }
  }
  window.scrollTo(0, 0);
}

let updating = false;

function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const offer = (worker) => {
      const bar = document.getElementById('update-bar');
      bar.hidden = false;
      bar.querySelector('button').onclick = () => { updating = true; worker.postMessage('SKIP_WAITING'); };
    };
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w && w.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w);
      });
    });
    // Revisa actualizaciones al volver a la app.
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch((e) => console.warn('Service worker no registrado', e));
  // Solo recarga cuando el usuario pidió actualizar (no en la primera instalación).
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded || !updating) return;
    reloaded = true;
    location.reload();
  });
}

function start() {
  const st = load();
  setCurrency(st.settings.currency);
  applyTheme(st.settings.theme);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme(get().settings.theme));
  renderNav();
  window.addEventListener('hashchange', route);
  route();
  registerSW();
}

start();

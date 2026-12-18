// SAMPAO 3D · Instalar la app en el celular.
// Android/Chrome ofrece un evento (beforeinstallprompt) para mostrar el diálogo de instalación.
// iPhone/Safari no lo tiene: ahí se muestran los pasos a mano.
import { icon } from './ui.js';

let deferred = window.__sampaoInstallEvt || null;
const listeners = new Set();

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferred = e;
  listeners.forEach((fn) => fn());
});
window.addEventListener('appinstalled', () => {
  deferred = null;
  listeners.forEach((fn) => fn());
});

export function onInstallChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function isInstalled() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

export function platform() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'other';
}

export function canPrompt() { return !!deferred; }

export async function promptInstall() {
  if (!deferred) return 'unavailable';
  deferred.prompt();
  const choice = await deferred.userChoice.catch(() => ({ outcome: 'dismissed' }));
  deferred = null;
  return choice.outcome;
}

/** Bloque con el botón y los pasos según el teléfono. */
export function installBlockHTML() {
  if (isInstalled()) {
    return `<p class="ok-line">✓ Ya estás usando SAMPAO 3D como app instalada.</p>`;
  }
  const p = platform();
  const button = canPrompt()
    ? `<button type="button" class="btn primary block" data-action="install-app">${icon('download')} Instalar app en este teléfono</button>`
    : '';
  const android = `<ol class="steps">
      <li>Abre esta página en <b>Google Chrome</b>.</li>
      <li>Toca el menú <b>⋮</b> (tres puntos, arriba a la derecha).</li>
      <li>Toca <b>Instalar app</b> o <b>Agregar a la pantalla principal</b>.</li>
      <li>Confirma con <b>Instalar</b>. El ícono de SAMPAO 3D aparecerá con tus apps.</li>
    </ol>`;
  const ios = `<ol class="steps">
      <li>Abre esta página en <b>Safari</b>.</li>
      <li>Toca el botón <b>Compartir</b> (cuadro con flecha hacia arriba).</li>
      <li>Baja y toca <b>Agregar a pantalla de inicio</b>.</li>
      <li>Toca <b>Agregar</b>. El ícono de SAMPAO 3D aparecerá en tu pantalla.</li>
    </ol>`;
  let manual;
  if (p === 'ios') manual = ios;
  else if (p === 'android') manual = android;
  else manual = `<p class="small muted">En Android:</p>${android}<p class="small muted">En iPhone:</p>${ios}`;
  return `${button}${button ? '<p class="small muted">Si el botón no aparece o no funciona, hazlo a mano:</p>' : ''}${manual}
    <p class="small muted">Instalada, se abre a pantalla completa, funciona sin internet y tus datos quedan protegidos.</p>`;
}

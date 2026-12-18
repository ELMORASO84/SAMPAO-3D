// SAMPAO 3D · Formato de moneda, números y fechas según Ajustes.
import { _n as num } from './calc.js';

let cur = { symbol: '$', decimals: 2, decimalSep: ',', thousandSep: '.', symbolAfter: false };

export function setCurrency(c) { cur = { ...cur, ...(c || {}) }; }

function group(intStr, sep) {
  return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}

export function number(v, decimals = 2) {
  const x = num(v);
  const neg = x < 0;
  const fixed = Math.abs(x).toFixed(decimals);
  const [i, d] = fixed.split('.');
  const s = group(i, cur.thousandSep) + (d ? cur.decimalSep + d : '');
  return (neg ? '−' : '') + s;
}

export function money(v) {
  const x = num(v);
  const body = number(Math.abs(x), num(cur.decimals));
  const s = cur.symbolAfter ? `${body} ${cur.symbol}` : `${cur.symbol}${body}`;
  return (x < -0.0049 ? '−' : '') + s;
}

export function pct(v, decimals = 1) {
  return `${number(v, decimals)} %`;
}

export function todayISO() {
  const d = new Date();
  const z = (k) => String(k).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

export function monthKey(iso) { return (iso || '').slice(0, 7); }

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  const name = MONTHS[m - 1] || '';
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${y}`;
}

export function shiftMonth(key, delta) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function dateLabel(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y) return '';
  return `${d} ${MONTHS_SHORT[m - 1]} ${y}`;
}

export function hoursLabel(h) {
  const total = Math.round(num(h) * 60);
  const hh = Math.floor(total / 60);
  const mm = total % 60;
  return mm ? `${hh} h ${mm} min` : `${hh} h`;
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

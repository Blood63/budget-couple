'use strict';
/* src/core.js (extrait de app.js, phase 4) : état global, utilitaires, icônes, petits composants.
   Script classique : partage la portée globale avec les autres fichiers, assemblés dans l'ordre par scripts/build.js. */
/* Budget Couple. Supabase = source de vérité ; localStorage = cache. Modèle, migrations et fusion : store.js */
const KEY = 'budget-couple-data',
  CFG = 'budget-couple-cfg',
  ME = 'budget-couple-me';
const blank = blankData,
  migrate = migrateData;
let D = migrate(JSON.parse(localStorage.getItem(KEY) || '{}'));
let SNAP = snapshot(D);
let me = localStorage.getItem(ME) || '';
let cfg = JSON.parse(localStorage.getItem(CFG) || '{}');
let tab = 'accueil',
  budgetSeg = 'fixes',
  animate = true;
const $ = s => document.querySelector(s),
  uid = () => Math.random().toString(36).slice(2, 10);
/* Arrondi au centime avant affichage : mêmes chiffres partout (B12) */
const eur = n => roundCents(n).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
const esc = s =>
  String(s ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
const N = k => (k === 'p1' ? D.names.p1 : k === 'p2' ? D.names.p2 : 'Commun');
const COL = { p1: 'var(--p1)', p2: 'var(--p2)', common: 'var(--com)' };
const curMonth = (d = new Date()) => localMonth(d);
const monthLabel = m => new Date(m + '-01T12:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
const num = v =>
  parseFloat(
    String(v ?? '')
      .replace(/\s/g, '')
      .replace(',', '.')
  ) || 0;
const fd = f => Object.fromEntries(new FormData(f));
const r2 = x => Math.round(x * 100) / 100;
function persist() {
  const j = JSON.stringify(D);
  if (typeof persistSafe === 'function') persistSafe(j);
  else localStorage.setItem(KEY, j);
}
function adoptLocal(d) {
  D = d;
  SNAP = snapshot(D);
  render();
}
/* v18 : horodatage monotone (nextTs) et purge des suppressions de plus de 365 jours */
function save(push = true) {
  const now = Date.now();
  purgeTombstones(D, now);
  stamp(D, SNAP, nextTs(D, now), me);
  SNAP = snapshot(D);
  persist();
  animate = false;
  render();
  if (push) pushRemote();
}
function adopt(d) {
  const ui = D.miscMonth;
  D = d;
  if (ui) D.miscMonth = ui;
  SNAP = snapshot(D);
  persist();
}
function del(list, id) {
  const val = list === 'valuations' && D.valuations.find(x => x.id === id);
  if (list === 'insurances' && typeof insDocDelete === 'function') insDocDelete(id);
  D[list] = D[list].filter(x => x.id !== id);
  if (list === 'placements') {
    D.valuations = D.valuations.filter(x => x.pid !== id);
    D.movements = D.movements.filter(x => x.pid !== id);
  }
  if (list === 'accounts') {
    D.fixed.forEach(f => {
      if (f.account === id) f.account = null;
    });
    D.incomes.forEach(i => {
      if (i.account === id) i.account = null;
    });
    ['fromAccount', 'toAccount'].forEach(k => {
      if (D.transfer[k] === id) D.transfer = { ...D.transfer, [k]: null };
    });
  }
  save();
  if (val) placSheet(val.pid);
  else closeSheet();
  toast('Supprimé');
}
const ownerOpts = (sel, withCommon = true) =>
  ['p1', 'p2', ...(withCommon ? ['common'] : [])]
    .map(k => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(N(k))}</option>`)
    .join('');
function on(sel, ev, fn) {
  const e = $(sel);
  if (e) e.addEventListener(ev, fn);
}
const haptic = () => {
  try {
    navigator.vibrate && navigator.vibrate(8);
  } catch {}
};
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/* ---------- Icônes SVG ---------- */
const P = {
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  chart: 'M3 3v18h18 M7 16v-4 M12 16V8 M17 16v-7',
  chev: 'M9 18l6-6-6-6',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6',
  wallet:
    'M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2 M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4',
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  piggy:
    'M19 10c1 .6 1.5 1.3 1.5 2H22v3h-1.8a7 7 0 0 1-2.2 2.4V20h-3v-1.4a8 8 0 0 1-4 0V20H8v-2.6A6.5 6.5 0 0 1 11 6h3l4-2v4.6z M15.5 10.5h.01',
  target:
    'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12z M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  trend: 'M22 7 13.5 15.5 8.5 10.5 2 17 M16 7h6v6',
  settings: 'M4 21v-7 M4 10V3 M12 21v-9 M12 8V3 M20 21v-5 M20 12V3 M1 14h6 M9 8h6 M17 16h6',
  calc: 'M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z M8 6h8 M8 11h.01 M12 11h.01 M16 11h.01 M8 15h.01 M12 15h.01 M16 15h.01 M8 19h8',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 16v-4 M12 8h.01',
  check: 'M20 6 9 17l-5-5',
  bulb: 'M9 18h6 M10 22h4 M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z',
  plus: 'M12 5v14 M5 12h14',
  x: 'M18 6 6 18 M6 6l12 12',
  edit: 'M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  trash: 'M3 6h18 M8 6V4h8v2 M19 6l-1 14H6L5 6',
  share: 'M4 12v8h16v-8 M16 6l-4-4-4 4 M12 2v13',
  copy: 'M8 8h12v12H8z M4 16V4h12',
  link: 'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1 M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1',
  cart: 'M3 3h2l2.4 12.4a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.6L21 7H6 M9 21h.01 M18 21h.01',
  repeat: 'M17 2l4 4-4 4 M3 11V9a4 4 0 0 1 4-4h14 M7 22l-4-4 4-4 M21 13v2a4 4 0 0 1-4 4H3',
  swap: 'M7 16V4 M3 8l4-4 4 4 M17 8v12 M21 16l-4 4-4-4',
  alert: 'M12 9v4 M12 17h.01 M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.3-4.3',
  home2: 'M3 10.5 12 3l9 7.5',
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z',
  cloud: 'M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9z',
  down: 'M12 5v14 M19 12l-7 7-7-7',
  calendar: 'M3 5h18v16H3z M3 10h18 M8 3v4 M16 3v4'
};
const ic = (n, s = 20) =>
  `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;
/* ---------- Petits composants ---------- */
const money = (v, cls = '') => `<span class="num ${cls}" data-v="${r2(v)}">${eur(v)}</span>`;
const bar = (p, cls = '') =>
  `<div class="bar ${cls}" role="progressbar" aria-label="Progression" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(Math.max(0, Math.min(100, p)))}"><i data-w="${Math.max(0, Math.min(100, p))}" style="width:${animate && !reduced() ? 0 : Math.max(0, Math.min(100, p))}%"></i></div>`;
const empty = (icon, t) => `<div class="empty">${ic(icon, 28)}<p>${t}</p></div>`;
const sec = (title, action = '') => `<div class="sec"><h2>${title}</h2>${action}</div>`;
const addBtn = (id, label = 'Ajouter') => `<button class="chip-btn" id="${id}">${ic('plus', 16)}${label}</button>`;
const splitBar = s =>
  `<div class="split"><i style="width:${s}%;background:var(--p1)"></i><i style="width:${100 - s}%;background:var(--p2)"></i></div>`;

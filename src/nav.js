'use strict';
/* src/nav.js (extrait de app.js, phase 4) : onglets, navigation, rendu, feuilles modales.
   Script classique : partage la portée globale avec les autres fichiers, assemblés dans l'ordre par scripts/build.js. */
const TABS = [
  ['accueil', 'Accueil', 'grid', vAccueil],
  ['budget', 'Budget', 'wallet', vBudget],
  ['epargne', 'Épargne', 'piggy', vEpargne],
  ['objectifs', 'Objectifs', 'target', vObjectifs],
  ['placements', 'Placements', 'trend', vPlacements]
];
const views = Object.fromEntries(TABS.map(t => [t[0], t[3]]));
views.reglages = vReglages;
views.activite = vActivite;
views.assurances = vAssurances;
views.bilans = vBilans;
views.patrimoine = vPatrimoine;
views.annuel = vAnnuel;
views.projets = vProjets;
views.appart = vAppart;
views.japon = vJapon;
views.voiture = vVoiture;
const titles = {
  ...Object.fromEntries(TABS.map(t => [t[0], t[1]])),
  reglages: 'Réglages',
  activite: 'Historique',
  assurances: 'Assurances',
  bilans: 'Bilans du mois',
  patrimoine: 'Patrimoine',
  annuel: 'Bilan de l’année',
  projets: 'Projets du couple',
  appart: 'Apport appartement',
  japon: 'Voyage au Japon',
  voiture: 'Projet voiture'
};
function buildNav() {
  const n = $('#tabs');
  n.setAttribute('role', 'tablist');
  n.innerHTML =
    TABS.map(
      ([k, l, i]) =>
        `<button role="tab" data-tab="${k}" aria-controls="view" id="tab-${k}">${ic(i, 22)}<span>${l}</span>${k === 'placements' ? '<i class="tab-badge" hidden></i>' : ''}</button>`
    ).join('') + '<span class="tab-ind" aria-hidden="true"></span>';
  n.addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const b = [...n.querySelectorAll('button')],
      i = b.indexOf(document.activeElement);
    if (i < 0) return;
    const j = (i + (e.key === 'ArrowRight' ? 1 : -1) + b.length) % b.length;
    b[j].focus();
    b[j].click();
  });
}
function go(t) {
  if (t === tab && $('#view').childElementCount) {
    animate = false;
    render(0);
    scrollTo({ top: 0 });
    return;
  }
  const order = Object.keys(views),
    dir = order.indexOf(t) >= order.indexOf(tab) ? 1 : -1;
  tab = t;
  animate = true;
  render(dir);
  scrollTo({ top: 0 });
}
function render(dir = 0) {
  $('#title').textContent = titles[tab];
  $('#gear').classList.toggle('on', tab === 'reglages');
  const i = TABS.findIndex(t => t[0] === tab);
  document.querySelectorAll('#tabs button').forEach(b => {
    const on = b.dataset.tab === tab;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on);
    b.tabIndex = on || (i < 0 && b.dataset.tab === 'accueil') ? 0 : -1;
  });
  $('#view').setAttribute('aria-labelledby', i >= 0 ? 'tab-' + tab : 'title');
  const ind = $('.tab-ind');
  ind.style.opacity = i < 0 ? 0 : 1;
  if (i >= 0) ind.style.transform = `translateX(${i * 100}%)`;
  const ae = document.activeElement,
    keep = ae && ae.id && ae.matches('#view input') ? { id: ae.id, s: ae.selectionStart } : null;
  const nd = dueValuations().length,
    tb = $('#tab-placements .tab-badge');
  if (tb) {
    tb.hidden = !nd;
    tb.textContent = nd;
    $('#tab-placements').setAttribute(
      'aria-label',
      nd ? `Placements, ${nd} valorisation${nd > 1 ? 's' : ''} à mettre à jour` : 'Placements'
    );
  }
  const v = $('#view');
  v.dataset.view = tab;
  v.dataset.seg = tab === 'budget' ? budgetSeg : '';
  v.innerHTML = views[tab]();
  if (keep) {
    const el = document.getElementById(keep.id);
    if (el) {
      el.focus();
      try {
        el.setSelectionRange(keep.s, keep.s);
      } catch {}
    }
  }
  if (animate && !reduced()) {
    // Relancer l'animation d'entrée n'exige un recalcul de mise en page que si une classe d'entrée est
    // déjà posée (changement d'onglet) ; au premier affichage, on évite ce recalcul forcé (Lighthouse).
    if (v.classList.contains('enter-l') || v.classList.contains('enter-r')) {
      v.classList.remove('enter-l', 'enter-r');
      void v.offsetWidth;
    }
    v.classList.add(dir < 0 ? 'enter-l' : 'enter-r');
    countUp(v);
  }
  requestAnimationFrame(() =>
    requestAnimationFrame(() => v.querySelectorAll('.bar i[data-w]').forEach(b => (b.style.width = b.dataset.w + '%')))
  );
  animate = false;
}
function countUp(root) {
  root.querySelectorAll('.num[data-v]').forEach(el => {
    const to = +el.dataset.v;
    if (!to) return;
    const t0 = performance.now(),
      d = 650;
    const step = t => {
      const p = Math.min(1, (t - t0) / d),
        e = 1 - Math.pow(1 - p, 3);
      el.textContent = eur(to * e);
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = eur(to);
    };
    requestAnimationFrame(step);
  });
}
let sheetReturn = null;
function openSheet(title, html, bind) {
  if ($('#sheet').hidden) {
    sheetReturn = document.activeElement;
    try {
      history.pushState({ sheet: 1 }, '');
    } catch {}
  }
  $('#sheetTitle').textContent = title;
  $('#sheetBody').innerHTML = html;
  const w = $('#sheet');
  w.hidden = false;
  requestAnimationFrame(() => w.classList.add('open'));
  document.body.classList.add('locked');
  bind && bind();
  const first = w.querySelector('input:not([type=radio]):not([type=checkbox]):not([type=range])');
  if (first && !first.value && matchMedia('(pointer:fine)').matches) first.focus();
}
function closeSheet(fromPop) {
  const w = $('#sheet');
  if (w.hidden) return;
  if (!fromPop && history.state && history.state.sheet) history.back();
  w.classList.remove('open');
  if (sheetReturn && document.contains(sheetReturn)) sheetReturn.focus();
  sheetReturn = null;
  document.body.classList.remove('locked');
  setTimeout(
    () => {
      if (!w.classList.contains('open')) w.hidden = true;
    },
    reduced() ? 0 : 260
  );
}
// glisser vers le bas pour fermer
(() => {
  let y0 = null,
    dy = 0;
  const s = () => $('.sheet-panel');
  document.addEventListener(
    'touchstart',
    e => {
      if (e.target.closest('.grab')) y0 = e.touches[0].clientY;
    },
    { passive: true }
  );
  document.addEventListener(
    'touchmove',
    e => {
      if (y0 === null) return;
      dy = Math.max(0, e.touches[0].clientY - y0);
      s().style.transform = `translateY(${dy}px)`;
    },
    { passive: true }
  );
  document.addEventListener('touchend', () => {
    if (y0 === null) return;
    s().style.transform = '';
    if (dy > 90) closeSheet();
    y0 = null;
    dy = 0;
  });
})();

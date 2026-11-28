'use strict';
/* src/main.js (extrait de app.js, phase 4) : connexion, démarrage, installation, garde-fous des montants.
   Script classique : partage la portée globale avec les autres fichiers, assemblés dans l'ordre par scripts/build.js. */
/* ---------- Connexion ---------- */
function netBanner() {
  $('#offline').hidden = navigator.onLine;
}
addEventListener('online', () => {
  netBanner();
  pullRemote();
});
addEventListener('offline', () => {
  netBanner();
  setSync('Hors ligne', false);
});
/* ---------- Démarrage ---------- */
delete D.miscMonth; // Dépenses rouvre sur le mois courant à chaque nouvelle session
persist(); // enregistre la migration locale (sans horodater)
buildNav();
render();
netBanner();
fetch('rates.json', { cache: 'no-cache' })
  .then(r => (r.ok ? r.json() : null))
  .then(j => {
    if (j) {
      RATES = j;
      if (!document.querySelector('#sheet.open')) render();
    }
  })
  .catch(() => {});
function tickReports() {
  const r = ensureReports(),
    n = nwAuto();
  if (r || n) save();
  if (r) reportNotify(r);
  remTick();
}
addEventListener('hashchange', () => {
  if (/^#(invite|join)=/.test(location.hash)) handleInvite();
});
if (/^#(invite|join)=/.test(location.hash)) handleInvite();
else Promise.resolve(pullRemote()).finally(() => setTimeout(tickReports, 50));
if (!me && !/^#invite=/.test(location.hash)) setTimeout(whoSheet, 400);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') Promise.resolve(pullRemote()).finally(tickReports);
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
/* Installation : bouton dédié quand Chrome propose l'installation */
var installEvt = null;
function standalone() {
  return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}
addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installEvt = e;
  if (tab === 'reglages') render();
});
addEventListener('appinstalled', () => {
  installEvt = null;
  toast('Application installée');
  if (tab === 'reglages') render();
});
function installCard() {
  if (standalone()) return '';
  return `<div class="card"><h2>${ic('plus', 18)} Installer l’application</h2>${
    installEvt
      ? `<button class="btn wide" id="installBtn">Installer sur cet appareil</button>`
      : `<p class="mut">Android / Chrome : menu ⋮ › « Installer l’application » (ou « Ajouter à l’écran d’accueil »). Si l’option n’apparaît pas, l’appli est peut-être déjà installée : cherchez « Budget » dans vos applications. iPhone / Safari : bouton Partager › « Sur l’écran d’accueil ».</p>`
  }</div>`;
}
document.addEventListener('click', async e => {
  if (!e.target.closest('#installBtn') || !installEvt) return;
  installEvt.prompt();
  try {
    await installEvt.userChoice;
  } catch {}
  installEvt = null;
  render();
});
// rafraîchissement régulier tant que l'appli est visible (récupère les modifications de l'autre téléphone)
setInterval(() => {
  if (document.visibilityState === 'visible' && !document.querySelector('#sheet.open')) pullRemote();
}, 15000);
if (typeof restoreFromIdb === 'function')
  restoreFromIdb().then(() => {
    if (document.visibilityState === 'visible') render();
  });
/* v18 (B7) : garde-fou commun sur tous les montants en euros (champs inputmode=decimal, hors taux).
   Phase de capture : s'exécute avant le gestionnaire du formulaire et peut l'arrêter.
   Infini ou > 100 000 000 € → refusé avec message ; sinon arrondi au centime dans le champ.
   Dépense ou revenu mensuel > 10 000 € → confirmation. */
const BIG_CONFIRM = { fMisc: 'cette dépense', fIncome: 'ce revenu' };
document.addEventListener(
  'submit',
  e => {
    const f = e.target;
    if (!(f instanceof HTMLFormElement)) return;
    for (const el of f.querySelectorAll('input[inputmode=decimal]')) {
      if (/rate|ratio|taux/i.test(el.name)) continue;
      const r = amountCheck(el.value);
      el.setCustomValidity('');
      if (!r.ok) {
        el.setCustomValidity(r.err);
        el.reportValidity();
        el.addEventListener('input', () => el.setCustomValidity(''), { once: true });
        e.preventDefault();
        e.stopImmediatePropagation();
        toast(r.err);
        return;
      }
      if (r.value !== null && !Number.isNaN(r.value)) el.value = String(r.value).replace('.', ',');
    }
    const what = BIG_CONFIRM[f.id],
      a = f.elements.amount && amountCheck(f.elements.amount.value).value;
    if (what && a > 10000 && !confirm(`Montant de ${eur(a)} pour ${what} : est-ce bien correct ?`)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true
);

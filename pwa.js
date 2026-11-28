'use strict';
/* v18 phase 4 : confort PWA.
   1) Changement de jour à minuit (B9) : un minuteur réarmé chaque jour et une vérification au retour
      sur l'appli (visibilitychange / focus) mettent à jour la date, le mois affiché et le rendu.
   2) Barre d'état : <meta name="theme-color"> suit le thème clair / sombre effectif.
   Les deux fonctions de calcul sont pures et testées sous Node (tests/test_pwa.js). */

/* Délai en ms jusqu'au prochain minuit local, plus une marge (1 s par défaut). */
function msToMidnight(now, margin = 1000) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  return Math.max(0, d.getTime() - now.getTime()) + margin;
}

/* Écrans à basculer quand le jour change : un sélecteur resté sur l'ancien mois courant
   (ou l'ancienne année courante) passe sur le nouveau ; un mois choisi à la main ne bouge pas. */
function dayRollover(prevDay, nowDay, sel) {
  const pm = prevDay.slice(0, 7), nm = nowDay.slice(0, 7), py = prevDay.slice(0, 4), ny = nowDay.slice(0, 4);
  return {
    changed: prevDay !== nowDay,
    monthChanged: pm !== nm,
    revMonth: sel.revMonth === pm ? nm : sel.revMonth,
    miscMonth: sel.miscMonth === pm ? nm : sel.miscMonth,
    yrSel: sel.yrSel === py ? ny : sel.yrSel
  };
}

/* Couleur de la barre d'état selon le thème effectif (mêmes valeurs que --bg dans style.css). */
const THEME_COLORS = { dark: '#0b0e14', light: '#f3f5fa' };
function effectiveTheme(attr, prefersLight) {
  if (attr === 'light' || attr === 'dark') return attr;
  return prefersLight ? 'light' : 'dark';
}

if (typeof module !== 'undefined') module.exports = { msToMidnight, dayRollover, effectiveTheme, THEME_COLORS };

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  let lastDay = typeof todayIso === 'function' ? todayIso() : null;
  let midnightTimer = null;
  let pendingRender = false;

  const checkDay = () => {
    if (typeof todayIso !== 'function') return;
    const now = todayIso();
    if (!lastDay) lastDay = now;
    if (now === lastDay) {
      if (pendingRender && !document.querySelector('#sheet.open')) {
        pendingRender = false;
        render();
      }
      return;
    }
    const sel = {
      revMonth: typeof revMonth !== 'undefined' ? revMonth : null,
      miscMonth: typeof D !== 'undefined' ? D.miscMonth : null,
      yrSel: typeof yrSel !== 'undefined' ? yrSel : null
    };
    const R = dayRollover(lastDay, now, sel);
    lastDay = now;
    if (typeof revMonth !== 'undefined') revMonth = R.revMonth;
    if (typeof D !== 'undefined' && D.miscMonth && R.miscMonth !== D.miscMonth) D.miscMonth = R.miscMonth;
    if (typeof yrSel !== 'undefined') yrSel = R.yrSel;
    // Bilans mensuels, patrimoine automatique et rappels du nouveau jour
    try {
      if (typeof tickReports === 'function') tickReports();
    } catch (e) {
      /* un échec ici ne doit pas bloquer l'affichage */
    }
    // Pas de rendu pendant une saisie : il est fait à la fermeture de la feuille
    if (document.querySelector('#sheet.open')) pendingRender = true;
    else render();
  };

  const armMidnight = () => {
    clearTimeout(midnightTimer);
    midnightTimer = setTimeout(() => {
      checkDay();
      armMidnight();
    }, msToMidnight(new Date()));
  };
  armMidnight();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkDay();
      armMidnight(); // un minuteur peut être retardé pendant la veille : on le réarme
    }
  });
  addEventListener('focus', checkDay);
  // Rendu différé : vérifié à chaque fermeture de feuille (clic ou Échap)
  document.addEventListener('click', () => setTimeout(checkDay, 0));
  document.addEventListener('keyup', e => {
    if (e.key === 'Escape') setTimeout(checkDay, 0);
  });

  /* theme-color dynamique */
  const meta = document.querySelector('meta[name="theme-color"]');
  const mq = matchMedia('(prefers-color-scheme: light)');
  const syncThemeColor = () => {
    if (!meta) return;
    const t = effectiveTheme(document.documentElement.dataset.theme, mq.matches);
    if (meta.getAttribute('content') !== THEME_COLORS[t]) meta.setAttribute('content', THEME_COLORS[t]);
  };
  syncThemeColor();
  if (mq.addEventListener) mq.addEventListener('change', syncThemeColor);
  new MutationObserver(syncThemeColor).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme']
  });
}

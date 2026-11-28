'use strict';
/* v18 phase 4 : calculs purs du changement de jour (B9) et de la couleur de barre d'état. */
const a = require('assert');
const { msToMidnight, dayRollover, effectiveTheme, THEME_COLORS } = require('../pwa.js');
// 31/12/2026 23:59:30 (heure locale) : 30 s avant minuit + 1 s de marge
a.equal(msToMidnight(new Date(2026, 11, 31, 23, 59, 30)), 31000);
a.equal(msToMidnight(new Date(2026, 11, 31, 23, 59, 30), 0), 30000);
// Minuit pile : le prochain minuit est dans 24 h
a.equal(msToMidnight(new Date(2026, 10, 28, 0, 0, 0), 0), 24 * 3600 * 1000);
// Passage d'année : les sélecteurs restés sur le mois / l'année courants basculent
let R = dayRollover('2026-12-31', '2027-01-01', { revMonth: '2026-12', miscMonth: '2026-12', yrSel: '2026' });
a.deepEqual(R, { changed: true, monthChanged: true, revMonth: '2027-01', miscMonth: '2027-01', yrSel: '2027' });
// Un mois choisi à la main (octobre) ne bouge pas
R = dayRollover('2026-12-31', '2027-01-01', { revMonth: '2026-10', miscMonth: undefined, yrSel: '2025' });
a.equal(R.revMonth, '2026-10');
a.equal(R.miscMonth, undefined);
a.equal(R.yrSel, '2025');
// Simple changement de jour dans le mois
R = dayRollover('2026-11-27', '2026-11-28', { revMonth: '2026-11', miscMonth: null, yrSel: null });
a.ok(R.changed && !R.monthChanged && R.revMonth === '2026-11');
// Thème effectif
a.equal(effectiveTheme('light', false), 'light');
a.equal(effectiveTheme('dark', true), 'dark');
a.equal(effectiveTheme(undefined, true), 'light');
a.equal(effectiveTheme(undefined, false), 'dark');
a.equal(THEME_COLORS.light, '#f3f5fa');
console.log('OK minuit + theme-color');

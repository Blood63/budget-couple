'use strict';
/* DoD rétrocompatibilité : un espace v15 complet (fictif) et un espace v1 migrent vers la version courante
   sans qu'aucune valeur saisie ne change (chaque feuille du document d'origine est retrouvée à l'identique),
   et la migration est idempotente. */
const a = require('assert');
const fs = require('fs');
const path = require('path');
const S = require('../store.js');
const leaves = (o, p = '', out = []) => {
  if (o && typeof o === 'object') {
    for (const k of Object.keys(o)) leaves(o[k], p + '/' + k, out);
  } else out.push([p, o]);
  return out;
};
const get = (o, p) => p.split('/').slice(1).reduce((x, k) => (x == null ? undefined : x[k]), o);
function same(src, label) {
  const m = S.migrateData(JSON.parse(JSON.stringify(src)));
  a.equal(m.version, S.DATA_VERSION, label + ' : version');
  // Les listes gardent tous leurs éléments, dans le même ordre, avec les mêmes valeurs saisies.
  let n = 0;
  for (const [p, v] of leaves(src)) {
    if (p === '/version') continue;
    a.deepStrictEqual(get(m, p), v, `${label} : ${p} modifié`);
    n++;
  }
  a.equal(S.canon(S.migrateData(JSON.parse(JSON.stringify(m)))), S.canon(m), label + ' : idempotence');
  return n;
}
const v15 = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'espace-v15-fictif.json'), 'utf8'));
a.equal(v15.version, 15);
const n15 = same(v15, 'v15');
const v1 = {
  names: { p1: 'Alice', p2: 'Bruno' }, ratio: 60,
  fixed: [{ id: 'f1', label: 'Loyer fictif', amount: 900.5 }],
  misc: [{ id: 'm1', date: '2026-01-03', label: 'Courses fictives', amount: 12.34 }],
  months: [{ id: 's1', month: '2026-01', a: 100, b: 50.25 }],
  goals: [{ id: 'g1', name: 'Voyage fictif', target: 3000 }]
};
// v1 : pas de champ version. Les montants et libellés saisis restent identiques.
const m1 = S.migrateData(JSON.parse(JSON.stringify(v1)));
a.equal(m1.version, S.DATA_VERSION);
a.equal(m1.fixed[0].amount, 900.5);
a.equal(m1.fixed[0].label, 'Loyer fictif');
a.equal(m1.misc[0].amount, 12.34);
a.equal(m1.months[0].b, 50.25);
a.equal(m1.goals[0].target, 3000);
a.deepEqual(m1.names, { p1: 'Alice', p2: 'Bruno' });
a.equal(m1.ratio, 60);
console.log(`OK rétrocompatibilité : v15 complet (${n15} valeurs identiques) et v1 → v${S.DATA_VERSION}`);

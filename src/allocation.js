'use strict';
/* src/allocation.js (extrait de app.js, phase 4) : répartition automatique de l’épargne et projection 48 mois.
   Script classique : partage la portée globale avec les autres fichiers, assemblés dans l'ordre par scripts/build.js. */
/* ---------- Répartition automatique ---------- */
// mois entre un mois "YYYY-MM" et une date cible "YYYY-MM" (min 1) ; sans date : 12 mois
function monthsBetween(from, to) {
  if (!to) return 12;
  const [y1, m1] = from.split('-').map(Number),
    [y2, m2] = to.split('-').map(Number);
  return Math.max(1, (y2 - y1) * 12 + m2 - m1);
}
// Part cible / part déjà économisée (initial) de chaque personne
const gShares = g => goalShares(g, D.ratio);
function initRem() {
  const rem = {};
  D.goals.forEach(g => {
    const S = gShares(g),
      T = S.p1 + S.p2,
      sv = Math.min(+g.saved || 0, T),
      r2 = x => Math.round(x * 100) / 100;
    const s1 = T ? r2((sv * S.p1) / T) : 0;
    rem[g.id] = { p1: r2(Math.max(0, S.p1 - s1)), p2: r2(Math.max(0, S.p2 - (sv - s1))) };
  });
  return rem;
}
// Répartit "amount" de la personne k pour le mois "month" ; rem[gid][k] = reste de SA part (modifié)
/* Répartition au centime exact : allocCents (finance.js) distribue des centimes entiers,
   au prorata du besoin mensuel de chaque objectif, plafonné à son reste (B8) */
function allocate(k, amount, month, rem) {
  const el = D.goals.filter(g => (g.owner === k || g.owner === 'common') && rem[g.id] && rem[g.id][k] > 0.004);
  const it = el.map(g => ({
    id: g.id,
    cap: Math.round(rem[g.id][k] * 100),
    w: rem[g.id][k] / monthsBetween(month, g.date)
  }));
  const r = allocCents(Math.round((+amount || 0) * 100), it),
    out = {};
  it.forEach(i => {
    const c = r.alloc[i.id];
    if (c > 0) {
      out[i.id] = c / 100;
      rem[i.id][k] = (i.cap - c) / 100;
    }
  });
  return { alloc: out, unassigned: r.left / 100 };
}
// Rejoue tout l'historique chronologiquement → affectations par mois + contributions par objectif
let _cmp = null,
  _cmpKey = null;
function compute(extra) {
  if (!extra) {
    const k =
      D.updated +
      ':' +
      D.months.length +
      ':' +
      D.goals.length +
      ':' +
      D.ratio +
      ':' +
      JSON.stringify(D.goals.map(g => [g.target, g.saved, g.split]));
    if (_cmpKey === k && _cmp) return _cmp;
    _cmpKey = k;
    return (_cmp = computeRaw());
  }
  return computeRaw(extra);
}
function computeRaw(extra) {
  const rem = initRem(),
    contrib = {};
  D.goals.forEach(g => {
    contrib[g.id] = { p1: 0, p2: 0 };
  });
  const res = {},
    list = [...D.months].filter(m => !extra || m.id !== extra.id);
  if (extra) list.push(extra);
  list
    .sort((a, b) => a.month.localeCompare(b.month))
    .forEach(m => {
      res[m.id] = {};
      [
        ['p1', 'a'],
        ['p2', 'b']
      ].forEach(([k, f]) => {
        let r;
        if (m.manual && m.manual[k]) {
          const al = {};
          let s = 0;
          Object.entries(m.manual[k]).forEach(([gid, v]) => {
            const R = rem[gid];
            if (R && v > 0) {
              const o = k === 'p1' ? 'p2' : 'p1',
                x = Math.min(v, R[k] + R[o]),
                own = Math.min(x, R[k]);
              al[gid] = Math.round(x * 100) / 100;
              R[k] = Math.round((R[k] - own) * 100) / 100;
              R[o] = Math.round((R[o] - (x - own)) * 100) / 100;
              s += x;
            }
          });
          r = { alloc: al, unassigned: Math.round((m[f] - s) * 100) / 100, manual: true };
        } else r = allocate(k, m[f] || 0, m.month, rem);
        Object.entries(r.alloc).forEach(([gid, v]) => (contrib[gid][k] += v));
        res[m.id][k] = r;
      });
    });
  return {
    res,
    contrib,
    saved: Object.fromEntries(
      D.goals.map(g => [g.id, Math.round(((g.saved || 0) + contrib[g.id].p1 + contrib[g.id].p2) * 100) / 100])
    )
  };
}
/* ---------- Placements : projection 48 mois ---------- */
function project(list, months = 48) {
  // intérêts composés mensuels, versement en fin de mois ; plafonds de versement et fin de période PEL respectés
  const series = [];
  let vals = list.map(p => p.capital),
    inv = list.map(p => p.capital),
    deps = list.map(p => (p.depBase != null ? +p.depBase : +p.capital || 0)),
    cash = 0;
  const startMonth = localMonth();
  const monthAt = m => {
    const d = new Date(+startMonth.slice(0, 4), +startMonth.slice(5, 7) - 1 + m, 15);
    return localMonth(d);
  };
  series.push({ total: vals.reduce((a, b) => a + b, 0), inv: inv.reduce((a, b) => a + b, 0), cash: 0 });
  for (let m = 1; m <= months; m++) {
    let excess = 0;
    vals = vals.map((v, i) => {
      const p = list[i];
      let dep = +p.monthly || 0;
      if (p.depositUntil && monthAt(m) >= p.depositUntil.slice(0, 7)) dep = 0;
      if (dep > 0 && p.cap && p.depBase != null) {
        dep = Math.min(dep, Math.max(0, p.cap - deps[i]));
        deps[i] += dep;
      }
      excess += (+p.monthly || 0) - dep;
      inv[i] += +p.monthly || 0;
      return v * (1 + p.rate / 100 / 12) + dep;
    });
    cash += excess; // poche libre non rémunérée : l'excédent n'est pas inventé en rendement
    series.push({
      total: vals.reduce((a, b) => a + b, 0) + cash,
      inv: inv.reduce((a, b) => a + b, 0),
      vals: [...vals],
      cash
    });
  }
  return series;
}

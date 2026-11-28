'use strict';
/* v18 phase 3 : calculs purs des projets du couple (reste à vivre net, simulateurs). Testables sous Node. */
const _PP = typeof module !== 'undefined' && typeof window === 'undefined' ? require('./plan.js') : null;
const _FF = typeof module !== 'undefined' && typeof window === 'undefined' ? require('./finance.js') : null;
const pr2 = x => Math.round((+x || 0) * 100) / 100,
  pc = x => Math.round((+x || 0) * 100);
const ymPlus = (ym, n) => {
  const [y, m] = String(ym).split('-').map(Number),
    t = y * 12 + (m - 1) + (+n || 0);
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
};
const pfn = n =>
  _PP && _PP[n] ? _PP[n] : _FF && _FF[n] ? _FF[n] : typeof window !== 'undefined' ? window[n] : undefined;
/* Charge annuelle active : provision lissée = montant / 12, répartie selon split (% personne 1). */
function annualShare(a) {
  const y = Math.ceil(pc(a.amount) / 12) / 100,
    sp = Math.min(100, Math.max(0, a.split == null ? 50 : +a.split));
  const p1 = pr2((y * sp) / 100);
  return { monthly: y, p1, p2: pr2(y - p1) };
}
function annualLoad(list) {
  const t = { monthly: 0, p1: 0, p2: 0 };
  (list || []).forEach(a => {
    const s = annualShare(a);
    t.monthly = pr2(t.monthly + s.monthly);
    t.p1 = pr2(t.p1 + s.p1);
    t.p2 = pr2(t.p2 + s.p2);
  });
  return t;
}
/* Mensualités des crédits encore dus. inFixed=true : déjà saisi en charges fixes, on ne le recompte pas (anti-doublon). */
function loanLoad(loans, cm, ratio) {
  const st = pfn('loanStatus'),
    t = { all: 0, p1: 0, p2: 0, common: 0, extra: 0, extraP1: 0, extraP2: 0, items: [] };
  const r = Math.min(100, Math.max(0, +ratio || 50));
  (loans || []).forEach(l => {
    if (typeof st !== 'function') return;
    const S = st(l, cm);
    if (!S || S.done || S.error) return;
    const pay = pr2((+S.payment || 0) + (+S.insurance || 0));
    if (pay <= 0) return;
    const own = l.owner === 'p1' || l.owner === 'p2' ? l.owner : 'common',
      counted = !!l.inFixed;
    let s1 = own === 'p1' ? pay : own === 'p2' ? 0 : pr2((pay * r) / 100),
      s2 = pr2(pay - s1);
    t.all = pr2(t.all + pay);
    t[own] = pr2((t[own] || 0) + pay);
    if (!counted) {
      t.extra = pr2(t.extra + pay);
      t.extraP1 = pr2(t.extraP1 + s1);
      t.extraP2 = pr2(t.extraP2 + s2);
    }
    t.items.push({ id: l.id, label: l.label || 'Crédit', pay, owner: own, inFixed: counted, p1: s1, p2: s2 });
  });
  return t;
}
/* Ajouts au reste à vivre (provision annuelle + crédits non déjà comptés). */
function livingLoad(d, cm) {
  const ann = annualLoad(d.annuals || []),
    lo = loanLoad(d.loans || [], cm, d.ratio);
  return {
    annual: ann.monthly,
    annualP1: ann.p1,
    annualP2: ann.p2,
    loan: lo.extra,
    loanP1: lo.extraP1,
    loanP2: lo.extraP2,
    loanAll: lo.all,
    total: pr2(ann.monthly + lo.extra),
    p1: pr2(ann.p1 + lo.extraP1),
    p2: pr2(ann.p2 + lo.extraP2),
    loans: lo
  };
}
/* Reste à vivre net : revenus − charges fixes − provision annuelle − crédits (hors déjà comptés) − épargne. */
function livingRest(rev, charges, saving, load, who) {
  const extra = who === 'p1' ? load.p1 : who === 'p2' ? load.p2 : load.total;
  return pr2((+rev || 0) - (+charges || 0) - (+saving || 0) - extra);
}
/* Prochains prélèvements : charges fixes, échéances annuelles, mensualités de crédit encore dues. */
function upcomingDebits(d, today, n = 8) {
  const t = today instanceof Date ? today : new Date(String(today) + 'T12:00:00');
  const y = t.getFullYear(),
    mo = t.getMonth() + 1,
    day = t.getDate(),
    cm = `${y}-${String(mo).padStart(2, '0')}`;
  const last = new Date(y, mo, 0).getDate(),
    out = [];
  const addDays = (Y, M, D) => {
    const a = Date.UTC(y, mo - 1, day),
      b = Date.UTC(Y, M - 1, D);
    return Math.round((b - a) / 864e5);
  };
  (d.fixed || [])
    .filter(f => f.day)
    .forEach(f => {
      const q =
        typeof nextChargeInDays === 'function'
          ? nextChargeInDays(f.day, day, last)
          : typeof pfn('nextChargeInDays') === 'function'
            ? pfn('nextChargeInDays')(f.day, day, last)
            : null;
      if (!q) return;
      out.push({
        kind: 'fixed',
        id: f.id,
        label: f.label || 'Charge',
        amount: +f.amount || 0,
        day: q.day,
        inDays: q.inDays
      });
    });
  (d.annuals || []).forEach(a => {
    const due = (pfn('annualNext') || (x => null))(a, cm);
    if (!due) return;
    const [Y, M] = due.split('-').map(Number),
      dd = 1,
      inD = addDays(Y, M, dd);
    if (inD > 62) return;
    out.push({
      kind: 'annual',
      id: a.id,
      label: a.label || 'Charge annuelle',
      amount: +a.amount || 0,
      day: dd,
      inDays: Math.max(0, inD),
      month: due
    });
  });
  (d.loans || []).forEach(l => {
    const S = typeof loanStatus === 'function' ? loanStatus(l, cm) : pfn('loanStatus')(l, cm);
    if (!S || S.done || S.error) return;
    const nxt = (S.rows || []).find(r => r.month >= cm);
    if (!nxt) return;
    const [Y, M] = nxt.month.split('-').map(Number),
      dd = Math.min(last, +(l.day || 1)),
      inD = addDays(Y, M, nxt.month === cm ? Math.max(day, dd) : dd);
    out.push({
      kind: 'loan',
      id: l.id,
      label: l.label || 'Crédit',
      amount: pr2((+S.payment || 0) + (+S.insurance || 0)),
      day: dd,
      inDays: Math.max(0, inD),
      month: nxt.month,
      inFixed: !!l.inFixed
    });
  });
  return out.sort((a, b) => a.inDays - b.inDays || a.label.localeCompare(b.label, 'fr')).slice(0, n);
}

const HCSF = 35,
  TRIP_CATS = [
    ['vols', 'Vols'],
    ['hebergement', 'Hébergement'],
    ['transport', 'JR Pass / Transports'],
    ['repas', 'Repas'],
    ['activites', 'Activités'],
    ['divers', 'Achats / Divers']
  ];
function toYen(eur, rate) {
  return Math.round((+eur || 0) * (+rate || 0));
}
function toEur(yen, rate) {
  return rate ? pr2((+yen || 0) / rate) : 0;
}
function tripAmount(x, defRate) {
  const rate = +(x.rate || defRate) || 0;
  return x.currency === 'JPY'
    ? { eur: toEur(x.amount, rate), jpy: Math.round(+x.amount || 0), rate }
    : { eur: pr2(x.amount), jpy: toYen(x.amount, rate), rate };
}
function tripDash(sim, exps, saved) {
  const rate = +(sim && sim.rate) || 0,
    budget = pr2(sim && sim.budgetEur),
    env = Object.assign({}, sim && sim.env);
  const tot = { eur: 0, jpy: 0, pre: 0, on: 0, by: {} };
  TRIP_CATS.forEach(([k]) => (tot.by[k] = { eur: 0, jpy: 0 }));
  (exps || []).forEach(x => {
    const t = tripAmount(x, rate);
    tot.eur = pr2(tot.eur + t.eur);
    tot.jpy += t.jpy;
    if (x.preDepart) tot.pre = pr2(tot.pre + t.eur);
    else tot.on = pr2(tot.on + t.eur);
    const c = tot.by[x.cat] || (tot.by[x.cat] = { eur: 0, jpy: 0 });
    c.eur = pr2(c.eur + t.eur);
    c.jpy += t.jpy;
  });
  const envEur = pr2(TRIP_CATS.reduce((s, [k]) => s + (+env[k] || 0), 0));
  const leftEur = pr2(budget - tot.eur),
    leftJpy = toYen(budget, rate) - tot.jpy,
    need = pr2(Math.max(0, budget - (+saved || 0)));
  return {
    rate,
    budget,
    budgetJpy: toYen(budget, rate),
    saved: pr2(saved),
    need,
    spent: tot,
    leftEur,
    leftJpy,
    envEur,
    env
  };
}
function monthsNeeded(amount, effort) {
  const a = Math.max(0, pr2(amount)),
    e = +effort || 0;
  if (a <= 0) return 0;
  if (e <= 0) return null;
  return Math.ceil((a - 1e-9) / e);
}
function aptSim(p) {
  const price = pr2(p.price),
    kind = p.kind === 'neuf' ? 'neuf' : 'ancien';
  const nr = p.notary === '' || p.notary == null ? (kind === 'neuf' ? 2.5 : 7.5) : Math.max(0, +p.notary || 0);
  const notary = pr2((price * nr) / 100),
    extras = pr2(p.extras),
    total = pr2(price + notary + extras);
  const deposit = pr2(p.deposit),
    target = pr2(p.depositTarget || p.deposit);
  /* v18.1 : l'emprunt se calcule sur l'apport retenu pour l'achat. Par défaut (« target »), on achète une fois
     l'apport cible réuni (le simulateur annonce cette date) ; « now » garde l'apport déjà disponible. */
  const buyAt = p.buyAt === 'now' ? 'now' : 'target',
    depositUsed = buyAt === 'now' ? deposit : Math.max(deposit, target),
    borrowed = Math.max(0, pr2(total - depositUsed));
  const years = Math.max(1, Math.round(+p.years || 25)),
    n = years * 12,
    rate = +p.rate || 0,
    insR = +p.insurance || 0;
  const pay = borrowed ? pfn('loanPayment')(borrowed, rate, n) : 0,
    insM = pr2((borrowed * insR) / 100 / 12),
    monthly = pr2(pay + insM);
  const totalIns = pr2(insM * n),
    totalPaid = pr2(pay * n + totalIns),
    cost = pr2(totalPaid - borrowed);
  const net = +p.netIncome || 0,
    exist = +p.existingLoan || 0,
    debt = net ? pr2(((exist + monthly) / net) * 100) : 0;
  const cap = pr2(Math.max(0, (net * HCSF) / 100 - exist)),
    i = rate / 1200,
    f = i ? i / (1 - Math.pow(1 + i, -n)) : 1 / n,
    insF = insR / 1200;
  const maxLoan = f + insF > 0 ? Math.floor((cap / (f + insF)) * 100) / 100 : 0;
  const gap = Math.max(0, pr2(target - deposit)),
    effort = +p.effort || 0,
    toDeposit = monthsNeeded(gap, effort);
  const cm = p.month || '2026-11',
    reach = toDeposit == null ? null : ymPlus(cm, toDeposit);
  return {
    price,
    kind,
    notaryRate: nr,
    notary,
    extras,
    total,
    deposit,
    depositTarget: target,
    buyAt,
    depositUsed,
    borrowed,
    years,
    months: n,
    rate,
    insurance: insR,
    payment: pay,
    insMonthly: insM,
    monthly,
    totalInsurance: totalIns,
    totalPaid,
    creditCost: cost,
    netIncome: net,
    existingLoan: exist,
    debtRatio: debt,
    conform: debt <= HCSF + 1e-9,
    hcsf: HCSF,
    maxPayment: cap,
    maxLoan,
    gap,
    effort,
    monthsToDeposit: toDeposit,
    reachMonth: reach
  };
}
function goalOrder(goals) {
  return [...(goals || [])]
    .map((g, i) => ({ g, i, p: g.priority == null ? i + 1 : +g.priority }))
    .sort((a, b) => a.p - b.p || a.i - b.i)
    .map((x, k) => ({ ...x.g, priority: k + 1 }));
}
function setPriority(goals, id, dir) {
  const L = goalOrder(goals),
    k = L.findIndex(g => g.id === id);
  if (k < 0) return L;
  const j = dir === 'up' ? k - 1 : k + 1;
  if (j < 0 || j >= L.length) return L;
  [L[k], L[j]] = [L[j], L[k]];
  return L.map((g, i) => ({ ...g, priority: i + 1 }));
}
function projectGoals(goals, saved, effort, cm) {
  const L = goalOrder(goals),
    ind = [];
  L.forEach(g => {
    const left = pr2(Math.max(0, (+g.target || 0) - (+saved[g.id] || 0))),
      eff = +effort[g.id] || 0,
      m = monthsNeeded(left, eff);
    ind.push({
      id: g.id,
      name: g.name,
      priority: g.priority,
      left,
      effort: eff,
      months: m,
      done: left <= 0,
      reach: m == null ? null : ymPlus(cm, m)
    });
  });
  const state = L.map(g => ({
    id: g.id,
    name: g.name,
    priority: g.priority,
    left: pr2(Math.max(0, (+g.target || 0) - (+saved[g.id] || 0))),
    base: +effort[g.id] || 0,
    doneAt: null
  }));
  let month = 0,
    free = 0,
    guard = 0;
  state.forEach(g => {
    if (g.left <= 0.004) {
      g.left = 0;
      g.doneAt = 0;
      free = pr2(free + g.base);
    }
  });
  while (state.some(g => g.left > 0.004) && guard++ < 600) {
    month++;
    const active = state.filter(g => g.left > 0.004);
    if (!active.length) break;
    const first = active[0];
    first.left = pr2(first.left - (first.base + free));
    active.slice(1).forEach(g => {
      g.left = pr2(g.left - g.base);
    });
    // Tout objectif atteint ce mois-ci (le n° 1 ou un suivant plus rapide) libère son effort pour le n° 1 actif.
    active.forEach(g => {
      if (g.left <= 0.004 && g.doneAt == null) {
        g.left = 0;
        g.doneAt = month;
        free = pr2(free + g.base);
      }
    });
  }
  const cas = state.map((g, i) => {
    const indM = ind[i].months,
      m = g.left > 0.004 ? null : g.doneAt || 0;
    return {
      id: g.id,
      name: g.name,
      priority: g.priority,
      left: ind[i].left,
      effort: ind[i].effort,
      months: m,
      done: ind[i].done,
      reach: m == null ? null : ymPlus(cm, m),
      independent: indM,
      gained: indM != null && m != null ? Math.max(0, indM - m) : null
    };
  });
  return { order: L, independent: ind, cascade: cas };
}
function yearIncomes(d, Y, nMonths) {
  const o = { p1: 0, p2: 0, total: 0 };
  (d.incomes || []).forEach(i => {
    const k = i.person === 'p2' ? 'p2' : 'p1';
    let v = 0;
    if (i.recurring) v = pr2((+i.amount || 0) * nMonths);
    else if (String(i.month || '').startsWith(String(Y))) v = pr2(i.amount);
    o[k] = pr2(o[k] + v);
    o.total = pr2(o.total + v);
  });
  return o;
}
function yearAnnualPaid(d, Y) {
  return pr2((d.annuals || []).filter(a => +a.paidYear === +Y).reduce((s, a) => s + (+a.amount || 0), 0));
}
function yearLoanInterest(d, Y) {
  const ly = pfn('loanYears'),
    ls = pfn('loanSchedule');
  let interest = 0,
    insurance = 0;
  (d.loans || []).forEach(l => {
    if (typeof ls !== 'function') return;
    const S = ls(l);
    if (!S || S.error || !S.rows.length) return;
    const row = (ly(S) || []).find(x => String(x.year) === String(Y));
    if (row) {
      interest = pr2(interest + row.int);
      insurance = pr2(insurance + row.ins);
    }
  });
  return { interest, insurance, total: pr2(interest + insurance) };
}
function yearEnrich(d, Y, today) {
  const B = pfn('yearReport')(d, String(Y), today),
    inc = yearIncomes(d, Y, B.months),
    ann = yearAnnualPaid(d, Y),
    lo = yearLoanInterest(d, Y);
  const sav = B.savings.total,
    savingRate = inc.total ? pr2((sav / inc.total) * 100) : null;
  return Object.assign({}, B, { incomes: inc, annualPaid: ann, loanInt: lo, savingRate });
}
function deltaVal(a, b) {
  return { from: b, to: a, eur: pr2((+a || 0) - (+b || 0)), pct: b ? pr2((((+a || 0) - (+b || 0)) / b) * 100) : null };
}
function yearDelta(cur, prev) {
  const has =
    prev &&
    ((prev.incomes && prev.incomes.total) ||
      (prev.savings && prev.savings.total) ||
      (prev.misc && prev.misc.total) ||
      prev.annualPaid ||
      (prev.loanInt && prev.loanInt.interest));
  const z = {
    incomes: { total: 0 },
    savings: { total: 0 },
    fixed: 0,
    annualPaid: 0,
    loanInt: { interest: 0 },
    savingRate: null,
    months: 0
  };
  const p = prev || z;
  return {
    empty: !has,
    incomes: deltaVal(cur.incomes.total, p.incomes.total),
    savings: deltaVal(cur.savings.total, p.savings.total),
    fixed: deltaVal(cur.fixed, p.fixed),
    annualPaid: deltaVal(cur.annualPaid, p.annualPaid),
    loanInt: deltaVal(cur.loanInt.interest, p.loanInt.interest),
    savingRate: {
      from: p.savingRate,
      to: cur.savingRate,
      eur: pr2((+cur.savingRate || 0) - (+p.savingRate || 0)),
      pct:
        p.savingRate || p.savingRate === 0
          ? pr2((((+cur.savingRate || 0) - (+p.savingRate || 0)) / Math.abs(p.savingRate || 1e-9)) * 100)
          : null
    }
  };
}
function carCompare(p) {
  const price = pr2(p.price),
    hold = Math.max(1, Math.round(+p.hold || 48)),
    resale = pr2(p.resale),
    opp = +p.opp || 0;
  const cashOpp = pr2(((price * opp) / 100) * (hold / 12)),
    cashNet = pr2(price + cashOpp - resale);
  const down = pr2(p.down),
    borrowed = Math.max(0, pr2(price - down)),
    rate = +p.rate || 0,
    insR = +p.loanIns || 0;
  const pay = borrowed ? pfn('loanPayment')(borrowed, rate, hold) : 0,
    insM = pr2((borrowed * insR) / 100 / 12),
    monthly = pr2(pay + insM);
  const interest = pr2(pay * hold - borrowed),
    insTot = pr2(insM * hold),
    loanCost = pr2(interest + insTot),
    loanNet = pr2(down + monthly * hold - resale);
  const up = pr2(p.loaUpfront),
    rent = pr2(p.loaRent),
    option = pr2(p.loaOption),
    buy = !!p.loaBuy;
  const loaTotal = pr2(up + rent * hold + (buy ? option : 0) - (buy ? resale : 0));
  const opts = [
    {
      key: 'cash',
      label: 'Comptant',
      upfront: price,
      monthly: 0,
      cost: pr2(price + cashOpp),
      resale,
      net: cashNet,
      rav: 0,
      detail: { opportunity: cashOpp }
    },
    {
      key: 'loan',
      label: 'Crédit auto',
      upfront: down,
      monthly,
      cost: pr2(down + monthly * hold),
      resale,
      net: loanNet,
      rav: monthly,
      detail: { borrowed, interest, insurance: insTot, payment: pay, loanCost }
    },
    {
      key: 'loa',
      label: buy ? 'LOA (rachat)' : 'LOA (restitution)',
      upfront: up,
      monthly: rent,
      cost: pr2(up + rent * hold + (buy ? option : 0)),
      resale: buy ? resale : 0,
      net: loaTotal,
      rav: rent,
      detail: { option: buy ? option : 0, buy }
    }
  ];
  const best = opts.reduce((a, b) => (a.net <= b.net ? a : b));
  return { price, hold, resale, opts, best: best.key };
}
if (typeof module !== 'undefined')
  module.exports = {
    annualShare,
    annualLoad,
    loanLoad,
    livingLoad,
    livingRest,
    upcomingDebits,
    pr2,
    HCSF,
    toYen,
    toEur,
    tripAmount,
    tripDash,
    TRIP_CATS,
    monthsNeeded,
    aptSim,
    goalOrder,
    setPriority,
    projectGoals,
    yearIncomes,
    yearAnnualPaid,
    yearLoanInterest,
    yearEnrich,
    yearDelta,
    deltaVal,
    carCompare
  };

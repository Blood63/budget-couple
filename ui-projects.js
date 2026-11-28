'use strict';
/* v18 phase 3 : affichage du reste à vivre net et des projets (branchement minimal depuis app.js). */
function ravLoad(m) {
  return typeof livingLoad === 'function'
    ? livingLoad(D, m || curMonth())
    : { annual: 0, annualP1: 0, annualP2: 0, loan: 0, loanP1: 0, loanP2: 0, total: 0, p1: 0, p2: 0 };
}
function summaryNet(k, m) {
  const s = summary(k, m),
    L = ravLoad(m),
    extra = k === 'p1' ? L.p1 : L.p2;
  s.ann = k === 'p1' ? L.annualP1 : L.annualP2;
  s.loan = k === 'p1' ? L.loanP1 : L.loanP2;
  s.rest = roundCents(s.rev - s.ch - s.ep - extra);
  return s;
}
function ravLines(s) {
  const bits = [];
  if (s.ann) bits.push(`provision annuelle ${eur(s.ann)}`);
  if (s.loan) bits.push(`crédits ${eur(s.loan)}`);
  if (!bits.length) return '';
  return `<p class="rav-break mut">Dont ${bits.join(' · ')} (hors charges déjà saisies).</p>`;
}
function ravHeroDetail(c) {
  if (!(c.ann || c.loan)) return '';
  return `<p class="rav-break">Revenus ${eur(c.rev)} − charges ${eur(c.ch)}${c.ann ? ` − provision annuelle ${eur(c.ann)}` : ''}${c.loan ? ` − crédits ${eur(c.loan)}` : ''}${c.ep ? ` − épargne ${eur(c.ep)}` : ''}
   = reste à vivre net.</p>`;
}
function coupleSummary(m) {
  const a = summaryNet('p1', m),
    b = summaryNet('p2', m),
    L = ravLoad(m);
  const c = { rev: a.rev + b.rev, ch: a.ch + b.ch, ep: a.ep + b.ep, mi: a.mi + b.mi, ann: L.annual, loan: L.loan };
  c.rest = roundCents(c.rev - c.ch - c.ep - L.total);
  c.pct = c.rev ? (c.ep / c.rev) * 100 : 0;
  return { a, b, c, L };
}
/* Valeur d’un champ numérique au format français (virgule décimale), échappée. */
const fv = v => esc(v === null || v === undefined ? '' : String(v).replace('.', ','));
/* Nombres affichés à la française : 1 décimale au plus, virgule. */
const dec1 = n => (+n || 0).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const pct1 = n => `${dec1(n)}\u00a0%`;
const yen = n => `${Math.round(+n || 0).toLocaleString('fr-FR')} ¥`;
function projectsHubLinks() {
  return `<nav class="proj-links" aria-label="Projets du couple">
  <button type="button" class="card proj-card" data-goto="appart"><b>Apport appartement</b><small class="mut">Frais de notaire, mensualité, taux d’endettement 35 %</small></button>
  <button type="button" class="card proj-card" data-goto="japon"><b>Voyage au Japon</b><small class="mut">Budget en yens ¥, enveloppes et dépenses</small></button>
  <button type="button" class="card proj-card" data-goto="voiture"><b>Projet voiture</b><small class="mut">Comptant, crédit ou LOA côte à côte</small></button>
</nav>`;
}
function vProjets() {
  return `${sec('Projets du couple')}<p class="mut">Simulateurs pour vos grands projets, sans encombrer l’accueil. Les calculs restent sur cet appareil, rien n’est envoyé à l’extérieur.</p>
  ${projectsHubLinks()}`;
}
function vAppart() {
  const cur = aptPrefill(),
    S = aptSim(Object.assign({ month: curMonth(), netIncome: cur.netIncome, existingLoan: cur.existingLoan }, cur));
  const badge = S.borrowed
    ? `<p class="${S.conform ? 'pos' : 'neg'}" role="status">${S.conform ? 'Conforme ≤ 35 %' : 'Dépassement'} · endettement projeté ${pct1(S.debtRatio)} (HCSF ${S.hcsf} %)</p>`
    : '';
  /* Comparaison avec l'autre moment d'achat (lecture seule, mêmes hypothèses). */
  const A = aptSim(
    Object.assign({ month: curMonth(), netIncome: cur.netIncome, existingLoan: cur.existingLoan }, cur, {
      buyAt: S.buyAt === 'now' ? 'target' : 'now'
    })
  );
  const aptAlt =
    A.borrowed !== S.borrowed || A.monthly !== S.monthly
      ? `<p class="mut apt-alt">Pour comparaison, ${A.buyAt === 'now' ? 'en achetant maintenant avec l’apport actuel' : 'en achetant à l’apport cible'} (${eur(A.depositUsed)}) : emprunt ${eur(A.borrowed)}, mensualité ${eur(A.monthly)}, endettement ${pct1(A.debtRatio)}.</p>`
      : '';
  const reach =
    S.monthsToDeposit == null
      ? 'Indiquez un effort d’épargne pour estimer la date d’apport.'
      : !S.monthsToDeposit
        ? `Apport cible déjà atteint.`
        : `Atteinte de l’apport estimée en ${S.monthsToDeposit} mois (${monthLabel(S.reachMonth)}).`;
  return `<p><button type="button" class="link" data-goto="projets">← Projets</button></p>
  ${sec('Simulateur apport appartement')}
  <form id="fApt" class="card">
    <div class="f2"><label>Prix du bien (€)<input name="price" inputmode="decimal" value="${fv(cur.price ?? '')}" required></label>
      <label>Type d’achat<select name="kind"><option value="ancien" ${cur.kind !== 'neuf' ? 'selected' : ''}>Ancien (~7,5 %)</option><option value="neuf" ${cur.kind === 'neuf' ? 'selected' : ''}>Neuf (~2,5 %)</option></select></label></div>
    <div class="f2"><label>Frais de notaire (%)<input name="notary" inputmode="decimal" value="${fv(cur.notary ?? '')}" placeholder="${cur.kind === 'neuf' ? '2,5' : '7,5'}"></label>
      <label>Frais annexes / garantie (€)<input name="extras" inputmode="decimal" value="${fv(cur.extras ?? '')}" placeholder="0"></label></div>
    <div class="f2"><label>Apport actuel (€)<input name="deposit" inputmode="decimal" value="${fv(cur.deposit ?? '')}"></label>
      <label>Apport cible (€)<input name="depositTarget" inputmode="decimal" value="${fv(cur.depositTarget ?? '')}"></label></div>
    <div class="f2"><label>Moment de l’achat simulé<select name="buyAt"><option value="target" ${S.buyAt === 'target' ? 'selected' : ''}>À l’apport cible (par défaut)</option><option value="now" ${S.buyAt === 'now' ? 'selected' : ''}>Maintenant, avec l’apport actuel</option></select></label></div>
    <div class="f2"><label>Taux d’intérêt annuel (%)<input name="rate" inputmode="decimal" value="${fv(cur.rate ?? '3,5')}"></label>
      <label>Assurance emprunteur (% / an)<input name="insurance" inputmode="decimal" value="${fv(cur.insurance ?? '0,34')}"></label></div>
    <div class="f2"><label>Durée<select name="years">${[15, 20, 25].map(y => `<option value="${y}" ${+cur.years === y || (!cur.years && y === 25) ? 'selected' : ''}>${y} ans</option>`).join('')}</select></label>
      <label>Effort d’épargne mensuel (€)<input name="effort" inputmode="decimal" value="${fv(cur.effort ?? '')}"></label></div>
    <div class="f2"><label>Revenus nets mensuels du couple (€)<input name="netIncome" inputmode="decimal" value="${fv(cur.netIncome ?? '')}"></label>
      <label>Crédits en cours (€ / mois)<input name="existingLoan" inputmode="decimal" value="${fv(cur.existingLoan ?? '')}"></label></div>
    <div class="row-b"><button class="btn">Enregistrer et calculer</button><button type="button" class="btn ghost" id="aptReset">Réinitialiser</button></div>
  </form>
  <div class="card" id="aptResult"><h2>Résultat</h2>
    <ul class="bal-l">
      <li><span>Frais de notaire estimés</span><b>${eur(S.notary)}</b><small>${pct1(S.notaryRate)}</small></li>
      <li><span>Besoin total à financer</span><b>${eur(S.total)}</b></li>
      <li><span>Apport retenu pour le calcul</span><b>${eur(S.depositUsed)}</b><small>${S.buyAt === 'now' ? 'apport actuel (achat maintenant)' : S.depositUsed > S.deposit ? 'apport cible (achat une fois l’apport réuni)' : 'apport actuel (la cible est déjà atteinte)'}</small></li>
      <li><span>Montant emprunté</span><b>${eur(S.borrowed)}</b></li>
      <li><span>Mensualité (capital + intérêts + assurance)</span><b>${eur(S.monthly)}</b><small>${eur(S.payment)} + ${eur(S.insMonthly)} d’assurance</small></li>
      <li><span>Coût total du crédit</span><b>${eur(S.creditCost)}</b></li>
      <li><span>Capacité d’emprunt max. à 35 %</span><b>${eur(S.maxLoan)}</b><small>mensualité max. ${eur(S.maxPayment)}</small></li>
    </ul>${badge}<p class="mut">${reach}</p>${aptAlt}
    <p class="mut">Simulation indicative à partir de vos hypothèses, ni offre de prêt ni conseil en investissement ou en financement.</p></div>`;
}
function aptPrefill() {
  const c = Object.assign({}, D.aptSim || {}),
    S = typeof coupleSummary === 'function' ? coupleSummary(curMonth()) : null;
  const L = typeof livingLoad === 'function' ? livingLoad(D, curMonth()) : {},
    g = (D.goals || []).find(x => /apport|appartement/i.test(x.name || ''));
  const C = typeof compute === 'function' ? compute() : { saved: {} };
  const saved = g ? C.saved[g.id] || 0 : null,
    m = (D.months || []).filter(x => x.month <= curMonth()).sort((a, b) => b.month.localeCompare(a.month))[0];
  const empty = v => v === undefined || v === null || v === '';
  if (empty(c.deposit) && saved != null) c.deposit = saved;
  if (empty(c.depositTarget) && g) c.depositTarget = g.target;
  if (empty(c.effort) && m) c.effort = roundCents((+m.a || 0) + (+m.b || 0));
  if (empty(c.netIncome) && S) c.netIncome = roundCents(S.c.rev);
  if (empty(c.existingLoan)) c.existingLoan = L.loanAll || 0;
  if (empty(c.rate)) c.rate = 3.5;
  if (empty(c.insurance)) c.insurance = 0.34;
  if (empty(c.years)) c.years = 25;
  return c;
}
function saveApt(F) {
  const v = fd(F);
  D.aptSim = {
    price: num(v.price),
    kind: v.kind === 'neuf' ? 'neuf' : 'ancien',
    buyAt: v.buyAt === 'now' ? 'now' : 'target',
    notary: v.notary === '' ? '' : num(v.notary),
    extras: num(v.extras),
    deposit: num(v.deposit),
    depositTarget: num(v.depositTarget),
    rate: num(v.rate),
    insurance: num(v.insurance),
    years: +v.years || 25,
    effort: num(v.effort),
    netIncome: num(v.netIncome),
    existingLoan: num(v.existingLoan)
  };
  save();
  render();
  toast('Simulation enregistrée');
}
function vJapon() {
  const sim = Object.assign(
    { name: 'Voyage au Japon', currency: 'JPY', symbol: '¥', rate: 165, budgetEur: '', goalId: '', env: {} },
    D.tripSim || {}
  );
  const g =
    (D.goals || []).find(x => x.id === sim.goalId) || (D.goals || []).find(x => /japon|voyage/i.test(x.name || ''));
  const C = typeof compute === 'function' ? compute() : { saved: {} },
    saved = g ? C.saved[g.id] || 0 : 0;
  if (!sim.budgetEur && g) sim.budgetEur = g.target;
  const dash = tripDash(sim, D.tripExp || [], saved);
  const env = sim.env || {};
  return `<p><button type="button" class="link" data-goto="projets">← Projets</button></p>
  ${sec('Voyage au Japon')}
  <form id="fTrip" class="card">
    <div class="f2"><label>Nom du voyage<input name="name" value="${esc(sim.name || 'Voyage au Japon')}"></label>
      <label>Taux de référence (1 € = … ¥)<input name="rate" inputmode="decimal" value="${fv(sim.rate ?? 165)}" required></label></div>
    <div class="f2"><label>Budget global (€)<input name="budgetEur" inputmode="decimal" value="${fv(sim.budgetEur ?? '')}"></label>
      <label>Objectif lié<select name="goalId"><option value="">Aucun</option>${(D.goals || []).map(x => `<option value="${esc(x.id)}" ${g && g.id === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label></div>
    <p class="mut">Enveloppes en euros (optionnel)</p>
    <div class="f2">${TRIP_CATS.map(([k, n]) => `<label>${esc(n)} (€)<input name="env-${k}" inputmode="decimal" value="${fv(env[k] ?? '')}"></label>`).join('')}</div>
    <button class="btn">Enregistrer le voyage</button>
  </form>
  <div class="card" id="tripDash"><h2>Tableau de bord</h2>
    <ul class="bal-l">
      <li><span>Budget cible</span><b>${eur(dash.budget)}</b><small>${yen(dash.budgetJpy)}</small></li>
      <li><span>Épargné (objectif lié)</span><b>${eur(dash.saved)}</b><small>reste à épargner ${eur(dash.need)}</small></li>
      <li><span>Dépenses avant départ</span><b>${eur(dash.spent.pre)}</b></li>
      <li><span>Dépenses sur place</span><b>${eur(dash.spent.on)}</b></li>
      <li><span>Dépensé au total</span><b>${eur(dash.spent.eur)}</b><small>${yen(dash.spent.jpy)}</small></li>
      <li><span>Solde restant</span><b>${eur(dash.leftEur)}</b><small>${yen(dash.leftJpy)}</small></li>
    </ul>
    <h3>Par enveloppe</h3>
    <ul class="bal-l">${TRIP_CATS.map(([k, n]) => {
      const s = dash.spent.by[k] || { eur: 0, jpy: 0 },
        cap = +env[k] || 0;
      return `<li><span>${esc(n)}</span><b>${eur(s.eur)}</b><small>${yen(s.jpy)}${cap ? ` / ${eur(cap)}` : ''}</small></li>`;
    }).join('')}</ul>
  </div>
  <form id="fTripExp" class="card"><h2>Ajouter une dépense</h2>
    <label>Libellé<input name="label" required placeholder="ex. Vols Paris–Tokyo"></label>
    <div class="f2"><label>Montant<input name="amount" inputmode="decimal" required></label>
      <label>Devise<select name="currency"><option value="EUR">Euro (€)</option><option value="JPY" selected>Yen (¥)</option></select></label></div>
    <div class="f2"><label>Catégorie<select name="cat">${TRIP_CATS.map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join('')}</select></label>
      <label>Date<input name="date" type="date" value="${todayIso()}"></label></div>
    <label>Taux exact de la transaction (facultatif, sinon ${sim.rate || 165} ¥)<input name="rate" inputmode="decimal" placeholder="ex. 164,2"></label>
    <label class="chk"><input type="checkbox" name="preDepart"> Dépense avant départ (vols, hôtels…)</label>
    <label class="chk"><input type="checkbox" name="inBudget"> Aussi dans le budget du mois (sinon financé par l’enveloppe épargnée, sans impacter le reste à vivre)</label>
    <button class="btn">Ajouter</button>
  </form>
  <div class="list">${
    (D.tripExp || [])
      .map(x => {
        const t = tripAmount(x, sim.rate);
        return `<div class="item"><span class="grow"><b>${esc(x.label)}</b><small>${esc((TRIP_CATS.find(c => c[0] === x.cat) || [])[1] || x.cat)} · ${x.preDepart ? 'avant départ' : 'sur place'}${x.inBudget ? ' · budget du mois' : ''} · ${x.date || ''}</small></span>
      <span class="num">${x.currency === 'JPY' ? yen(t.jpy) : eur(t.eur)}<small class="mut">${x.currency === 'JPY' ? eur(t.eur) : yen(t.jpy)}</small></span>
      <button type="button" class="icon-btn" data-del-trip="${esc(x.id)}" aria-label="Supprimer ${esc(x.label)}">${ic('trash', 16)}</button></div>`;
      })
      .join('') || '<p class="mut">Aucune dépense de voyage pour l’instant.</p>'
  }</div>`;
}
function saveTrip(F) {
  const v = fd(F),
    env = {};
  TRIP_CATS.forEach(([k]) => {
    const n = num(v['env-' + k]);
    if (n) env[k] = n;
  });
  D.tripSim = {
    name: (v.name || 'Voyage au Japon').trim(),
    currency: 'JPY',
    symbol: '¥',
    rate: num(v.rate) || 165,
    budgetEur: num(v.budgetEur),
    goalId: v.goalId || '',
    env
  };
  save();
  render();
  toast('Voyage enregistré');
}
function addTripExp(F) {
  const v = fd(F),
    sim = D.tripSim || {},
    o = {
      id: uid(),
      label: v.label.trim(),
      amount: num(v.amount),
      currency: v.currency === 'EUR' ? 'EUR' : 'JPY',
      cat: v.cat || 'divers',
      date: v.date || todayIso(),
      rate: v.rate === '' ? undefined : num(v.rate),
      preDepart: !!F.preDepart?.checked,
      inBudget: !!F.inBudget?.checked
    };
  if (!(o.amount > 0)) return toast('Indiquez un montant');
  D.tripExp = D.tripExp || [];
  D.tripExp.push(o);
  if (o.inBudget) {
    const t = tripAmount(o, sim.rate || 165);
    D.misc.push({
      id: uid(),
      date: o.date,
      label: o.label,
      amount: t.eur,
      category: 'autre',
      paidBy: 'joint',
      for: 'common',
      tripExpId: o.id
    });
  }
  save();
  render();
  toast('Dépense ajoutée');
}
function delTripExp(id) {
  const x = (D.tripExp || []).find(e => e.id === id);
  if (!x) return;
  if (!confirm(`Supprimer « ${x.label} » ?`)) return;
  D.tripExp = D.tripExp.filter(e => e.id !== id);
  D.misc = (D.misc || []).filter(m => m.tripExpId !== id);
  save();
  render();
  toast('Dépense supprimée');
}
function vVoiture() {
  const c = Object.assign({ hold: 48, opp: 2, rate: 5.5, loanIns: 0.8, loaBuy: true }, D.carSim || {});
  const S = carCompare(c);
  const rows = [
    ['Sortie initiale', o => eur(o.upfront)],
    ['Mensualité', o => (o.monthly ? eur(o.monthly) : '—')],
    ['Coût cumulé', o => eur(o.cost)],
    ['Revente estimée', o => (o.resale ? eur(o.resale) : '—')],
    ['Coût net', o => eur(o.net)],
    ['Impact reste à vivre', o => (o.rav ? eur(o.rav) + ' / mois' : 'aucun')]
  ];
  return `<p><button type="button" class="link" data-goto="projets">← Projets</button></p>
  ${sec('Comparateur projet voiture')}
  <form id="fCar" class="card">
    <div class="f2"><label>Prix du véhicule (€)<input name="price" inputmode="decimal" value="${fv(c.price ?? '')}" required></label>
      <label>Durée de détention<select name="hold"><option value="36" ${+c.hold === 36 ? 'selected' : ''}>36 mois</option><option value="48" ${+c.hold !== 36 ? 'selected' : ''}>48 mois</option></select></label></div>
    <div class="f2"><label>Valeur de revente estimée (€)<input name="resale" inputmode="decimal" value="${fv(c.resale ?? '')}"></label>
      <label>Taux d’épargne perdu (%)<input name="opp" inputmode="decimal" value="${fv(c.opp ?? 2)}"></label></div>
    <h3>Crédit auto</h3>
    <div class="f2"><label>Apport (€)<input name="down" inputmode="decimal" value="${fv(c.down ?? '')}"></label>
      <label>Taux du crédit (%)<input name="rate" inputmode="decimal" value="${fv(c.rate ?? 5.5)}"></label></div>
    <label>Assurance emprunteur (% / an)<input name="loanIns" inputmode="decimal" value="${fv(c.loanIns ?? 0.8)}"></label>
    <h3>LOA</h3>
    <div class="f2"><label>Premier loyer majoré (€)<input name="loaUpfront" inputmode="decimal" value="${fv(c.loaUpfront ?? '')}"></label>
      <label>Loyer mensuel (€)<input name="loaRent" inputmode="decimal" value="${fv(c.loaRent ?? '')}"></label></div>
    <div class="f2"><label>Option d’achat finale (€)<input name="loaOption" inputmode="decimal" value="${fv(c.loaOption ?? '')}"></label>
      <label>En fin de contrat<select name="loaBuy"><option value="1" ${c.loaBuy !== false ? 'selected' : ''}>Rachat</option><option value="0" ${c.loaBuy === false ? 'selected' : ''}>Restitution</option></select></label></div>
    <button class="btn">Comparer</button>
  </form>
  <div class="card" id="carResult"><h2>Comparaison</h2>
    <div class="tbl-w" tabindex="0" role="region" aria-label="Comparateur comptant, crédit et LOA">
      <table class="tbl cmp-table stack" role="table"><caption class="sr-only">Coût des trois options de financement</caption>
        <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Poste</th>${S.opts.map(o => `<th scope="col" role="columnheader">${esc(o.label)}${S.best === o.key ? ' (le plus avantageux)' : ''}</th>`).join('')}</tr></thead>
        <tbody role="rowgroup">${rows.map(([lab, fmt]) => `<tr role="row"><th scope="row" role="rowheader">${lab}</th>${S.opts.map(o => `<td class="num" role="cell" data-label="${esc(o.label)}${S.best === o.key ? ' (le plus avantageux)' : ''}">${fmt(o)}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
    </div>
    <p class="mut">Le coût net inclut la revente si vous gardez le véhicule (comptant, crédit, ou LOA avec rachat). En restitution, la revente n’est pas comptée.</p>
  </div>`;
}
function saveCar(F) {
  const v = fd(F);
  D.carSim = {
    price: num(v.price),
    hold: +v.hold || 48,
    resale: num(v.resale),
    opp: num(v.opp),
    down: num(v.down),
    rate: num(v.rate),
    loanIns: num(v.loanIns),
    loaUpfront: num(v.loaUpfront),
    loaRent: num(v.loaRent),
    loaOption: num(v.loaOption),
    loaBuy: v.loaBuy !== '0'
  };
  save();
  render();
  toast('Comparaison enregistrée');
}
function plannedEffort(g, saved, cm) {
  const target = +g.target || 0,
    left = Math.max(0, target - (+saved || 0));
  if (!g.date) return 0;
  const span = typeof monthsBetween === 'function' ? monthsBetween(cm, g.date) : 0;
  if (left <= 0) return span > 0 ? roundCents(target / span) : roundCents(target / 12);
  return span > 0 ? roundCents(left / span) : left;
}
function vGoalPriority() {
  if (!D.goals || !D.goals.length || typeof projectGoals !== 'function') return '';
  const C = compute(),
    cm = curMonth(),
    saved = C.saved || {},
    effort = {};
  D.goals.forEach(g => (effort[g.id] = plannedEffort(g, saved[g.id], cm)));
  const R = projectGoals(D.goals, saved, effort, cm),
    n = R.order.length;
  /* « 10 mois » et « (septembre 2027) » restent insécables chacun, le retour à la ligne se fait entre les deux. */
  const reach = x =>
    `<span class="val">${
      x.done
        ? 'atteint'
        : x.months == null
          ? 'rythme inconnu (ajoutez une date)'
          : `<span class="nw">${x.months} mois</span> <span class="nw">(${esc(monthLabel(x.reach))})</span>`
    }</span>`;
  return `<section class="card" id="goalPrio"><h2>Priorités et report d’effort</h2>
    <p class="mut">Classez vos projets. Quand le n° 1 est financé, son effort mensuel passe au suivant.</p>
    <ol class="prio-list">${R.order
      .map(
        (g, i) => `<li class="prio-row">
      <span class="prio-n">${g.priority}</span><span class="grow"><b>${esc(g.name)}</b><small class="mut">${eur(effort[g.id] || 0)} / mois</small></span>
      <button type="button" class="icon-btn" data-prio="up" data-id="${esc(g.id)}" aria-label="Monter ${esc(g.name)}" ${i === 0 ? 'disabled' : ''}>↑</button>
      <button type="button" class="icon-btn" data-prio="dn" data-id="${esc(g.id)}" aria-label="Descendre ${esc(g.name)}" ${i === n - 1 ? 'disabled' : ''}>↓</button>
    </li>`
      )
      .join('')}</ol>
    <div class="tbl-w" tabindex="0" role="region" aria-label="Rythme indépendant et report automatique">
      <table class="tbl cmp-table stack" role="table"><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Objectif</th><th scope="col" role="columnheader">Rythme indépendant</th><th scope="col" role="columnheader">Avec report</th><th scope="col" role="columnheader">Mois gagnés</th></tr></thead>
        <tbody role="rowgroup">${R.cascade
          .map(
            (x, i) => `<tr role="row"><th scope="row" role="rowheader">${esc(x.name)}</th><td role="cell" data-label="Rythme indépendant">${reach(R.independent[i])}</td><td role="cell" data-label="Avec report">${reach(x)}</td>
          <td class="num" role="cell" data-label="Mois gagnés"><span class="nw">${x.gained ? x.gained + ' mois' : x.gained === 0 ? '0' : '—'}</span></td></tr>`
          )
          .join('')}</tbody></table>
    </div>
  </section>`;
}
function applyPrio(id, dir) {
  const L = setPriority(D.goals, id, dir),
    map = Object.fromEntries(L.map(g => [g.id, g.priority]));
  D.goals.forEach(g => {
    if (map[g.id] != null) g.priority = map[g.id];
  });
  save();
  render();
}
function yearExtraHtml(E) {
  if (!E) return '';
  const prevY = String(+E.year - 1),
    P = yearEnrich(D, prevY, todayIso()),
    dlt = yearDelta(E, P);
  const rate = E.savingRate == null ? '—' : pct1(E.savingRate);
  // Variation en euros et en % ; taux d’épargne : écart en points. Sans donnée N-1 : « n.s. », jamais NaN.
  const sg = v => (v > 0 ? '+' : v < 0 ? '−' : '');
  const dtxt = (x, isRate) => {
    if (dlt.empty) return 'aucune donnée en N-1';
    if (isRate) return x.from == null || x.to == null ? 'n.s.' : `${sg(x.eur)}${dec1(Math.abs(x.eur))} pt`;
    const p = x.pct == null ? 'n.s.' : `${sg(x.pct)}${pct1(Math.abs(x.pct))}`;
    return `${sg(x.eur)}${eur(Math.abs(x.eur))} (${p})`;
  };
  return `<div class="card" id="yearEnriched"><h2>Revenus, charges réelles et crédits</h2>
    <ul class="bal-l">
      <li><span>Revenus cumulés</span><b>${eur(E.incomes.total)}</b><small>${esc(N('p1'))} ${eur(E.incomes.p1)} · ${esc(N('p2'))} ${eur(E.incomes.p2)}</small></li>
      <li><span>Charges annuelles marquées payées</span><b>${eur(E.annualPaid)}</b></li>
      <li><span>Intérêts de crédits payés</span><b>${eur(E.loanInt.interest)}</b><small>${E.loanInt.insurance ? `dont assurance ${eur(E.loanInt.insurance)}` : ''}</small></li>
      <li><span>Épargne totale</span><b>${eur(E.savings.total)}</b></li>
      <li><span>Taux d’épargne annuel</span><b>${rate}</b></li>
    </ul></div>
    <div class="card" id="yearCompare"><h2>Comparaison ${E.year} vs ${prevY}</h2>
      ${dlt.empty ? `<p class="mut">Aucune donnée en ${prevY} pour comparer.</p>` : ''}
      ${!dlt.empty && E.months < 12 && E.months > 0 ? `<p class="mut">Année ${E.year} en cours : ${E.months} mois contre 12 en ${prevY}, les écarts portent donc sur des durées différentes.</p>` : ''}
      <ul class="bal-l">
        <li><span>Revenus</span><b>${dtxt(dlt.incomes)}</b></li>
        <li><span>Épargne</span><b>${dtxt(dlt.savings)}</b></li>
        <li><span>Charges fixes (estimation)</span><b>${dtxt(dlt.fixed)}</b></li>
        <li><span>Charges annuelles payées</span><b>${dtxt(dlt.annualPaid)}</b></li>
        <li><span>Intérêts de crédits</span><b>${dtxt(dlt.loanInt)}</b></li>
        <li><span>Taux d’épargne</span><b>${dlt.empty ? 'aucune donnée en N-1' : dtxt(dlt.savingRate, true)}</b></li>
      </ul>
    </div>`;
}
document.addEventListener('submit', e => {
  if (e.target.id === 'fApt') {
    e.preventDefault();
    return saveApt(e.target);
  }
  if (e.target.id === 'fTrip') {
    e.preventDefault();
    return saveTrip(e.target);
  }
  if (e.target.id === 'fTripExp') {
    e.preventDefault();
    return addTripExp(e.target);
  }
  if (e.target.id === 'fCar') {
    e.preventDefault();
    return saveCar(e.target);
  }
});
document.addEventListener('click', e => {
  const t = e.target.closest('#aptReset,[data-del-trip],[data-prio]');
  if (!t) return;
  if (t.id === 'aptReset') {
    D.aptSim = {};
    save();
    render();
    return toast('Simulation réinitialisée');
  }
  if (t.dataset.delTrip) return delTripExp(t.dataset.delTrip);
  if (t.dataset.prio) return applyPrio(t.dataset.id, t.dataset.prio);
});

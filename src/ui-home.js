'use strict';
/* src/ui-home.js (extrait de app.js, phase 4) : catégories, équilibre, plafonds, tableau de bord, historique.
   Script classique : partage la portée globale avec les autres fichiers, assemblés dans l'ordre par scripts/build.js. */
/* ---------- Catégories ---------- */
const CAT_COL = ['#6d8bff', '#3ecf8e', '#ffb547', '#ff7ab6', '#4ec9e0', '#b48cff', '#ff8a5c', '#9bd25e', '#8b94a8'];
const catList = l => (l === 'fixed' ? CAT_FIXED : CAT_MISC);
const catName = (l, k) => (catList(l).find(c => c[0] === k) || [, 'Autre'])[1];
const catColor = (l, k) =>
  CAT_COL[
    Math.max(
      0,
      catList(l).findIndex(c => c[0] === k)
    ) % CAT_COL.length
  ];
const catOpts = (l, sel) =>
  catList(l)
    .map(([k, n]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${n}</option>`)
    .join('');
/* Puces radio : libellés et valeurs toujours échappés (prénoms, banques… viennent de la saisie) */
const chips = (name, opts, sel, label) =>
  `<fieldset class="chips"><legend>${esc(label)}</legend>${opts
    .map(
      ([v, l, col]) =>
        `<label><input type="radio" name="${esc(name)}" value="${esc(v)}" ${v === sel ? 'checked' : ''}>` +
        `<span ${col ? `style="--cc:${esc(col)}"` : ''}>${esc(l)}</span></label>`
    )
    .join('')}</fieldset>`;
const paidOpts = () => [
  ['joint', 'Compte commun'],
  ['p1', D.names.p1],
  ['p2', D.names.p2]
];
const forOpts = () => [
  ['common', 'Nous deux'],
  ['p1', D.names.p1],
  ['p2', D.names.p2]
];
const paidName = k => (k === 'joint' ? 'Compte commun' : N(k));
/* Donut SVG accessible */
function donut(parts, total, center) {
  const R = 52,
    C = 2 * Math.PI * R,
    id = 'donut-' + Math.random().toString(36).slice(2, 8);
  let off = 0;
  const P = parts.filter(p => p.v > 0).sort((a, b) => b.v - a.v);
  const segs = P.map(p => {
    const len = (p.v / total) * C,
      s = `<circle class="donut-seg" data-name="${esc(p.name)}" r="${R}" cx="70" cy="70" fill="none" stroke="${p.col}" stroke-width="18" stroke-dasharray="${Math.max(0, len - 2)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"/>`;
    off += len;
    return s;
  }).join('');
  return `<figure class="donut-w" data-donut-chart="${id}"><svg viewBox="0 0 140 140" width="140" height="140" role="img" aria-label="${esc(P.map(p => `${p.name} ${eur(p.v)}`).join(', '))}"><circle r="${R}" cx="70" cy="70" fill="none" stroke="rgba(255,255,255,.06)" stroke-width="18"/>${segs}
   <text x="70" y="67" text-anchor="middle" style="fill:var(--mut)" font-size="10">${esc(center)}</text><text x="70" y="84" text-anchor="middle" style="fill:var(--txt)" font-size="15" font-weight="700">${eur(total).replace(/,\d\d/, '')}</text></svg>
   <figcaption class="sr-only">Répartition par catégorie, total ${eur(total)}</figcaption>
   <ul class="legend-l">${P.map((p, i) => `<li class="${i === 0 ? 'sel' : ''}"><button type="button" data-donut data-name="${esc(p.name)}" data-value="${p.v}" data-pct="${((p.v / total) * 100).toFixed(1).replace('.', ',')}" aria-pressed="${i === 0}" aria-label="Afficher le détail ${esc(p.name)}"><i style="background:${p.col}"></i><span>${esc(p.name)}</span><b>${eur(p.v)}</b><small>${((p.v / total) * 100).toFixed(0)} %</small></button></li>`).join('')}</ul>
   <div class="donut-detail" aria-live="polite">${P[0] ? `<b>${esc(P[0].name)}</b><span>${eur(P[0].v)} · ${((P[0].v / total) * 100).toFixed(1).replace('.', ',')} % du total</span>` : 'Aucune donnée'}</div></figure>`;
}
function catBreakdown(l, items) {
  const m = {};
  items.forEach(x => (m[x.category || 'autre'] = (m[x.category || 'autre'] || 0) + x.amount));
  return Object.entries(m).map(([k, v]) => ({ key: k, name: catName(l, k), v, col: catColor(l, k) }));
}
/* ---------- Équilibre : qui doit combien à qui (mois donné) ---------- */
// valeur positive = la personne 2 doit à la personne 1
function balance(m) {
  const lines = [];
  let net = 0;
  const owe = (payer, amount, forWho, split, label) => {
    if (payer !== 'p1' && payer !== 'p2') return;
    const other = payer === 'p1' ? 'p2' : 'p1';
    const part = amount * (forWho === 'common' ? share(other, split) : forWho === other ? 1 : 0);
    if (part < 0.005) return;
    net += payer === 'p1' ? part : -part;
    lines.push({ label, from: other, to: payer, v: part });
  };
  D.fixed.forEach(f => owe(f.paidBy, f.amount, 'common', f.split, f.label));
  D.misc.filter(x => x.date.startsWith(m)).forEach(x => owe(x.paidBy, x.amount, x.for || 'common', D.ratio, x.label));
  const pay = (from, to, v, label) => {
    if (!v) return;
    net += from === 'p2' ? -v : v;
    lines.push({ label, from, to, v, pay: true });
  };
  if (D.transfer.amount)
    pay(D.transfer.from, D.transfer.from === 'p1' ? 'p2' : 'p1', D.transfer.amount, D.transfer.label || 'Virement');
  D.settlements.filter(s => s.month === m).forEach(s => pay(s.from, s.to, s.amount, 'Règlement'));
  return { net: r2(net), lines };
}
function balanceCard(m) {
  const b = balance(m),
    abs = Math.abs(b.net),
    from = b.net > 0 ? 'p2' : 'p1',
    to = b.net > 0 ? 'p1' : 'p2';
  return `<div class="card bal" aria-live="polite"><div class="row-b"><h2>${ic('swap', 18)} Équilibre · ${monthLabel(m)}</h2></div>
   ${
     abs < 0.01
       ? `<p class="ok-t">Vous êtes à l’équilibre ce mois-ci.</p>${typeof debtTotals === 'function' && Math.abs(debtTotals().net) >= 0.005 ? `<p class="mut debt-note">Hors « Dettes entre nous » : ${esc(debtSentence(debtTotals().net))}.</p>` : ''}`
       : `<p class="bal-t"><b style="color:${COL[from]}">${esc(N(from))}</b> doit <b class="num" data-v="${abs}">${eur(abs)}</b> à <b style="color:${COL[to]}">${esc(N(to))}</b></p>
   ${typeof debtTotals === 'function' && Math.abs(debtTotals().net) >= 0.005 ? `<p class="mut debt-note">Hors « Dettes entre nous » (${esc(debtSentence(debtTotals().net))}), réglées à part. Total tout compris : ${esc(debtSentence(r2(b.net + debtTotals().net)))}.</p>` : ''}
   <button class="btn ghost" id="settle" data-month="${m}" data-from="${from}" data-to="${to}" data-amount="${abs}">Marquer comme réglé</button>`
   }
   ${b.lines.length ? `<details><summary>Détail du calcul</summary><ul class="bal-l">${b.lines.map(l => `<li><span>${esc(l.label)}</span><small>${l.pay ? 'payé' : 'part due'} ${esc(N(l.from))} → ${esc(N(l.to))}</small><b>${eur(l.v)}</b></li>`).join('')}</ul></details>` : '<p class="mut">Indique « Payé par » sur les charges et dépenses pour calculer l’équilibre.</p>'}</div>`;
}
function safeSpendCard() {
  const m = curMonth(),
    bud = D.budget[m] || 0,
    spent = D.misc.filter(x => x.date.startsWith(m)).reduce((s, x) => s + x.amount, 0),
    now = new Date(),
    ss = safeToSpend({
      budget: bud,
      spent,
      day: now.getDate(),
      daysInMonth: new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
    });
  const head = `<div class="row-b"><h2 id="safeSpendH">${ic('wallet', 18)} Reste à dépenser par jour</h2><button type="button" class="link" data-goto="budget" data-seg-to="diverses">Dépenses</button></div>`;
  if (ss.status === 'no-budget')
    return `<section class="card safe-spend" aria-labelledby="safeSpendH">${head}<p class="mut">Définissez un budget de dépenses diverses du mois pour connaître votre reste à dépenser par jour.</p></section>`;
  if (ss.status === 'over')
    return `<section class="card safe-spend over" aria-labelledby="safeSpendH">${head}<div class="ss-n neg">Budget dépassé de ${eur(ss.over)}</div><p class="neg" role="alert">${ic('alert', 14)} Budget de ${eur(ss.budget)} déjà dépassé : ${eur(ss.spent)} dépensés. Projection de fin de mois au rythme actuel : ${eur(ss.projection)}.</p></section>`;
  return `<section class="card safe-spend" aria-labelledby="safeSpendH">${head}<div class="ss-n">${eur(ss.perDay)}<small> / jour</small></div>
   <p class="mut">Reste ${eur(ss.remaining)} à répartir sur ${ss.daysLeft} jour${ss.daysLeft > 1 ? 's' : ''}, aujourd’hui inclus (${eur(ss.spent)} dépensés sur ${eur(ss.budget)}).</p>
   ${ss.status === 'risk' ? `<p class="warn-t">${ic('alert', 14)} Au rythme actuel, projection de fin de mois : ${eur(ss.projection)}, au-dessus du budget de ${eur(ss.budget)}.</p>` : `<p class="mut">Projection de fin de mois au rythme actuel : ${eur(ss.projection)}.</p>`}</section>`;
}
/* ---------- Plafonds par catégorie (v13) ---------- */
const capsOf = (m, day, dim) => categoryCaps(D.misc, m, D.catBudget, day, dim);
const CAP_TXT = { over: 'dépassé', risk: 'rythme trop élevé', near: 'presque atteint', ok: 'dans les clous' };
function catCapsCard(m, day, dim) {
  const L = capsOf(m, day, dim),
    isCur = m === curMonth();
  return `<section class="card" aria-labelledby="capsH"><div class="row-b"><h2 id="capsH">${ic('target', 18)} Plafonds par catégorie</h2><button type="button" class="link" id="editCaps">${L.length ? 'Modifier' : 'Définir'}</button></div>
   ${
     L.length
       ? `<div class="list caps">${L.map(
           c => `<div class="item col cap-${c.status}"><span class="row-b"><b>${esc(catName('misc', c.key))}</b><span class="${c.status === 'over' ? 'neg' : c.status === 'ok' ? 'mut' : 'warn-t'}">${CAP_TXT[c.status]}</span></span>
     ${bar(Math.min(100, c.pct), c.status === 'over' ? 'over' : '')}
     <small>${eur(c.spent)} sur ${eur(c.cap)} · ${c.left >= 0 ? `reste ${eur(c.left)}${isCur ? ` · ${eur(c.perDay)}/jour` : ''}` : `<span class="neg">dépassé de ${eur(-c.left)}</span>`}${isCur && c.status === 'risk' ? ` · projection ${eur(c.projection)}` : ''}</small></div>`
         ).join('')}</div>`
       : '<p class="mut">Facultatif : fixez un plafond mensuel pour une catégorie (ex. Restaurants) et l’appli vous alerte avant de le dépasser.</p>'
   }</section>`;
}
function capsSheet() {
  openSheet(
    'Plafonds par catégorie',
    `<form id="fCaps"><p class="mut">Montant mensuel par catégorie de dépenses diverses. Laissez vide pour aucun plafond. Les plafonds valent pour tous les mois.</p>
   <div class="f2">${CAT_MISC.map(([k, n]) => `<label>${esc(n)} (€)<input name="${k}" inputmode="decimal" value="${+D.catBudget?.[k] > 0 ? D.catBudget[k] : ''}" placeholder="—"></label>`).join('')}</div>
   <button class="btn">Enregistrer</button></form>`,
    () =>
      $('#fCaps').addEventListener('submit', e => {
        e.preventDefault();
        const f = fd(e.target),
          o = {};
        CAT_MISC.forEach(([k]) => {
          const v = num(f[k]);
          if (v > 0) o[k] = Math.round(v * 100) / 100;
        });
        D.catBudget = o;
        closeSheet();
        save();
        toast('Plafonds enregistrés');
      })
  );
}
function catAlertCard() {
  const now = new Date(),
    L = capsOf(curMonth(), now.getDate(), new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()).filter(
      c => c.status !== 'ok'
    );
  if (!L.length) return '';
  return `<section class="card alert-card" aria-labelledby="capAlH"><div class="row-b"><h2 id="capAlH">${ic('alert', 18)} Plafonds de catégorie</h2><button type="button" class="link" data-goto="budget" data-seg-to="diverses">Voir</button></div>
   <ul class="plain-list">${L.slice(0, 3)
     .map(
       c =>
         `<li><b>${esc(catName('misc', c.key))}</b> : ${c.status === 'over' ? `<span class="neg">dépassé de ${eur(-c.left)}</span> (${eur(c.spent)} / ${eur(c.cap)})` : c.status === 'risk' ? `reste ${eur(c.left)} (${eur(c.perDay)}/jour), projection ${eur(c.projection)} pour ${eur(c.cap)}` : `reste ${eur(c.left)} sur ${eur(c.cap)} (${eur(c.perDay)}/jour)`}</li>`
     )
     .join('')}</ul></section>`;
}
/* ---------- Tableau de bord ---------- */
function nextCharges(n = 5) {
  if (typeof upcomingDebits === 'function') return upcomingDebits(D, new Date(), n);
  const t = new Date(),
    today = t.getDate(),
    last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  return D.fixed
    .filter(f => f.day)
    .map(f => {
      const q = nextChargeInDays(f.day, today, last);
      return { ...f, day: q.day, inDays: q.inDays };
    })
    .sort((a, b) => a.inDays - b.inDays)
    .slice(0, n);
}
function onboarding() {
  const steps = [
    [D.incomes.length, 'Ajouter vos revenus', 'budget', 'revenus'],
    [D.fixed.length, 'Ajouter vos charges fixes', 'budget', 'fixes'],
    [D.goals.length, 'Créer un objectif', 'objectifs'],
    [sbOn(), 'Synchroniser vos deux téléphones', 'reglages']
  ];
  if (steps.every(x => x[0])) return '';
  return `<div class="card"><h2>Pour bien démarrer</h2><ol class="steps">${steps.map(([ok, l, t, sg]) => `<li class="${ok ? 'done' : ''}"><button class="link" data-goto="${t}" ${sg ? `data-seg-to="${sg}"` : ''}>${ok ? '✓ ' : ''}${l}</button></li>`).join('')}</ol></div>`;
}
function vAccueil() {
  const m = curMonth(),
    S = typeof coupleSummary === 'function' ? coupleSummary(m) : null,
    a = S ? S.a : summary('p1', m),
    b = S ? S.b : summary('p2', m),
    rest = S ? S.c.rest : a.rest + b.rest,
    rev = a.rev + b.rev,
    ep = a.ep + b.ep,
    bud = D.budget[m] || 0,
    spent = D.misc.filter(x => x.date.startsWith(m)).reduce((s, x) => s + x.amount, 0),
    C = compute();
  const goals = [...D.goals]
    .map(g => ({ g, p: g.target ? Math.min(100, (C.saved[g.id] / g.target) * 100) : 0 }))
    .sort((x, y) => y.p - x.p)
    .slice(0, 4);
  const nc = nextCharges();
  // au plus 3 actions prioritaires en tête (découvert, plafonds, échéances d'assurance, valorisations, intérêts, bilan) ; le reste dans « Plus »
  const acts = [
      annualLateCard(),
      reminderCard(),
      accountAlertCard(),
      catAlertCard(),
      insRemindCard(),
      remindCard(),
      interestCard(),
      reportCard()
    ].filter(Boolean),
    top = acts.slice(0, 3),
    rest3 = acts.slice(3);
  const moreBits = [
    rest3.length ? `${rest3.length} autre${rest3.length > 1 ? 's' : ''} action${rest3.length > 1 ? 's' : ''}` : '',
    'équilibre',
    'prélèvements',
    'objectifs',
    'activité'
  ].filter(Boolean);
  return `<p class="hello">${me ? `Bonjour ${esc(N(me))}` : 'Bonjour'} · ${new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
  <div class="card hero"><small>Reste à vivre du couple · ${monthLabel(m)}</small><div class="hero-n">${money(rest, rest < 0 ? 'neg' : '')}</div>
   <div class="hero-grid"><div><small>Revenus</small>${money(rev)}</div><div><small>Épargné ce mois</small>${money(ep)}</div>
   <div><small>Dépenses diverses</small>${money(spent)}${bud ? `<small> / ${eur(bud)}</small>` : ''}</div><div><small>Taux d’épargne</small><span class="num">${rev ? ((ep / rev) * 100).toFixed(0) : 0} %</span></div></div>
   ${S && typeof ravHeroDetail === 'function' ? ravHeroDetail(S.c) : ''}
   ${bud ? bar((spent / bud) * 100, spent > bud ? 'over' : '') : ''}</div>
  ${safeSpendCard()}
  <button class="btn wide" id="quickAdd">${ic('plus', 18)} Ajouter une dépense</button>
  ${spaceMoved ? `<div class="card"><p class="neg">${esc(MOVED_MSG)}</p><button class="btn ghost" data-goto="reglages">Réglages</button></div>` : ''}
  ${onboarding()}${top.join('')}
  <details class="more" id="homeMore" ${homeMoreOpen ? 'open' : ''}><summary><span>Plus</span><small>${moreBits.join(' · ')}</small></summary>
  ${rest3.join('')}${tipsCard()}
  ${D.fixed.length || D.misc.length || D.settlements.length || D.transfer.amount ? balanceCard(m) : ''}
  ${typeof debtCard === 'function' ? debtCard() : ''}
  ${sec('Prochains prélèvements', `<button class="link" data-goto="budget" data-seg-to="fixes">Tout voir</button>`)}
  <div class="list">${
    nc
      .map(f => {
        const when = f.inDays === 0 ? 'Aujourd’hui' : f.inDays === 1 ? 'Demain' : `Dans ${f.inDays} jours`;
        const who =
          f.kind === 'annual'
            ? 'échéance annuelle'
            : f.kind === 'loan'
              ? f.inFixed
                ? 'crédit (déjà en charges)'
                : 'crédit'
              : typeof paidName === 'function'
                ? paidName(f.paidBy)
                : '';
        return `<div class="item"><span class="day" aria-hidden="true">${f.day}</span><span class="grow"><b>${esc(f.label)}</b><small>${when}${who ? ` · ${esc(who)}` : ''}</small></span>${money(f.amount)}</div>`;
      })
      .join('') || empty('calendar', 'Ajoute des charges avec un jour de prélèvement.')
  }</div>
  ${sec('Objectifs', `<button class="link" data-goto="objectifs">Tout voir</button>`)}
  <div class="list">${goals.map(({ g, p }) => `<button class="item col" data-edit-goal="${esc(g.id)}"><span class="row-b"><b>${esc(g.name)}</b><span class="pct" style="--pc:${COL[g.owner]}">${p.toFixed(0)} %</span></span>${bar(p, p >= 100 ? 'done' : '')}<small>${eur(C.saved[g.id])} sur ${eur(g.target)}</small></button>`).join('') || empty('target', 'Aucun objectif pour l’instant.')}</div>
  <nav class="shortcuts" aria-label="Raccourcis"><button data-goto="assurances">${ic('shield', 18)}<span>Assurances</span></button><button data-goto="epargne" data-scroll="sec-interets">${ic('trend', 18)}<span>Intérêts</span></button><button data-goto="bilans">${ic('chart', 18)}<span>Bilans</span></button><button data-goto="budget" data-seg-to="comptes">${ic('wallet', 18)}<span>Comptes</span></button><button data-goto="patrimoine">${ic('home', 18)}<span>Patrimoine</span></button><button data-goto="annuel">${ic('piggy', 18)}<span>Bilan annuel</span></button><button data-goto="projets">${ic('target', 18)}<span>Projets</span></button></nav>
  ${sec('Activité récente', `<button class="link" data-goto="activite">Historique</button>`)}
  <div class="list">${D.history.slice(0, 4).map(histItem).join('') || empty('repeat', 'Les modifications apparaîtront ici.')}</div></details>`;
}
/* ---------- Historique ---------- */
const KIND = {
  months: 'Épargne',
  goals: 'Objectif',
  fixed: 'Charge',
  misc: 'Dépense',
  placements: 'Placement',
  accounts: 'Compte',
  insurances: 'Assurance',
  interests: 'Intérêts',
  movements: 'Mouvement',
  debts: 'Dette',
  imports: 'Relevé',
  reports: 'Bilan',
  tripExp: 'Dépense voyage',
  dismissed: 'Conseil masqué',
  valuations: 'Valorisation',
  incomes: 'Revenu',
  settlements: 'Règlement',
  names: 'Prénoms',
  births: 'Dates de naissance',
  tax: 'Situation fiscale',
  ratio: 'Répartition',
  transfer: 'Virement',
  budget: 'Budget'
};
const OP = { add: 'a ajouté', edit: 'a modifié', del: 'a supprimé' };
function ago(t) {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'à l’instant';
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  return new Date(t).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });
}
function histItem(h) {
  const lab =
    h.kind === 'budget'
      ? monthLabel(h.label)
      : ['names', 'ratio', 'transfer'].includes(h.kind)
        ? ''
        : h.kind === 'months'
          ? monthLabel(h.label)
          : h.label;
  return `<div class="item"><span class="avatar" style="--pc:${COL[h.by] || 'var(--mut)'}">${ic(h.op === 'del' ? 'trash' : h.op === 'add' ? 'plus' : 'edit', 16)}</span><span class="grow"><b>${esc(h.by ? N(h.by) : 'Quelqu’un')} ${OP[h.op]} ${esc((KIND[h.kind] || '').toLowerCase())}</b><small>${esc(lab)}${lab ? ' · ' : ''}${ago(h.t)}</small></span></div>`;
}
let histF = { who: '', q: '' };
function vActivite() {
  const q = histF.q.toLowerCase(),
    L = D.history.filter(
      h => (!histF.who || h.by === histF.who) && (!q || (h.label + ' ' + KIND[h.kind]).toLowerCase().includes(q))
    );
  return `<div class="filters" role="search"><label class="search">${ic('search', 16)}<input type="search" id="histQ" placeholder="Rechercher" value="${esc(histF.q)}" aria-label="Rechercher dans l’historique"></label>
   ${chips(
     'histWho',
     [
       ['', 'Tous'],
       ['p1', D.names.p1],
       ['p2', D.names.p2]
     ],
     histF.who,
     'Auteur'
   )}</div>
  <p class="mut" aria-live="polite">${L.length} modification${L.length > 1 ? 's' : ''}</p><div class="list">${L.slice(0, 200).map(histItem).join('') || empty('repeat', 'Aucune modification.')}</div>`;
}
/* ---------- Évolution de l'épargne ---------- */
function savingsChart() {
  const L = [...D.months].sort((a, b) => a.month.localeCompare(b.month)).slice(-12);
  if (L.length < 1) return '';
  let cum = 0;
  const pts = L.map(x => {
    const total = x.a + x.b;
    cum += total;
    return {
      label: monthLabel(x.month),
      short: new Date(x.month + '-01T12:00').toLocaleDateString('fr-FR', { month: 'short' }),
      values: { p1: x.a, p2: x.b, cum },
      detail: `Total du mois : ${eur(total)} · cumul sur la période : ${eur(cum)}`
    };
  });
  return `<div class="card"><h2>${ic('trend', 18)} Évolution de l’épargne</h2>${interactiveChart({
    title: 'Évolution de l’épargne mensuelle',
    type: 'bars',
    series: [
      { key: 'p1', name: N('p1'), color: '#4ea8ff' },
      { key: 'p2', name: N('p2'), color: '#ff7ab6' }
    ],
    lineSeries: [{ key: 'cum', name: 'Cumul', color: '#3ecf8e' }],
    points: pts
  })}</div>`;
}
/* ---------- Choix de la personne/* ---------- Choix de la personne sur cet appareil ---------- */
function whoSheet() {
  openSheet(
    'Qui utilise cet appareil ?',
    `<p class="mut">Sert à signer vos modifications dans l’historique. Modifiable dans Réglages.</p>
  <div class="two">${['p1', 'p2'].map(k => `<button class="card who" data-me="${k}" style="--pc:${COL[k]}"><span class="avatar big">${esc(N(k)[0] || '?')}</span><b>${esc(N(k))}</b></button>`).join('')}</div>`
  );
}

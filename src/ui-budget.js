'use strict';
/* src/ui-budget.js (extrait de app.js, phase 4) : calculs revenus/charges, onglets Revenus et Budget (charges, dépenses).
   Script classique : partage la portée globale avec les autres fichiers, assemblés dans l'ordre par scripts/build.js. */
/* ---------- Calculs revenus / charges ---------- */
let revMonth = curMonth();
const share = (k, s) => (k === 'p1' ? s / 100 : 1 - s / 100);
const incomeOf = (k, m) =>
  D.incomes.filter(i => i.person === k && (i.recurring || i.month === m)).reduce((s, i) => s + i.amount, 0);
/* Parts des charges au centime ; la part 2 complète le total arrondi (somme exacte, B12) */
const chargesOf = k => {
  const t = D.fixed.reduce((s, f) => s + (+f.amount || 0), 0),
    a = D.fixed.reduce((s, f) => s + f.amount * share('p1', f.split), 0);
  return splitCents(t, a)[k === 'p1' ? 'p1' : 'p2'];
};
const savingOf = (k, m) => {
  const e = D.months.find(x => x.month === m);
  return e ? (k === 'p1' ? e.a : e.b) : 0;
};
const miscOf = (k, m) =>
  D.misc
    .filter(x => x.date.startsWith(m))
    .reduce((s, x) => {
      const w = x.for || x.payer;
      return s + x.amount * (w === 'common' ? share(k, D.ratio) : w === k ? 1 : 0);
    }, 0);
function summary(k, m) {
  const rev = incomeOf(k, m),
    ch = chargesOf(k),
    ep = savingOf(k, m),
    mi = miscOf(k, m);
  return { rev, ch, ep, mi, rest: rev - ch - ep, pct: rev ? (ep / rev) * 100 : 0 };
}
/* ---------- Onglet Revenus ---------- */
function vRevenus() {
  const m = revMonth,
    { a, b, c } =
      typeof coupleSummary === 'function'
        ? coupleSummary(m)
        : (function () {
            const a = summary('p1', m),
              b = summary('p2', m),
              c = { rev: a.rev + b.rev, ch: a.ch + b.ch, ep: a.ep + b.ep, mi: a.mi + b.mi };
            c.rest = c.rev - c.ch - c.ep;
            c.pct = c.rev ? (c.ep / c.rev) * 100 : 0;
            return { a, b, c };
          })();
  const person = (
    k,
    s
  ) => `<div class="card pcard" style="--pc:${COL[k]}"><div class="pname"><span class="dot"></span>${esc(N(k))}</div>
    <div class="kv"><span>Revenus</span>${money(s.rev)}</div><div class="kv"><span>Charges</span>${money(-s.ch, 'neg')}</div>
    ${s.ann ? `<div class="kv"><span>Provision annuelle</span>${money(-s.ann, 'neg')}</div>` : ''}
    ${s.loan ? `<div class="kv"><span>Crédits</span>${money(-s.loan, 'neg')}</div>` : ''}
    <div class="kv"><span>Épargne</span>${money(-s.ep, 'acc')}</div>
    <div class="kv big"><span>Reste à vivre</span>${money(s.rest, s.rest < 0 ? 'neg' : '')}</div>${bar(s.pct * 2, 'thin')}<div class="mut">${s.pct.toFixed(0)} % épargné</div>${typeof ravLines === 'function' ? ravLines(s) : ''}</div>`;
  const lines = k => {
    const L = D.incomes.filter(i => i.person === k && (i.recurring || i.month === m));
    return L.map(
      i => `<button class="item" data-edit-income="${esc(i.id)}"><span class="avatar" style="--pc:${COL[k]}">${ic(i.recurring ? 'repeat' : 'calendar', 16)}</span>
    <span class="grow"><b>${esc(i.label)}</b><small>${esc(N(k))} · ${i.recurring ? 'Chaque mois' : 'Ponctuel · ' + monthLabel(i.month)}</small></span>${money(i.amount, 'pos')}</button>`
    ).join('');
  };
  return `<div class="monthbar"><input type="month" id="revMonth" value="${m}" aria-label="Mois"></div>
  <div class="card hero"><small>Reste à vivre du couple · ${monthLabel(m)}</small><div class="hero-n">${money(c.rest, c.rest < 0 ? 'neg' : '')}</div>
   <div class="hero-grid"><div><small>Revenus</small>${money(c.rev)}</div><div><small>Charges</small>${money(c.ch)}</div><div><small>Épargne</small>${money(c.ep)}</div><div><small>Taux d’épargne</small><span class="num">${c.pct.toFixed(0)} %</span></div></div>
   ${typeof ravHeroDetail === 'function' ? ravHeroDetail(c) : ''}
   ${c.mi ? `<p class="mut">Dont déjà dépensé en dépenses diverses : ${eur(c.mi)} · reste ${eur(c.rest - c.mi)}</p>` : ''}</div>
  <div class="two">${person('p1', a)}${person('p2', b)}</div>
  ${sec('Revenus du mois', addBtn('addIncome'))}<div class="list">${lines('p1') + lines('p2') || empty('wallet', 'Ajoute vos salaires, primes et autres revenus.')}</div>
  ${taxCard()}`;
}
function incomeSheet(id) {
  const i = D.incomes.find(x => x.id === id) || { person: 'p1', type: 'salaire', recurring: true, month: revMonth };
  openSheet(
    id ? 'Modifier le revenu' : 'Nouveau revenu',
    `<form id="fIncome">
   <div class="seg seg-sm" role="radiogroup">${['p1', 'p2'].map(k => `<label><input type="radio" name="person" value="${k}" ${i.person === k ? 'checked' : ''}><span>${esc(N(k))}</span></label>`).join('')}</div>
   <label>Type<select name="type">${[
     ['salaire', 'Salaire'],
     ['prime', 'Prime'],
     ['autre', 'Autre']
   ]
     .map(([v, l]) => `<option value="${v}" ${i.type === v ? 'selected' : ''}>${l}</option>`)
     .join('')}</select></label>
   <label>Libellé<input name="label" value="${esc(i.label || '')}" placeholder="ex. Salaire net" required></label>
   <div class="f2"><label>Montant mensuel (€)<input name="amount" inputmode="decimal" value="${i.amount ?? ''}" required></label><label>Jour de réception<input name="day" type="number" min="1" max="31" value="${i.day || ''}" placeholder="1"></label></div>
   ${D.accounts.length ? `<label>Reçu sur<select name="account">${accOpts(i.account || accOfOwner(D, i.person))}</select></label>` : ''}
   <div class="seg seg-sm">${[
     ['1', 'Récurrent'],
     ['0', 'Ponctuel']
   ]
     .map(
       ([v, l]) =>
         `<label><input type="radio" name="recurring" value="${v}" ${(i.recurring ? '1' : '0') === v ? 'checked' : ''}><span>${l}</span></label>`
     )
     .join('')}</div>
   <label id="incMonthL" ${i.recurring ? 'hidden' : ''}>Mois concerné<input type="month" name="month" value="${i.month || revMonth}"></label>
   <button class="btn">Enregistrer</button>${id ? `<button type="button" class="btn danger" data-del="incomes|${id}">${ic('trash', 16)} Supprimer</button>` : ''}</form>`,
    () => {
      $('#fIncome').addEventListener('change', e => {
        if (e.target.name === 'recurring') $('#incMonthL').hidden = e.target.value === '1';
      });
      $('#fIncome').addEventListener('submit', e => {
        e.preventDefault();
        const f = fd(e.target),
          o = {
            id: id || uid(),
            person: f.person,
            type: f.type,
            label: f.label,
            amount: num(f.amount),
            recurring: f.recurring === '1',
            month: f.recurring === '1' ? null : f.month,
            day: Math.min(31, parseInt(f.day) || 0) || null,
            account: f.account || accOfOwner(D, f.person) || null
          };
        if (id) Object.assign(i, o);
        else D.incomes.push(o);
        closeSheet();
        save();
        toast('Enregistré');
      });
    }
  );
}
/* ---------- Onglet Budget (charges fixes + dépenses diverses) ---------- */
function vBudget() {
  const S = [
      ['revenus', 'Revenus'],
      ['fixes', 'Charges'],
      ['diverses', 'Dépenses'],
      ['comptes', 'Comptes']
    ],
    i = Math.max(
      0,
      S.findIndex(s => s[0] === budgetSeg)
    );
  return (
    `<div class="seg seg4" role="tablist" aria-label="Sections du budget">${S.map(([v, l]) => `<button role="tab" aria-selected="${budgetSeg === v}" data-seg="${v}" class="${budgetSeg === v ? 'on' : ''}">${l}</button>`).join('')}<span class="seg-ind" style="transform:translateX(${i * 100}%)"></span></div>` +
    (budgetSeg === 'revenus'
      ? vRevenus()
      : budgetSeg === 'fixes'
        ? vFixes()
        : budgetSeg === 'comptes'
          ? vComptes()
          : vDiverses())
  );
}
let fixF = { q: '', cat: '' };
function vFixes() {
  const total = D.fixed.reduce((s, f) => s + f.amount, 0),
    c1 = chargesOf('p1'),
    c2 = chargesOf('p2'),
    t = D.transfer,
    to = t.from === 'p1' ? 'p2' : 'p1',
    q = fixF.q.toLowerCase();
  const L = [...D.fixed]
    .filter(f => (!fixF.cat || f.category === fixF.cat) && (!q || f.label.toLowerCase().includes(q)))
    .sort((a, b) => (a.day || 99) - (b.day || 99));
  return `<div class="card hero"><small>Charges fixes mensuelles</small><div class="hero-n">${money(total)}</div>
   <div class="two-k"><div style="--pc:var(--p1)"><small><span class="dot"></span>${esc(D.names.p1)}</small>${money(c1)}</div><div style="--pc:var(--p2)"><small><span class="dot"></span>${esc(D.names.p2)}</small>${money(c2)}</div></div>
   ${splitBar(total ? (c1 / total) * 100 : 50)}</div>
  ${total ? `<div class="card"><h2>Répartition par catégorie</h2>${donut(catBreakdown('fixed', D.fixed), total, 'par mois')}</div>` : ''}
  <button class="card item transfer" id="editTransfer"><span class="avatar">${ic('swap', 18)}</span><span class="grow"><b>${esc(t.label || 'Virement')}</b>
   <small>${t.amount ? `${esc(N(t.from))} → ${esc(N(to))} chaque mois` : 'Aucun virement entre vous · toucher pour configurer'}</small></span>${t.amount ? money(t.amount) : ''}</button>
  ${sec('Charges', addBtn('addFixed'))}
  ${
    D.fixed.length > 3
      ? `<div class="filters" role="search"><label class="search">${ic('search', 16)}<input type="search" id="fixQ" placeholder="Rechercher une charge" value="${esc(fixF.q)}" aria-label="Rechercher une charge"></label>
   <select id="fixCat" aria-label="Filtrer par catégorie"><option value="">Toutes catégories</option>${catOpts('fixed', fixF.cat)}</select></div>`
      : ''
  }
  <div class="list">${
    L.map(
      f => `<button class="item" data-edit-fixed="${esc(f.id)}" aria-label="${esc(f.label)}, ${eur(f.amount)}, le ${f.day || '?'}"><span class="day" style="box-shadow:inset 3px 0 0 ${catColor('fixed', f.category)}">${f.day || '—'}</span>
   <span class="grow"><b>${esc(f.label)}</b><small>${catName('fixed', f.category)} · ${esc(paidName(f.paidBy))} · ${esc(D.names.p1)} ${f.split} % / ${esc(D.names.p2)} ${100 - f.split} %</small>${splitBar(f.split)}</span>${money(f.amount)}</button>`
    ).join('') || empty('home', D.fixed.length ? 'Aucune charge ne correspond.' : 'Aucune charge fixe pour l’instant.')
  }</div>${H15('fixes')}`;
}
function fixedSheet(id) {
  const f = D.fixed.find(x => x.id === id) || { split: D.ratio, category: 'logement', paidBy: 'joint' };
  openSheet(
    id ? 'Modifier la charge' : 'Nouvelle charge',
    `<form id="fFixed">
   <label>Libellé<input name="label" value="${esc(f.label || '')}" placeholder="ex. Loyer" required></label>
   <div class="f2"><label>Montant (€)<input name="amount" inputmode="decimal" value="${f.amount ?? ''}" required></label>
   <label>Jour de prélèvement<input name="day" type="number" min="1" max="31" value="${f.day || ''}" placeholder="1"></label></div>
   <div class="f2"><label>Catégorie<select name="category">${catOpts('fixed', f.category)}</select></label>${
     D.accounts.length
       ? `<label>Prélevé sur<select name="account">${accOpts(f.account || accOfOwner(D, f.paidBy || 'joint'))}</select></label>`
       : `<label>Prélevé sur<select name="paidBy">${paidOpts()
           .map(([v, l]) => `<option value="${v}" ${f.paidBy === v ? 'selected' : ''}>${esc(l)}</option>`)
           .join('')}</select></label>`
   }</div>
   <label for="splitR">Qui paie ? (part de chacun)</label><div class="range-l" aria-hidden="true"><span style="color:var(--p1)">${esc(D.names.p1)} <b id="sp1">${f.split}</b> %</span><span style="color:var(--p2)"><b id="sp2">${100 - f.split}</b> % ${esc(D.names.p2)}</span></div>
    <input id="splitR" type="range" name="split" min="0" max="100" step="5" value="${f.split}" class="range" style="--v:${f.split}%" aria-valuetext="${esc(D.names.p1)} ${f.split} %, ${esc(D.names.p2)} ${100 - f.split} %">
   <div class="presets">${[100, 70, 50, 30, 0].map(v => `<button type="button" data-preset="${v}">${v}/${100 - v}</button>`).join('')}<button type="button" data-preset="${D.ratio}">Réglage</button></div>
   <button class="btn">Enregistrer</button>${id ? `<button type="button" class="btn danger" data-del="fixed|${id}">${ic('trash', 16)} Supprimer</button>` : ''}</form>`,
    () => {
      const R = $('#fFixed [name=split]'),
        upd = () => {
          R.style.setProperty('--v', R.value + '%');
          $('#sp1').textContent = R.value;
          $('#sp2').textContent = 100 - R.value;
          R.setAttribute('aria-valuetext', `${D.names.p1} ${R.value} %, ${D.names.p2} ${100 - R.value} %`);
        };
      R.addEventListener('input', upd);
      document.querySelectorAll('[data-preset]').forEach(
        b =>
          (b.onclick = () => {
            haptic();
            R.value = b.dataset.preset;
            upd();
          })
      );
      $('#fFixed').addEventListener('submit', e => {
        e.preventDefault();
        const v = fd(e.target),
          s = Math.max(0, Math.min(100, parseInt(v.split)));
        const o = {
          id: id || uid(),
          label: v.label,
          amount: num(v.amount),
          day: Math.min(31, parseInt(v.day) || 0),
          split: s,
          payer: s >= 100 ? 'p1' : s <= 0 ? 'p2' : 'common',
          category: v.category,
          paidBy: v.account ? accPaidBy(v.account) : v.paidBy,
          account: v.account || accOfOwner(D, v.paidBy) || null
        };
        if (id) Object.assign(f, o);
        else D.fixed.push(o);
        closeSheet();
        save();
        toast('Enregistré');
      });
    }
  );
}
function transferSheet() {
  const t = D.transfer;
  openSheet(
    'Virement entre vous',
    `<form id="fTransfer">
   <label>Libellé<input name="label" value="${esc(t.label)}"></label>
   <div class="f2"><label>De<select name="from">${ownerOpts(t.from, false)}</select></label><label>Montant (€)<input name="amount" inputmode="decimal" value="${t.amount || ''}" placeholder="0"></label></div>
   ${D.accounts.length ? `<div class="f2"><label>Depuis le compte<select name="fromAccount">${accOpts(transferAcc().from)}</select></label><label>Vers le compte<select name="toAccount">${accOpts(transferAcc().to)}</select></label></div>` : ''}
   <label>Jour du virement<input name="day" type="number" min="1" max="31" value="${t.day || ''}" placeholder="1"></label>
   <p class="mut">Indique le virement mensuel de l’un vers l’autre (ex. part du loyer). Il est pris en compte dans l’équilibre et dans la prévision des comptes.</p><button class="btn">Enregistrer</button></form>`,
    () =>
      $('#fTransfer').addEventListener('submit', e => {
        e.preventDefault();
        const f = fd(e.target);
        D.transfer = {
          label: f.label,
          from: f.from,
          amount: num(f.amount),
          day: Math.min(31, parseInt(f.day) || 0) || null,
          fromAccount: f.fromAccount || null,
          toAccount: f.toAccount || null
        };
        closeSheet();
        save();
        toast('Enregistré');
      })
  );
}
let miscF = { q: '', cat: '', who: '', sort: 'date', source: '' },
  homeMoreOpen = (() => {
    try {
      return sessionStorage.getItem('budget-couple-more') === '1';
    } catch {
      return false;
    }
  })();
document.addEventListener(
  'toggle',
  e => {
    if (e.target.id === 'homeMore') {
      homeMoreOpen = e.target.open;
      try {
        sessionStorage.setItem('budget-couple-more', homeMoreOpen ? '1' : '0');
      } catch {}
    }
  },
  true
);
function miscFiltered(all) {
  const q = miscF.q.trim().toLowerCase();
  let L = all.filter(
    x =>
      (!miscF.cat || x.category === miscF.cat) &&
      (!miscF.who || x.paidBy === miscF.who) &&
      (!miscF.source || (miscF.source === 'import' ? x.source === 'import' : x.source !== 'import')) &&
      (!q || `${x.label || ''} ${catName('misc', x.category)} ${paidName(x.paidBy)}`.toLowerCase().includes(q))
  );
  if (miscF.sort === 'amount') L.sort((a, b) => b.amount - a.amount || b.date.localeCompare(a.date));
  else if (miscF.sort === 'cat')
    L.sort(
      (a, b) =>
        catName('misc', a.category).localeCompare(catName('misc', b.category), 'fr') || b.date.localeCompare(a.date)
    );
  else L.sort((a, b) => b.date.localeCompare(a.date) || b.amount - a.amount);
  return L;
}
function vDiverses() {
  const m = D.miscMonth || curMonth(),
    b = D.budget[m] || 0,
    all = D.misc.filter(x => x.date.startsWith(m)),
    L = miscFiltered(all);
  const spent = all.reduce((s, x) => s + x.amount, 0),
    fsum = L.reduce((s, x) => s + x.amount, 0),
    cats = catBreakdown('misc', all).sort((a, c) => c.v - a.v),
    top = cats[0];
  const [yy, mm] = m.split('-').map(Number),
    dimM = new Date(yy, mm, 0).getDate(),
    isCur = m === curMonth(),
    elapsed = isCur ? new Date().getDate() : dimM,
    avgDay = elapsed ? spent / elapsed : 0,
    pacing = safeToSpend({ budget: b, spent, day: elapsed, daysInMonth: dimM }).projection;
  const active = miscF.q || miscF.cat || miscF.who || miscF.source || miscF.sort !== 'date',
    byDay = {};
  L.forEach(x => {
    (byDay[x.date] ??= []).push(x);
  });
  const catChips = [...new Set(all.map(x => x.category || 'autre'))]
    .map(k => ({
      k,
      n: catName('misc', k),
      v: all.filter(x => (x.category || 'autre') === k).reduce((s, x) => s + x.amount, 0),
      n2: all.filter(x => (x.category || 'autre') === k).length
    }))
    .sort((a, c) => c.v - a.v);
  return `<div class="monthbar"><input type="month" id="miscMonth" value="${m}" aria-label="Mois affiché"></div>
  <section class="card hero expense-summary" aria-labelledby="expSumH"><small id="expSumH">Dépenses diverses · ${monthLabel(m)}</small><div class="hero-n">${money(spent)}</div>
   <div class="hero-grid"><div><small>Budget restant</small>${money(b - spent, b - spent < 0 ? 'neg' : '')}${b ? `<small>sur ${eur(b)}</small>` : '<small>aucun budget défini</small>'}</div>
   <div><small>Opérations</small><b>${all.length}</b><small>${eur(all.length ? spent / all.length : 0)} en moyenne</small></div>
   <div><small>Rythme</small><b>${eur(avgDay)}/jour</b><small>projection du mois : ${eur(pacing)}</small></div>
   <div><small>Catégorie principale</small><b>${top ? esc(top.name) : '—'}</b><small>${top ? eur(top.v) + ' · ' + (spent ? ((top.v / spent) * 100).toFixed(0) : 0) + ' %' : ''}</small></div></div>
   ${b ? bar((spent / b) * 100, spent > b ? 'over' : '') : ''}
   ${b && pacing > b ? `<p class="warn-t">${ic('alert', 14)} Au rythme actuel, le mois finirait vers ${eur(pacing)}, au-dessus du budget de ${eur(b)}.</p>` : ''}
   <label class="budget-edit"><span>Budget du mois (€)</span><input id="budgetIn" inputmode="decimal" value="${b || ''}" placeholder="Définir un budget" aria-label="Budget du mois en euros"></label></section>
  <div class="f2 expense-actions"><button class="btn" id="quickAdd">${ic('plus', 18)} Ajouter une dépense</button><button class="btn ghost" id="impStmt">${ic('file', 18)} Importer un relevé</button></div>
  ${catCapsCard(m, elapsed, dimM)}
  ${
    spent
      ? `<div class="card"><h2>Où part l’argent ?</h2>${donut(cats, spent, 'ce mois')}<div class="cat-bars">${cats
          .slice(0, 4)
          .map(
            c =>
              `<button type="button" data-misc-cat="${c.key}"><span><i style="background:${c.col}"></i>${esc(c.name)}</span><b>${eur(c.v)}</b><span class="mini-bar"><i style="width:${((c.v / spent) * 100).toFixed(0)}%;background:${c.col}"></i></span></button>`
          )
          .join('')}</div></div>`
      : ''
  }
  ${sec('Liste des dépenses', L.length ? `<button class="link" id="expMisc">Exporter la sélection</button>` : '')}
  ${
    all.length
      ? `<div class="filters expense-filters" role="search" aria-label="Filtrer les dépenses"><label class="search">${ic('search', 16)}<input type="search" id="miscQ" placeholder="Rechercher un libellé, une catégorie…" value="${esc(miscF.q)}" aria-label="Rechercher une dépense"></label>
   <div class="cat-chips" aria-label="Filtres rapides par catégorie"><button type="button" data-misc-cat="" class="${!miscF.cat ? 'sel' : ''}" aria-pressed="${!miscF.cat}">Toutes · ${eur(spent)}</button>${catChips.map(c => `<button type="button" data-misc-cat="${c.k}" class="${miscF.cat === c.k ? 'sel' : ''}" aria-pressed="${miscF.cat === c.k}">${esc(c.n)} · ${eur(c.v)}</button>`).join('')}</div>
   <div class="f3"><label>Catégorie<select id="miscCat" aria-label="Filtrer par catégorie"><option value="">Toutes catégories</option>${catOpts('misc', miscF.cat)}</select></label>
   <label>Payé par<select id="miscWho" aria-label="Filtrer par payeur"><option value="">Tous</option>${paidOpts()
     .map(([v, l]) => `<option value="${v}" ${miscF.who === v ? 'selected' : ''}>${esc(l)}</option>`)
     .join('')}</select></label>
   <label>Origine<select id="miscSource" aria-label="Filtrer par origine"><option value="">Toutes</option><option value="manuel" ${miscF.source === 'manuel' ? 'selected' : ''}>Saisie manuelle</option><option value="import" ${miscF.source === 'import' ? 'selected' : ''}>Relevé importé</option></select></label></div>
   <label>Tri<select id="miscSort" aria-label="Trier les dépenses"><option value="date" ${miscF.sort === 'date' ? 'selected' : ''}>Date récente</option><option value="amount" ${miscF.sort === 'amount' ? 'selected' : ''}>Montant décroissant</option><option value="cat" ${miscF.sort === 'cat' ? 'selected' : ''}>Catégorie</option></select></label>
   <p class="mut" aria-live="polite">${L.length} dépense(s) affichée(s) · ${eur(fsum)}${active ? ` · <button type="button" class="link" id="miscReset">Réinitialiser les filtres</button>` : ''}</p></div>`
      : '<p class="mut">Aucune dépense ce mois-ci. Ajoutez-en une ou importez un relevé.</p>'
  }
  <div class="expense-list">${
    Object.entries(byDay)
      .map(
        ([
          date,
          X
        ]) => `<section class="day-group" aria-label="${frDate(date)}"><h3><span>${new Date(date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</span><span>${eur(X.reduce((s, x) => s + x.amount, 0))} · ${X.length} op.</span></h3>
   <div class="list">${X.map(
     x => `<div class="item expense-item"><span class="avatar" style="--pc:${catColor('misc', x.category)}">${ic('cart', 16)}</span>
   <button class="grow plain" data-edit-misc="${esc(x.id)}" aria-label="Modifier ${esc(x.label || catName('misc', x.category))}, ${eur(x.amount)}"><b>${esc(x.label || catName('misc', x.category))}</b><small>${catName('misc', x.category)} · ${esc(paidName(x.paidBy))}${x.for && x.for !== 'common' ? ' · pour ' + esc(N(x.for)) : ''}${x.source === 'import' ? ' · relevé' : ''}</small></button>${money(x.amount)}
   <button class="icon-btn expense-del" data-del-misc="${esc(x.id)}" aria-label="Supprimer ${esc(x.label || 'la dépense')}">${ic('trash', 18)}</button></div>`
   ).join('')}</div></section>`
      )
      .join('') ||
    empty('cart', all.length ? 'Aucune dépense ne correspond aux filtres.' : 'Aucune dépense ce mois-ci.')
  }</div>${H15('diverses')}`;
}
function miscSheet(id) {
  const m = D.miscMonth || curMonth(),
    ex = id && D.misc.find(x => x.id === id),
    last = ex || D.misc[D.misc.length - 1] || {};
  openSheet(
    ex ? 'Modifier la dépense' : 'Dépense rapide',
    `<form id="fMisc">
   <label class="amount-l">Montant<input name="amount" inputmode="decimal" placeholder="0,00 €" required autocomplete="off" class="amount-in" value="${ex ? String(ex.amount).replace('.', ',') : ''}"></label>
   ${chips(
     'category',
     CAT_MISC.map(([k, n]) => [k, n, catColor('misc', k)]),
     last.category || 'courses',
     'Catégorie'
   )}
   ${chips('paidBy', paidOpts(), ex ? ex.paidBy : me || 'joint', 'Payé par')}
   ${chips('for', forOpts(), ex ? ex.for || 'common' : 'common', 'Pour')}
   <div class="f2"><label>Libellé (optionnel)<input name="label" placeholder="ex. Marché" value="${ex ? esc(ex.label || '') : ''}"></label><label>Date<input type="date" name="date" value="${ex ? ex.date : m === curMonth() ? todayIso() : m + '-01'}" required></label></div>
   ${ex && ex.source === 'import' ? `<p class="mut">Importée depuis un relevé (${esc(accName(ex.account))}).</p>` : ''}${ex ? `<button type="button" class="btn ghost" id="dupMisc">Dupliquer (date du jour)</button>` : ''}<button class="btn">${ex ? 'Enregistrer' : 'Ajouter'}</button>${ex ? `<button type="button" class="btn danger" data-del-misc="${esc(ex.id)}">${ic('trash', 16)} Supprimer</button>` : ''}</form>`,
    () => {
      setTimeout(() => $('#fMisc .amount-in')?.focus(), 50);
      $('#fMisc').addEventListener('submit', e => {
        e.preventDefault();
        const f = fd(e.target),
          a = num(f.amount);
        if (!a) {
          $('#fMisc .amount-in').focus();
          return;
        }
        const o = {
          date: f.date,
          label: f.label.trim(),
          amount: a,
          category: f.category,
          paidBy: f.paidBy,
          for: f.for,
          payer: f.for === 'common' ? 'common' : f.for
        };
        if (ex) {
          Object.assign(ex, o);
          closeSheet();
          save();
          return toast('Dépense modifiée');
        }
        D.misc.push({ id: uid(), ...o });
        if (!D.miscMonth || !f.date.startsWith(D.miscMonth)) D.miscMonth = f.date.slice(0, 7);
        closeSheet();
        save();
        toast(`Dépense de ${eur(a)} ajoutée`);
      });
    }
  );
  on('#dupMisc', 'click', () => {
    if (!ex) return;
    const o = { ...ex, id: uid(), date: todayIso() };
    delete o.hash;
    delete o.importId;
    o.source = 'manuel';
    D.misc.push(o);
    closeSheet();
    save();
    toastUndo('Dépense dupliquée', () => {
      D.misc = D.misc.filter(x => x.id !== o.id);
      save();
    });
  });
}
/* ---------- Onglet Épargne ---------- */
const gName = id => (D.goals.find(g => g.id === id) || { name: '?' }).name;
function allocHtml(r, k) {
  if (!r) return '';
  const e = Object.entries(r.alloc).filter(([, v]) => v > 0);
  return `<div class="alloc"><b style="color:${COL[k]}">${esc(N(k))}${r.manual ? ' · manuel' : ''}</b>${e.map(([g, v]) => `<span class="pill">${esc(gName(g))} ${eur(v)}</span>`).join('') || '<span class="mut">—</span>'}${r.unassigned > 0.004 ? `<span class="pill warn">Non affecté ${eur(r.unassigned)}</span>` : ''}</div>`;
}
function vEpargne() {
  const m = [...D.months].sort((a, b) => b.month.localeCompare(a.month)),
    C = compute();
  const t1 = m.reduce((s, x) => s + x.a, 0),
    t2 = m.reduce((s, x) => s + x.b, 0);
  const un = Object.values(C.res).reduce((s, r) => s + (r.p1?.unassigned || 0) + (r.p2?.unassigned || 0), 0);
  return `<div class="card hero"><small>Épargne cumulée du couple</small><div class="hero-n">${money(t1 + t2)}</div>
   <div class="two-k"><div style="--pc:var(--p1)"><small><span class="dot"></span>${esc(D.names.p1)}</small>${money(t1)}</div><div style="--pc:var(--p2)"><small><span class="dot"></span>${esc(D.names.p2)}</small>${money(t2)}</div></div>
   ${splitBar(t1 + t2 ? (t1 / (t1 + t2)) * 100 : 50)}${un > 0 ? `<p class="warn-t">${ic('alert', 14)} ${eur(un)} non affecté à un objectif</p>` : ''}</div>
  ${savingsChart()}
  ${typeof personSavingsSection === 'function' ? personSavingsSection() : ''}
  ${H15('epargne')}
  ${typeof projection5Card === 'function' ? projection5Card() : ''}
  <button class="btn wide" id="addMonth">${ic('plus', 18)} Saisir l’épargne d’un mois</button>
  ${sec('Historique des affectations')}<div class="list">${
    m
      .map(
        x => `<button class="item col" data-edit-month="${esc(x.id)}"><span class="row-b"><b>${monthLabel(x.month)}</b>${money(x.a + x.b)}</span>
   <small>${esc(D.names.p1)} ${eur(x.a)} · ${esc(D.names.p2)} ${eur(x.b)}</small>${allocHtml(C.res[x.id].p1, 'p1')}${allocHtml(C.res[x.id].p2, 'p2')}</button>`
      )
      .join('') || empty('piggy', 'Aucun mois saisi. Commence par ajouter tes objectifs.')
  }</div>
  <section id="sec-interets" class="sec-int" aria-labelledby="h-int"><div class="sec"><h2 id="h-int" tabindex="-1">Intérêts</h2></div>${vInterets()}</section>`;
}
function monthSheet(id, draft) {
  const ed = D.months.find(x => x.id === id),
    e = draft || ed || { month: curMonth(), a: '', b: '' },
    manual = draft ? !!draft.manual : !!ed?.manual;
  const manIn = k =>
    D.goals
      .filter(g => g.owner === k || g.owner === 'common')
      .map(
        g =>
          `<label>${esc(g.name)}<input data-man="${k}|${g.id}" inputmode="decimal" placeholder="0" value="${e.manual?.[k]?.[g.id] ?? ''}"></label>`
      )
      .join('') || '<span class="mut">Aucun objectif</span>';
  openSheet(
    ed ? 'Modifier le mois' : 'Épargne du mois',
    `<form id="fMonth">
   <label>Mois<input type="month" name="month" value="${e.month}" required></label>
   <div class="f2"><label>${esc(D.names.p1)} (€)<input name="a" inputmode="decimal" placeholder="0" value="${e.a || ''}"></label><label>${esc(D.names.p2)} (€)<input name="b" inputmode="decimal" placeholder="0" value="${e.b || ''}"></label></div>
   <label class="switch"><input type="checkbox" id="manualChk" ${manual ? 'checked' : ''}><span></span>Répartition manuelle</label>
   ${manual ? `<div class="f2"><div class="stack"><b style="color:var(--p1)">${esc(D.names.p1)}</b>${manIn('p1')}</div><div class="stack"><b style="color:var(--p2)">${esc(D.names.p2)}</b>${manIn('p2')}</div></div>` : ''}
   <div id="preview" class="preview"></div>
   <button class="btn">${ed ? 'Valider la modification' : 'Valider la répartition'}</button>${ed ? `<button type="button" class="btn danger" data-del="months|${ed.id}">${ic('trash', 16)} Supprimer ce mois</button>` : ''}</form>`,
    () => {
      const F = $('#fMonth'),
        entry = () => {
          const v = fd(F),
            o = { id: id || '__preview', month: v.month || curMonth(), a: num(v.a), b: num(v.b) };
          if ($('#manualChk').checked) {
            o.manual = { p1: {}, p2: {} };
            document.querySelectorAll('[data-man]').forEach(i => {
              const [k, g] = i.dataset.man.split('|');
              if (num(i.value)) o.manual[k][g] = num(i.value);
            });
          }
          return o;
        };
      const prev = () => {
        const p = $('#preview');
        if (!D.goals.length) {
          p.innerHTML = '<span class="mut">Ajoute des objectifs pour activer la répartition automatique.</span>';
          return;
        }
        const o = entry(),
          r = compute(o).res[o.id];
        p.innerHTML = '<small>Aperçu de la répartition</small>' + allocHtml(r.p1, 'p1') + allocHtml(r.p2, 'p2');
      };
      F.addEventListener('input', prev);
      prev();
      $('#manualChk').addEventListener('change', ev => {
        const o = entry();
        if (ev.target.checked) o.manual = o.manual || { p1: {}, p2: {} };
        else delete o.manual;
        monthSheet(id, o);
      });
      F.addEventListener('submit', ev => {
        ev.preventDefault();
        const o = entry();
        if (o.manual === undefined) delete o.manual;
        const ex = ed || D.months.find(x => x.month === o.month);
        if (ex) {
          ex.month = o.month;
          ex.a = o.a;
          ex.b = o.b;
          if (o.manual) ex.manual = o.manual;
          else delete ex.manual;
          D.months = D.months.filter(x => x === ex || x.month !== ex.month);
        } else {
          o.id = uid();
          D.months.push(o);
        }
        closeSheet();
        save();
        toast('Enregistré');
      });
    }
  );
}

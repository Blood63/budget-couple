'use strict';
/* src/ui-placements.js (extrait de app.js, phase 4) : onglet Placements (types, taux, enveloppes, rappels).
   Script classique : partage la portée globale avec les autres fichiers, assemblés dans l'ordre par scripts/build.js. */
/* ---------- Onglet Placements ---------- */
function chart(s) {
  return interactiveChart({
    title: 'Projection des placements sur 4 ans',
    type: 'line',
    area: true,
    series: [
      { key: 'total', name: 'Valeur projetée', color: '#3ecf8e' },
      { key: 'inv', name: 'Versements cumulés', color: '#7c9cff' }
    ],
    points: s.map((x, i) => ({
      label: i === 0 ? "Aujourd'hui" : `Mois +${i}`,
      short: i % 12 === 0 ? `An ${i / 12}` : '',
      values: { total: x.total, inv: x.inv },
      detail: `Gains estimés : ${eur(x.total - x.inv)}`
    }))
  });
}
/* ---------- Placements : types/* ---------- Placements : types, taux réglementés, enveloppes ---------- */
let RATES = null;
const PTYPES = [
  ['livretA', 'Livret A', 'auto'],
  ['ldds', 'LDDS', 'auto'],
  ['lep', 'LEP', 'auto'],
  ['cel', 'CEL', 'auto'],
  ['pel', 'PEL', 'opening'],
  ['livretJeune', 'Livret Jeune', 'floor'],
  ['av', 'Assurance vie', 'env'],
  ['pea', 'PEA', 'env'],
  ['cto', 'Compte-titres', 'env'],
  ['per', 'PER', 'env'],
  ['autre', 'Autre placement', 'manual']
];
const ptype = k => PTYPES.find(t => t[0] === k) || PTYPES[PTYPES.length - 1];
const frDate = s =>
  s
    ? new Date(s + 'T12:00')
        .toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
        .replace(/^1 /, '1er ')
    : '';
const pct = v => (+v || 0).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' %';
function currentRate(key, at) {
  const P = RATES?.products?.[key];
  if (!P) return null;
  const d = at || todayIso();
  return P.history.find(h => h.from <= d) || null;
}
function pelRate(open) {
  if (!RATES?.pel || !open) return null;
  return RATES.pel.byOpening.find(h => h.from <= open) || null;
}
// taux réellement utilisé + explication affichée
function rateInfo(p) {
  const t = ptype(p.type);
  if (t[2] === 'auto' && p.rateMode !== 'manual') {
    const r = currentRate(p.type),
      P = RATES?.products?.[p.type];
    if (r)
      return {
        rate: r.rate,
        txt: `Taux réglementé ${pct(r.rate)} depuis le ${frDate(r.from)}`,
        src: P.source,
        srcName: P.sourceName,
        auto: true
      };
    return { rate: p.rate || 0, txt: `Taux réglementé (dernier connu ${pct(p.rate || 0)})`, auto: true };
  }
  if (t[2] === 'opening')
    return {
      rate: p.rate || 0,
      txt: `Taux figé à l’ouverture${p.openDate ? ` (${frDate(p.openDate)})` : ''} : ${pct(p.rate || 0)}`
    };
  if (t[2] === 'env') return { rate: p.rate || 0, txt: `Rendement estimé ${pct(p.rate || 0)}/an (non garanti)` };
  if (t[2] === 'floor') {
    const la = currentRate('livretA'),
      low = la && (p.rate || 0) < la.rate;
    return {
      rate: p.rate || 0,
      txt: `Taux de la banque ${pct(p.rate || 0)}${la ? ` · minimum légal ${pct(la.rate)}` : ''}`,
      warn: low ? 'Inférieur au minimum légal : vérifiez le taux de votre banque.' : ''
    };
  }
  return {
    rate: p.rate || 0,
    txt: `Taux ${p.rateMode === 'manual' && t[2] === 'auto' ? 'manuel ' : ''}${pct(p.rate || 0)}`
  };
}
/* Enveloppes (AV, PEA, CTO, PER) : valorisation globale saisie à la main + historique */
const isEnv = p => ptype(p.type)[2] === 'env';
const valsOf = pid =>
  D.valuations.filter(v => v.pid === pid).sort((a, b) => a.date.localeCompare(b.date) || (a.c ?? 0) - (b.c ?? 0));
const lastVal = pid => {
  const L = valsOf(pid);
  return L[L.length - 1] || null;
};
const placValue = p => {
  if (isEnv(p)) {
    const v = lastVal(p.id);
    if (v) return +v.value || 0;
  }
  return +p.capital || 0;
};
const addYearsIso = (iso, n) => {
  if (!iso) return null;
  const d = new Date(iso + 'T12:00');
  d.setFullYear(d.getFullYear() + n);
  return localIso(d);
};
function streams() {
  return D.placements.map(p => {
    const cap = RATES?.ceilings?.[p.type]?.amount || null;
    return {
      pid: p.id,
      type: p.type,
      capital: placValue(p),
      monthly: +p.monthly || 0,
      rate: rateInfo(p).rate,
      cap,
      depBase: p.type === 'pea' ? (+p.invested > 0 ? +p.invested : null) : placValue(p),
      depositUntil: p.type === 'pel' && p.openDate && p.openDate >= '2011-03-01' ? addYearsIso(p.openDate, 10) : null
    };
  });
}
/* Rappel mensuel de valorisation */
function lastReminderDate(today = new Date()) {
  const day = Math.min(28, Math.max(1, D.reminderDay || 1));
  let d = new Date(today.getFullYear(), today.getMonth(), day);
  if (d > today) d = new Date(today.getFullYear(), today.getMonth() - 1, day);
  return localIso(d);
}
const dueValuations = () => {
  const th = lastReminderDate();
  return D.placements.filter(p => isEnv(p) && (!lastVal(p.id) || lastVal(p.id).date < th));
};
function valChart(L) {
  if (L.length < 2) return '';
  return interactiveChart({
    title: 'Évolution des valorisations',
    type: 'line',
    series: [{ key: 'value', name: 'Valorisation', color: '#6d8bff' }],
    points: L.map((v, i) => ({
      label: frDate(v.date),
      short: new Date(v.date + 'T12:00').toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }),
      values: { value: +v.value || 0 },
      detail: i === 0 ? 'Premier point enregistré' : `Variation : ${eur(v.value - L[i - 1].value)}`
    }))
  });
}
const gain = p => {
  const v = placValue(p),
    inv = +p.invested || 0;
  return { v, inv, d: v - inv, pc: inv ? ((v - inv) / inv) * 100 : 0 };
};
let bankF = '';
function vPlacements() {
  const S = streams(),
    s = project(S),
    end = s[48],
    banks = [...new Set(D.placements.map(p => p.bank || 'Sans banque'))].sort((a, b) => a.localeCompare(b, 'fr'));
  if (bankF && !banks.includes(bankF)) bankF = '';
  const futureOf = pid => S.reduce((t, x, i) => t + (x.pid === pid ? end.vals?.[i] || 0 : 0), 0);
  const total = D.placements.reduce((t, p) => t + placValue(p), 0),
    due = dueValuations();
  const L = D.placements.filter(p => !bankF || (p.bank || 'Sans banque') === bankF);
  const reg = ['livretA', 'ldds', 'lep', 'cel'].map(k => [k, currentRate(k)]).filter(x => x[1]);
  return `${typeof placementsByPersonHtml === 'function' ? placementsByPersonHtml() : ''}${
    D.placements.length
      ? `<div class="card hero"><small>Encours actuel ${money(total)} · valeur projetée dans 4 ans</small><div class="hero-n">${money(end.total)}</div>
    <div class="hero-grid"><div><small>Encours + versements</small>${money(end.inv)}</div><div><small>Intérêts / gains estimés</small>${money(end.total - end.inv, 'pos')}</div></div>${chart(s)}</div>
   <div class="years">${[1, 2, 3, 4]
     .map(y => {
       const x = s[y * 12];
       return `<div class="card yr"><small>Fin d’année ${y}</small><b>${eur(x.total)}</b><small class="pos">+${eur(x.total - x.inv)}</small></div>`;
     })
     .join('')}</div>`
      : ''
  }
  ${due.length ? `<div class="card remind" role="status">${ic('alert', 16)} ${due.length} valorisation${due.length > 1 ? 's' : ''} à mettre à jour (rappel du ${D.reminderDay || 1} de chaque mois). <button class="link" data-goto="accueil">Mettre à jour</button></div>` : ''}
  ${sec('Placements', addBtn('addPlac'))}
  ${banks.length > 1 ? chips('bankF', [['', 'Toutes les banques'], ...banks.map(b => [b, b])], bankF, 'Filtrer par banque') : ''}
  ${
    banks
      .filter(b => !bankF || b === bankF)
      .map(b => {
        const G = L.filter(p => (p.bank || 'Sans banque') === b);
        if (!G.length) return '';
        const sub = G.reduce((t, p) => t + placValue(p), 0);
        return `<h3 class="group row-b"><span>${esc(b)}</span><span>${eur(sub)}</span></h3><div class="list">${G.map(
          p => {
            const ri = rateInfo(p),
              t = ptype(p.type),
              env = isEnv(p),
              g = gain(p),
              lv = lastVal(p.id),
              isDue = due.includes(p);
            return `<button class="item" data-edit-plac="${esc(p.id)}"><span class="avatar" style="--pc:${COL[p.owner]}">${ic('trend', 16)}</span>
     <span class="grow"><b>${esc(p.name || t[1])}</b>${typeof ctQ === 'function' && p.contract ? ' ' + qBadge(ctQ(p), 1) : ''}<small>${t[1]} · ${esc(N(p.owner))}${p.monthly ? ` · +${eur(p.monthly)}/mois` : ''}</small>
     <small class="${ri.auto ? 'acc' : ''}">${esc(ri.txt)}</small>
     ${env ? `<small>${lv ? `Valorisé le ${new Date(lv.date + 'T12:00').toLocaleDateString('fr-FR')}` : 'Aucune valorisation'}${g.inv ? ` · <span class="${g.d >= 0 ? 'pos' : 'neg'}">${g.d >= 0 ? '+' : ''}${eur(g.d)} (${g.pc.toFixed(1)} %)</span>` : ''}</small>` : ''}
     ${isDue ? `<small class="warn-c">${ic('alert', 12)} Valorisation à mettre à jour</small>` : ''}${ri.warn ? `<small class="neg">${ic('alert', 12)} ${esc(ri.warn)}</small>` : ''}</span>
     <span class="r">${money(placValue(p))}<small class="mut">4 ans : ${eur(futureOf(p.id))}</small></span></button>`;
          }
        ).join('')}</div>`;
      })
      .join('') || empty('trend', 'Ajoute un livret, un PEL, une assurance vie… pour voir la projection sur 4 ans.')
  }
  ${H15('placements')}
  ${tipsSection()}
  <div class="card"><h2>${ic('calendar', 18)} Taux réglementés en vigueur</h2>${
    reg.length
      ? `<ul class="bal-l">${reg.map(([k, r]) => `<li><span>${RATES.products[k].name}</span><small>depuis le ${frDate(r.from)} · <a href="${RATES.products[k].source}" target="_blank" rel="noopener">${RATES.products[k].sourceName}</a></small><b>${pct(r.rate)}</b></li>`).join('')}</ul>
   <p class="mut">Mis à jour automatiquement (rates.json, vérifié le ${frDate(RATES.checked)}). PEL : taux figé à l’ouverture. Livret Jeune : taux libre de la banque, au moins égal au Livret A.</p>`
      : '<p class="mut">Chargement des taux…</p>'
  }</div>
  <p class="mut note">Projection : intérêts composés mensuellement (taux annuel ÷ 12), versements permanents en fin de mois, au taux en vigueur aujourd’hui. Les versements s’arrêtent au plafond réglementaire (PEA : total versé saisi ; livrets/PEL : solde actuel, intérêts inclus, faute d’historique des versements — approximation prudente) et, pour un PEL ouvert depuis mars 2011, après 10 ans ; l’excédent va dans une poche libre à 0 %. Rendements des assurances vie, PEA, comptes-titres et PER : estimations saisies, non garanties.</p>`;
}
function placSheet(id, draft) {
  const p = draft ||
      D.placements.find(x => x.id === id) || { owner: 'common', type: 'livretA', rateMode: 'auto', bank: '' },
    t = ptype(p.type);
  const banks = [...new Set(D.placements.map(x => x.bank).filter(Boolean))],
    env = t[2] === 'env',
    la = currentRate('livretA'),
    V = id ? valsOf(id) : [],
    g = id ? gain(D.placements.find(x => x.id === id) || p) : null;
  const rateBlock =
    t[2] === 'auto'
      ? `<div class="preview"><small>Taux fixé par l’État</small><b>${currentRate(p.type) ? `${pct(currentRate(p.type).rate)} depuis le ${frDate(currentRate(p.type).from)}` : 'chargement…'}</b>
     ${RATES?.products?.[p.type] ? `<small>Source : <a href="${RATES.products[p.type].source}" target="_blank" rel="noopener">${RATES.products[p.type].sourceName}</a> · mis à jour automatiquement</small>` : ''}</div>
     <label class="switch"><input type="checkbox" id="manualRate" ${p.rateMode === 'manual' ? 'checked' : ''}><span></span>Utiliser un taux manuel</label>
     <label id="rateL" ${p.rateMode === 'manual' ? '' : 'hidden'}>Taux annuel manuel (%)<input name="rate" inputmode="decimal" value="${p.rate ?? ''}"></label>`
      : t[2] === 'opening'
        ? `<label>Date d’ouverture du PEL<input type="date" name="openDate" id="pelDate" value="${p.openDate || ''}" required max="${todayIso()}"></label>
     <label>Taux (figé pour toute la durée du plan) (%)<input name="rate" id="pelRate" inputmode="decimal" value="${p.rate ?? ''}"></label><p class="mut" id="pelHint">${p.openDate && pelRate(p.openDate) ? `Taux officiel pour un PEL ouvert à cette date : ${pct(pelRate(p.openDate).rate)} (hors prime). Il ne sera jamais modifié.` : 'Le taux officiel correspondant sera proposé selon la date d’ouverture.'}</p>`
        : t[2] === 'floor'
          ? `<label>Taux de votre banque (%)<input name="rate" inputmode="decimal" value="${p.rate ?? (la ? la.rate : '')}"></label><p class="mut">Taux libre fixé par la banque, au moins égal au Livret A${la ? ` (${pct(la.rate)} actuellement)` : ''}. Pas de mise à jour automatique.</p>`
          : env
            ? `<label>Rendement annuel estimé (%)<input name="rate" inputmode="decimal" value="${p.rate ?? ''}" placeholder="ex. 3 (fonds euros) ou 5 (UC)"></label><p class="mut">Sert uniquement à la projection. Pour un fonds euros, indiquez son taux annuel.</p>`
            : `<label>Taux annuel (%)<input name="rate" inputmode="decimal" value="${p.rate ?? ''}"></label>`;
  const valBlock =
    env && id
      ? `<div class="sec"><h2>Valorisations</h2></div>
    ${g && g.inv ? `<div class="hero-grid"><div><small>Valorisation</small><b>${eur(g.v)}</b></div><div><small>Plus-value globale</small><b class="${g.d >= 0 ? 'pos' : 'neg'}">${g.d >= 0 ? '+' : ''}${eur(g.d)} (${g.pc.toFixed(1)} %)</b></div></div>` : ''}
    ${valChart(V)}
    <form id="fVal" class="valform"><div class="f2"><label>Date<input type="date" name="date" value="${todayIso()}" required max="${todayIso()}"></label><label>Valorisation (€)<input name="value" inputmode="decimal" required placeholder="0"></label></div><button class="btn ghost">${ic('plus', 16)} Ajouter la valorisation</button></form>
    <div class="list">${
      [...V]
        .reverse()
        .map(
          v =>
            `<div class="item"><span class="grow"><b>${eur(v.value)}</b><small>${frDate(v.date)}</small></span><button type="button" class="icon-btn" data-del="valuations|${v.id}" aria-label="Supprimer la valorisation du ${frDate(v.date)}">${ic('trash', 16)}</button></div>`
        )
        .join('') || '<p class="mut">Aucune valorisation : ajoutez le montant affiché par votre banque ou assureur.</p>'
    }</div>
    ${p.archivedLines?.length ? `<details><summary>Ancien détail par ligne (archivé)</summary><ul class="bal-l">${p.archivedLines.map(x => `<li><span>${esc(x.name || x.isin || 'Ligne')}</span><small>${esc(x.isin || '')}</small><b>${eur(x.kind === 'euro' ? x.value : (x.qty || 0) * (x.price || 0))}</b></li>`).join('')}</ul></details>` : ''}`
      : '';
  openSheet(
    id ? 'Modifier le placement' : 'Nouveau placement',
    `<form id="fPlac" novalidate>
   <div class="f2"><label>Type<select name="type" id="ptype">${PTYPES.map(([k, l]) => `<option value="${k}" ${p.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label>Titulaire<select name="owner">${ownerOpts(p.owner)}</select></label></div>
   <div class="f2"><label>Nom<input name="name" value="${esc(p.name || '')}" placeholder="${esc(t[1])}"></label><label>Banque<input name="bank" list="bankList" value="${esc(p.bank || '')}" placeholder="ex. Ma banque" autocomplete="off"><datalist id="bankList">${banks.map(b => `<option value="${esc(b)}">`).join('')}</datalist></label></div>
   ${
     env
       ? `<div class="f2"><label>Total versé (€)<input name="invested" inputmode="decimal" value="${p.invested ?? ''}" placeholder="0"></label><label>Versement programmé (€/mois)<input name="monthly" inputmode="decimal" value="${p.monthly ?? ''}" placeholder="0"></label></div>
     ${id ? '' : `<label>Valorisation actuelle (€)<input name="capital" inputmode="decimal" placeholder="0"></label>`}
     ${p.type === 'av' ? avEuroFields(p) : ''}`
       : `<div class="f2"><label>Capital actuel (€)<input name="capital" inputmode="decimal" value="${p.capital ?? ''}" placeholder="0"></label><label>Versement mensuel (€)<input name="monthly" inputmode="decimal" value="${p.monthly ?? ''}" placeholder="0"></label></div>
     ${LIVRETS_I.includes(p.type) ? `<label>Jour du versement programmé<input name="payDay" type="number" min="1" max="28" value="${p.payDay || ''}" placeholder="1"></label>` : ''}`
   }
   ${rateBlock}<p class="neg" id="placErr" role="alert"></p>
   <button class="btn">Enregistrer</button>${id ? `<button type="button" class="btn danger" data-del="placements|${id}">${ic('trash', 16)} Supprimer</button>` : ''}</form>${valBlock}${id && env && typeof contractBlock === 'function' ? contractBlock(D.placements.find(x => x.id === id) || p) : ''}${id && LIVRETS_I.includes(p.type) ? livretBlock(D.placements.find(x => x.id === id)) : ''}`,
    () => {
      if (id) bindLivretBlock(id);
      if (id && env && typeof bindContract === 'function') bindContract(id);
      const F = $('#fPlac'),
        cur = () => ({
          ...p,
          ...fd(F),
          rateMode: $('#manualRate') ? ($('#manualRate').checked ? 'manual' : 'auto') : p.rateMode
        });
      $('#ptype').addEventListener('change', () => {
        const c = cur(),
          nt = ptype(c.type);
        c.rateMode = nt[2] === 'auto' ? 'auto' : 'manual';
        if (nt[2] === 'floor' && la && !num(c.rate)) c.rate = la.rate;
        placSheet(id, c);
      });
      on('#manualRate', 'change', e => {
        $('#rateL').hidden = !e.target.checked;
      });
      on('#pelDate', 'change', e => {
        const r = pelRate(e.target.value);
        if (r) {
          $('#pelRate').value = String(r.rate).replace('.', ',');
          $('#pelHint').textContent =
            `Taux officiel pour un PEL ouvert à cette date : ${pct(r.rate)} (hors prime). Il ne sera jamais modifié.`;
        }
      });
      F.addEventListener('submit', e => {
        e.preventDefault();
        const f = fd(F),
          nt = ptype(f.type),
          err = m => {
            $('#placErr').textContent = m;
          };
        if (
          ['capital', 'monthly', 'invested', 'rate'].some(
            k => k in f && f[k] !== '' && (isNaN(num(f[k])) || num(f[k]) < 0 || !/^[\d\s.,]+$/.test(f[k]))
          )
        )
          return err('Les montants et taux doivent être des nombres positifs.');
        if (nt[2] === 'opening' && !f.openDate) return err('Indiquez la date d’ouverture du PEL.');
        const o = {
          id: id || uid(),
          type: f.type,
          name: f.name.trim(),
          bank: f.bank.trim(),
          owner: f.owner,
          monthly: num(f.monthly),
          rateMode: nt[2] === 'auto' ? ($('#manualRate').checked ? 'manual' : 'auto') : 'manual'
        };
        if (nt[2] === 'env') {
          o.invested = num(f.invested);
        }
        if (f.type === 'av') {
          if (
            String(f.euroValue || '').trim() !== '' &&
            (isNaN(num(f.euroValue)) || num(f.euroValue) < 0 || (f.euroMode === 'pct' && num(f.euroValue) > 100))
          )
            return err('La part fonds euros doit être un pourcentage entre 0 et 100 ou un montant positif.');
          o.euroMode = f.euroMode || 'pct';
          o.euroValue = String(f.euroValue || '').trim() === '' ? null : num(f.euroValue);
        }
        if ('payDay' in f) {
          const pd = parseInt(f.payDay);
          o.payDay = pd >= 1 && pd <= 28 ? pd : null;
        }
        {
          const old = D.placements.find(x => x.id === id);
          if ('capital' in f && (!old || num(f.capital) !== +old.capital)) o.capitalDate = todayIso();
        }
        if ('capital' in f) o.capital = num(f.capital);
        if ('rate' in f) o.rate = num(f.rate);
        else if (nt[2] === 'auto') {
          const r = currentRate(f.type);
          o.rate = r ? r.rate : p.rate || 0;
        }
        if (nt[2] === 'opening') {
          o.openDate = f.openDate;
          if (!f.rate) {
            const r = pelRate(f.openDate);
            o.rate = r ? r.rate : 0;
          }
        }
        const ex = D.placements.find(x => x.id === id);
        if (ex) Object.assign(ex, o);
        else {
          D.placements.push(o);
          if (nt[2] === 'env' && o.capital)
            D.valuations.push({ id: uid(), pid: o.id, date: todayIso(), value: o.capital });
        }
        save();
        if (nt[2] === 'env' && !id) {
          placSheet(o.id);
          toast('Enveloppe créée');
        } else {
          closeSheet();
          toast('Placement enregistré');
        }
      });
      on('#fVal', 'submit', e => {
        e.preventDefault();
        const f = fd(e.target),
          v = num(f.value);
        if (!f.value || v < 0) {
          e.target.value.focus();
          return;
        }
        D.valuations.push({ id: uid(), pid: id, date: f.date, value: v });
        save();
        placSheet(id);
        toast('Valorisation ajoutée');
      });
    }
  );
}
/* Carte de rappel sur l'accueil */
function remindCard() {
  const due = dueValuations();
  if (!due.length) return '';
  return `<div class="card remind-card"><h2>${ic('alert', 18)} Mettre à jour la valorisation</h2><p class="mut">Rappel le ${(D.reminderDay || 1) == 1 ? '1er' : D.reminderDay} de chaque mois : saisissez le montant indiqué par votre banque ou assureur.</p>
   ${due
     .map(p => {
       const lv = lastVal(p.id);
       return `<form class="qval" data-pid="${esc(p.id)}"><label class="grow">${esc(p.name || ptype(p.type)[1])}<small>${lv ? `Dernière : ${eur(lv.value)} le ${new Date(lv.date + 'T12:00').toLocaleDateString('fr-FR')}` : 'Jamais valorisé'}</small>
     <input name="value" inputmode="decimal" placeholder="${lv ? String(lv.value).replace('.', ',') : '0'}" aria-label="Nouvelle valorisation de ${esc(p.name || ptype(p.type)[1])} en euros" required></label><button class="btn small">OK</button></form>`;
     })
     .join('')}</div>`;
}

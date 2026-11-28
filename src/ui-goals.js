'use strict';
/* src/ui-goals.js (extrait de app.js, phase 4) : onglet Objectifs.
   Script classique : partage la portée globale avec les autres fichiers, assemblés dans l'ordre par scripts/build.js. */
/* ---------- Onglet Objectifs ---------- */
let goalF = '';
function goalPersons(g, C, cm) {
  const S = gShares(g),
    T = S.p1 + S.p2,
    sv = Math.min(+g.saved || 0, T),
    s1 = T ? Math.round(((sv * S.p1) / T) * 100) / 100 : 0,
    init = { p1: s1, p2: Math.round((sv - s1) * 100) / 100 },
    mo = g.date ? monthsBetween(cm, g.date) : 0,
    late = g.date && g.date < cm;
  return ['p1', 'p2'].map(k => {
    const paid = Math.round((init[k] + C.contrib[g.id][k]) * 100) / 100,
      rest = Math.max(0, Math.round((S[k] - paid) * 100) / 100);
    return {
      k,
      target: S[k],
      paid,
      rest,
      monthly: rest > 0 && mo && !late ? Math.round((rest / mo) * 100) / 100 : null
    };
  });
}
function personSplit(g, C, cm) {
  const P = goalPersons(g, C, cm),
    pc = Math.round(goalPct(g, D.ratio));
  return `<span class="gsplit"><small class="mut">Répartition ${g.split ? (g.split.mode === 'amount' ? 'en montants fixes' : 'personnalisée') : 'des réglages'} · ${pc}/${100 - pc}</small>${P.map(p => `<span class="gp" style="--pc:var(--${p.k})"><b>${esc(N(p.k))}</b><span>part ${eur(p.target)}</span><span>versé ${eur(p.paid)}</span><span>reste ${eur(p.rest)}</span></span>`).join('')}</span>`;
}
function goalNeeds(C, cm) {
  const items = D.goals.map(g => {
    if (g.owner === 'common') {
      const P = goalPersons(g, C, cm),
        S = gShares(g);
      return { id: g.id, date: g.date || '', share: { p1: S.p1, p2: S.p2 }, paid: { p1: P[0].paid, p2: P[1].paid } };
    }
    const o = g.owner === 'p2' ? 'p2' : 'p1',
      x = o === 'p1' ? 'p2' : 'p1';
    return {
      id: g.id,
      date: g.date || '',
      share: { [o]: +g.target || 0, [x]: 0 },
      paid: { [o]: C.saved[g.id] || 0, [x]: 0 }
    };
  });
  return goalMonthlyNeeds(items, cm);
}
function currentSaving(k, cm) {
  const L = D.months
    .filter(m => m.month <= cm)
    .sort((a, b) => b.month.localeCompare(a.month))
    .slice(0, 3);
  if (!L.length) return null;
  return {
    avg: Math.round((L.reduce((s, m) => s + (+(k === 'p1' ? m.a : m.b) || 0), 0) / L.length) * 100) / 100,
    n: L.length
  };
}
function needsCard(R, cm) {
  const rows = ['p1', 'p2']
    .map(k => {
      const t = R.total[k],
        cur = currentSaving(k, cm),
        diff = cur ? Math.round((cur.avg - t) * 100) / 100 : null;
      return `<div class="need-p" style="--pc:var(--${k})"><b>${esc(N(k))}</b><span class="need-n num">${eur(t)}<small> / mois</small></span>
    ${cur ? `<small class="mut">Épargne actuelle : ${eur(cur.avg)}/mois (moy. ${cur.n} dernier${cur.n > 1 ? 's' : ''} mois saisi${cur.n > 1 ? 's' : ''})</small><small class="${diff >= 0 ? 'pos' : 'neg'}">${diff >= 0 ? `Suffisant (marge ${eur(diff)})` : `Manque ${eur(-diff)}/mois`}</small>` : `<small class="mut">Pas encore d’épargne saisie</small>`}</div>`;
    })
    .join('');
  const w = [
    R.late.length
      ? `${R.late.length} objectif${R.late.length > 1 ? 's' : ''} à échéance dépassée (non compté${R.late.length > 1 ? 's' : ''})`
      : '',
    R.nodate.length ? `${R.nodate.length} sans date (non compté${R.nodate.length > 1 ? 's' : ''})` : ''
  ].filter(Boolean);
  return `<div class="card needs" id="goalNeeds"><b>À mettre de côté chaque mois</b><small class="mut">pour atteindre tous les objectifs à leur date</small><div class="need-grid">${rows}</div>${w.length ? `<small class="warn-t">${ic('alert', 13)} ${w.join(' · ')}</small>` : ''}</div>`;
}
function needLine(n, g) {
  if (!n) return '';
  const ks = g.owner === 'common' ? ['p1', 'p2'] : [g.owner === 'p2' ? 'p2' : 'p1'];
  const bits = ks.map(k => {
    const x = n.per[k];
    return `<span style="color:var(--${k})">${esc(N(k))} : ${x.status === 'ok' ? `<b>${eur(x.monthly)}/mois</b>` : x.status === 'done' ? '0 € (part atteinte)' : x.status === 'late' ? `échéance dépassée, reste ${eur(x.rest)}` : `reste ${eur(x.rest)}, ajoutez une date`}</span>`;
  });
  return `<span class="gneed"><small class="mut">${n.months && !n.overdue ? `À épargner par personne · ${n.months} mois` : 'Par personne'}</small>${bits.join('')}</span>`;
}
function vObjectifs() {
  const C = compute(),
    cm = curMonth(),
    R = goalNeeds(C, cm),
    NB = Object.fromEntries(R.goals.map(n => [n.id, n]));
  return (
    `${sec('Objectifs', addBtn('addGoal'))}${D.goals.length ? needsCard(R, cm) : ''}${
      D.goals.length > 2
        ? chips(
            'goalWho',
            [
              ['', 'Tous'],
              ['common', 'Communs'],
              ['p1', D.names.p1],
              ['p2', D.names.p2]
            ],
            goalF,
            'Filtrer les objectifs'
          )
        : ''
    }` +
    ['common', 'p1', 'p2']
      .filter(g => !goalF || g === goalF)
      .map(g => {
        const L = D.goals.filter(x => x.owner === g);
        if (!L.length) return '';
        return (
          `<h3 class="group"><span class="dot" style="--pc:${COL[g]}"></span>${esc(g === 'common' ? 'Communs' : N(g))}</h3>` +
          L.map(x => {
            const sv = C.saved[x.id],
              rest = Math.max(0, x.target - sv),
              p = x.target ? Math.min(100, (sv / x.target) * 100) : 0,
              mo = x.date ? monthsBetween(cm, x.date) : 0,
              c = C.contrib[x.id];
            return `<button class="card goal" data-edit-goal="${esc(x.id)}" style="--pc:${COL[g]}"><span class="row-b"><b>${esc(x.name)}</b><span class="pct">${p.toFixed(0)} %</span></span>
     ${bar(p, p >= 100 ? 'done' : '')}<span class="row-b"><span>${money(sv)} <small class="mut">/ ${eur(x.target)}</small></span><small class="mut">reste ${eur(rest)}</small></span>
     ${x.date && x.date < cm && rest > 0 ? `<small class="neg">${ic('alert', 13)} Échéance dépassée (${monthLabel(x.date)})</small>` : mo && rest > 0 ? `<small class="mut">${ic('calendar', 13)} ${eur(rest / mo)}/mois pendant ${mo} mois (${monthLabel(x.date)})</small>` : p >= 100 ? `<small class="pos">Objectif atteint 🎉</small>` : ''}
     ${needLine(NB[x.id], x)}${g === 'common' ? personSplit(x, C, cm) : `<span class="contrib"><span style="color:var(--p1)">${esc(D.names.p1)} ${eur(c.p1)}</span><span style="color:var(--p2)">${esc(D.names.p2)} ${eur(c.p2)}</span>${x.saved ? `<span class="mut">initial ${eur(x.saved)}</span>` : ''}</span>`}</button>`;
          }).join('')
        );
      })
      .join('') +
    (D.goals.length
      ? `<p class="mut note">L’épargne de chaque mois est répartie automatiquement entre les objectifs perso et communs, au prorata du besoin mensuel (reste ÷ mois restants ; pour les objectifs communs, chacun finance sa part cible : réglages ou répartition propre à l’objectif).</p>`
      : empty('target', 'Aucun objectif pour l’instant (ex. voyage, apport, voiture).')) +
    ` ${typeof vGoalPriority === 'function' ? vGoalPriority() : ''}<p><button type="button" class="link" data-goto="projets">Simulateurs : appartement, Japon, voiture</button></p>`
  );
}
function splitBlock(g) {
  const sp = g.split,
    mode = sp ? sp.mode : 'auto',
    S = gShares(g),
    pc = Math.round(goalPct(g, D.ratio));
  return `<div class="gsplit-f" id="gSplit" role="group" aria-labelledby="gSplitL" ${g.owner === 'common' ? '' : 'hidden'}><b class="split-l" id="gSplitL">Répartition de la cible</b>
   <div class="smodes" role="radiogroup" aria-label="Mode de répartition">${[
     ['auto', `Réglages (${D.ratio}/${100 - D.ratio})`],
     ['pct', 'En %'],
     ['amount', 'Montants fixes']
   ]
     .map(
       ([k, l]) =>
         `<label class="seg-o"><input type="radio" name="smode" value="${k}" ${mode === k ? 'checked' : ''}><span>${l}</span></label>`
     )
     .join('')}</div>
   <div id="sPct" ${mode === 'pct' ? '' : 'hidden'}><label><span>Part de ${esc(D.names.p1)} : <b id="sPctV">${pc} %</b> · ${esc(D.names.p2)} : <b id="sPctV2">${100 - pc} %</b></span><input type="range" name="spct" min="0" max="100" step="1" value="${pc}"></label>
    <div class="presets">${[50, 60, 70, 80, 40, 30].map(v => `<button type="button" data-spreset="${v}">${v}/${100 - v}</button>`).join('')}</div></div>
   <div id="sAmt" ${mode === 'amount' ? '' : 'hidden'} class="f2"><label>${esc(D.names.p1)} (€)<input name="sa1" inputmode="decimal" value="${mode === 'amount' ? S.p1 : ''}"></label><label>${esc(D.names.p2)} (€)<input name="sa2" inputmode="decimal" value="${mode === 'amount' ? S.p2 : ''}"></label></div>
   <p class="mut" id="sSum" role="status"></p></div>`;
}
function goalSheet(id) {
  const g = D.goals.find(x => x.id === id) || { owner: 'common', split: null };
  openSheet(
    id ? 'Modifier l’objectif' : 'Nouvel objectif',
    `<form id="fGoal" novalidate>
   <label>Nom<input name="name" value="${esc(g.name || '')}" placeholder="ex. Voyage" required></label>
   <div class="f2"><label>Pour<select name="owner">${ownerOpts(g.owner)}</select></label><label>Date cible<input type="month" name="date" value="${g.date || ''}"></label></div>
   <div class="f2"><label>Montant cible (€)<input name="target" inputmode="decimal" value="${g.target ?? ''}" required></label><label>Déjà économisé avant (€)<input name="saved" inputmode="decimal" value="${g.saved || ''}" placeholder="0"></label></div>
   ${splitBlock(g)}<p class="neg" id="goalErr" role="alert"></p>
   <button class="btn">Enregistrer</button>${id ? `<button type="button" class="btn danger" data-del="goals|${id}">${ic('trash', 16)} Supprimer</button>` : ''}</form>`,
    () => {
      const F = $('#fGoal'),
        E = F.elements,
        mode = () => F.querySelector('[name=smode]:checked')?.value || 'auto';
      const upd = () => {
        const m = mode(),
          T = num(E.target.value);
        $('#gSplit').hidden = E.owner.value !== 'common';
        $('#sPct').hidden = m !== 'pct';
        $('#sAmt').hidden = m !== 'amount';
        const p = +E.spct.value;
        $('#sPctV').textContent = p + ' %';
        $('#sPctV2').textContent = 100 - p + ' %';
        let a, b;
        if (m === 'amount') {
          a = num(E.sa1.value);
          b = num(E.sa2.value);
        } else {
          const S = goalShares(
            { owner: 'common', target: T, split: m === 'pct' ? { mode: 'pct', p1: p } : null },
            D.ratio
          );
          a = S.p1;
          b = S.p2;
        }
        const ok = m !== 'amount' || Math.abs(a + b - T) < 0.005;
        $('#sSum').className = ok ? 'mut' : 'neg';
        $('#sSum').textContent =
          `${D.names.p1} : ${eur(a)} · ${D.names.p2} : ${eur(b)}${m === 'amount' ? ` · total ${eur(a + b)} / cible ${eur(T)}${ok ? ' ✓' : ' : la somme doit égaler la cible'}` : ''}`;
      };
      F.addEventListener('input', upd);
      F.addEventListener('change', upd);
      F.querySelectorAll('[data-spreset]').forEach(b =>
        b.addEventListener('click', () => {
          E.spct.value = b.dataset.spreset;
          upd();
        })
      );
      F.querySelectorAll('[name=smode]').forEach(r =>
        r.addEventListener('change', () => {
          if (mode() === 'amount' && !E.sa1.value && !E.sa2.value) {
            const S = goalShares({ owner: 'common', target: num(E.target.value), split: null }, D.ratio);
            E.sa1.value = String(S.p1).replace('.', ',');
            E.sa2.value = String(S.p2).replace('.', ',');
          }
          upd();
        })
      );
      upd();
      F.addEventListener('submit', e => {
        e.preventDefault();
        const f = fd(F),
          err = t => {
            $('#goalErr').textContent = t;
          };
        if (!f.name.trim()) return err('Indiquez un nom.');
        const T = num(f.target);
        if (!(T > 0)) return err('Le montant cible doit être positif.');
        if (num(f.saved) < 0) return err('Le montant déjà économisé ne peut pas être négatif.');
        let split = null;
        if (f.owner === 'common') {
          const m = mode();
          if (m === 'pct') split = { mode: 'pct', p1: Math.min(100, Math.max(0, parseInt(f.spct) || 0)) };
          else if (m === 'amount') {
            const a = num(f.sa1),
              b = num(f.sa2);
            if (a < 0 || b < 0) return err('Les montants par personne doivent être positifs.');
            if (Math.abs(a + b - T) >= 0.005)
              return err(`La somme des parts (${eur(a + b)}) doit être égale à la cible (${eur(T)}).`);
            split = { mode: 'amount', p1: Math.round(a * 100) / 100, p2: Math.round(b * 100) / 100 };
          }
        }
        const o = {
          id: id || uid(),
          name: f.name.trim(),
          owner: f.owner,
          date: f.date,
          target: T,
          saved: num(f.saved),
          split
        };
        if (id) Object.assign(g, o);
        else D.goals.push(o);
        closeSheet();
        save();
        toast('Enregistré');
      });
    }
  );
}

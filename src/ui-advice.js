'use strict';
/* src/ui-advice.js (extrait de app.js, phase 4) : âge, impôt et conseils pédagogiques.
   Script classique : partage la portée globale avec les autres fichiers, assemblés dans l'ordre par scripts/build.js. */
/* ---------- Navigation, feuilles modales, animations ---------- */
/* ---------- Âge & impôt (estimations) ---------- */
function ageOf(k, at = new Date()) {
  const b = D.births?.[k];
  if (!b) return null;
  const d = new Date(b + 'T12:00');
  let a = at.getFullYear() - d.getFullYear();
  if (at.getMonth() < d.getMonth() || (at.getMonth() === d.getMonth() && at.getDate() < d.getDate())) a--;
  return a;
}
function annualIncome(k) {
  const y = String(new Date().getFullYear());
  let sal = 0,
    other = 0;
  D.incomes
    .filter(i => i.person === k)
    .forEach(i => {
      const v = i.recurring ? i.amount * 12 : (i.month || '').startsWith(y) ? i.amount : 0;
      if (i.type === 'autre') other += v;
      else sal += v;
    });
  return { sal, other };
}
function taxNow() {
  const P = RATES?.incomeTax;
  if (!P) return null;
  const inc = { p1: annualIncome('p1'), p2: annualIncome('p2') };
  if (!(inc.p1.sal + inc.p1.other + inc.p2.sal + inc.p2.other)) return null;
  const t = taxEstimate(inc, D.tax || {}, P);
  t.inc = inc;
  t.mode = D.tax?.mode || 'separe';
  t.tmi = { p1: t.mode === 'commune' ? t.com.tmi : t.sep.p1.tmi, p2: t.mode === 'commune' ? t.com.tmi : t.sep.p2.tmi };
  return t;
}
const TAX_DISC =
  'Estimation approximative à partir des revenus saisis ici (montants supposés nets imposables). Ne tient pas compte des prélèvements sociaux, des réductions et crédits d’impôt, des revenus du patrimoine ni des cas particuliers. Pour un calcul exact, utilisez le simulateur officiel ou votre avis d’impôt.';
function taxCard() {
  const P = RATES?.incomeTax;
  if (!P) return '';
  const t = taxNow(),
    x = D.tax || {};
  const form = `<form id="fTax" class="f2"><label>Situation<select name="mode"><option value="separe" ${x.mode !== 'commune' ? 'selected' : ''}>Célibataires</option><option value="commune" ${x.mode === 'commune' ? 'selected' : ''}>Pacsés / mariés</option></select></label>
   <label>Enfants à charge<input name="children" type="number" min="0" max="10" inputmode="numeric" value="${+x.children || 0}"></label>
   ${x.mode !== 'commune' && +x.children ? `<label>Enfants rattachés à<select name="childOf">${ownerOpts(x.childOf || 'p1', false)}</select></label>` : ''}</form>`;
  if (!t)
    return `<div class="card tax-card"><h2>${ic('calc', 18)} Impôt sur le revenu (estimation)</h2>${form}<p class="mut">Ajoutez des revenus pour voir l’estimation.</p></div>`;
  const row = (lab, r) =>
    `<li><span>${lab}<small>${eur(r.R)} imposables · ${String(r.parts).replace('.', ',')} part${r.parts > 1 ? 's' : ''} · TMI ${r.tmi} %${r.decote ? ` · décote ${eur(r.decote)}` : ''}</small></span><b>${eur(r.net)}<small>${r.avg.toFixed(1).replace('.', ',')} % moyen</small></b></li>`;
  const best =
    Math.abs(t.diff) < 1
      ? 'Les deux situations donnent le même impôt estimé.'
      : t.diff > 0
        ? `L’imposition commune serait plus légère d’environ ${eur(t.diff)} par an.`
        : `Deux déclarations séparées seraient plus légères d’environ ${eur(-t.diff)} par an.`;
  return `<div class="card tax-card"><h2>${ic('calc', 18)} Impôt sur le revenu ${P.year} (estimation)</h2>${form}
   <div class="hero-grid"><div><small>Impôt estimé (${t.mode === 'commune' ? 'commune' : 'séparée'})</small><span class="num">${eur(t.mode === 'commune' ? t.com.net : t.sep.total)}</span></div><div><small>Soit par mois</small><span class="num">${eur((t.mode === 'commune' ? t.com.net : t.sep.total) / 12)}</span></div></div>
   <h3>Imposition séparée vs commune</h3><ul class="bal-l">${row(esc(N('p1')) + ' seul(e)', t.sep.p1)}${row(esc(N('p2')) + ' seul(e)', t.sep.p2)}<li><span><b>Total séparé</b></span><b>${eur(t.sep.total)}</b></li>${row('Imposition commune', t.com)}</ul>
   <p>${best} <small class="mut">Le choix du PACS ou du mariage ne se résume pas à l’impôt.</small></p>
   <details><summary>Détail du calcul</summary><p class="mut">Revenus annuels = revenus mensuels récurrents × 12 + revenus ponctuels de l’année. Abattement de ${P.proDeduction.rate} % pour frais professionnels sur salaires et primes (min ${eur(P.proDeduction.min)}, max ${eur(P.proDeduction.max)} par personne), barème progressif ${P.year} sur les revenus ${P.incomeYear} (${P.brackets.map(b => b.rate + ' %').join(', ')}), quotient familial plafonné (${eur(P.qfCapPerHalfPart)} par demi-part), décote. TMI = taux marginal d’imposition. Source : <a href="${P.source}" target="_blank" rel="noopener">${P.sourceName}</a>.</p></details>
   <p class="disclaimer" role="note">${ic('info', 14)} ${TAX_DISC} <a href="https://simulateur-ir-ifi.impots.gouv.fr/" target="_blank" rel="noopener">Simulateur impots.gouv.fr</a></p></div>`;
}
document.addEventListener('change', e => {
  const f = e.target.closest('#fTax');
  if (!f) return;
  const v = fd(f);
  D.tax = {
    mode: v.mode === 'commune' ? 'commune' : 'separe',
    children: Math.max(0, Math.min(10, parseInt(v.children) || 0)),
    childOf: v.childOf || D.tax?.childOf || 'p1'
  };
  save();
  toast('Situation fiscale enregistrée');
});
function ageTips(add) {
  const AR = RATES?.ageRules,
    y = new Date().getFullYear();
  if (!AR) return;
  const t = taxNow();
  ['p1', 'p2'].forEach(k => {
    const age = ageOf(k);
    if (age == null) return;
    const nm = N(k),
      by = +D.births[k].slice(0, 4),
      own = type => D.placements.some(p => p.type === type && p.owner === k),
      lj = AR.livretJeune,
      endY = by + lj.closeYearOfAge;
    // Livret Jeune 12-25 ans
    const LJ = D.placements.find(p => p.type === 'livretJeune' && p.owner === k);
    if (LJ) {
      if (y > endY)
        add(
          'lj-over-' + k,
          'warn',
          `Livret Jeune de ${nm} : plus éligible`,
          'Le Livret Jeune est réservé aux 12-25 ans ; il doit être clôturé au plus tard le 31 décembre de l’année des 25 ans. Contactez votre banque pour savoir où l’argent sera versé.',
          `${nm} a ${age} ans (25 ans en ${by + 25}).`,
          lj.source
        );
      else if (y >= endY - 1)
        add(
          'lj-end-' + k,
          y === endY ? 'warn' : 'info',
          `Livret Jeune de ${nm} : fin le 31/12/${endY}`,
          'Le Livret Jeune est clôturé au plus tard le 31 décembre de l’année des 25 ans. Anticipez la destination de cette épargne (un autre livret disponible, par exemple).',
          `${nm} a ${age} ans, ${eur(placValue(LJ))} sur le livret ; clôture au plus tard le 31 décembre ${endY}.`,
          lj.source
        );
    } else if (age >= lj.minAge && y <= endY)
      add(
        'lj-elig-' + k,
        'info',
        `${nm} peut encore ouvrir un Livret Jeune`,
        `Réservé aux 12-25 ans, il est plafonné à ${eur(RATES.ceilings?.livretJeune?.amount || 1600)}, son taux est au moins celui du Livret A et ses intérêts sont exonérés d’impôt.`,
        `${nm} a ${age} ans : éligible jusqu’au 31 décembre ${endY}.`,
        lj.source
      );
    // Prendre date : PEA (5 ans) et assurance vie (8 ans)
    if (age >= 18 && !own('pea'))
      add(
        'pea-date-' + k,
        'info',
        'Prendre date avec un PEA',
        `Les gains d’un PEA sont exonérés d’impôt sur le revenu (hors prélèvements sociaux) après ${AR.pea.years} ans de détention, délai qui court dès l’ouverture. Certains l’ouvrent donc tôt avec un petit versement, sans obligation d’investir davantage. Un PEA est investi en actions : risque de perte en capital. Le choix des supports se fait avec votre banque.`,
        `${nm} a ${age} ans et n’a pas de PEA enregistré : ouvert aujourd’hui, le délai de ${AR.pea.years} ans serait atteint en ${y + AR.pea.years}.`,
        AR.pea.source
      );
    if (age >= 18 && !D.placements.some(p => p.type === 'av' && (p.owner === k || p.owner === 'common')))
      add(
        'av-date-' + k,
        'info',
        'Prendre date avec une assurance vie',
        `Après ${AR.av.years} ans, les gains retirés d’une assurance vie bénéficient d’un abattement annuel d’impôt sur le revenu. L’antériorité compte à partir du premier versement. Selon les supports choisis (fonds euros ou unités de compte), le capital peut être garanti ou non : à voir avec votre banque ou assureur.`,
        `${nm} a ${age} ans et n’a pas d’assurance vie enregistrée : ouverte aujourd’hui, elle aurait ${AR.av.years} ans en ${y + AR.av.years}.`,
        AR.av.source
      );
    // PER : économie d'impôt estimée selon la TMI
    const PR = RATES.per;
    if (t && PR) {
      const tmi = t.tmi[k],
        inc = t.inc[k],
        netPro = Math.max(0, inc.sal - proDeduct(inc.sal, RATES.incomeTax)),
        plaf = Math.round(Math.min(PR.max, Math.max(PR.min, (netPro * PR.rate) / 100))),
        per = D.placements.find(p => p.type === 'per' && p.owner === k),
        v = per && per.monthly ? Math.min(plaf, per.monthly * 12) : Math.min(plaf, 1200),
        eco = Math.round((v * tmi) / 100),
        yrs = Math.max(0, AR.retirementAge - age);
      if (tmi >= 30)
        add(
          'per-' + k,
          'info',
          `PER : avantage fiscal pour ${nm} (TMI ${tmi} %)`,
          `Les versements sur un PER sont déductibles du revenu imposable dans la limite d’un plafond ; l’économie d’impôt est d’environ versement × TMI. En contrepartie, l’argent est bloqué jusqu’à la retraite (sauf cas de déblocage anticipé, comme l’achat de la résidence principale) et il est imposé à la sortie. C’est surtout intéressant à partir d’une TMI de 30 %. Le choix du contrat et des supports se fait avec votre banque ou un conseiller.`,
          `TMI estimée ${tmi} %. Pour ${eur(v)} versés sur l’année, économie d’impôt estimée ≈ ${eur(eco)}. Plafond estimé à partir de vos revenus actuels : ${eur(plaf)} (10 % des revenus d’activité nets saisis, entre ${eur(PR.min)} et ${eur(PR.max)}). Le plafond fiscal réel est calculé sur les revenus d’activité de l’année précédente, figure sur votre avis d’impôt et peut inclure les reliquats des 3 années précédentes${t.mode === 'commune' ? ' ; en imposition commune, les plafonds non utilisés peuvent être mutualisés entre conjoints (à vérifier sur l’avis)' : ''}. À ${age} ans, l’épargne serait bloquée environ ${yrs} ans.`,
          PR.source
        );
      else if (per && per.monthly)
        add(
          'per-low-' + k,
          'info',
          `PER de ${nm} : avantage fiscal limité à TMI ${tmi} %`,
          `À une TMI de ${tmi} %, la déduction des versements fait économiser peu d’impôt, alors que l’argent reste bloqué jusqu’à la retraite et qu’il est imposé à la sortie. Faites le point avec votre banque ou un conseiller.`,
          `${eur(per.monthly * 12)} versés par an : économie estimée ≈ ${eur(Math.round((Math.min(plaf, per.monthly * 12) * tmi) / 100))} (plafond estimé sur vos revenus actuels ; le plafond réel, sur l’avis d’impôt, dépend des revenus de l’année précédente). À ${age} ans, blocage environ ${yrs} ans.`,
          PR.source
        );
      // Horizon long terme
      if (yrs >= 25 && age >= 18 && !['av', 'pea', 'per', 'cto'].some(own))
        add(
          'horizon-' + k,
          'info',
          `Horizon long terme pour ${nm}`,
          'Plus l’horizon est long, plus une épargne de long terme a le temps de traverser les variations des marchés. Les livrets restent adaptés à l’épargne de précaution et aux projets proches. Pour définir une répartition adaptée à votre situation et à votre tolérance au risque, parlez-en à votre banque ou à un conseiller.',
          `${nm} a ${age} ans, soit environ ${yrs} ans avant l’âge légal de départ en retraite (${AR.retirementAge} ans) ; toute son épargne enregistrée est sur des livrets.`
        );
    }
  });
}
/* ---------- Conseils pédagogiques (génériques, jamais de conseil en investissement personnalisé) ---------- */
const SP = 'https://www.service-public.gouv.fr/particuliers/vosdroits/';
const LIVRETS = ['livretA', 'ldds', 'lep', 'livretJeune', 'cel'];
const TIP_DISCLAIMER =
  'Informations pédagogiques générales calculées à partir de vos saisies. Ce ne sont pas des conseils en investissement : pour choisir un placement (fonds, actions, ETF, répartition…), adressez-vous à votre banque ou à un conseiller financier.';
const yearsSince = d => {
  const a = new Date(d + 'T12:00'),
    n = new Date();
  return (n - a) / (365.25 * 864e5);
};
function avgMisc(n = 3) {
  const m = curMonth(),
    [y, mo] = m.split('-').map(Number),
    L = [];
  for (let i = 1; i <= n; i++) {
    const d = new Date(y, mo - 1 - i, 15),
      k = localMonth(d);
    L.push(D.misc.filter(x => x.date.startsWith(k)).reduce((s, x) => s + x.amount, 0));
  }
  const used = L.filter(v => v > 0);
  return { avg: used.length ? used.reduce((a, b) => a + b, 0) / used.length : 0, months: used.length };
}
function tips() {
  const T = [],
    m = curMonth(),
    a = summary('p1', m),
    b = summary('p2', m),
    rev = a.rev + b.rev,
    ep = a.ep + b.ep,
    rest = a.rest + b.rest,
    fixed = D.fixed.reduce((s, f) => s + f.amount, 0),
    spent = D.misc.filter(x => x.date.startsWith(m)).reduce((s, x) => s + x.amount, 0),
    am = avgMisc(),
    monthly = fixed + am.avg,
    CE = RATES?.ceilings || {};
  const add = (key, level, title, text, why, link) => T.push({ key, level, title, text, why, link });
  // 1. Épargne de précaution
  const precau = D.placements.filter(p => LIVRETS.includes(p.type)).reduce((s, p) => s + placValue(p), 0);
  if (monthly > 0) {
    const mo = precau / monthly;
    if (mo < 3)
      add(
        'precaution-low',
        'warn',
        'Épargne de précaution à constituer',
        'Un repère souvent cité est de garder l’équivalent de 3 à 6 mois de dépenses sur des livrets disponibles à tout moment, pour faire face aux imprévus.',
        `Vos livrets totalisent ${eur(precau)}, soit ${mo.toFixed(1).replace('.', ',')} mois de dépenses (${eur(monthly)}/mois de charges fixes${am.months ? ' et dépenses diverses moyennes' : ''}). Objectif indicatif : ${eur(monthly * 3)} à ${eur(monthly * 6)}.`
      );
    else if (mo <= 6)
      add(
        'precaution-ok',
        'ok',
        'Épargne de précaution en place',
        'Votre réserve disponible se situe dans la fourchette habituelle de 3 à 6 mois de dépenses.',
        `${eur(precau)} sur vos livrets, soit ${mo.toFixed(1).replace('.', ',')} mois de dépenses (${eur(monthly)}/mois).`
      );
    else
      add(
        'precaution-high',
        'info',
        'Réserve de précaution au-delà de 6 mois',
        'Au-delà de 6 mois de dépenses, une partie de cette épargne pourrait servir vos projets à plus long terme. Pour savoir comment, parlez-en à votre banque ou à un conseiller.',
        `${eur(precau)} sur vos livrets, soit ${mo.toFixed(1).replace('.', ',')} mois de dépenses (${eur(monthly)}/mois) ; 6 mois représentent ${eur(monthly * 6)}.`
      );
  }
  // 2-3. Plafonds réglementaires
  D.placements.forEach(p => {
    const c = CE[p.type];
    if (!c || p.type === 'pea') return;
    const v = placValue(p),
      nm = p.name || ptype(p.type)[1],
      who = N(p.owner);
    if (v >= c.amount)
      add(
        'ceil-full-' + p.id,
        'warn',
        `${nm} : solde au plafond de versement`,
        `Le plafond réglementaire de ${eur(c.amount)} s’apprécie sur les versements, hors intérêts capitalisés : votre solde peut donc le dépasser grâce aux intérêts, sans que cela bloque leur versement. En revanche, un nouveau versement qui ferait dépasser le plafond des dépôts sera refusé par la banque${p.monthly ? ' : votre versement mensuel risque de ne plus passer' : ''}. L’application compare le solde (intérêts inclus) à ce plafond, faute d’historique complet des versements : considérez cette alerte comme un signal à vérifier auprès de la banque.`,
        `Solde ${eur(v)} sur ce placement (${esc(who)})${p.monthly ? `, versement prévu ${eur(p.monthly)}/mois` : ''}.`,
        c.source
      );
    else if (v >= c.amount * 0.9 || (p.monthly > 0 && (c.amount - v) / p.monthly <= 6))
      add(
        'ceil-near-' + p.id,
        'info',
        `${nm} : plafond de versement bientôt atteint`,
        `Le plafond de versement est de ${eur(c.amount)} (hors intérêts capitalisés, qui peuvent le dépasser). Pensez à prévoir où iront vos versements ensuite.`,
        `Solde ${eur(v)} aujourd’hui (intérêts inclus), soit ${eur(c.amount - v)} sous le plafond${p.monthly > 0 ? ` : environ ${Math.max(1, Math.ceil((c.amount - v) / p.monthly))} mois au rythme de ${eur(p.monthly)}/mois` : ''}.`,
        c.source
      );
  });
  // PEA : plafond de 150 000 € sur les versements (pas sur la valorisation, qui peut le dépasser avec les gains)
  D.placements
    .filter(p => p.type === 'pea')
    .forEach(p => {
      const c = CE.pea;
      if (!c) return;
      const inv = +p.invested || 0;
      if (!(inv > 0)) return;
      const nm = p.name || ptype(p.type)[1],
        who = N(p.owner);
      if (inv >= c.amount)
        add(
          'ceil-full-' + p.id,
          'warn',
          `${nm} : plafond de versements PEA atteint`,
          `Les versements en espèces sur un PEA sont plafonnés à ${eur(c.amount)} au total (les gains peuvent faire dépasser cette somme en valorisation, ce n’est pas un dépassement). Aucun nouveau versement en espèces n’est possible.`,
          `Total versé saisi : ${eur(inv)} (${esc(who)}), valorisation ${eur(placValue(p))}.`,
          c.source
        );
      else if (inv >= c.amount * 0.9 || (p.monthly > 0 && (c.amount - inv) / p.monthly <= 6))
        add(
          'ceil-near-' + p.id,
          'info',
          `${nm} : plafond de versements PEA bientôt atteint`,
          `Les versements en espèces sur un PEA sont plafonnés à ${eur(c.amount)} au total ; la valorisation peut dépasser ce montant avec les gains.`,
          `Total versé saisi : ${eur(inv)}, reste ${eur(c.amount - inv)} de versements possibles${p.monthly > 0 ? ` : environ ${Math.max(1, Math.ceil((c.amount - inv) / p.monthly))} mois à ${eur(p.monthly)}/mois` : ''}.`,
          c.source
        );
    });
  // Compte courant : argent non affecté chaque mois
  if (rev > 0) {
    const left = rest - spent;
    if (left > rev * 0.25 && left > 300)
      add(
        'idle-' + m,
        'info',
        'De l’argent reste sur le compte courant',
        'Un compte courant ne rapporte rien. Si ce surplus se répète chaque mois, vous pouvez l’affecter à un objectif ou à un livret disponible.',
        `Ce mois-ci : ${eur(rev)} de revenus, ${eur(fixed)} de charges, ${eur(ep)} épargnés et ${eur(spent)} de dépenses diverses : il reste ${eur(left)} non affectés (${Math.round((left / rev) * 100)} % des revenus).`
      );
  }
  // 4. LEP sous conditions de revenus
  const LI = RATES?.lepIncome,
    txL = LI && typeof taxNow === 'function' ? taxNow() : null;
  ['p1', 'p2'].forEach(k => {
    if (D.placements.some(p => p.type === 'lep' && p.owner === k)) return;
    const inc = incomeOf(k, m);
    if (!inc) return;
    // Éligibilité estimée : RFR du foyer approché à partir des revenus saisis. On n'affiche le conseil que s'il est proche ou sous le plafond.
    let est = null,
      ceil = null;
    if (txL && RATES?.incomeTax) {
      const R = x => Math.max(0, x.sal - proDeduct(x.sal, RATES.incomeTax)) + x.other;
      if (txL.mode === 'commune') {
        est = R(txL.inc.p1) + R(txL.inc.p2);
        ceil = txL.com.parts <= 1.5 ? LI.rfr1part : LI.rfr2parts;
      } else {
        est = R(txL.inc[k]);
        ceil = txL.sep[k].parts <= 1.5 ? LI.rfr1part : LI.rfr2parts;
      }
    }
    if (est != null && ceil && est > ceil * 1.1) return; // revenu estimé nettement au-dessus du plafond : pas de conseil LEP
    add(
      'lep-' + k,
      'info',
      `LEP : ${N(k)} y a peut-être droit`,
      `Le Livret d’épargne populaire est réservé aux revenus modestes. Son taux (${currentRate('lep') ? pct(currentRate('lep').rate) : '—'}) est fixé par l’État et il est plafonné à ${eur(CE.lep?.amount || 10000)}. L’éligibilité dépend du revenu fiscal de référence du foyer (avis d’imposition, revenus N-2 ou N-1) : c’est la banque qui la vérifie.`,
      `${N(k)} n’a pas de LEP enregistré.${est != null && ceil ? ` Revenu fiscal estimé à partir de vos revenus saisis : environ ${eur(est)}, proche ou sous le plafond ${LI.year} de ${eur(ceil)} utilisé ici (${LI.rfr1part === ceil ? '1 part' : '2 parts'} ; le plafond exact dépend de vos parts et figure sur l’avis).` : ''} Plafonds ${LI?.year || ''} en métropole : ${LI ? eur(LI.rfr1part) : '—'} de revenu fiscal de référence pour 1 part, ${LI ? eur(LI.rfr2parts) : '—'} pour 2 parts.`,
      LI?.source || SP + 'F2367'
    );
  });
  // 5. Ordre de remplissage des livrets par taux
  ['p1', 'p2'].forEach(k => {
    const mine = D.placements
      .filter(p => p.owner === k && LIVRETS.includes(p.type))
      .map(p => ({ p, r: rateInfo(p).rate || 0, room: CE[p.type] ? CE[p.type].amount - placValue(p) : Infinity }));
    mine
      .filter(x => x.p.monthly > 0)
      .forEach(lo => {
        const hi = mine.filter(x => x.r > lo.r + 0.001 && x.room > 0).sort((a, b) => b.r - a.r)[0];
        if (!hi) return;
        add(
          `order-${lo.p.id}-${hi.p.id}`,
          'info',
          'Ordre de remplissage des livrets',
          `À disponibilité équivalente, les livrets réglementés se remplissent souvent du taux le plus élevé au plus faible, dans la limite de chaque plafond.`,
          `${N(k)} verse ${eur(lo.p.monthly)}/mois sur ${esc(lo.p.name || ptype(lo.p.type)[1])} (${pct(lo.r)}) alors que ${esc(hi.p.name || ptype(hi.p.type)[1])} rapporte ${pct(hi.r)} et n’est pas plein (${hi.room === Infinity ? 'pas de plafond' : `encore ${eur(hi.room)}`}).`
        );
      });
  });
  // 6. PEL de plus de 10 / 15 ans
  const PR = RATES?.pelRules || { noDepositAfterYears: 10, endAfterYears: 15, endFrom: '2011-03-01' };
  D.placements
    .filter(p => p.type === 'pel' && p.openDate)
    .forEach(p => {
      const y = yearsSince(p.openDate),
        nm = p.name || 'PEL';
      if (y >= PR.endAfterYears && p.openDate >= PR.endFrom)
        add(
          'pel15-' + p.id,
          'warn',
          `${nm} : plus de 15 ans`,
          'Au bout de 15 ans, un PEL ouvert depuis mars 2011 devient un livret d’épargne ordinaire, rémunéré au taux libre de la banque et non plus au taux du contrat. Renseignez-vous auprès de votre banque sur le nouveau taux.',
          `Ouvert le ${frDate(p.openDate)} (${Math.floor(y)} ans), taux du contrat ${pct(p.rate || 0)}.`,
          PR.source
        );
      else if (y >= PR.noDepositAfterYears)
        add(
          'pel10-' + p.id,
          'info',
          `${nm} : plus de 10 ans`,
          `Après 10 ans, il n’est plus possible de verser sur un PEL ; il continue de produire des intérêts au taux du contrat${p.openDate >= PR.endFrom ? ` jusqu’à ses 15 ans (${frDate(String(+p.openDate.slice(0, 4) + 15) + p.openDate.slice(4))})` : ''}.`,
          `Ouvert le ${frDate(p.openDate)} (${Math.floor(y)} ans)${p.monthly ? `, versement prévu ${eur(p.monthly)}/mois qui ne pourra plus être fait` : ''}.`,
          PR.source
        );
    });
  // 7. Taux d'épargne faible
  if (rev > 0 && ep / rev < 0.1)
    add(
      'rate-' + m,
      'info',
      'Taux d’épargne faible ce mois-ci',
      'Mettre de côté une part fixe des revenus dès leur arrivée (épargne « automatique ») aide à épargner régulièrement, même un petit montant.',
      `${eur(ep)} épargnés sur ${eur(rev)} de revenus en ${monthLabel(m)}, soit ${((ep / rev) * 100).toFixed(1).replace('.', ',')} %. Repère courant : 10 % ou plus.`
    );
  // 8. Objectif en retard
  const C = compute(),
    [cy, cm] = m.split('-').map(Number);
  D.goals
    .filter(g => g.date && g.target)
    .forEach(g => {
      const left = g.target - (C.saved[g.id] || 0);
      if (left <= 0) return;
      const [gy, gm] = g.date.split('-').map(Number),
        n = (gy - cy) * 12 + gm - cm;
      const last = [...D.months].sort((x, y) => y.month.localeCompare(x.month)).slice(0, 3),
        pace = last.length
          ? last.reduce(
              (s, mo) => s + ['p1', 'p2'].reduce((t, k) => t + (C.res[mo.id]?.[k]?.alloc?.[g.id] || 0), 0),
              0
            ) / last.length
          : 0;
      if (n <= 0)
        add(
          'goal-late-' + g.id,
          'warn',
          `« ${g.name} » : échéance dépassée`,
          'L’échéance est passée sans que l’objectif soit atteint. Vous pouvez la repousser ou ajuster le montant visé.',
          `Il manque ${eur(left)} sur ${eur(g.target)} (échéance ${monthLabel(g.date)}).`
        );
      else {
        const need = left / n;
        if (pace < need * 0.9)
          add(
            'goal-slow-' + g.id,
            'info',
            `« ${g.name} » : rythme insuffisant`,
            'Au rythme actuel, l’objectif ne sera pas atteint à la date prévue. Augmenter l’épargne mensuelle, repousser la date ou revoir le montant permet de le rendre atteignable.',
            `Il manque ${eur(left)} en ${n} mois, soit ${eur(need)}/mois ; ces derniers mois : ${eur(pace)}/mois en moyenne.`
          );
      }
    });
  // 9. Reste à vivre négatif
  if (rev > 0 && rest < 0)
    add(
      'rest-' + m,
      'warn',
      'Reste à vivre négatif',
      'Vos charges fixes et votre épargne prévue dépassent vos revenus du mois. Revoir les charges ou réduire temporairement l’épargne évite le découvert.',
      `Revenus ${eur(rev)} − charges ${eur(fixed)} − épargne ${eur(ep)} = ${eur(rest)}.`
    );
  // 10. Charges en hausse
  if (am.months >= 2 && am.avg > 0 && spent > am.avg * 1.2 && spent - am.avg > 50)
    add(
      'misc-up-' + m,
      'info',
      'Dépenses diverses en hausse',
      'Vos dépenses diverses de ce mois dépassent nettement votre moyenne récente. Un coup d’œil aux catégories permet de repérer ce qui a changé.',
      `${eur(spent)} en ${monthLabel(m)} contre ${eur(am.avg)} en moyenne sur les ${am.months} mois précédents (+${Math.round((spent / am.avg - 1) * 100)} %).`
    );
  const recent = D.fixed.filter(f => f.c > Date.now() - 31 * 864e5 && f.c > 1e12);
  if (recent.length && D.fixed.length > recent.length) {
    const s = recent.reduce((t, f) => t + f.amount, 0);
    add(
      'fixed-up-' + recent.map(f => f.id).join('-'),
      'info',
      'Charges fixes en hausse',
      'De nouvelles charges récurrentes pèsent sur chaque mois à venir. Vérifiez qu’elles sont toutes nécessaires (abonnements, assurances…).',
      `${recent.length} charge${recent.length > 1 ? 's' : ''} ajoutée${recent.length > 1 ? 's' : ''} ce mois-ci : +${eur(s)}/mois, soit ${Math.round((s / Math.max(1, fixed - s)) * 100)} % de plus.`
    );
  }
  ageTips(add);
  const order = { warn: 0, info: 1, ok: 2 };
  return T.sort((x, y) => order[x.level] - order[y.level]);
}
const hiddenTips = () => new Set(D.dismissed.map(x => x.id));
const visibleTips = () => {
  const h = hiddenTips();
  return tips().filter(t => !h.has(t.key));
};
const tipIc = { warn: 'alert', info: 'info', ok: 'check' };
function tipHtml(t) {
  return `<li class="tip tip-${t.level}"><div class="row-b"><b>${ic(tipIc[t.level] || 'info', 16)} ${esc(t.title)}</b><button class="icon-btn small" data-hide-tip="${esc(t.key)}" aria-label="Masquer le conseil « ${esc(t.title)} »">${ic('x', 16)}</button></div>
  <p>${esc(t.text)}</p><p class="why"><span>Pourquoi :</span> ${esc(t.why)}</p>${t.link ? `<a href="${esc(t.link)}" target="_blank" rel="noopener">En savoir plus sur service-public.gouv.fr</a>` : ''}</li>`;
}
const disclaimer = () => `<p class="disclaimer" role="note">${ic('info', 14)} ${TIP_DISCLAIMER}</p>`;
function tipsCard() {
  if (!RATES) return '';
  const V = visibleTips();
  if (!V.length) return '';
  return `<div class="card tips-card"><div class="sec"><h2>${ic('bulb', 18)} Conseils</h2><button class="link" data-goto="placements" data-scroll="tips">Tout voir (${V.length})</button></div><ul class="tips">${V.slice(0, 2).map(tipHtml).join('')}</ul>${disclaimer()}</div>`;
}
function tipsSection() {
  if (!RATES) return '';
  const V = visibleTips(),
    h = tips().length - V.length;
  return `<section id="tips" aria-labelledby="tipsH">${sec(`<span id="tipsH">${ic('bulb', 18)} Conseils</span>`)}${disclaimer()}
  ${V.length ? `<ul class="tips">${V.map(tipHtml).join('')}</ul>` : '<p class="mut">Aucun conseil pour le moment.</p>'}
  ${h ? `<button class="link" id="showTips">Réafficher ${h} conseil${h > 1 ? 's' : ''} masqué${h > 1 ? 's' : ''}</button>` : ''}</section>`;
}
document.addEventListener('click', e => {
  const h = e.target.closest('[data-hide-tip]');
  if (h) {
    const k = h.dataset.hideTip,
      t = tips().find(x => x.key === k);
    D.dismissed.push({ id: k, title: t ? t.title : 'Conseil', date: todayIso() });
    save();
    toast('Conseil masqué');
    return;
  }
  if (e.target.closest('#showTips')) {
    D.dismissed = [];
    save();
    toast('Conseils réaffichés');
    return;
  }
  const s = e.target.closest('[data-scroll]');
  if (s)
    setTimeout(() => {
      const el = document.getElementById(s.dataset.scroll);
      if (el) el.scrollIntoView({ block: 'start' });
    }, 50);
});

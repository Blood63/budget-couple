'use strict';
/* src/events.js (extrait de app.js, phase 4) : gestionnaires d’événements (délégation).
   Script classique : partage la portée globale avec les autres fichiers, assemblés dans l'ordre par scripts/build.js. */
/* ---------- Événements (délégation) ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest(
    'button,[data-edit-income],[data-edit-fixed],[data-edit-month],[data-edit-goal],[data-edit-plac]'
  );
  if (!t) return;
  if (t.matches('.btn,.chip-btn,.item,#tabs button,.seg button,.icon-btn,.goal,[data-preset]')) haptic();
  const d = t.dataset;
  if (d.tab) return go(d.tab);
  if (t.id === 'miscReset') {
    miscF = { q: '', cat: '', who: '', sort: 'date', source: '' };
    return render();
  }
  if (t.dataset.miscCat !== undefined) {
    miscF.cat = t.dataset.miscCat;
    return render();
  }
  if (t.id === 'expMisc') {
    const L = miscFiltered(D.misc.filter(x => x.date.startsWith(D.miscMonth || curMonth()))),
      q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"',
      csv =
        '\ufeff' +
        [
          ['date', 'libellé', 'catégorie', 'montant', 'payé par', 'pour'].join(';'),
          ...L.map(x =>
            [
              x.date,
              x.label || catName('misc', x.category),
              catName('misc', x.category),
              String(x.amount).replace('.', ','),
              paidName(x.paidBy),
              N(x.for || 'common')
            ]
              .map(q)
              .join(';')
          )
        ].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'depenses.csv';
    a.click();
    return;
  }
  if (d.goto) {
    if (d.segTo) budgetSeg = d.segTo;
    closeSheet();
    go(d.goto);
    if (d.scroll)
      setTimeout(() => {
        const el = document.getElementById(d.scroll);
        if (el) {
          el.scrollIntoView({ block: 'start' });
          el.querySelector('h2,h3')?.focus?.();
        }
      }, 60);
    return;
  }
  if (d.me) {
    me = d.me;
    localStorage.setItem(ME, me);
    closeSheet();
    render();
    return toast(`Appareil associé à ${N(me)}`);
  }
  if (t.id === 'settle') {
    const v = +d.amount;
    if (confirm(`Enregistrer un règlement de ${eur(v)} de ${N(d.from)} à ${N(d.to)} ?`)) {
      D.settlements.push({ id: uid(), month: d.month, from: d.from, to: d.to, amount: r2(v), date: todayIso() });
      save();
      toast('Règlement enregistré');
    }
    return;
  }
  if (t.id === 'gear' || t.closest('#syncState')) return go('reglages');
  if (d.del) {
    const [l, id] = d.del.split('|'),
      it = (D[l] || []).find(x => x.id === id),
      nm = it ? it.label || it.name || (it.month ? monthLabel(it.month) : '') || (it.date ? frDate(it.date) : '') : '';
    if (
      confirm(
        `Supprimer ${nm ? '« ' + nm + ' »' : 'cet élément'} ?${l === 'placements' ? ' Son historique de valorisations sera aussi supprimé.' : ''}${l === 'accounts' && t.dataset.used ? ` ${t.dataset.used} charge(s) ou revenu(s) n’auront plus de compte associé.` : ''}`
      )
    )
      del(l, id);
    return;
  }
  if (d.seg) {
    budgetSeg = d.seg;
    animate = true;
    return render();
  }
  if (t.closest('#sheet .sheet-close') || t.id === 'sheetBackdrop') return closeSheet();
  if (d.editIncome) return incomeSheet(d.editIncome);
  if (d.editFixed) return fixedSheet(d.editFixed);
  if (d.editMonth) return monthSheet(d.editMonth);
  if (d.editGoal) return goalSheet(d.editGoal);
  if (d.editPlac) return placSheet(d.editPlac);
  (
    ({
      addIncome: () => incomeSheet(),
      addFixed: () => fixedSheet(),
      editTransfer: transferSheet,
      addMisc: miscSheet,
      quickAdd: miscSheet,
      openHist: () => go('activite'),
      chooseMe: whoSheet,
      addMonth: () => monthSheet(),
      addGoal: () => goalSheet(),
      addPlac: () => placSheet(),
      inviteBtn: () => showInvite(),
      changeCode: changeSpaceCode,
      editCaps: capsSheet,
      clearOld: clearOldSpace,
      disconnect: () => {
        cfg = {};
        localStorage.removeItem(CFG);
        resetSync();
        lastErr = '';
        render();
        setSync('Local');
      },
      expCsv: () => {
        const q = v => {
            const t = String(v ?? '');
            return /[";\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
          },
          R = [['type', 'date/mois', 'libellé', 'catégorie', 'montant', 'payé par']];
        D.misc.forEach(x =>
          R.push([
            'dépense',
            x.date,
            x.label || '',
            x.category || '',
            String(x.amount).replace('.', ','),
            paidName(x.paidBy)
          ])
        );
        D.fixed.forEach(f =>
          R.push([
            'charge fixe',
            'jour ' + (f.day || ''),
            f.label,
            f.category || '',
            String(f.amount).replace('.', ','),
            paidName(f.paidBy)
          ])
        );
        D.incomes.forEach(i =>
          R.push([
            'revenu',
            i.recurring ? 'mensuel' : i.month,
            i.label || i.type,
            i.type,
            String(i.amount).replace('.', ','),
            N(i.person)
          ])
        );
        D.months.forEach(m =>
          R.push(['épargne', m.month, '', '', String((m.a || 0) + (m.b || 0)).replace('.', ','), ''])
        );
        D.annuals.forEach(a =>
          R.push([
            'charge annuelle',
            'mois ' + a.month,
            a.label,
            a.category || '',
            String(a.amount).replace('.', ','),
            ''
          ])
        );
        D.loans.forEach(l =>
          R.push([
            'crédit',
            l.start,
            l.label,
            '',
            String(l.principal).replace('.', ','),
            N(l.owner === 'p1' || l.owner === 'p2' ? l.owner : 'common')
          ])
        );
        const a = document.createElement('a');
        a.href = URL.createObjectURL(
          new Blob(['\ufeff' + R.map(r => r.map(q).join(';')).join('\n')], { type: 'text/csv' })
        );
        a.download = 'budget-couple.csv';
        a.click();
      },
      exp: backupExport,
      reset: () => {
        if (
          confirm(
            sbOn()
              ? 'Vider le cache de cet appareil et recharger depuis Supabase ?'
              : 'Effacer toutes les données de cet appareil ?'
          )
        ) {
          adopt(blank());
          render();
          pullRemote();
        }
      }
    })[t.id] || (() => {})
  )();
});
$('#sheetBackdrop').addEventListener('click', () => closeSheet());
addEventListener('popstate', () => closeSheet(true));
let _searchTimers = {};
document.addEventListener('input', e => {
  const t = e.target;
  const searches = { fixQ: v => (fixF.q = v), miscQ: v => (miscF.q = v), histQ: v => (histF.q = v) };
  if (searches[t.id]) {
    searches[t.id](t.value); // ne pas recréer le DOM à chaque frappe : debounce ~120 ms puis focus restauré
    clearTimeout(_searchTimers[t.id]);
    const id = t.id;
    _searchTimers[id] = setTimeout(() => {
      const pos = document.getElementById(id)?.selectionStart;
      render();
      const n = document.getElementById(id);
      if (n) {
        n.focus();
        try {
          n.setSelectionRange(pos, pos);
        } catch {}
      }
    }, 120);
    return;
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeSheet();
  if (e.key === 'Enter' && e.target.id === 'budgetIn') e.target.blur();
  if (e.key === 'Tab' && !$('#sheet').hidden) {
    const f = [...$('#sheet').querySelectorAll('button,input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(
      x => !x.disabled && x.offsetParent
    );
    if (!f.length) return;
    const first = f[0],
      last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
});
function toast(t) {
  let el = $('#toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.classList.add('show');
  el.textContent = t;
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 2200);
}
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'fixCat') {
    fixF.cat = t.value;
    render();
  }
  if (t.id === 'miscSort') {
    miscF.sort = t.value;
    render();
  }
  if (t.id === 'miscSource') {
    miscF.source = t.value;
    render();
  }
  if (t.id === 'miscCat') {
    miscF.cat = t.value;
    render();
  }
  if (t.id === 'miscWho') {
    miscF.who = t.value;
    render();
  }
  if (t.name === 'bankF') {
    bankF = t.value;
    render();
  }
  if (t.name === 'histWho') {
    histF.who = t.value;
    render();
  }
  if (t.name === 'goalWho') {
    goalF = t.value;
    render();
  }
  if (t.id === 'revMonth') {
    revMonth = t.value || curMonth();
    render();
  }
  if (t.id === 'miscMonth') {
    D.miscMonth = t.value || curMonth();
    persist();
    render();
  }
  if (t.id === 'budgetIn') {
    const v = Math.min(AMOUNT_MAX, Math.max(0, roundCents(num(t.value))));
    D.budget[D.miscMonth || curMonth()] = v;
    save();
  }
  if (t.id === 'notifRep') {
    if (!('Notification' in window)) return;
    if (t.checked) {
      const p = await Notification.requestPermission().catch(() => 'denied');
      if (p !== 'granted') {
        t.checked = false;
        toast('Notifications refusées par le navigateur');
        return;
      }
    }
    D.notify = { ...(D.notify || {}), reports: t.checked };
    save();
    toast(t.checked ? 'Notification activée' : 'Notification désactivée');
    return;
  }
  if (t.id === 'imp') {
    const f = t.files[0];
    t.value = '';
    try {
      await backupImport(f);
    } catch (err) {
      console.error(err);
      alert('Fichier invalide');
    }
  }
});
// validation commune : champs numériques positifs
document.addEventListener(
  'submit',
  e => {
    const bad = [...e.target.querySelectorAll('input[inputmode=decimal]:not([data-signed])')].find(
      i => i.value.trim() && (!/^[\d\s]*[.,]?\d*$/.test(i.value.trim()) || isNaN(num(i.value)))
    );
    if (bad) {
      e.preventDefault();
      e.stopImmediatePropagation();
      bad.setCustomValidity('Saisissez un nombre positif (ex. 12,50)');
      bad.reportValidity();
      bad.addEventListener('input', () => bad.setCustomValidity(''), { once: true });
    }
  },
  true
);
document.addEventListener('submit', async e => {
  const f = e.target;
  if (f.classList.contains('qval')) {
    e.preventDefault();
    const v = num(f.value.value);
    if (!f.value.value.trim() || v < 0) return f.value.focus();
    D.valuations.push({ id: uid(), pid: f.dataset.pid, date: todayIso(), value: v });
    save();
    toast('Valorisation enregistrée');
    return;
  }
  if (f.id === 'fNames') {
    e.preventDefault();
    const v = fd(f);
    D.names = { p1: v.p1 || 'Personne 1', p2: v.p2 || 'Personne 2' };
    D.ratio = Math.min(100, Math.max(0, num(v.ratio)));
    D.reminderDay = Math.min(28, Math.max(1, parseInt(v.reminderDay) || 1));
    const okd = x => /^\d{4}-\d{2}-\d{2}$/.test(x || '') && x <= todayIso();
    D.births = { p1: okd(v.b1) ? v.b1 : '', p2: okd(v.b2) ? v.b2 : '' };
    save();
    toast('Réglages enregistrés');
  }
  if (f.id === 'fSync') {
    e.preventDefault();
    const v = fd(f);
    cfg = normCfg(v);
    if (cfg.space && cfg.space.length < 8) {
      $('#syncMsg').textContent = 'Code d’espace trop court (8 caractères minimum).';
      return;
    }
    resetSync();
    localStorage.setItem(CFG, JSON.stringify(cfg));
    $('#syncMsg').textContent = 'Connexion…';
    await pullRemote();
  }
});

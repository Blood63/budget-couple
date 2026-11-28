'use strict';
/* src/sync.js (extrait de app.js, phase 4) : synchronisation Supabase (REST) et invitation.
   Script classique : partage la portée globale avec les autres fichiers, assemblés dans l'ordre par scripts/build.js. */
/* ---------- Supabase (REST, sans SDK) ---------- */
const sbOn = () => cfg.url && cfg.key && cfg.space;
// Nouvelles clés sb_publishable_ : uniquement dans "apikey" (pas de Bearer). Anciennes clés JWT anon : apikey + Bearer.
const sbH = () => {
  const h = { apikey: cfg.key, 'Content-Type': 'application/json' };
  if (!cfg.key.startsWith('sb_')) h.Authorization = 'Bearer ' + cfg.key;
  return h;
};
function normCfg(c) {
  const url = (c.url || '')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/rest\/v1$/, '');
  return {
    url: url && !/^https?:\/\//.test(url) ? 'https://' + url : url,
    key: (c.key || '').replace(/\s+/g, ''),
    space: (c.space || '').trim()
  };
}
cfg = normCfg(cfg);
let lastErr = '';
async function sbErr(r) {
  let j = {};
  try {
    j = await r.json();
  } catch {}
  const m = j.message || '';
  if (r.status === 404 || j.code === 'PGRST205' || j.code === '42P01')
    return 'Table budget_spaces introuvable : exécutez supabase/schema.sql dans le SQL Editor de Supabase.';
  if (r.status === 401 || /api key|apikey|JWT/i.test(m))
    return 'Clé refusée (' + r.status + ') : vérifiez la clé publishable/anon (attention aux l/I).';
  if (r.status === 403 || j.code === '42501')
    return secureMode === true
      ? 'Accès refusé par les politiques RLS : vérifiez que supabase/secure.sql est bien installé. Ne ré-exécutez pas schema.sql après secure.sql (cela rouvrirait les anciennes politiques).'
      : 'Accès refusé par les politiques RLS : exécutez supabase/schema.sql, puis supabase/secure.sql pour renforcer la sécurité. Ne ré-exécutez pas schema.sql une fois secure.sql en place.';
  if (j.code === '23514') return m && /80 caractères/.test(m) ? m : 'Code d’espace trop court (8 caractères minimum).';
  if (j.code === '54000' || /volumineuses|2 Mo/i.test(m)) return 'Données trop volumineuses (maximum 2 Mo).';
  if (j.code === '53400' || /trop d[’']essais|trop de créations|trop d[’']écritures/i.test(m))
    return 'Trop de tentatives, réessayez dans quelques minutes.';
  return 'Erreur Supabase ' + r.status + (m ? ' : ' + m : '');
}
function netErr(e) {
  return e && e.sb
    ? e.sb
    : 'Impossible de joindre ' +
        (cfg.url || 'Supabase') +
        ' : vérifiez l’URL (projet .supabase.co complet) et la connexion.';
}
function showErr(t) {
  lastErr = t;
  const m = $('#syncMsg');
  if (m) m.textContent = t;
}
function setSync(t, on) {
  const b = $('#syncState');
  b.querySelector('span').textContent = t;
  b.className = 'badge' + (on ? ' on' : on === false ? ' err' : '');
}
/* Synchro sans perte : lecture → fusion par élément → écriture conditionnelle (updated_at inchangé), sinon on recommence */
let syncing = null,
  again = false;
const restUrl = (q, code = cfg.space) =>
  `${cfg.url}/rest/v1/budget_spaces?code=eq.${encodeURIComponent(code)}${q || ''}`;
let _syncTs = null,
  _syncCanon = null; // dernier état synchronisé : évite de retélécharger tout le document toutes les 15 s (quota d'egress Supabase)
/* Accès distant : fonctions RPC de supabase/secure.sql si installées (sécurité renforcée), sinon accès direct à la table (ancien schéma).
   secureMode : null = inconnu, true = RPC, false = table. Détecté à la première requête puis mémorisé pour la session. */
let secureMode = null,
  spaceMoved = null;
// mémorise le mode détecté 12 h (évite une requête 404 de sonde à chaque ouverture tant que secure.sql n'est pas installé)
const SECM = 'budget-couple-secmode',
  secKey = () => cfg.url + '|' + cfg.space;
try {
  const s = JSON.parse(localStorage.getItem(SECM) || 'null');
  if (s && s.k === secKey() && Date.now() - s.t < 432e5) secureMode = s.v;
} catch {}
function setSecureMode(v) {
  secureMode = v;
  try {
    if (v === null) localStorage.removeItem(SECM);
    else localStorage.setItem(SECM, JSON.stringify({ k: secKey(), v, t: Date.now() }));
  } catch {}
}
function resetSync() {
  _syncTs = null;
  _syncCanon = null;
  setSecureMode(null);
  spaceMoved = null;
}
const tsEq = (a, b) => a === b || !!(a && b && Date.parse(a) === Date.parse(b));
async function rpc(fn, args) {
  const r = await fetch(`${cfg.url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: sbH(),
    cache: 'no-store',
    body: JSON.stringify(args)
  });
  if (r.status === 404) {
    let j = {};
    try {
      j = await r.clone().json();
    } catch {}
    if (j.code === 'PGRST202' || !j.code || j.code === '42883') {
      if (secureMode === null) setSecureMode(false);
      return { missing: true };
    }
  }
  if (!r.ok) throw { sb: await sbErr(r) };
  if (secureMode !== true) setSecureMode(true);
  const t = await r.text();
  return { v: t ? JSON.parse(t) : null };
}
const remote = {
  async ts(code = cfg.space) {
    if (secureMode !== false) {
      const x = await rpc('sync_ts', { p_code: code });
      if (!x.missing) return x.v;
    }
    const h = await fetch(restUrl('&select=updated_at', code), { headers: sbH(), cache: 'no-store' });
    if (!h.ok) throw { sb: await sbErr(h) };
    const [hr] = await h.json();
    return hr ? hr.updated_at : null;
  },
  async get(code = cfg.space) {
    if (secureMode !== false) {
      const x = await rpc('get_space', { p_code: code });
      if (!x.missing) return x.v || null;
    }
    const r = await fetch(restUrl('&select=data,updated_at', code), { headers: sbH(), cache: 'no-store' });
    if (!r.ok) throw { sb: await sbErr(r) };
    const [row] = await r.json();
    return row || null;
  },
  /* écriture conditionnelle : expected = updated_at lu (null = création). Renvoie {ok, updated_at} */
  async save(data, expected, code = cfg.space) {
    if (secureMode !== false) {
      const x = await rpc('save_space', { p_code: code, p_data: data, p_expected: expected });
      if (!x.missing) return x.v || { ok: false };
    }
    const stampNow = new Date().toISOString();
    if (expected == null) {
      const w = await fetch(`${cfg.url}/rest/v1/budget_spaces`, {
        method: 'POST',
        headers: { ...sbH(), Prefer: 'return=minimal' },
        body: JSON.stringify({ code, data, updated_at: stampNow })
      });
      if (w.status === 409) return { ok: false };
      if (!w.ok) throw { sb: await sbErr(w) };
      return { ok: true, updated_at: stampNow };
    }
    const w = await fetch(restUrl('&updated_at=eq.' + encodeURIComponent(expected), code), {
      method: 'PATCH',
      headers: { ...sbH(), Prefer: 'return=representation' },
      body: JSON.stringify({ data, updated_at: stampNow })
    });
    if (!w.ok) throw { sb: await sbErr(w) };
    const rows = await w.json();
    return rows.length ? { ok: true, updated_at: rows[0].updated_at || null } : { ok: false };
  }
};
const MOVED_MSG =
  'Cet espace a été déplacé vers un nouveau code. Demandez le nouveau code à votre partenaire (Réglages › Inviter › Code seul) et saisissez-le dans « Code d’espace ». Vos données de cet appareil seront fusionnées sans perte.';
async function syncOnce(retry) {
  if (!retry && secureMode === false) {
    try {
      return await syncOnce(true);
    } catch (e) {
      if (e && e.moved) throw e;
      setSecureMode(null);
      return syncOnce(true);
    }
  } // table refusée : secure.sql vient d'être installé → bascule RPC

  if (_syncTs && _syncCanon === canon(D)) {
    if (tsEq(await remote.ts(), _syncTs)) return;
  }
  for (let attempt = 0; attempt < 6; attempt++) {
    const row = await remote.get();
    if (row && row.data && row.data.moved) {
      spaceMoved = row.data.moved;
      throw { sb: MOVED_MSG, moved: true };
    } // espace déplacé : on n'écrit plus et on ne fusionne rien
    if (!row) {
      const w = await remote.save(D, null);
      if (!w.ok) continue;
      _syncTs = w.updated_at || null;
      _syncCanon = canon(D);
      return;
    }
    const rem = migrate(row.data),
      merged = mergeData(D, rem);
    purgeTombstones(merged, Date.now()); // coupe des tombstones : seulement sur une synchro saine
    const changedLocal = canon(merged) !== canon(D);
    if (changedLocal) {
      adopt(merged);
      animate = false;
      if (!document.querySelector('#sheet.open')) render();
    }
    if (canon(merged) === canon(mergeData(rem, rem))) {
      _syncTs = row.updated_at;
      _syncCanon = canon(D);
      return;
    }
    const w = await remote.save(D, row.updated_at);
    if (w.ok) {
      _syncTs = w.updated_at || null;
      _syncCanon = canon(D);
      return;
    } // sinon quelqu'un a écrit entre-temps → on refusionne
  }
  throw { sb: 'Conflit de synchronisation persistant, réessayez.' };
}
async function pullRemote() {
  if (!sbOn()) return setSync('Local');
  if (!navigator.onLine) {
    setSync('Hors ligne', false);
    return showErr('Pas de connexion internet.');
  }
  if (syncing) {
    again = true;
    return syncing;
  }
  syncing = (async () => {
    const mv0 = !!spaceMoved;
    try {
      do {
        again = false;
        setSync('Synchro…', null);
        await syncOnce();
      } while (again);
      setSync('Synchro ✓', true);
      showErr('Synchronisé ✓');
      if (typeof refreshSecurity === 'function') refreshSecurity();
    } catch (e) {
      if (!e || !e.moved) setSecureMode(null);
      setSync(e && e.moved ? 'Espace déplacé' : 'Erreur synchro', false);
      showErr(netErr(e));
      console.warn('sync', e);
      if (typeof refreshSecurity === 'function') refreshSecurity();
    } finally {
      syncing = null;
      if (
        mv0 !== !!spaceMoved &&
        tab === 'accueil' &&
        !document.querySelector('#sheet.open') &&
        !document.activeElement?.closest?.('form')
      )
        render();
    }
  })();
  return syncing;
}
let pt;
function pushRemote() {
  if (!sbOn()) return;
  clearTimeout(pt);
  return new Promise(res => (pt = setTimeout(() => pullRemote().then(res), 250)));
}
/* ---------- Invitation ---------- */
const APP_URL = 'https://blood63.github.io/budget-couple/';
const b64u = s =>
  btoa(String.fromCharCode(...new TextEncoder().encode(s)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
const unb64u = s =>
  new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
function inviteLink() {
  return APP_URL + '#invite=' + b64u(JSON.stringify({ v: 1, url: cfg.url, key: cfg.key, space: cfg.space }));
}
async function handleInvite() {
  const clear = () => history.replaceState(null, '', location.pathname + location.search);
  const j = location.hash.match(/^#join=([^&]+)/);
  if (j) {
    let code = '';
    try {
      code = decodeURIComponent(j[1]).trim();
    } catch {}
    clear();
    if (code.length < 8) return alert('Code d’espace invalide.');
    if (!cfg.url || !cfg.key) {
      go('reglages');
      setTimeout(() => {
        const i = document.querySelector('#fSync [name=space]');
        if (i) i.value = code;
        showErr(
          'Renseignez l’URL du projet et la clé (demandez le lien complet à votre partenaire), puis enregistrez.'
        );
      }, 50);
      return;
    }
    if (confirm('Rejoindre l’espace avec ce code ?\n\nVos données de cet appareil seront fusionnées sans perte.')) {
      cfg = { ...cfg, space: code };
      localStorage.setItem(CFG, JSON.stringify(cfg));
      resetSync();
      go('reglages');
      await pullRemote();
    }
    return;
  }
  const m = location.hash.match(/^#invite=([A-Za-z0-9_-]+)/);
  if (!m) return;
  let c;
  try {
    c = normCfg(JSON.parse(unb64u(m[1])));
  } catch {
    clear();
    alert('Lien d’invitation invalide.');
    return;
  }
  if (!c.url || !c.key || !c.space) {
    clear();
    alert('Lien d’invitation incomplet.');
    return;
  }
  clear();
  inviteSheet(c, async () => {
    cfg = c;
    localStorage.setItem(CFG, JSON.stringify(cfg));
    resetSync();
    go('reglages');
    await pullRemote();
  });
}

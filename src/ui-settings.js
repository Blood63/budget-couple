'use strict';
/* src/ui-settings.js (extrait de app.js, phase 4) : Réglages.
   Script classique : partage la portée globale avec les autres fichiers, assemblés dans l'ordre par scripts/build.js. */
/* ---------- Réglages ---------- */
function vReglages() {
  return `${typeof dataQualityCard === 'function' ? dataQualityCard() : ''}${typeof spaceCard === 'function' ? spaceCard() : ''}<div class="card"><h2>Prénoms & répartition</h2><form id="fNames">
   <div class="f2"><label>Personne 1<input name="p1" value="${esc(D.names.p1)}"></label><label>Personne 2<input name="p2" value="${esc(D.names.p2)}"></label></div>
   <label>Part de ${esc(D.names.p1)} dans les dépenses communes (%)<input name="ratio" type="number" min="0" max="100" value="${D.ratio}"></label>
   <p class="mut">Sert de valeur par défaut pour les nouvelles charges, les dépenses diverses communes et les objectifs communs.</p>
   <div class="f2"><label>Naissance · ${esc(D.names.p1)}<input name="b1" type="date" value="${esc(D.births?.p1 || '')}"></label><label>Naissance · ${esc(D.names.p2)}<input name="b2" type="date" value="${esc(D.births?.p2 || '')}"></label></div>
   <p class="mut">Âges : ${['p1', 'p2'].map(k => `${esc(N(k))} ${ageOf(k) ?? '—'} ans`).join(' · ')}. Servent uniquement aux conseils liés à l’âge (Livret Jeune, horizon…).</p>
   <label>Jour du rappel mensuel de valorisation (assurance vie, PEA…)<input name="reminderDay" type="number" min="1" max="28" value="${D.reminderDay || 1}"></label>
   <button class="btn">Enregistrer</button></form></div>
  ${installCard()}
  ${typeof displayCard === 'function' ? displayCard() : ''}
  <div class="card"><h2>${ic('edit', 18)} Cet appareil</h2><p class="mut">Utilisé par <b style="color:${COL[me] || 'var(--txt)'}">${me ? esc(N(me)) : 'personne (non défini)'}</b> : vos modifications sont signées dans l’historique.</p>
   <div class="f2"><button class="btn ghost" id="chooseMe">Changer</button><button class="btn ghost" id="openHist">${ic('repeat', 16)} Historique</button></div></div>
  <div class="card"><h2>${ic('cloud', 18)} Synchronisation Supabase</h2><form id="fSync">
   <label>URL du projet<input name="url" placeholder="https://xxxx.supabase.co" value="${esc(cfg.url || '')}"></label>
   <label>Clé publishable ou anon (publique)<input name="key" value="${esc(cfg.key || '')}"></label>
   <label>Code d’espace partagé<input name="space" value="${esc(cfg.space || '')}" placeholder="un code long et secret"></label>
   <button class="btn">Enregistrer & synchroniser</button>
   <div class="f2"><button type="button" class="btn ghost" id="inviteBtn">${ic('link', 16)} Lien d’invitation</button><button type="button" class="btn ghost" id="disconnect">Désactiver</button></div></form>
   <div id="invitePanel"></div><p class="mut" id="syncMsg" role="status">${esc(lastErr)}</p></div>
  ${typeof securityCard === 'function' ? securityCard() : ''}
  <div class="card"><h2>${ic('chart', 18)} Bilan du mois</h2><p class="mut">Le 1er de chaque mois, un bilan du mois écoulé est créé et affiché sur l’accueil. <button class="link" data-goto="bilans">Voir les bilans</button></p>
   ${
     'Notification' in window
       ? `<label class="switch"><input type="checkbox" id="notifRep" ${D.notify?.reports && Notification.permission === 'granted' ? 'checked' : ''}><span></span>Notification sur cet appareil</label>
   <p class="mut">${Notification.permission === 'denied' ? 'Notifications bloquées dans les réglages du navigateur. ' : ''}La notification s’affiche à la première ouverture de l’appli à partir du 1er (sans serveur, aucune donnée envoyée à un service tiers).</p>`
       : '<p class="mut">Ce navigateur ne gère pas les notifications.</p>'
   }</div>
  ${remindersCard()}${backupCard()}`;
}

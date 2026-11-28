# Notifications « appli fermée » (Web Push) — note d’architecture (lot 4.5, NON activé)

Statut : **préparé, non implémenté**. Ce lot demande des services externes et des secrets (clés VAPID,
fonction serveur, tâche planifiée) qui ne peuvent pas être créés sans vous. Rien dans l’appli actuelle
n’envoie ni ne demande de notification push. Les rappels existants (Réglages › Rappels) restent locaux :
ils s’affichent quand l’appli est ouverte.

## 1. Confidentialité du contenu
- La charge utile ne contient **aucun montant ni libellé** : message générique du type
  « Budget Couple : une échéance approche » ; le détail s’affiche seulement une fois l’appli ouverte.
- Chiffrement de bout en bout du protocole Web Push (RFC 8291, `aes128gcm`) : le service de push du
  navigateur (Google, Apple, Mozilla) ne voit que des octets chiffrés.
- L’abonnement (`endpoint`, clés `p256dh` / `auth`) est rattaché à l’espace par son empreinte
  (`space_hash`, comme le dossier Storage), jamais au code d’espace en clair.

## 2. Clés VAPID et planification
- Une paire de clés VAPID : la **clé publique** dans l’appli, la **clé privée** uniquement dans un secret
  de Supabase Edge Function (`supabase secrets set VAPID_PRIVATE_KEY=…`), jamais dans le dépôt.
- Table `push_subscriptions(space_hash, endpoint, p256dh, auth, created_at)` : accès anon limité à une
  RPC `push_subscribe` / `push_unsubscribe` (SECURITY DEFINER, comme `save_space`), aucune lecture directe.
- Edge Function `push-reminders` appelée une fois par jour par `pg_cron` (ex. 08:00 Europe/Paris) :
  elle lit les échéances à venir (données de l’espace déjà stockées) et n’envoie qu’un message générique.
  Les abonnements expirés (HTTP 404/410) sont supprimés.

## 3. Limites iOS
- iPhone / iPad : notifications web seulement pour une PWA **ajoutée à l’écran d’accueil**, iOS/iPadOS
  16.4 ou plus récent, et après un geste explicite (bouton « Activer ») — jamais au chargement.
- Android / ordinateur : Chrome, Edge, Firefox ; l’autorisation peut être refusée ou révoquée.

## 4. Interrupteur dans Réglages
- « Notifications appli fermée » : désactivé par défaut, sur chaque appareil séparément.
- Si non supporté, refusé ou non activé : aucun message d’erreur, aucune requête ; l’appli fonctionne
  exactement comme aujourd’hui (repli silencieux sur les rappels locaux).

## Ce qu’il faudrait faire pour l’activer (avec votre accord)
1. Générer les clés VAPID et les enregistrer en secret Supabase.
2. Exécuter un `supabase/push.sql` (à écrire, testé sur Postgres local) : table + RPC + `pg_cron`.
3. Déployer l’Edge Function, puis ajouter l’abonnement côté appli (`pushManager.subscribe`) et le
   gestionnaire `push` / `notificationclick` dans `sw.js`.
4. Tests : unitaires (contenu générique, aucun montant), e2e avec un faux service de push.

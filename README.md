# Budget Couple 💰

Application web installable (PWA) pour suivre à deux l'épargne mensuelle, les objectifs, les dépenses fixes, les dépenses diverses et la projection de vos placements. 100 % statique (HTML/CSS/JS), thèmes clair et sombre, pensée mobile.

## Fonctionnalités
- **Accueil** : résumé du mois (reste à vivre, revenus, épargne, dépenses vs budget), saisie rapide d'une dépense, **équilibre « qui doit combien à qui »** (avec « Marquer comme réglé »), prochains prélèvements, progression des objectifs, activité récente.
- **Budget** : *Revenus* (salaire, prime, autre ; récurrent ou ponctuel) avec reste à vivre et taux d'épargne par personne ; *Charges* (catégorie, jour, compte de prélèvement, part de chacun via curseur, graphique par catégorie, recherche/filtre) ; *Dépenses* (saisie rapide : montant, catégorie, payé par, pour qui ; budget du mois, graphique par catégorie, recherche et filtres).
- **Épargne** : saisie mensuelle répartie automatiquement entre les objectifs (ou manuellement), graphique d'évolution, historique des affectations.
- **Objectifs** : perso et communs, progression, effort mensuel, contribution de chacun, filtre.
- **Placements** : banque (avec suggestions, regroupement et filtre), types Livret A / LDDS / LEP / CEL (**taux réglementé mis à jour automatiquement**, bascule possible en taux manuel), PEL (taux officiel proposé selon la date d'ouverture puis **figé**), Livret Jeune (taux de la banque, rappel du minimum = Livret A), Assurance vie / PEA / Compte-titres / PER avec **lignes** (ISIN vérifié, fonds euros, UC/ETF, actions, OPCVM, quantité, PRU, cours, date de valorisation, versements programmés, plus-values, graphique de répartition), projection 4 ans.
- **Historique** : chaque modification est signée par la personne qui utilise l'appareil (choisie au premier lancement, modifiable dans Réglages), avec recherche et filtre.
- **Réglages** (icône en haut à droite) : prénoms, répartition, personne de l'appareil, synchro Supabase, lien d'invitation + QR code, export/import.
- Accessibilité : navigation au clavier (flèches dans la barre d'onglets, piégeage du focus dans les feuilles), rôles ARIA, barres de progression annoncées, contraste renforcé si demandé, animations réduites si demandé. Vérifié avec axe-core (WCAG 2 A/AA).

## Synchronisation sans perte
Supabase est la source de vérité (le navigateur garde une copie). Chaque élément porte un identifiant et une date de modification (par champ) ; les suppressions sont conservées sous forme de « pierres tombales ». À chaque synchro, l'appli lit les données, **fusionne élément par élément et champ par champ** (la modification la plus récente gagne, les ajouts des deux côtés sont conservés), puis écrit seulement si personne n'a écrit entre-temps (sinon elle recommence). Deux téléphones peuvent donc modifier en même temps sans rien perdre. L'appli se resynchronise à l'ouverture, au retour au premier plan et toutes les 15 secondes.

## Taux réglementés
Les taux sont dans `rates.json` (date d'effet, historique, sources officielles service-public.gouv.fr / banque-france.fr), chargé au démarrage. Le workflow `.github/workflows/taux.yml` vérifie chaque mois les pages officielles (`scripts/check_rates.py`) et **ouvre une issue** si un taux a changé ou si une page n'est plus lisible. Mise à jour : ajouter en tête de `history` une entrée `{"from": "AAAA-MM-JJ", "rate": X}` puis modifier `checked`. Les taux changent normalement au 1er février et au 1er août.

Les cours des titres sont saisis à la main (pas de source de cours gratuite, fiable et sans clé utilisable depuis le navigateur).

### Cours automatiques PEA / CTO / assurance vie : pourquoi ce n'est pas implémenté

Évaluation faite le 17/10/2026, code actuel à l'appui : les enveloppes sont suivies par **valorisation globale manuelle** (le détail par ligne ISIN/quantité/cours a été retiré à la demande de l'utilisateur, et ne doit pas revenir en douce).

- **Il faudrait des quantités.** Un cours ne sert à rien sans, pour chaque support, l'ISIN ou le symbole, la quantité et la date du cours. Réintroduire cette saisie contredirait le modèle actuel, simple et voulu.
- **Aucune source gratuite n'est proprement utilisable depuis cette PWA statique.** Yahoo Finance est une API non officielle (contrôles du jour : HTTP 429, pas d'en-tête CORS, conditions d'utilisation non pensées pour un scraping automatisé). Stooq, gratuit mais sans garantie ni SLA, a renvoyé 404 sur son endpoint de cotations lors des contrôles, et sa couverture des fonds/OPCVM d'assurance vie est très partielle ; beaucoup de supports d'AV ne sont de toute façon pas cotés en bourse : la valeur de l'assureur fait foi.
- **Une GitHub Action quotidienne ne résout pas le problème.** Elle ne connaît que ce qui est dans ce dépôt public ; vos positions sont privées (dans votre espace Supabase). Publier vos ISIN/quantités dans le dépôt serait inacceptable, et faire lire/écrire vos données par l'Action exigerait une clé de service secrète et un nouveau périmètre de confiance.
- **Ce qu'il faudrait pour le faire proprement** (chantier séparé, à décider explicitement) : une saisie optionnelle et désactivée par défaut des supports (ISIN/symbole + quantité), une source de cours sous licence ou avec clé servie par une fonction serveur (par ex. Supabase Edge Function avec secret, jamais la clé dans le navigateur), l'affichage systématique de la date et de la source du cours, un repli manuel en cas d'échec ou de cours périmé, et des tests sur fixtures. En attendant, la saisie mensuelle de la valorisation globale reste la méthode fiable.

### Format des données
Les données sont versionnées (actuellement **v16**) et migrées automatiquement à l'ouverture (localStorage, Supabase, fichier importé) : v2→v3 charges en %, v3→v4 horodatage par élément, catégories, payeur réel, historique, v4→v5 placements typés et lignes d'enveloppe, v5→v6 valorisations globales, v6→v7 âges/impôt/conseils, v7→v8 comptes courants (identifiants déterministes `acc-joint`, `acc-p1`, `acc-p2` : deux téléphones qui migrent séparément obtiennent exactement les mêmes données), assurances, intérêts, mouvements, bilans, v8→v9 relevés importés et catégories apprises, v9→v10 fiches contrat / profils d'assurance, v10→v11 répartition des objectifs, v11→v12 dettes entre nous, v12→v13 plafonds par catégorie, v13→v14 charges annuelles / crédits / patrimoine / abonnements ignorés, v14→v15 mois de suivi (`since`) des charges annuelles. Chaque étape est additive : aucune donnée existante n'est écrasée. Le schéma Supabase ne change pas (tout est dans `data jsonb`).

## Tests
```bash
node tests/test_store.js                 # migrations (toutes versions → v16), fusion, ISIN, impôt
node tests/test_finance.js               # comptes, intérêts par quinzaines, extraction assurance, arrondis au centime
node tests/test_plan.js                  # charges annuelles, crédits, patrimoine, rappels (plan.js)
node tests/test_projects.js              # reste à vivre net, appartement, Japon ¥, priorités, bilan, voiture
node tests/test_quality.js               # indicateur de qualité assurances / contrats
node tests/test_pwa.js                   # changement de jour à minuit, couleur de barre d'état
node tests/test_retro.js                 # rétrocompatibilité : espace v15 complet et v1, aucune valeur modifiée
python3 tests/test_check_rates.py        # script de vérification des taux
bash tests/sql/run.sh                    # secure.sql / secure_v18.sql sur un Postgres 17 local (jamais le vrai projet)
python3 tests/e2e/test_sync_deux_appareils.py   # Playwright : 2 appareils simulés en parallèle
python3 tests/e2e/test_tableau_de_bord.py
python3 tests/e2e/test_placements.py
python3 tests/e2e/test_conseils.py
python3 tests/e2e/test_assurances.py     # pdf.js + OCR local, Storage simulé, repli local, 2 appareils, axe
python3 tests/e2e/test_releves.py        # relevés fictifs BNP / Crédit Mutuel / Boursorama (PDF, CSV), OFX, QIF
python3 tests/e2e/test_interets_bilans.py # horloge au 3/01 : intérêts à valider, bilan du mois, comptes 360/390/430 px
python3 tests/e2e/test_checkup.py        # check-up global : 14 écrans × 320/390/1280 px × clair/sombre, axe
python3 tests/e2e/test_xss.py            # aucune saisie (prénoms, banques, libellés, CSV) interprétée comme du HTML
python3 tests/e2e/test_invitation.py     # lien d'invitation : serveur affiché, confirmation si projet différent
python3 tests/e2e/test_largeur.py        # cartes par personne à 320/360/390 px, jamais coupées
python3 tests/e2e/test_montants.py       # plafond, arrondi au centime, confirmation des gros montants
python3 tests/e2e/test_horloge.py        # synchro : horloge en retard et réglages fusionnés par clé
python3 tests/e2e/test_csp.py            # Content-Security-Policy : aucune violation dans la console
```
La CI GitHub Actions (`.github/workflows/ci.yml`) lance les tests unitaires Node, les tests SQL
(Postgres 17) et toutes les suites Playwright à chaque push ou pull request vers `main`.

Tous les autres `tests/e2e/test_*.py` se lancent de la même façon (chacun démarre son serveur local sur un port dédié et bloque tout
réseau externe : Supabase est simulé par `tests/e2e/fake_supabase.py`, avec des données fictives).
Les documents de test (`tests/fixtures/`) sont fictifs et générés par `tests/fixtures/generer_documents_fictifs.py`.

## Tester en local
```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

## Déployer sur GitHub Pages
1. Créez un dépôt (ex. `budget-couple`) et poussez ces fichiers à la racine :
   ```bash
   git init && git add . && git commit -m "Budget Couple"
   gh repo create budget-couple --public --source=. --push   # ou --private (Pages privé = offre payante)
   ```
2. Sur GitHub : **Settings → Pages → Build and deployment → Deploy from a branch**, branche `main`, dossier `/ (root)`.
3. Après une minute, l'appli est sur `https://<votre-pseudo>.github.io/budget-couple/`.
4. **Installer** : sur iPhone, Safari → Partager → « Sur l'écran d'accueil » ; sur Android/Chrome, menu → « Installer l'application » ; sur ordinateur, icône d'installation dans la barre d'adresse.

## Synchroniser vos deux téléphones (Supabase, gratuit)
1. Créez un projet sur <https://supabase.com>.
2. **SQL Editor** → collez et exécutez `supabase/schema.sql`.
3. **Project Settings → API** : copiez l'**URL du projet** et la clé **publishable** (`sb_publishable_…`) ou l'ancienne clé **anon**. En cas de problème, Réglages affiche le message d'erreur précis (table absente, clé refusée, URL injoignable).
4. Dans l'appli → **Réglages** : collez URL + clé, puis choisissez un **code d'espace** long et secret (8 caractères min.). Faites la même chose sur l'autre téléphone avec **le même code**.
5. La synchro se fait à chaque modification et à l'ouverture (la version la plus récente gagne).

⚠️ Sécurité : la sécurité repose sur le secret du code d'espace (politiques RLS simples, sans compte). Avec la clé anon, une personne technique pourrait lister les espaces de votre projet : n'utilisez ce projet Supabase que pour cette appli et ne publiez pas la clé ailleurs que dans l'appli. Pour aller plus loin, activez Supabase Auth et limitez les politiques à `auth.uid()`.

## Structure
```
index.html  style.css  manifest-v2.webmanifest  sw.js  rates.json  market.json
store.js       données, migrations, fusion champ par champ (synchro sans perte)
finance.js     calculs purs : intérêts, comptes, relevés, assurances, arrondis au centime
accounts.js  insurance.js  interests.js  reports.js  statements.js  quality.js  charts.js  insights.js  debts.js
security.js    synchro sécurisée (RPC), changement de code, invitation
plan.js        calculs purs : charges annuelles, crédits, patrimoine, rappels
projects.js    calculs purs : reste à vivre net, simulateurs (appart, voyage, voiture)
ui-projects.js écrans des projets du couple
ui-plan.js     écrans (ex-v15.js) charges annuelles, crédits, patrimoine, bilan annuel, rappels
storage.js     documents d'assurance (Supabase Storage privé + repli local)
src/           ex-app.js découpé par responsabilité : core, ui-budget, ui-goals, ui-placements, ui-settings,
               allocation, sync, ui-home, ui-advice, nav, events, main
pwa.js         changement de jour à minuit, couleur de barre d'état
app.bundle.min.js  bundle minifié chargé par index.html (defer) — généré par scripts/build.js, ne pas modifier
icons/  screens/ (captures du manifest)  vendor/ (qrcode, pdf.js, tesseract.js + français ; versions : vendor/VERSIONS.md)
supabase/schema.sql  supabase/storage.sql  supabase/secure.sql  supabase/secure_v18.sql
.github/workflows/ci.yml  .github/workflows/taux.yml  tests/run_e2e.sh
scripts/check_rates.py  scripts/build.js  package.json (outils de dev)  eslint.config.mjs
tests/ (unitaires, sql/, e2e/, fixtures/)
```

## v4 — Enveloppes à valorisation globale (format de données v6)

- **AV / PEA / CTO / PER** : plus de lignes (ISIN, quantités, cours). Chaque enveloppe a une **valorisation globale saisie à la main**, un **historique daté** avec graphique d'évolution, le **total versé** et la **plus-value globale** (valorisation − versements), un **versement mensuel programmé** et un **rendement estimé** pour la projection à 4 ans.
- **Migration v5 → v6** (automatique, testée, idempotente) : valorisation = somme des lignes, versé = somme des coûts, versement mensuel = somme des versements des lignes, rendement = moyenne pondérée par la valeur. Les anciennes lignes sont **conservées en archive** (visibles dans la fiche de l'enveloppe, section « Ancien détail archivé »).
- **Rappel mensuel** : le jour est réglable dans Réglages (1er par défaut). Toute enveloppe dont la dernière valorisation est antérieure au dernier jour de rappel apparaît sur l'Accueil dans la carte « Mettre à jour la valorisation » (saisie rapide) et un badge s'affiche sur l'onglet Placements.
- Revue UX : guide « Pour bien démarrer », confirmations de suppression nommées, messages après enregistrement, bouton retour Android qui ferme la fenêtre, validation de tous les montants, Entrée pour valider le budget, objectifs « atteint » / « échéance dépassée », badge de synchro cliquable.
- Tests : `python3 -u tests/e2e/test_placements.py` (migration, valorisations, rappel, validations, projection, accessibilité axe).

## v5 — Conseils, âge et estimation de l'impôt (format de données v7)

- **Conseils** (carte sur l'Accueil + liste complète dans Placements) : conseils **pédagogiques génériques** calculés sur vos données, chacun avec une explication courte, un « Pourquoi » chiffré et un bouton pour le masquer (masquage synchronisé, « Réafficher » possible). **Jamais** de recommandation de fonds, d'action, d'ETF ou d'allocation : renvoi systématique vers la banque ou un conseiller. Disclaimer visible.
  Règles : épargne de précaution (3-6 mois de dépenses), plafonds réglementaires atteints ou proches, argent non affecté sur le compte courant, LEP sous conditions de revenus, ordre de remplissage des livrets par taux, PEL > 10 / 15 ans, taux d'épargne < 10 %, objectif en retard, reste à vivre négatif, dépenses diverses et charges fixes en hausse, Livret Jeune (12-25 ans, clôture le 31/12 de l'année des 25 ans), prendre date PEA (5 ans) / assurance vie (8 ans), horizon long terme, PER (économie ≈ versement × TMI, plafond ≈ 10 % des revenus pro, blocage jusqu'à la retraite, surtout pertinent à TMI ≥ 30 %).
- **Dates de naissance** dans Réglages (âge calculé).
- **Impôt sur le revenu (estimation approximative)** dans Budget › Revenus : situation (célibataires / pacsés-mariés), enfants, abattement 10 % (min 509 €, max 14 555 €), barème 2026 sur revenus 2025, quotient familial plafonné, décote, TMI, taux moyen, comparaison imposition séparée vs commune. Sans prélèvements sociaux ni cas particuliers.
- `rates.json` contient désormais les plafonds (`ceilings`), le plafond de revenus LEP, le barème (`incomeTax`), le plafond PER et les règles d'âge, chacun avec sa source officielle (service-public.gouv.fr, BOFiP), vérifiés le 13/10/2026.
- Migration v6 → v7 : liste `dismissed`, `births`, `tax` (testée dans `tests/test_store.js`). Tests navigateur : `python3 -u tests/e2e/test_conseils.py`.

## v7 — Comptes, assurances, intérêts, bilans (format de données v8)
- **Comptes courants** (Budget › Comptes) : banque, titulaire (Emilien, Julie ou joint), libellé, solde à une date. Chaque charge a un compte débité et chaque revenu un compte crédité (jour de réception). Pour chaque compte : entrées, sorties, solde prévu en fin de mois, prochains prélèvements et alerte de découvert. Un compte joint peut être alimenté chaque mois par chacun.
- **Assurances** (Accueil › Assurances) : fiche par contrat et document (PDF ou photo). Le texte est lu **sur le téléphone** (pdf.js et, en option, l'OCR tesseract.js en français, tous deux dans `vendor/`) : aucun envoi à un service tiers. Des règles repèrent l'assureur, le n° de contrat, l'assuré, le bien/véhicule, la cotisation (mois/an), les dates, les franchises, les garanties, les plafonds, les exclusions et le téléphone d'assistance ; tout reste modifiable. Une fiche peut être liée à une charge (ou en créer une). Rappel 45 jours avant l'échéance, avec la règle de résiliation (loi Hamon après 1 an pour habitation/auto/moto/affinitaire, complémentaire santé après 1 an, loi Lemoine pour l'emprunteur, sinon à l'échéance – loi Chatel).
  - Documents : bucket **privé** Supabase Storage `documents`, à créer **une fois** avec `supabase/storage.sql` (SQL Editor). Sans bucket, sans synchro ou en cas d'erreur, le document reste sur l'appareil (IndexedDB) et peut être envoyé plus tard (« Envoyer vers Supabase »). Le dossier est l'empreinte SHA-256 du code d'espace (le code n'apparaît pas dans le stockage). Limite : même modèle de sécurité que la table (clé publishable + code d'espace).
- **Assurance vie** : part fonds euros (en % ou en €) / unités de compte. En janvier, l'appli demande le rendement net du fonds euros de l'année passée et calcule les intérêts crédités.
- **Livrets** : intérêts calculés par **quinzaines** (versement rémunéré à partir du 1er ou 16 suivant, retrait non rémunéré dès le 1er ou 16 précédent ; taux successifs de `rates.json`), avec les versements programmés (jour du versement), les mouvements exceptionnels et le solde au 1er janvier (estimé ou saisi). Proposés du 31/12 à fin février, montant réel corrigeable, ajouté au solde.
- **Récap des intérêts** (Accueil › Intérêts) : par année et par placement, estimation de l'année en cours et potentiel des 4 années suivantes.
- **Bilan du mois** : généré automatiquement le 1er pour le mois écoulé (épargne, écart avec le mois précédent, objectifs, intérêts, charges et dépenses), carte sur l'accueil du 1er au 7, historique (Accueil › Bilans). Notification locale optionnelle (Réglages) affichée à la première ouverture du mois : une vraie notification push application fermée demanderait un serveur d'envoi (clés VAPID + tâche planifiée), non utilisé ici.
- Export CSV (Réglages › Sauvegarde).

## v8 — Import de relevés de compte (format de données v9)
- Budget › Dépenses ou Budget › Comptes › **Importer un relevé** : PDF (pdf.js, colonnes Débit/Crédit repérées), CSV (en-têtes BNP, Crédit Mutuel, Boursorama et génériques, `;` `,` ou tabulation, UTF-8 ou Windows-1252), OFX/QFX, QIF. Tout est lu dans le navigateur ; le fichier n'est ni envoyé ni conservé.
- Rapprochement automatique par opération : **charge fixe** (montant ± 5 % / 2 €, libellé proche ou jour à ± 3 jours, même compte), **virement interne** (vers/depuis un autre compte du couple, prénoms, montant du virement ou de l'alimentation du compte joint), **versement épargne** (livret, LDDS, PEL, assurance vie, versement programmé), **revenu** ; ces lignes ne deviennent pas des dépenses (pas de double comptage). Le reste devient **dépense diverse** avec catégorie automatique (mots-clés) ; une catégorie corrigée est **apprise** pour ce marchand (synchronisée).
- Écran de revue : type, catégorie, payeur, charge associée, suppression de ligne (annulable). Doublons : une opération déjà importée (même date, montant, libellé, quel que soit le format) est exclue ; une dépense saisie à la main au même montant à ± 3 jours est signalée.
- Après import : récap des dépenses diverses du mois par catégorie ; un import peut être annulé (et rétabli).
- Toute dépense se modifie en la touchant et se supprime d'un geste, avec « Annuler » pendant 6 s.
- Le récap des intérêts est maintenant dans l'onglet **Épargne** (section Intérêts) ; le raccourci « Intérêts » de l'accueil y mène.

## v9 — Indicateur de qualité (indicatif, pas un conseil)
- **Assurances** (habitation, auto, moto, santé, prévoyance, trottinette) : note /100 et lettre A-E, détail par critère (cotisation vs repère du profil ou de l'âge, franchise, garanties clés, plafonds) et garanties importantes manquantes. Nouveaux champs : profil (locataire / propriétaire / PNO, formule auto), personnes couvertes et assuré principal (santé).
- **AV, PER, PEA, CTO** : fiche contrat (frais d'entrée, gestion UC et fonds euros, arbitrage, rendement N-1, supports et ETF, gestion pilotée, versement minimum ; courtage, droits de garde, tenue de compte pour PEA/CTO). Préremplissage depuis une liste de contrats connus (frais publics, source et date), uniquement pour décrire **son propre** contrat : aucun produit n'est recommandé.
- Coût estimé des frais sur 10 ans comparé à trois repères (moyenne du marché, contrats en ligne, contrats bancaires), même rendement brut pour tous.
- Repères dans `market.json` (sources et dates : France Assureurs, UFC-Que Choisir, comparateurs publics, AMF, ACPR…). Les seuils de franchise sont des repères internes, signalés comme tels.
- Migration de données v10 (champ `contract` sur les enveloppes, profil / personnes sur les assurances), tests `tests/test_quality.js` et `tests/e2e/test_qualite.py`.

## v10 — Répartition des objectifs communs
- Par objectif commun : répartition de la cible selon les réglages (défaut), en % (curseur + presets 50/50, 60/40, 70/30, 80/20, 40/60, 30/70) ou en montants fixes par personne (la somme doit égaler la cible).
- La répartition automatique de l'épargne finance la **part cible de chaque personne** (besoin = reste de sa part ÷ mois restants) ; l'historique est recalculé à chaque changement. Les répartitions manuelles d'un mois sont conservées (au-delà de sa part, elles complètent la part de l'autre).
- Affichage par personne : part cible, déjà versé (dont part de l'initial), reste, €/mois nécessaire.
- Migration v11 additive (`split: null` = réglages). Tests : `tests/e2e/test_objectif_repartition.py`, check-up global `tests/e2e/test_checkup.py` (données vides, anciennes, volumineuses ; 320/390/768 px ; réseau externe bloqué).

## v12 — Épargne par personne, graphiques interactifs, projection 5 ans et dépenses lisibles

- **Placements par personne** : en tête de l'onglet Placements, une carte par personne affiche le total des placements personnels (dernières valorisations des enveloppes + soldes des livrets), la part dans l'ensemble, le total indicatif après répartition des placements communs selon les réglages (règle affichée, propriété inchangée), le total versé connu, les intérêts/plus-values connus et les versements mensuels ; le total des placements communs reste affiché séparément. Dans Épargne par personne, le total placements de la personne sélectionnée est présenté en bandeau bien visible et cliquable vers l'onglet Placements.
- **Épargne par personne** : dans l'onglet Épargne, deux cartes comparatives (total cumulé, 12 derniers mois, moyenne, objectifs financés, placements directs), puis le détail de la personne choisie — par mois (graphique mensuel + cumul), par objectif (cible, déjà financé, reste, besoin mensuel) et par placement. Les placements communs sont répartis à titre indicatif selon les réglages, sans changer leur propriété ; épargne mensuelle, objectifs et placements sont trois vues du même argent et ne sont pas additionnés.
- **Graphiques interactifs partout** (épargne, intérêts, valorisations, projection placements 4 ans, nouvelle projection 5 ans, catégories) : survol/clic sur desktop, appui et glissement du doigt sur mobile, crosshair, valeur exacte et détail sous le graphique, vibration douce si disponible, curseur tactile de 44 px utilisable au clavier (flèches, Début/Fin) et tableau complet des données pour les lecteurs d'écran. Le donut des catégories se pilote aussi au clavier et affiche le détail de la part touchée.
- **Projection d'épargne totale à 5 ans** : en plus de la projection placements à 4 ans, projection de l'épargne totale intégrant l'épargne mensuelle historique, les versements permanents des placements (jamais comptés deux fois), les intérêts des livrets et la valorisation des enveloppes à leur rendement estimé. Deux scénarios basés sur l'historique : prudent = 90 % de la plus faible moyenne (3, 6 ou 12 mois), réaliste = moyenne des moyennes 6 et 12 mois. Hypothèses, moyennes utilisées et avertissement (hors inflation/impôts/frais, pas un conseil) affichés dans la carte ; valeurs année par année et graphique interactif.
- **Dépenses plus simples** : résumé du mois (total, budget restant, nombre d'opérations, moyenne, rythme par jour et projection de fin de mois avec alerte de dépassement), catégories en chips et barres cliquables, recherche, filtres catégorie/payeur/origine, tris, regroupement par jour avec total, suppression en un geste (44 px, annulable), duplication d'une dépense et export CSV de la sélection filtrée.
- **Relevés renforcés** : CSV à guillemets multilignes, sans en-tête, débit/crédit avec date de valeur, OFX à entités et montants français, QIF à milliers, PDF à colonne signée et libellés multilignes. Cas couverts et limites : `tests/fixtures/README-releves.md` (fixtures uniquement fictives).
- **Autres ajouts** : contrôle de cohérence des données en lecture seule dans Réglages (valorisation absente, objectif sans date, mois en double, charge sans jour…) avec accès direct à l'écran concerné ; le formulaire rapide « Dettes entre nous » conserve désormais la saisie en cours si une synchronisation rafraîchit l'écran.
- **Safe to spend** : sur l'Accueil, « Reste à dépenser par jour » = budget de dépenses diverses restant / jours restants (aujourd'hui inclus), avec alerte si le budget est déjà dépassé et projection de fin de mois au rythme actuel — même calcul que l'écran Dépenses.
- **Settle Up (dettes)** : pour un couple, le solde net unique existait déjà ; la carte « Dettes entre nous » l'explicite maintenant en « Virement unique pour tout solder » avec bouton « Marquer comme réglé » (ou « aucun virement nécessaire » si les dettes se compensent), dettes seules — l'équilibre du mois garde son propre règlement, sans double comptage.
- **Correctifs issus d’une revue externe vérifiée dans le code** : dates « aujourd’hui / mois courant » et dates par défaut des saisies en heure locale (plus de décalage UTC entre 0 h et 2 h) ; versements programmés des placements intégrés à la prévision de compte des mois sans épargne saisie (sans double comptage si le mois est saisi) ; projections 4 ans et 5 ans plafonnées (plafonds de versement, PEL ouvert depuis mars 2011 sans versement après 10 ans, excédent redirigé vers une poche libre à 0 %) ; alerte PEA 150 000 € sur les versements (pas sur la valorisation) et alertes livrets reformulées (le plafond juge les versements, les intérêts peuvent le dépasser) ; conseil LEP seulement si le RFR estimé du foyer est proche ou sous le plafond ; conseil PER précisé (estimation sur les revenus actuels, plafond réel sur l’avis d’impôt d’après les revenus de l’année précédente, reliquats et mutualisation possible en imposition commune à vérifier) ; recherche sans recréation du DOM à chaque frappe (debounce 120 ms, focus restauré) ; lien d’invitation affiché masqué (copie, partage et QR inchangés).
- Aucune migration : version de données inchangée (12), aucun champ persistant ajouté. Service worker v23.

## v11 — Dettes entre nous, espace utilisé
- Carte **Dettes entre nous** sur l'Accueil : petites sommes avancées (qui doit à qui, montant, libellé, date), ajout rapide, modification / suppression avec « Annuler », remboursement d'une ligne ou de tout (archivées, consultables, réouvrables), total dû par chacun et solde net.
- Présentation cohérente avec l'**Équilibre du mois** : les dettes sont suivies à part (jamais ajoutées aux charges/dépenses du mois), la carte Équilibre affiche une note « Hors dettes entre nous… Total tout compris : … ». Pas de double comptage.
- Synchronisation par élément (liste `debts`, fusion et suppressions comme le reste). Migration de données v12 purement additive (`debts: []`).
- **Espace utilisé** (Réglages) : taille du document partagé vs 500 Mo de base Supabase, documents vs 1 Go de Storage, stockage local vs ≈ 5 M caractères. Si localStorage est plein, la sauvegarde bascule sur IndexedDB (aucune perte) et revient automatiquement.
- Mise en page : libellés longs et montants à 7 chiffres sans troncature ni chevauchement de 320 à 430 px (check-up automatisé `tests/e2e/test_checkup.py`).

## v13 — Sécurité renforcée, invitation par code, plafonds, thème clair

### Sécurité Supabase (`supabase/secure.sql`)
Avant : toute personne possédant la clé publishable (publique) pouvait **lister tous les espaces et tous les documents**.
Après : accès uniquement via les fonctions `get_space` / `save_space` / `sync_ts` avec le code exact ; plus de listing de la table ni du Storage.

Étapes :
1. Supabase › SQL Editor : exécuter `supabase/secure.sql` (après `schema.sql` et `storage.sql`). Le script est idempotent et ne modifie aucune donnée.
2. Exécuter les requêtes de vérification (bloc 4, en lecture seule) : `anon_peut_lire_table` doit valoir `false`.
3. Dans l'appli › Réglages : « Sécurité renforcée : Oui ».
4. « Changer le code d'espace » : un code aléatoire fort est généré, puis données et documents sont copiés (rien n'est effacé).
5. Envoyer le **code seul** à votre partenaire (Inviter › Code seul) : il le saisit ou scanne le QR.
6. Quand tout est synchronisé : « Vider l'ancien espace ».

⚠️ Ne pas ré-exécuter `schema.sql` après `secure.sql` (cela recréerait les anciennes policies ouvertes) ; si besoin, relancez `secure.sql` ensuite.

### Autres nouveautés
- Invitation : lien complet (appareil neuf) ou code seul (appareil déjà configuré).
- Accueil allégé : reste à vivre, reste à dépenser par jour, au plus 3 alertes ; le reste dans « Plus ».
- Plafonds optionnels par catégorie (Dépenses), avec alerte et reste par catégorie.
- Thème clair / sombre (automatique ou manuel, Réglages › Affichage).
- Données vierges sans informations personnelles ; la fusion ne remplace jamais une valeur réelle par une valeur par défaut.

## v14 — Effort mensuel par objectif
- Effort mensuel nécessaire par personne pour atteindre chaque objectif à sa date, et total comparé à l’épargne actuelle.

## v15 — planification et sécurité des données

- **Charges annuelles lissées** (Budget › Charges) : montant, mois d’échéance, part de chacun ; montant à provisionner ce mois-ci = reste ÷ mois restants, suivi de la provision, « Marquer payée » relance l’année suivante. **v16** : une échéance passée et non marquée payée reste « en retard » (carte d’alerte sur l’Accueil, rappel) jusqu’à « Marquer payée » ; plus de bascule silencieuse ni de « prête » périmé ; champ facultatif « Dernière année payée ». Champ `since` (mois de suivi) ajouté par migration additive (v15 des données).
- **Épargne de précaution** (Épargne) : mois de dépenses (charges fixes + moyenne des dépenses diverses sur 3 mois) couverts par les livrets ; jauge avec repère 3–6 mois. Indicatif, pas de conseil.
- **Crédits** (Patrimoine) : capital, taux, durée, 1re échéance, mensualité (calculée si vide), assurance ; capital restant dû, date de fin, coût des intérêts, tableau d’amortissement annuel et mensuel.
- **Patrimoine net** (Placements › carte, Accueil › Plus › raccourci) : comptes + placements − capital restant dû ; par personne et commun ; courbe mensuelle (un instantané par mois d’ouverture, appui long). **v16** : le point du mois est créé automatiquement au chargement s’il n’existe pas (id `nw-AAAA-MM`, donc jamais de doublon entre appareils ; un point existant n’est jamais réécrit automatiquement).
- **Abonnements détectés** (Budget › Dépenses) : opérations importées au même libellé, montant proche, intervalle mensuel/trimestriel/annuel ; total mensuel/annuel, alerte de hausse, « Ignorer », exclusion de ce qui est déjà en charge fixe.
- **Bilan de l’année** (Bilans) : dépenses par catégorie et par personne, charges fixes estimées, épargne, intérêts, versements PER (indicatif 6NS/6NT).
- **Sauvegarde** (Réglages) : export JSON avec empreinte SHA-256 et comptages, CSV étendu ; restauration avec vérification d’intégrité, aperçu et confirmation, **ajout seulement** (rien d’existant n’est modifié ; les éléments supprimés depuis restent supprimés sauf case cochée).
- **Rappels** (Réglages, propres à l’appareil) : épargne du mois, valorisations, échéances d’objectifs, charges annuelles, fin de crédit ; carte sur l’Accueil et notification facultative à l’ouverture. Sans serveur de push : rien n’arrive quand l’appli est fermée.
- Données v14 (migration additive : listes `annuals`, `loans`, `networth`, `subsoff`). Calculs purs dans `plan.js` (tests `tests/test_plan.js`), interface dans `v15.js`.

## v16 — Charges annuelles en retard, patrimoine automatique
- Charges annuelles en retard : alerte sur l’Accueil, rappel, bouton « Marquer payée ».
- Instantané mensuel du patrimoine créé automatiquement ; Dépenses ouvertes sur le mois courant ; qrcode.js chargé à la demande.
- Données v15 (champ `since` sur les charges annuelles, migration additive). Service worker `budget-couple-v28`.

## v17 — correctifs du check-up

- **Prochains prélèvements** : un jour 29/30/31 est calé sur le dernier jour du mois (28 ou 29 février) ; « Aujourd’hui » s’affiche le bon jour, comme la prévision de compte.
- **Patrimoine** : un point `nw-AAAA-MM` existant n’est jamais réécrit en ouvrant l’onglet (création seulement s’il manque).
- **Abonnements détectés** : « Ajouter aux charges fixes » utilise la catégorie `abonnement`.
- **Toasts** : le texte long passe à la ligne (plus de coupe à 320/390 px) ; le bouton Annuler et le contraste sont conservés.
- **Nouvelle charge annuelle** : case « L’échéance de cette année reste à payer » (création uniquement, si le mois d’échéance est déjà passé) pour enregistrer un retard ; le champ « Dernière année payée » est inchangé. Aucune migration : les charges existantes gardent leur `since`.
- **Données vierges** : plus de libellé « Virement loyer » dans un nouvel espace (les espaces déjà enregistrés ne sont pas modifiés).
- **Navigation** : un lien vers un sous-écran (Charges, Comptes…) fonctionne même si l’onglet Budget est déjà ouvert.
- **Erreur 403** : en mode sécurisé, le message pointe vers `secure.sql` et ne demande plus de ré-exécuter `schema.sql`.
- **Export CSV global** : la colonne des dépenses est « payé par » (le payeur), comme l’export Dépenses.
- Service worker `budget-couple-v29`.

## v18 — sécurité et finitions (audit du 28/11/2026)
- **Injection HTML** : tous les textes saisis (prénoms, banques, libellés, objectifs, assurances, relevés importés) sont échappés,
  y compris dans les puces de choix et les conseils. Test `tests/e2e/test_xss.py` sur 14 écrans et les feuilles de saisie.
- **Lien d’invitation** : une feuille « Rejoindre un espace » affiche l’adresse du serveur Supabase et le code masqué ; si l’appareil
  est déjà relié à un autre projet, il faut cocher « Je reconnais ce serveur Supabase » avant de rejoindre.
- **Petits écrans** : sous 360 px, les cartes par personne passent sur une colonne (plus de carte coupée à 320 px).
- **Toast** : masqué (visibility) quand il est inactif, sans fondu d’opacité ; plus d’alerte de contraste pendant sa disparition.
- **Montants** : arrondis au centime à la saisie et à l’affichage (mêmes chiffres dans Charges et Revenus, parts dont la somme
  retombe sur le total) ; plafond 100 000 000 € ; confirmation au-delà de 10 000 € pour une dépense ou un revenu ;
  répartition automatique de l’épargne au centime exact (plus de centime créé).
- Libellé « capital restant dû fin <mois> ». Aucune migration de données.
- Service worker `budget-couple-v30`.

## v18 — phase 2 : synchronisation, stockage, SQL et CI
- **Horloge logique monotone** : un téléphone dont l’horloge retarde ne perd plus ses modifications
  (ni ses suppressions). Un horodatage distant en avance de plus de 24 h reste accepté (monotonicité
  conservée) et affiche un avertissement non bloquant dans Réglages.
- **Réglages fusionnés clé par clé** (migration additive **v16** : table `suk` initialisée depuis `su`,
  aucune valeur réelle n’est écrasée). Alice peut changer le plafond Courses pendant que Bruno change
  Restaurants : les deux modifications sont conservées.
- **Pierres tombales** : les suppressions de plus de 365 jours sont purgées lors d’une sauvegarde ou
  d’une synchro saine. Une coupe `tombCut` est enregistrée dans le document pour qu’un appareil
  resté hors ligne plus d’un an ne ressuscite pas un élément déjà purgé. (Une saisie jamais
  synchronisée et plus vieille que cette coupe peut être écartée : laissez la synchro se faire
  régulièrement.)
- **Ancien espace** : « Vider l’ancien espace » supprime d’abord les documents Storage de l’ancien
  dossier ; si un fichier échoue, rien n’est vidé et vous pouvez réessayer.
- **SQL (S2, S4)** : plafond de 2 Mo par document, format des *nouveaux* codes d’espace
  (8 à 80 caractères : lettres, chiffres, point, tiret, underscore — les codes déjà créés restent
  valides), limitation des essais de codes inconnus et des créations, policies Storage limitées
  aux PDF/JPEG/PNG/WebP/HEIC et à 80 fichiers par espace. Script idempotent.
- **Content-Security-Policy** : `script-src 'self'` (le script de thème est dans `theme.js`),
  `connect-src 'self' https://*.supabase.co`, workers et WASM locaux pour pdf.js / tesseract.
- **CI** : `.github/workflows/ci.yml` (tests Node, SQL Postgres 17, e2e Playwright + axe-core).
- Service worker `budget-couple-v31`.

## v18 — phase 3 : projets du couple
- **Reste à vivre net** (Revenus) : revenus − charges fixes − provision des charges annuelles (montant ÷ 12,
  réparti selon la clé de chaque charge) − mensualités des crédits en cours − épargne. Case « Déjà compté
  dans mes charges fixes » sur un crédit pour ne pas le soustraire deux fois. La réserve de précaution et les
  prochains prélèvements de l’Accueil tiennent compte des échéances annuelles et des crédits.
- **Projets** (Accueil › Projets, ou Objectifs › Simulateurs) : simulateur d’apport appartement (notaire
  ancien/neuf, mensualité avec assurance, coût du crédit, endettement HCSF 35 %, capacité d’emprunt, date
  d’atteinte de l’apport), voyage au Japon en yens (taux saisi, enveloppes, dépenses en ¥ ou €, liaison
  facultative au budget du mois), comparateur voiture comptant / crédit / LOA.
- **Priorités des objectifs** : boutons Monter / Descendre ; comparaison « rythme indépendant » / « avec report
  automatique » (l’effort d’un objectif atteint passe au suivant).
- **Bilan de l’année** : revenus cumulés, charges annuelles payées, intérêts de crédits, taux d’épargne et
  comparaison avec l’année précédente (« n.s. » quand il n’y a pas de base, jamais de NaN).
- Données : champs facultatifs `priority`, `inFixed`, `aptSim`, `tripSim`, `carSim`, liste `tripExp` — tous
  additifs, fusionnés comme les autres réglages et listes. Calculs purs dans `projects.js`, écrans dans
  `ui-projects.js`, `tests/test_projects.js` et `tests/e2e/test_projets.py`.
- Service worker `budget-couple-v32`.

## v18 — phase 4 : ordinateur, PWA, build et code
- **Ordinateur (≥ 1024 px)** : contenu élargi (1 120 px) et 2 colonnes sur Accueil, Épargne, Objectifs,
  Patrimoine, Revenus et Bilan de l’année. L’ordre de lecture et de tabulation reste celui de l’écran
  téléphone (colonne de gauche puis de droite) ; les feuilles de saisie restent centrées.
- **Minuit (B9)** : l’appli restée ouverte passe seule au nouveau jour (date, mois affiché s’il était sur le
  mois courant, bilans du mois) ; même chose au retour sur l’appli après une mise en veille.
- **Barre d’état** : `theme-color` suit le thème clair / sombre ; pastille de l’onglet Placements recentrée
  sur le coin de l’icône ; `meta description`, `mobile-web-app-capable`, captures dans le manifest.
- **Build** : `node scripts/build.js` assemble et minifie les scripts en `app.bundle.min.js` (un seul
  fichier, `defer`). **Après toute modification d’un .js de l’appli, relancez le build** (la CI vérifie
  que le bundle est à jour). `npm ci` installe esbuild et ESLint (outils de développement uniquement).
- **Code** : `app.js` découpé en 12 fichiers dans `src/` (bundle minifié identique octet pour octet avant /
  après découpage) ; `v15.js` renommé `ui-plan.js` ; `isDefaultValue` partagé entre fusion et
  restauration ; ESLint (bugs réels) dans la CI — il a trouvé un libellé de catégorie brut dans le bilan
  du mois (corrigé). `vendor/VERSIONS.md` documente les bibliothèques embarquées.
- **Chargement** : le petit script de thème est en ligne dans `index.html` (autorisé par son empreinte
  sha256 dans la CSP, vérifiée par `scripts/build.js --check`) ; plus de recalcul de mise en page forcé au
  premier affichage.
- **Notifications appli fermée (Web Push)** : non activées. Note d’architecture : `docs/web-push.md`.
- Service worker `budget-couple-v34`.

### v18.1 — contre-audit du 28/11/2026

- **Simulateur appartement** : nouveau choix « Moment de l’achat simulé » (par défaut *à l’apport cible* ;
  l’autre option garde l’apport actuel). Emprunt, mensualité, assurance et taux d’endettement HCSF suivent
  l’apport retenu ; une ligne compare avec l’autre option. Champ additif `aptSim.buyAt` (absent = cible).
- **Mobile (390 / 360 / 320 px)** : le comparateur voiture et le tableau des priorités deviennent des
  cartes « libellé … valeur » sous 560 px ; plus de nombre ni de mot coupé (`.nw`, `tabular-nums`).
- **Captures** : les compteurs animés (≈ 650 ms) donnent ~95 % des montants si l’on capture trop tôt.
  `tests/e2e/shotutil.py` : `reduced_motion='reduce'` + `settle(page)` avant toute capture.

### Mise à jour SQL à faire une fois (vous seul, dans Supabase)

L’appli **n’exécute jamais** ces scripts sur votre projet. Dans le SQL Editor de Supabase :

1. Si la sécurité renforcée n’est pas encore en place : exécutez `supabase/schema.sql`, puis
   `supabase/storage.sql`, puis `supabase/secure.sql` (déjà idempotent, il inclut les garde-fous v18).
2. Si `secure.sql` a déjà été exécuté (version v13) : exécutez `supabase/secure_v18.sql`
   (ou relancez simplement le `secure.sql` à jour — même contenu, sans risque).
3. Vérifications en lecture seule (aucun changement de donnée) :

```sql
select count(*) as espaces_conserves from public.budget_spaces;
select count(*) as fichiers_conserves from storage.objects where bucket_id = 'documents';
select has_table_privilege('anon','public.budget_spaces','select') as anon_lit_table; -- false
select has_table_privilege('anon','public.bc_rate','select') as anon_lit_limites;     -- false
select proname, prosecdef from pg_proc where proname in ('get_space','save_space','sync_ts');
```

4. Ensuite, dans l’appli : Réglages doit afficher « Sécurité renforcée : Oui ». Après un changement
   de code d’espace, quand votre partenaire a rejoint le nouveau code, utilisez « Vider l’ancien
   espace » (les documents de l’ancien dossier sont alors vraiment supprimés).

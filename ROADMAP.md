# ROADMAP.md — Découpage des phases, dépendances et critères de validation

> Livrable 3 de la Phase 0 du cahier des charges.
> Projet : ERP de gestion d'un organisme de formation en éco-conception.

---

## 1. Principes de phasage

- Chaque phase est **indépendante et livrable**.
- L'application doit être **réellement utilisable en production** à l'issue de
  chaque phase (pas de maquette).
- À la fin de chaque phase : présentation des fonctionnalités, modifications
  techniques, tests, problèmes, limitations, prochaines étapes.
- **Validation utilisateur obligatoire** avant de passer à une phase majeure
  suivante (règle de travail du cahier des charges).
- Chaque fonctionnalité déclarée terminée doit être **opérationnelle et testée**.

---

## 2. Vue d'ensemble des phases

```
Phase 0  Conception (livrables ARCHITECTURE/DATABASE/ROADMAP + étude API)
   │   ← VALIDATION
Phase 1  Socle technique (auth, docker, prisma, UI, tableau de bord initial)
   │   ← VALIDATION
Phase 2  Gestion métier (CRM, formations, sessions, inscriptions) → utilitaire
   │   ← VALIDATION
Phase 3  Gestion financière (financements, OPCO, paiements, commandes)
   │   ← VALIDATION
Phase 4  Documents & communication (modèles, PDF, Documenso, Resend, Mattermost)
   │   ← VALIDATION
Phase 5  Questionnaires & qualité (créateur, envoi, analyse, Qualiopi)
   │   ← VALIDATION
Phase 6  Intégrations & automatisations (ThriveCart, worker, webhooks)
   │   ← VALIDATION
Phase 7  Stabilisation (tests, sécurité, sauvegardes, production)
```

---

## 3. PHASE 0 — CONCEPTION ✅ (en cours de finalisation)

**Objectif :** tout préparer avant d'écrire du code.

### Tâches
- [x] Analyser le cahier des charges (PLAN.md).
- [x] Étudier les API tierces (rapport vérifié, cf. ARCHITECTURE.md §6).
- [x] **Verrouiller les points ThriveCart** (voir §13 décisions actées).
- [x] Rédiger `ARCHITECTURE.md`.
- [x] Rédiger `DATABASE.md` (schéma Prisma complet).
- [x] Rédiger `ROADMAP.md` (ce document).
- [x] Définir les API REST (routes/contrats) en détail → `API.md`.
- [x] Préparer les maquettes principales (wireframes des écrans clés).
- [x] Choisir les outils de test (Vitest + Playwright).

### Livrables
Architecture technique, schéma de données, documentation des intégrations,
maquettes, plan de développement.

### Critères de validation
- Architecture et modèle de données **validés par l'utilisateur**.
- Points ThriveCart verrouillés (ou alternatives documentées).
- **Aucun code métier écrit avant validation** (règle n°4).

### ⚠️ Blocages / points à trancher avant la Phase 1
1. ✅ **ThriveCart — données cours** : **VÉRIFIÉ — non exposé** par l'API.
   Décision actée : suivi de progression **local dans l'ERP** ; synchro
   ThriveCart limitée aux commandes/paiements/refunds.
2. ✅ **ThriveCart — plan** : **VÉRIFIÉ — API/webhooks inclus dans tous les
   plans** (Standard/Pro+/Lifetime). Confirmation formelle via
   `Settings → API & Webhooks`.
3. **Fuseau horaire** de l'organisme à fixer.
4. Choix des **variables d'environnement / secrets** et du domaine d'hébergement.

---

## 4. PHASE 1 — SOCLE TECHNIQUE

**Objectif :** mettre en place l'infrastructure et l'ossature utilisable.

### Tâches
- Initialiser le projet Next.js (App Router) + TypeScript.
- Configurer PostgreSQL + Prisma + migrations initiales (schéma de
  DATABASE.md, au moins les modèles de base).
- Mettre en place **Docker Compose** (conteneur app + volume persistant).
- **Authentification** :
  - Auth locale (email + mot de passe, Argon2id, sessions, réinitialisation).
  - SSO **Authentik** via OIDC.
  - Bascule indépendante locale/Authentik (variables d'environnement).
- **RBAC** : rôles (ADMIN, TRAINER, ASSISTANT), permissions.
- **Interface principale** : layout, navigation latérale (12 sections),
  recherche globale.
- **Tableau de bord initial** : KPI de base + zone d'actions à effectuer
  (avec indicateurs cliquables vers les listes).
- Fondations transverses : gestion des erreurs, journalisation, `AuditLog`,
  table `Task` (file d'attente asynchrone), gestion des secrets.

### Critères de validation
- Connexion fonctionnelle par les **deux** méthodes, désactivables
  indépendamment.
- Un utilisateur peut se connecter, naviguer dans le layout, voir un tableau
  de bord non vide (données de test uniquement).
- Migrations Prisma appliquées proprement (montée + descente).
- Docker compose fonctionne en local et sur le VPS (dry-run).
- Tests unitaires de base sur l'authentification et le RBAC.

### Dépendances
Phase 0 validée. Services Authentik disponibles sur le VPS (non modifiés).

---

## 5. PHASE 2 — GESTION MÉTIER (application utilisable quotidiennement)

**Objectif :** produire un outil déjà utilisable pour gérer étudiants,
formations, sessions et inscriptions.

### Tâches
- **CRM étudiants** : fiche complète (onglets : vue générale, inscriptions,
  formations, financements, paiements, documents, questionnaires,
  communications, historique), recherche multicritère, filtres, tri,
  pagination, export CSV, détection de doublons, fusion manuelle, archivage.
- **Catalogue formations** : CRUD, versions (traçabilité), activation /
  archivage / duplication, association de questionnaires et sessions.
- **Sessions** : dates multiples non consécutives, capacité, statuts,
  liste d'attente, taux de remplissage, export participants, calendrier.
- **Inscriptions** : entité indépendante, statuts administratifs,
  rattachement étudiant/formation/session, historique propre.
- **Historique** global + recherche globale.

### Critères de validation
- Créer un étudiant, l'inscrire à une formation/session, modifier le statut.
- Détecter/fusionner des doublons ; exporter un CSV.
- Navigation entre fiches en quelques clics.
- Données persistantes (redémarrage du conteneur sans perte).
- Tests unitaires + intégration sur les flux CRM/formation/inscription.

### Dépendances
Phase 1. Modèles Prisma CRM, Training, Session, Enrollment.

---

## 6. PHASE 3 — GESTION FINANCIÈRE (priorité métier)

**Objectif :** vision précise des recettes, encaissements et restes à percevoir.

### Tâches
- **Financements** : types (CPF, OPCO, entreprise, particulier).
- **Dossiers OPCO** : référence, montants demandé/accepté, dates, statuts
  (à constituer → … → accepté/refusé), documents, commentaires.
- **Paiements** : enregistrement manuel (virés OPCO) sur une inscription,
  montant attendu (`Enrollment.totalCents`)/payé/restant, mode, référence,
  plusieurs paiements par inscription, statut dérivé (non payé / partiel / payé).
- **Commandes ThriveCart** : rapprochement des ventes avec les
  fiches étudiants (base de la synchronisation — complétée en Phase 6).
- **Tableau de bord financier** : CA des commandes/encaissé, reste à encaisser,
  commandes non rapprochées, OPCO acceptés/en attente, répartition par financement
  et formation, évolution mensuelle/annuelle, filtres période/formation/financement.
- **Relances de paiement** (emails — templates préparées, envoi via Resend).

### Critères de validation
- Enregistrer un dossier OPCO et suivre son statut jusqu'au paiement.
- Encaisser partiellement un paiement manuel sur une inscription, voir les restes à encaisser.
- Tableau de bord financier correct et filtrable.
- Rapprochement manuel des commandes ThriveCart avec étudiants.
- Montants exacts (centimes) — pas d'erreur d'arrondi.
- Tests financiers (calculs de totaux, statuts).

### Dépendances
Phase 2 (étudiants, inscriptions). Modèles Funding, Payment, Order.

---

## 7. PHASE 4 — DOCUMENTS & COMMUNICATION

**Objectif :** génération documentaire, signatures, emails et références de
communication.

### Tâches
- **Gestion documentaire** : modèles personnalisables à variables, génération
  PDF, archivage, versions, organisation par étudiant/formation/session/
  inscription, téléchargement, suivi des statuts.
- **Documenso** : envoi de documents à signer, suivi des demandes, récupération
  des statuts et des documents signés, identification des signataires,
  archivage des preuves de signature.
- **Resend** : modèles de mails (confirmation, convocation, envoi de document,
  notification, relance de paiement, fin de formation), envoi, historique des
  emails + statuts (webhooks), liens de suivi.
- **Communications Mattermost (léger)** : entité `CommunicationReference`,
  onglet « Communications » sur fiche étudiant / formation / session,
  page d'administration des références, boutons d'ouverture dans Mattermost.
  **Aucune API Mattermost** nécessaire en V1.

### Critères de validation
- Générer une convention/attestation PDF à partir d'un modèle avec variables.
- Envoyer un document à signer via Documenso et récupérer le statut signé.
- Envoyer un email via Resend et voir son statut (délivré/bouncé).
- Associer une conversation Mattermost à une fiche et l'ouvrir.
- Les fonctionnalités fonctionnent même si Documenso/Resend sont indisponibles
  (dégradation gracieuse + file d'attente).

### Dépendances
Phases 2-3. Modèles Document, DocumentTemplate, Signature, EmailTemplate,
EmailLog, CommunicationReference.

---

## 8. PHASE 5 — QUESTIONNAIRES & QUALITÉ (Qualiopi)

**Objectif :** enquêtes de satisfaction et suivi de la qualité.

### Tâches
- **Créateur de questionnaires** : 8 types de questions, réorganisation,
  questions obligatoires, modèles, duplication, archivage, versions.
- **Modèles** : positionnement initial, évaluation des acquis, satisfaction à
  chaud/froid, évaluation formateur, organisation, recueil des besoins.
- **Envoi & suivi** : liens individuels sécurisés (token), envoi via Resend,
  relances automatiques, statuts (à envoyer / envoyé / consulté / complété /
  expiré), historique.
- **Analyse** : taux de réponse, moyenne de satisfaction, résultats par
  question/formation/session, évolution, exports CSV et PDF.
- **Amélioration continue (Qualiopi)** : enregistrer difficulté/réclamation,
  action corrective, échéance, suivi d'état, preuve de réalisation.
- Vue permettant de retrouver les éléments justificatifs par formation/session.

### Critères de validation
- Créer un questionnaire et l'envoyer à un étudiant ; répondre via le lien
  sécurisé ; voir la réponse et les stats.
- Relance automatique fonctionnelle.
- Exports CSV/PDF corrects.
- Enregistrer et suivre une action d'amélioration.
- Traçabilité : les versions des questionnaires préservent l'interprétation
  historique des réponses.

### Dépendances
Phases 2 et 4 (étudiants, Resend). Modèles Questionnaire, Question, Response,
Answer, ImprovementAction.

---

## 9. PHASE 6 — INTÉGRATIONS & AUTOMATISATIONS

**Objectif :** synchronisation ThriveCart et automatisations internes (worker).

### Tâches
- **ThriveCart** (capacités vérifiées + points verrouillés en Phase 0) :
  - Synchronisation commandes/clients/produits/montants/dates/statuts/refunds
    via API REST (`/api/external`) + webhooks.
  - Webhook : **form-encoded catch-all** (vérifié par `thrivecart_secret`) +
    événements JSON granulaires vérifiés (`thrivecart_secret`), traités
    (commandes, refunds, statuts) ou rafraîchis via l'API REST quand le
    payload est incomplet.
  - Synchronisation **manuelle** (page Commandes) ; la sync périodique est
    exclue en V1.
  - Journal de synchronisation (`ExternalEvent`), gestion des erreurs,
    **rejeu** des événements, **idempotence** (`@@unique(integrationId,
    externalEventId)`).
  - Interface de **rapprochement manuel** commande ↔ étudiant (champ texte
    unique : prénom, nom OU email, insensible à la casse).
  - Import d'une **facture PDF** comme Document lié à une commande
    (`Document.orderId`, stockage `STORAGE_DIR`, route de téléchargement).
  - ✅ Décision actée (Phase 0) : les données **cours** (progression) ne sont
    **pas exposées** par l'API — suivi de progression **local dans l'ERP**,
    gestion vidéo/accès côté ThriveCart.
- **Automatisations (worker interne)** : file `Task` + planificateur — handler
  `thrivecartOrderSync` (apply order/refund), relances questionnaires, rappels
  de sessions, emails transactionnels, notifications. Retries, backoff, rejeu
  manuel, journalisation.
  ✅ Décision actée : **n8n écarté** — le worker interne couvre ces usages.
- **Notifications** internes (table `Notification`).

### Critères de validation
- Une commande ThriveCart se crée/maj est remontée dans l'ERP et rapprochée
  automatiquement ou manuellement.
- Un refund est répercuté sans doublon (idempotence vérifiée).
- Un événement métier déclenche une tâche du worker ; si le worker est
  indisponible, les tâches restent en attente et sont rejouées à la reprise.
- Possibilité de rejouer un événement en échec.
- Tests d'intégration sur les connecteurs (avec mock quand l'API n'est pas
  joignable).

### Dépendances
Phases 2-3 (Order/Enrollment), Phase 4 (webhooks), Phase 5. Connecteur
ThriveCart. **Nécessite les points ThriveCart verrouillés en Phase 0.**

---

## 10. PHASE 7 — STABILISATION & PRODUCTION

**Objectif :** livrer une application robuste en production.

### Tâches
- Tests fonctionnels, unitaires, intégration, sécurité, permissions.
- Vérification des sauvegardes et tests de restauration.
- Optimisation des performances (requêtes, indexes, cache).
- Documentation utilisateur et technique.
- Préparation de la mise en production sur le VPS (Docker Compose, reverse
  proxy HTTPS, variables d'environnement, domaines).
- Bascule sur données réelles (import des données existantes si besoin).

### Critères de validation
- Suite de tests verte.
- Sauvegarde + restauration vérifiées.
- Application accessible en HTTPS sur le VPS, responsive.
- **Aucune donnée fictive en production** ; aucun bouton sans action ; aucune
  fausse intégration (règle du cahier des charges §22).

### Dépendances
Phases 1-6.

---

## 11. Matrice des dépendances

| Phase | Dépend de | Modèles Prisma requis |
|---|---|---|
| 1 | 0 | User, AuthIdentity, Role, AuditLog, Task, Notification |
| 2 | 1 | Student, Company, Training, TrainingVersion, TrainingSession, SessionDate, Waitlist, Enrollment |
| 3 | 2 | FundingOrganization, FundingApplication, Payment, Order, Refund |
| 4 | 2-3 | Document, DocumentTemplate, Signature, EmailTemplate, EmailLog, Communication* |
| 5 | 2, 4 | Questionnaire*, Question, Response, Answer, ImprovementAction |
| 6 | 2-3, 4, 5 | ExternalIntegration, ExternalEvent, WebhookDelivery |
| 7 | 1-6 | (aucun nouveau) |

---

## 12. Ordre d'implémentation recommandé (séquences au sein des phases)

Pour minimiser les risques, dans chaque phase, implémenter d'abord le **cœur
de données** (schéma Prisma + migrations), puis les **services** (logique
métier), puis l'**API** (routes + validation), puis l'**UI**, et enfin les
**tests** en continu.

---

## 13. Gestion des risques

| Risque | Impact | Mitigation |
|---|---|---|
| ThriveCart n'expose pas les données cours | Fonctionnalité vidéo/progression limitée | ✅ **VÉRIFIÉ en Phase 0** : non exposé. Décision : suivi de progression **local dans l'ERP** (module Questionnaires/Amélioration continue), gestion vidéo côté ThriveCart |
| API ThriveCart réservée à certains plans | Sync impossible selon plan | ✅ **VÉRIFIÉ en Phase 0** : disponible sur tous les plans (Standard/Pro+/Lifetime) |
| Service externe indisponible (Documenso, Resend, ThriveCart) | Blocage des flux | Isolation connecteurs, file d'attente `Task`, retries, dégradation gracieuse, rejeu manuel |
| Évolution RGPD / Qualiopi | Non-conformité | Archivage logique, journalisation, minimisation, durées de conservation configurables |
| Perte de données | Catastrophique | Sauvegardes PostgreSQL + fichiers, restauration testée en Phase 7 |

---

## 14. Outils de test (décision)

| Niveau | Outil | Périmètre |
|---|---|---|
| Unitaire + intégration | **Vitest** | Logique métier (statuts, calculs financiers, RBAC, connecteurs mockés) |
| End-to-end | **Playwright** | Flux clés : connexion, création étudiant → inscription → commande, questionnaire |

Mise en place en Phase 1 (ossature), étendue au fil des phases ; suite verte
requise en Phase 7. Couverture par module (cf. `API.md` §15).

---

## 15. Conclusion

Ce découpage permet
d'obtenir rapidement une vision financière en **Phase 3**, puis d'ajouter les
couches documents/qualité/automatisation. La **validation à chaque fin de
phase** garantit que l'utilisateur garde le contrôle et que chaque livrable est
réellement opérationnel en production.

**Prochaine action (Phase 0) :** valider ce ROADMAP, verrouiller les points
ThriveCart, puis définir les maquettes et les contrats API avant d'écrire le
moindre code.

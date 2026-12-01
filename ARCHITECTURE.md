# ARCHITECTURE.md — Architecture technique et organisation des modules

> Livrable 1 de la Phase 0 du cahier des charges.
> Projet : ERP de gestion d'un organisme de formation en éco-conception.

---

## 1. Vue d'ensemble

Application Web privée, auto-hébergée sur le VPS, monolithique modulaire, en
Next.js + TypeScript + PostgreSQL + Prisma. Elle centralise la gestion des
étudiants, formations, sessions, inscriptions, financements, commandes,
questionnaires, documents et communications, tout en s'appuyant sur les
services spécialisés existants (ThriveCart, Mattermost, Resend, Documenso,
Authentik).

**Principe directeur :** simplicité, fiabilité, centralisation, gain de temps
quotidien. Les fonctions essentielles doivent toujours fonctionner, même
lorsqu'un service externe est indisponible.

---

## 2. Stack technique (validée)

| Élément | Technologie | Rôle |
|---|---|---|
| Frontend | Next.js (App Router) | Interface, SSR, routes API |
| Langage | TypeScript | Typage strict partagé front/back |
| Base de données | PostgreSQL | Stockage relationnel unique |
| ORM | Prisma | Modèle de données, migrations, client typé |
| Auth SSO | Authentik (OIDC) | Connexion centralisée |
| Auth locale | Email + mot de passe | Méthode indépendante |
| Hachage mots de passe | Argon2id | Stockage sécurisé |
| Emails | Resend | Transactionnels + relances |
| Automatisation | Worker interne (table `Task`) | Relances, rappels, déclenchements planifiés |
| Signature | Documenso | Signature électronique (self-hosted) |
| Vente / vidéos | ThriveCart | Commercialisation + hébergement |
| Messagerie | Mattermost | Communication étudiants |
| Déploiement | Docker Compose | Services sur le VPS |
| Stockage fichiers | Volume persistant Docker | Documents générés / signés |

**Contraintes non négociables :** PostgreSQL et Prisma sont imposés. Les autres
choix peuvent être argumentés par l'agent, mais on conserve cette stack.

---

## 3. Architecture monolithique modulaire

L'application est un **monolithe** (un seul déploiement, un seul code base)
organisé en **modules métier indépendants**. Chaque module possède :

- ses propres types, services et contrôleurs ;
- une **interface publique explicite** (fonctions de service) ;
- **aucune dépendance directe** sur les internes des autres modules ;
- des intégrations externes **isolées dans des connecteurs dédiés**.

```
┌──────────────────────────────────────────────────────────────┐
│                        PRESENTATION                          │
│        Next.js App Router — pages, composants, formulaires   │
└───────────────────────────────┬──────────────────────────────┘
                                │ Server Actions / Route Handlers
┌───────────────────────────────▼──────────────────────────────┐
│                      COUCHE API / SERVICE                     │
│   Validation (zod) · Autorisation (RBAC) · Orchestration      │
└───────────────────────────────┬──────────────────────────────┘
                                │
┌───────────────────────────────▼──────────────────────────────┐
│                        MODULES MÉTIER                         │
│                                                               │
│   CRM          Formations     Sessions      Inscriptions      │
│   Financements Commandes     Questionnaires Documents        │
│   Communications  Automatisations  Amélioration continue      │
│                                                               │
└───────┬───────────────────────────────────────────┬───────────┘
        │                                           │
┌───────▼──────────┐                    ┌───────────▼───────────┐
│  COUCHE DONNÉES   │                    │     CONNECTEURS       │
│  Prisma / Postgres│                    │  (adaptateurs externes)│
└───────────────────┘                                                             │  ThriveCart · Resend  │
                                         │  Documenso            │
                                         │  Authentik · MM       │
                                         └───────────────────────┘
```

### 3.1 Isolation des intégrations externes

Chaque service externe est encapsulé dans un **connecteur** (adapter) qui expose
une interface locale stable. L'application métier appelle uniquement
l'interface locale ; le connecteur traduit vers l'API externe.

- L'**indisponibilité** d'un service externe ne bloque jamais le cœur métier
  (file d'attente + retry + dégradation gracieuse).
- Les **identifiants externes** sont conservés ; les événements sont
  **idempotents** (un même événement reçu deux fois ne crée pas de doublon).
- Une **règle de priorité explicite** protège les modifications manuelles
  administratives contre l'écrasement par des données externes.

### 3.2 Organisation du code source (monorepo Next.js)

```
dashboard/                    # racine du dépôt
├─ app/                       # application Next.js (App Router)
│  ├─ prisma/
│  │  ├─ schema.prisma            # Modèle de données (source DATABASE.md)
│  │  └─ migrations/              # Migrations versionnées
│  ├─ src/
│  │  ├─ app/
│  │  │  ├─ (auth)/               # Connexion / réinitialisation / premier lancement
│  │  │  ├─ (app)/                # Espace authentifié (RBAC)
│  │  │  │  ├─ students/  companies/  trainings/  sessions/  waitlists/
│  │  │  │  ├─ enrollments/  funding/  funders/  billing/orders/
│  │  │  │  ├─ questionnaires/  surveys/  documents/  communications/
│  │  │  │  ├─ emails/  automations/  quality/  notifications/  admin/  search/
│  │  │  │  └─ page.tsx           # Tableau de bord
│  │  │  ├─ actions/              # Server Actions (mutations métier, RBAC)
│  │  │  │  ├─ students.ts  trainings.ts  sessions.ts  enrollments.ts
│  │  │  │  ├─ funding.ts  funders.ts  thrivecart.ts  questionnaires.ts
│  │  │  │  ├─ surveys.ts  documents.ts  emails.ts  communications.ts
│  │  │  │  ├─ automations.ts  tasks.ts  webhook-deliveries.ts
│  │  │  │  ├─ quality.ts  notifications.ts  admin.ts  rbac.ts  auth.ts
│  │  │  │  └─ password.ts  questionnaire-responses.ts
│  │  │  ├─ api/                  # Route Handlers (lectures/actions + webhooks)
│  │  │  │  ├─ auth/authentik/    # login + callback OIDC
│  │  │  │  ├─ documents/[id]/download/  exports/  health/
│  │  │  │  └─ webhooks/           # thrivecart/ resend/ documenso/
│  │  │  └─ repondre/[token]/      # réponse publique questionnaire (lien sécurisé)
│  │  ├─ components/              # Composants UI + formulaires
│  │  └─ lib/                     # Prisma client, config, utilitaires
│  │     ├─ *-core.ts             # Connecteurs externes (thrivecart/email/documenso/authentik)
│  │     └─ worker/               # Worker interne (file Task) + handlers
│  ├─ tests/unit/                 # Tests unitaires Vitest
│  ├─ e2e/                        # Tests e2e Playwright (flux clés)
│  ├─ .env.example
│  └─ playwright.config.ts
├─ ARCHITECTURE.md  API.md  DATABASE.md  ROADMAP.md  GUIDE_UTILISATEUR.md
└─ docker-compose.yml
```

### 3.3 Motifs transverses

- **Validation** : schémas `zod` côté serveur (jamais seulement côté client).
- **Autorisation** : middleware RBAC (rôles → permissions) appliqué à chaque
  route et action de service.
- **Audit** : journal `AuditLog` pour toutes les opérations sensibles.
- **Tâches** : files d'attente en base (table `Task`) pour les traitements
  asynchrones (emails, webhooks, synchronisations) avec reprise manuelle.
- **Erreurs** : gestion centralisée, journalisation structurée, codes
  d'erreur homogènes.

---

## 4. Authentification et sécurité

### 4.1 Double méthode, coexistence possible

| Méthode | Mécanisme | Désactivable |
|---|---|---|
| SSO | Authentik via OIDC (Authorization Code + PKCE) | Oui (var env) |
| Locale | Email + mot de passe, Argon2id | Oui (var env) |

Les deux flux aboutissent à une session applicative unique (cookie HttpOnly,
Secure, SameSite=Lax). Les rôles/permissions sont gérés **dans l'application**,
pas seulement dans Authentik.

- Sessions sécurisées, rotation, expiration configurable.
- Protection anti-force brute (limitation de tentatives, backoff).
- Réinitialisation de mot de passe par email (Resend).
- Tokens API signés pour les webhooks sortants/entrants.

### 4.2 Rôles (évolutifs, RBAC dès le départ)

- `ADMIN` — accès complet.
- `TRAINER` — formateur (étudiants, sessions, questionnaires…).
- `ASSISTANT` — assistant administratif (dossiers, documents…).
- Espace étudiant futur : rôles dédiés isolés (`STUDENT`), prévus dans les
  permissions sans être développés en V1.

### 4.3 Sécurité générale

Injection SQL (Prisma), CSRF, XSS (échappement), validation serveur,
limitation de connexion, cookies sécurisés, HTTPS (reverse proxy),
tokens API sécurisés, journal des opérations sensibles, sauvegardes régulières.

---

## 5. Modules métier (détail)

| Module | Responsabilités principales |
|---|---|
| **Tableau de bord** | KPI commerciaux, pédagogiques, financiers ; zone d'actions à effectuer ; filtres par période ; indicateurs cliquables. |
| **CRM** | Fiches étudiants, entreprises, recherche/filtres/tri, export CSV, détection de doublons, fusion, archivage, historique. |
| **Formations** | Catalogue, versions (traçabilité), activation/archivage, questionnaires & sessions associées. |
| **Sessions** | Dates multiples non consécutives, capacité, statuts, liste d'attente, taux de remplissage, calendrier. |
| **Inscriptions** | Entité indépendante reliant étudiant/formation/session/financement/dossier/suivi financier ; statuts administratifs. |
| **Financements** | Types (CPF/OPCO/entreprise/particulier), dossiers OPCO avec statuts, rapprochement ThriveCart. |
| **Commandes & paiements** | Commandes ThriveCart (webhook + sync manuelle), rapprochement étudiant, paiements manuels sur inscription, facture importée comme Document. |
| **Questionnaires** | Créateur (8 types de questions), modèles, envoi via Resend, liens sécurisés, analyse dans la page questionnaire. |
| **Documents** | Modèles à variables, génération PDF, archivage, versions, Documenso pour signature. |
| **Communications** | Références Mattermost (lien uniquement, pas de duplication), associations manuelles. |
| **Emails** | Modèles personnalisables, envoi Resend, historique + statuts (webhooks). |
| **Automatisations** | Worker interne : file `Task`, relances (questionnaires, paiements), rappels de sessions, retries, rejeu. |
| **Amélioration continue** | Difficultés, réclamations, actions correctives, échéances, preuves (Qualiopi). |

---

## 6. Connecteurs externes — capacités vérifiées

> Conformément au §10.1 (étude préalable obligatoire), voici les capacités
> **réellement vérifiées** en Phase 0. Rien n'est supposé.

### 6.1 ThriveCart

**API REST (vérifiée via SDK officiel `thrivecart/php-api` + doc `apidocs.thrivecart.com`) :**

| Endpoint | Rôle |
|---|---|
| `GET /products` (+`/{id}`, `/pricing_options`) | Produits & options de prix |
| `GET /bumps`, `/upsells`, `/downsells` | Offres additionnelles |
| `GET /transactions` | Commandes/transactions, filtrage, pagination |
| `POST /customer` | Infos client par email (client + achats + abonnements) |
| `POST /refund` | Remboursement |
| `POST /cancelSubscription` etc. | Gestion des abonnements |
| `POST /subscribe` | Souscription webhooks (Event Subscription API) |
| `GET /ping` | Connectivité |

**Faits confirmés :**
- Montants **en centimes**, devise incluse ; `reference` article utilisée pour les refunds.
- Statuts : `paid`, `partially_refunded`, etc.
- Auth : **OAuth2** ou **API key (Bearer)** ; tokens OAuth2 sans expiration, révocables.
- **Limite : 60 requêtes/min/compte** (augmentable sur demande).
- Pagination `perPage` (max 100).
- **Webhooks granulaires** (Event Subscription API) : `order_created`,
  `order_payment_product/bump/upsell/downsell`, `order_rebill*`, `order_refund_*`,
  joker `*`. + webhooks "catch-all" classiques configurés côté compte.

**Points §10.1 — VÉRIFIÉS et verrouillés en Phase 0 :**
- ✅ **Accès aux données cours** (enrôlements/progression/accès vidéo) : **NON
  exposé** par l'API publique. Aucun endpoint `courses`/`enrollments`/
  `progress`/`lessons` en lecture sur les 33 endpoints REST ; seul
  `POST /students` (écriture) accorde l'accès à un cours via `course_id` +
  `auto_signin_url`. Aucun événement webhook de cours/progression (22
  événements = commandes/abonnements/affiliés uniquement). → **Décision :
  suivi de progression géré localement dans l'ERP** (module Questionnaires /
  Amélioration continue). La synchronisation ThriveCart se limite aux
  commandes, paiements et remboursements.
- ✅ **Disponibilité API/webhooks selon le plan** : disponibles sur **tous les
  plans** (Standard/Pro+/Lifetime). Feature « Advanced API Access » marquée
  `StandardPro+` sur thrivecart.com/features ; jamais listée en exclusivité
  Pro+. Confirmation formelle possible via `Settings → API & Webhooks`.
- ⚠️ **Exports CSV** : confirmé (dashboard) mais volumétrie à vérifier en V1.

### 6.2 Resend

- API REST `https://api.resend.com`, SDK Node officiel.
- Webhooks : `email.sent`, `email.delivered`, `email.bounced`, `email.complained`,
  `email.opened`, `email.clicked`, `email.failed`… avec **signature vérifiable**.
- **Idempotency keys** sur l'envoi (envoi unique garanti).
- Templates avec variables, versions ; envoi par lots (batch, max 100).
- Attachments supportés. Rate limit 10 req/s/team.

### 6.3 Documenso

- **REST API** + **webhooks** + **embedding** (confirmé par la doc officielle).
- Clé API pour l'authentification ; self-hosted via Docker.
- Concepts : lifecycle du document (draft → completed), rôles signataire,
  champs (signatures, inputs), certificats de signature.
- Les endpoints précis (créer document, envoyer, récupérer statut/signé,
  identifier signataires) seront détaillés dans DATABASE.md/implémentation ;
  la capacité d'envoyer/suivre/récupérer des documents signés est **confirmée**.

### 6.4 Automatisations — worker interne (n8n écarté)

- **Décision actée** : n8n n'est **pas utilisé**. Les automatisations prévues
  (relances questionnaires, relances paiement, rappels de sessions, emails,
  notifications, envoi de documents) sont couvertes par le **worker interne**
  (file `Task` en base + planificateur), déjà implémenté.
- Cela évite une dépendance externe supplémentaire et le coût d'un service
  auto-hébergé ; les retries, le rejeu manuel et la journalisation restent
  assurés par le mécanisme `Task` natif.

### 6.5 Authentik

- API REST OpenAPI v3 (`https://<authentik>/api/v3/`), instance-specific API
  browser intégré, schéma téléchargeable.
- Intégration OIDC pour le SSO applicatif ; RBAC côté authentik et/ou app.

### 6.6 Mattermost

- API REST (canaux, équipes, messages) + webhooks entrants/sortants.
- **V1 : aucune API Mattermost nécessaire** (le plan prévoit uniquement des
  références de communication liées). Une intégration API est une évolution
  ultérieure.

---

## 7. Gestion des erreurs, journalisation, tâches

- **Gestion centralisée des erreurs** : helper d'erreurs applicatives, mapping
  HTTP, logs structurés (niveau, contexte, corrélation).
- **Journalisation** : JSON, niveau configurable ; les journaux techniques ne
  contiennent pas de données personnelles sensibles (RGPD).
- **Tâches asynchrones** : table `Task` en base (type, payload, statut,
  tentatives, prochaine exécution) — évite d'ajouter un broker ; permet reprise
  manuelle et journalisation.
- **Webhooks entrants** : signature HMAC vérifiée, idempotence par
  `externalEventId`, journal, rejeu.

---

## 8. Hébergement et déploiement (VPS, Docker Compose)

- **Un seul conteneur applicatif** Next.js (standalone build) + **PostgreSQL** +
  **volume persistant** pour les documents.
- Les autres services (Authentik, Documenso, Mattermost) restent gérés
  par leurs propres déploiements existants — **aucune modification de ces
  services sans validation préalable** (règle de travail n°2).
- Config par **variables d'environnement** ; secrets via fichiers `.env`
  non versionnés (voir `.gitignore`).
- Sauvegardes PostgreSQL + stockage fichiers, restauration testée.
- Migrations Prisma versionnées, exécutées au déploiement.

### 8.1 Stockage des documents

- Volume Docker persistant (jamais `/tmp` du conteneur).
- Organisation logique : `students/{id}/`, `trainings/{id}/`,
  `sessions/{id}/`, `enrollments/{id}/`.
- Métadonnées en base (chemin, type, hash, version), fichiers sur disque.

---

## 9. Non-fonctionnels et évolutivité

- **Responsive** (interface moderne utilisable sur mobile/tablette).
- **Évolutif** : ajout de rôles, modules, intégrations sans refonte.
- **RGPD** : minimisation, accès, export, rectification, effacement, durées de
  conservation configurables, journalisation, consentements.
- **Qualiopi** : traçabilité des preuves, vue par formation/session,
  amélioration continue.
- **Ne pas** réimplémenter inutilement : ThriveCart (vente/vidéos),
  Mattermost (échanges), Resend (emails), Documenso (signatures),
  Authentik (SSO). Les automatisations sont internes (worker + table `Task`).

---

## 10. Points de décision à trancher avant implémentation

1. ✅ **ThriveCart — données cours** : **VÉRIFIÉ — non exposé** par l'API
   (aucun endpoint de cours/progression ; seul `POST /students` en écriture).
   La synchronisation ThriveCart est donc **limitée aux commandes/paiements/
   refunds** ; la progression est suivie **localement dans l'ERP** (décision
   actée). La gestion des accès vidéo reste côté ThriveCart.
2. ✅ **ThriveCart — plan** : **VÉRIFIÉ — API/webhooks inclus dans tous les
   plans** (Standard/Pro+/Lifetime). Confirmation formelle à faire dans le
   compte via `Settings → API & Webhooks`.
3. **Identité utilisateur unique** : mapper les comptes Authentik vers les
   `User` de l'application (un utilisateur = une source de vérité interne).
4. **Fuseau horaire** : centraliser sur le fuseau de l'organisme.
5. ✅ **Tests** : **Vitest** (tests unitaires + intégration, couverture par module)
   et **Playwright** (tests e2e sur les flux clés). Décision actée — cf.
   `API.md` §15 et `ROADMAP.md` Phase 7.

# Éco-Formation ERP

ERP de gestion d'un organisme de formation en éco-conception : étudiants,
formations, sessions, inscriptions, financements, facturation, questionnaires,
documents, communications et trace Qualiopi.

- **Stack** : Next.js 16 (App Router), React 19, TypeScript, Prisma 7 + PostgreSQL, Tailwind CSS 4
- **Auth** : locale (email + mot de passe, argon2id, iron-session) + OIDC Authentik (optionnel)
- **RBAC** : permissions par rôle pilotées par la base (`RolePermission`), seed synchronisé depuis `src/lib/rbac-catalog.ts`
- **Tests** : Vitest (unitaires) + Playwright (e2e bout en bout)
- **Docs techniques** (à la racine du dépôt) : `ARCHITECTURE.md`, `API.md`, `DATABASE.md`, `PLAN.md`, `ROADMAP.md`, `MAQUETTES.md`
- **Doc utilisateur** : `GUIDE_UTILISATEUR.md` (à la racine du dépôt)

## Démarrage rapide

Prérequis : Node.js ≥ 24, Docker (PostgreSQL 17) ou une base distante.

```bash
# 1. Base de données (PostgreSQL 17 + volume persistant)
docker compose up -d db

# 2. Config (copier puis adapter)
cd app
cp .env.example .env

# 3. Dépendances + client Prisma
npm install

# 4. Schéma + données de démo + permissions RBAC
npx prisma migrate dev
npm run db:seed

# 5. Serveur de dev
npm run dev
```

Ouvrir http://localhost:3000 — compte admin par défaut : `admin@exemple.fr` /
`ChangeMe123!` (surpassables via `ADMIN_EMAIL` / `ADMIN_PASSWORD` au seed).

> Le seed est **idempotent** : il upsert le compte admin et re-synchronise la
> table `RolePermission` depuis `ROLE_PERMISSIONS` (n'importe quand, en toute
> sécurité). Les données de démonstration ne sont créées que si la base est vide.

## Scripts (`app/`)

| Commande | Rôle |
|---|---|
| `npm run dev` / `build` / `start` | Dev / build / production Next.js |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | Tests unitaires Vitest |
| `npm run test:e2e` | Suite e2e Playwright (dev server requis, réutilisé s'il tourne) |
| `npm run db:migrate` | Migration de dev Prisma |
| `npm run db:deploy` | `prisma migrate deploy` (prod) |
| `npm run db:seed` | Seed idempotent (admin + RBAC + démo) |
| `npm run db:cleanup-e2e` | Purge des données résiduelles e2e + audit orphelins + re-sync RBAC |

## Architecture & modules

Organisation des pages sous `src/app/(app)/` par domaine, chaque domaine avec
ses permissions `*.read` / `*.write` et sa trace d'audit :

- `students`, `companies`, `funders`, `financements/billing` — étudiants, entreprises, financeurs, facturation
- `trainings`, `sessions`, `enrollments`, `waitlists` — catalogue, plannings, inscriptions, listes d'attente
- `questionnaires`, `surveys` — questionnaires et associations par formation (qualité pédagogique)
- `emails`, `communications`, `documents` — modèles d'emails + journal d'envoi, communications, documents
- `automations` (+ `deliveries`, `tasks`) — intégrations externes, tentatives de webhook, file de tâches
- `notifications` — notifications utilisateur (marquage lu / tout lu / suppression)
- `quality`, `admin/audit` — actions d'amélioration continue et journal d'audit Qualiopi

Conventions clés :

- **Server Actions** dans `src/app/actions/`, appelant `requirePermission(...)` puis `logAudit(...)` ; validation `zod` ; redirection via `next/navigation`.
- **Audit Qualiopi** : toute création/modification/suppression est journalisée (`src/lib/audit.ts`, modèle `AuditLog`).
- **RBAC** : le catalogue vit dans `src/lib/rbac-catalog.ts` (union `Permission`, `ROLE_PERMISSIONS`, `PERMISSION_GROUPS`) ; `src/app/(app)/admin` expose l'édition des permissions par rôle.

## Tests e2e

Suite Playwright (`.e2e/`) couvrant chaque module, exécutée contre une vraie
base PostgreSQL + le dev server :

```bash
npm run db:cleanup-e2e   # purge des données des runs précédents
npx playwright test      # ou : npm run test:e2e
```

Particularités de la suite (voir `playwright.config.ts` et les specs) :

- Nombre de workers réduit en CI (`CI ? 4 : 6`) ; `forbidOnly` + retries activés en CI.
- Les specs qui créent les mêmes données nommées dans la base partagée passent en `mode: 'serial'` (ex. `notifications.spec.ts`).
- Sélecteurs en **exact** quand un texte ambigu existe (badge vs titre, cellule entité vs JSON dans le journal d'audit).
- `submitUntilPending` : rejoue le clic jusqu'à l'état pending du bouton pour neutraliser la race d'hydratation des server actions Next.js 16.

## CI (GitHub Actions)

Le workflow `.github/workflows/ci.yml` exécute sur chaque push/PR :
`lint` + `typecheck` + tests unitaires Vitest, puis la suite e2e complète
contre un service PostgreSQL éphémère (migrations + seed + Playwright, workers=4).

## Versioning (semantic-release, en local)

Le versioning est fait **avant** le push, pas par un bot sur GitHub :

```bash
npm run release          # bump + CHANGELOG + commit chore(release) + tag + GitHub Release
git push --follow-tags   # pousse le code et le tag
```

- Pré-requis : `GITHUB_TOKEN` (PAT, scope `repo`) dans l'environnement. Sans
  token, `npm run release` échoue (ENOGHTOKEN).
- Le version est dérivé des commits **Conventional Commits** depuis le dernier
  tag : `feat:` → minor, `fix:` → patch, breaking change → major (config
  `.releaserc.json`, plugins `changelog`/`npm`/`git`/`github`, `npmPublish:false`).
- **Garde-fou** : le hook `pre-push` (`.githooks/pre-push`, activé au
  `postinstall` via `core.hooksPath`) bloque le push de `main` si un release
  est dû mais pas créé — il affiche alors la marche à suivre. Il ne bloque
  jamais par erreur (sans token ou sans `node_modules`, il avertit et laisse
  passer).
- Le tag peut être poussé automatiquement avec : `git config push.followTags true`.

## Variables d'environnement

Voir `.env.example` : `DATABASE_URL`, `SESSION_SECRET` (32+ caractères),
`LOCAL_AUTH_ENABLED`, bloc `AUTHENTIK_*` (OIDC optionnel), `ORG_TIMEZONE`, `APP_URL`.

### Emails (Resend, optionnel)

- `RESEND_API_KEY` — clé API Resend. Vide ⇒ les envois restent **simulés**
  (statut « Envoyé » enregistré dans `EmailLog`).
- `EMAIL_FROM` — expéditeur, sur un domaine vérifié chez Resend
  (défaut `ERP Formation <onboarding@resend.dev>`).
- `RESEND_WEBHOOK_SECRET` — secret du webhook Resend ; renseigner l'URL
  `<APP_URL>/api/webhooks/resend` dans Resend pour recevoir les statuts de
  livraison (`DELIVERED`, `BOUNCED`, `OPENED`, `CLICKED`, `FAILED`).
  Sans ce secret, le webhook renvoie 400.

### Signatures (Documenso, optionnel)

- `DOCUMENSO_API_URL` — base de l'API v2 Documenso (défaut cloud
  `https://app.documenso.com/api/v2` ; self-hosted possible en renseignant
  votre instance).
- `DOCUMENSO_API_TOKEN` — jeton d'API. Vide ⇒ l'envoi pour signature reste
  **simulé** (statut « À signer » sur le document, sans appel réel).
- `DOCUMENSO_WEBHOOK_SECRET` — secret du webhook entrant ; renseigner l'URL
  `<APP_URL>/api/webhooks/documenso` dans Documenso pour recevoir
  `DOCUMENT_SIGNED`, `DOCUMENT_COMPLETED` (⇒ « ✓ Signé ») et
  `DOCUMENT_REJECTED` (⇒ « Erreur »). Sans ce secret, le webhook renvoie 400.

# API.md — Contrats des API REST internes

> Livrable complémentaire de la Phase 0 du cahier des charges.
> Projet : ERP de gestion d'un organisme de formation en éco-conception.

---

## 1. Conventions générales

### 1.1 Deux surfaces API

| Surface | Moyen | Usage |
|---|---|---|
| **API interne (métier)** | **Server Actions** (mutations) + **Route Handlers** (lectures/actions) Next.js | Consommée par l'UI de l'ERP |
| **Webhooks entrants** | Route Handlers publics dédiés `/api/webhooks/*` | Consommée par ThriveCart, Resend, Documenso |

> Règle n°4 : aucun code n'est écrit avant validation — ce document **spécifie**
> les contrats, il ne les implémente pas.

### 1.2 Format des réponses

- JSON uniquement.
- Montants toujours en **centimes** (`Int`) — jamais en décimal.
- Dates au format **ISO 8601 UTC** (`2026-11-13T10:00:00.000Z`).
- Erreurs : objet `{ "error": { "code": string, "message": string, "fields"?: {...} } }`.

### 1.3 Erreurs (codes HTTP + codes applicatifs)

| HTTP | Code applicatif | Cas |
|---|---|---|
| 400 | `VALIDATION_ERROR` | échec validation zod |
| 401 | `UNAUTHENTICATED` | session absente/invalide |
| 403 | `FORBIDDEN` | permission RBAC refusée |
| 404 | `NOT_FOUND` | ressource inexistante |
| 409 | `CONFLICT` | violation unicité / doublon |
| 422 | `INVALID_STATE` | transition de statut illégale |
| 500 | `INTERNAL_ERROR` | erreur inattendue |

### 1.4 Autorisation (RBAC)

Chaque action est protégée par une permission `domaine.action` :
`student.read`, `student.write`, `billing.write`, `training.write`, etc.
Table `RolePermission`. Les permissions sont vérifiées côté serveur.

### 1.5 Pagination

- Requêtes de liste : paramètres `page` (défaut 1) et `pageSize` (défaut 20, max 100).
- Réponse de liste : `{ "items": [], "total": number, "page": number, "pageSize": number }`.

### 1.6 Validation

Tous les payloads sont validés côté serveur par des schémas **zod** (jamais
seulement côté client).

---

## 2. Authentification

> Voir ARCHITECTURE.md §4. Deux méthodes : Authentik (OIDC) et locale (Argon2id).
> Les mutations d'authentification sont des **Server Actions** ; seuls les flux
> OIDC utilisent des Route Handlers.

| Méthode | Server Action / Route | Description |
|---|---|---|
| Action | `login(formData)` | Connexion locale (email + mot de passe) |
| Action | `logout()` | Déconnexion (révocation session) |
| Action | `requestPasswordReset(formData)` | Envoi email de réinitialisation (Resend) |
| Action | `resetPassword(formData)` | Réinitialisation avec token (usage unique, 1 h) |
| Action | `setupAdmin(formData)` | Premier lancement — création du compte ADMIN |
| GET | `/api/auth/authentik/login` | Démarrage du flux SSO Authentik (OIDC) |
| GET | `/api/auth/authentik/callback` | Callback Authentik (échange de code) |

Actions définies dans `src/app/actions/auth.ts` et `src/app/actions/password.ts`.

Session : cookie HttpOnly, Secure, SameSite=Lax. `setupAdmin` n'est disponible
que si aucun compte ADMIN n'existe (sinon redirection vers `/login`).

---

## 3. Module CRM — Étudiants & Entreprises

### 3.1 Étudiants

| Action | Server Action | Permission | Corps / Params |
|---|---|---|---|
| Lister | page `/students` (lecture) | `student.read` | `page, pageSize, search, companyId, isArchived, sort` |
| Détail | page `/students/[id]` | `student.read` | `id` |
| Créer | `createStudent` | `student.write` | voir corps ci-dessous |
| Modifier | `updateStudent` | `student.write` | `id` + champs partiels |
| Archiver | `archiveStudent` | `student.write` | `id` (archivage logique) |
| Restaurer | `restoreStudent` | `student.write` | `id` |
| Fusionner | `mergeStudents` | `student.write` | `{ keepId, mergeId }` |
| Export CSV | page `/api/exports/students` | `student.read` | filtres de liste |
| Doublons | page `/students/duplicates` | `student.read` | détection par email normalisé |

Corps de `createStudent` :

```json
{
  "firstName": "Marie",
  "lastName": "Dupont",
  "email": "marie.dupont@example.com",
  "phone": "0600000000",
  "address": "1 rue X",
  "postalCode": "75000",
  "city": "Paris",
  "birthDate": "1990-01-01",
  "companyId": "uuid?",
  "jobTitle": "Designer",
  "internalNotes": "?"
}
```

Contraintes :
- **Doublons** : gérés via la page `/students/duplicates` (détection par email
  normalisé) et l'action `mergeStudents` (`{ keepId, mergeId }`). `createStudent`
  n'effectue pas de fusion automatique ; `student.email` est unique en base.
- **Jamais** créer une nouvelle fiche pour une inscription existante.

### 3.2 Entreprises

| Action | Server Action | Permission |
|---|---|---|
| Lister / Chercher | page `/companies` | `student.read` |
| Créer | `createCompany` | `student.write` |
| Modifier | `updateCompany` | `student.write` |
| Archiver / Restaurer | `archiveCompany` / `restoreCompany` | `student.write` |

---

## 4. Module Formations

### 4.1 Formations

| Action | Server Action | Permission |
|---|---|---|
| Lister | page `/trainings` | `training.read` |
| Détail | page `/trainings/[id]` | `training.read` |
| Créer | `createTraining` | `training.write` |
| Modifier | `updateTraining` | `training.write` |
| Archiver / Activer | `archiveTraining` / `restoreTraining` | `training.write` |

### 4.2 Versions

La création d'une formation enregistre une première `TrainingVersion`
(`versionNumber: 1`, `isCurrent: true`). `updateTraining` modifie la formation
**en place** (aucune nouvelle version n'est auto-créée à l'édition en V1) ;
le modèle `TrainingVersion` reste disponible pour la traçabilité future des
évolutions pédagogiques.

### 4.3 Sessions & dates

| Action | Server Action | Permission |
|---|---|---|
| Lister | page `/sessions` (+ calendrier `/sessions/calendar`) | `session.read` |
| Détail | page `/sessions/[id]` | `session.read` |
| Créer | `createSession` | `session.write` |
| Modifier / statut | `updateSession` | `session.write` |
| Annuler / rouvrir | `cancelSession` / `uncancelSession` | `session.write` |
| Export participants | `/api/exports/sessions/[id]/participants` | `session.read` |

### 4.4 Liste d'attente

| Action | Server Action | Permission |
|---|---|---|
| Ajouter | `addWaitlistEntry` | `session.write` |
| Modifier | `updateWaitlistEntry` | `session.write` |
| Changer statut (proposer/accepter/refuser) | `setWaitlistStatus` | `session.write` |
| Retirer | `removeWaitlistEntry` | `session.write` |

---

## 5. Module Inscriptions

| Action | Server Action | Permission |
|---|---|---|
| Lister | page `/enrollments` | `enrollment.read` |
| Détail | page `/enrollments/[id]` | `enrollment.read` |
| Créer | `createEnrollment` | `enrollment.write` |
| Modifier | `updateEnrollment` | `enrollment.write` |
| Annuler | `cancelEnrollment` | `enrollment.write` |
| Rouvrir | `uncancelEnrollment` | `enrollment.write` |
| Paiement manuel | `recordEnrollmentPayment` | `billing.write` |

Corps de `createEnrollment` :

```json
{
  "studentId": "uuid",
  "trainingId": "uuid",
  "sessionId": "uuid?"
}
```

Contrainte : unicité `[studentId, trainingId, sessionId]` → `409` si doublon.
Statuts gérés séparément : `adminStatus`, `pedagogicalStatus`, `financialStatus`.

---

## 6. Module Financements

| Action | Server Action | Permission |
|---|---|---|
| Lister | page `/funding` | `billing.read` |
| Détail | page `/funding/[id]` | `billing.read` |
| Créer un dossier | `createFundingApplication` | `billing.write` |
| Modifier | `updateFundingApplication` | `billing.write` |
| Annuler | `cancelFundingApplication` | `billing.write` |
| Rouvrir | `uncancelFundingApplication` | `billing.write` |
| Organisations | page `/funders` + `createFunder` / `updateFunder` | `billing.read` / `billing.write` |

Statut `FundingStatus` (validation par schéma zod, valeur libre parmi) :

```
TO_CREATE, IN_PREPARATION, SENT, PENDING, ACCEPTED, REJECTED, CANCELLED
```

`cancelFundingApplication` force `CANCELLED` ; `uncancelFundingApplication`
ramène à `IN_PREPARATION`. Les autres transitions sont laissées libres au
formulaire (pas de machine à états stricte).

---

## 7. Module Commandes & Paiements

Les commandes proviennent de **ThriveCart** (webhook + synchronisation
manuelle REST) : l'application ne crée ni n'édite de facture. Le module permet
de consulter les commandes, de les **rapprocher** d'un étudiant, d'importer la
facture PDF reçue comme Document, et d'enregistrer des **paiements manuels**
sur une inscription (Enrollment).

### 7.1 Commandes (Orders)

| Action | Server Action | Permission |
|---|---|---|
| Lister | page `/billing/orders` | `billing.read` |
| Détail | page `/billing/orders/[id]` | `billing.read` |
| Sync ThriveCart manuelle | `syncThriveCart` | `automation.write` |
| Rapprocher une commande | `linkOrderStudent` | `billing.write` |
| Créer la fiche élève d'une commande | `createStudentForOrder` | `student.write` + `billing.write` |
| Rechercher un étudiant | `searchStudents` | `billing.read` |

La liste expose des KPIs (encaissé, remboursé, en attente, nombre de
commandes) et un badge de rapprochement (email ThriveCart affiché pour les
commandes non rattachées).

### 7.2 Paiements & remboursements

Les paiements ThriveCart sont créés par le webhook / la sync (`Order.payments`),
les remboursements par `Refund`. Un **paiement manuel** peut être enregistré sur
une inscription :

| Action | Server Action | Permission |
|---|---|---|
| Enregistrer un paiement manuel | `recordEnrollmentPayment` | `billing.write` |

Le montant attendu est stocké sur `Enrollment.totalCents` (réglable dans le
formulaire d'inscription). À chaque paiement manuel, le statut financier
(`UNPAID` / `PARTIALLY_PAID` / `PAID`) est **recalculé** selon la somme des
paiements comparée à `totalCents`.

### 7.3 Import de facture comme Document

| Action | Server Action | Permission |
|---|---|---|
| Importer la facture (PDF) | `importInvoiceDocument` | `document.write` |
| Télécharger | `GET /api/documents/[id]/download` | `document.read` |

Le PDF est écrit dans `STORAGE_DIR` et un `Document` est créé avec `orderId` ;
l'action renvoie vers la page de la commande.

---

## 8. Module Questionnaires

### 8.1 Créateur

| Action | Server Action | Permission |
|---|---|---|
| Lister | page `/questionnaires` | `questionnaire.read` |
| Créer | `createQuestionnaire` | `questionnaire.write` |
| Modifier | `updateQuestionnaire` | `questionnaire.write` |
| Archiver / restaurer | `archiveQuestionnaire` / `unarchiveQuestionnaire` | `questionnaire.write` |
| Modèles de questionnaire | page `/surveys` + `createSurvey` / `updateSurvey` / `deleteSurvey` | `questionnaire.write` |
| Associer formation / déclencheur | via `createSurvey` | `questionnaire.write` |

Les 8 types de questions (`QuestionType`) sont gérés via `options` (JSON) et
`required`.

### 8.2 Envoi & suivi

| Action | Server Action | Permission |
|---|---|---|
| Envoyer à un étudiant | `sendQuestionnaire` | `questionnaire.write` |
| Marquer vu | `markResponseViewed` | `questionnaire.write` |
| Répondre | `submitQuestionnaireResponse` | `questionnaire.write` |
| Statuts | page `/questionnaires/[id]` | `questionnaire.read` |

### 8.3 Réponse publique (lien sécurisé)

| Action | Server Action | Auth |
|---|---|---|
| Répondre | Page `/repondre/[token]` (action `submitQuestionnaireResponse`) | **token sécurisé**, pas de session |

Ce token (`secureToken`) permet à l'étudiant de répondre sans compte. Le POST
valide que le statut est `SENT`/`VIEWED` (pas `COMPLETED` ni `EXPIRED`).

### 8.4 Analyse

| Action | Server Action | Permission |
|---|---|---|
| Statistiques | page `/questionnaires/[id]` (taux de réponse, satisfaction, par question / formation / session) | `questionnaire.read` |

---

## 9. Module Documents & Signatures

| Action | Server Action | Permission |
|---|---|---|
| Lister modèles | page `/documents/templates` | `document.read` |
| Créer / modifier modèle | `createTemplate` / `updateTemplate` | `document.write` |
| Archiver / restaurer | `archiveTemplate` / `unarchiveTemplate` | `document.write` |
| Générer un document | `generateDocument` | `document.write` |
| Télécharger | `GET /api/documents/[id]/download` | `document.read` |
| Envoyer à signer (Documenso) | `requestSignature` | `document.write` |
| Importer une facture (PDF) | `importInvoiceDocument` | `document.write` |

`generateDocument` :

```json
{
  "templateId": "uuid",
  "entity": { "type": "enrollment", "id": "uuid" }
}
```

Les variables (`{{nom}}`, `{{formation}}`…) sont **résolues côté serveur** à
partir des entités liées.

---

## 10. Module Communications (Mattermost)

| Action | Server Action | Permission |
|---|---|---|
| Lister références | page `/communications` | `communication.read` |
| Créer une référence | `createReference` | `communication.write` |
| Modifier | `updateReference` | `communication.write` |
| Supprimer | `deleteReference` | `communication.write` |

Le module stocke **uniquement des références (nom + URL)** ; il n'y a pas de
duplication du contenu Mattermost. **Aucune API Mattermost** en V1.

---

## 11. Module Emails

| Action | Server Action | Permission |
|---|---|---|
| Lister modèles | page `/emails` | `email.read` |
| Créer / modifier modèle | `createTemplate` / `updateTemplate` | `email.write` |
| Archiver / restaurer | `archiveTemplate` / `restoreTemplate` | `email.write` |
| Envoyer | `sendTemplateEmail` | `email.write` |
| Historique + statuts | page `/emails/[id]` (onglet) | `email.read` |

```json
{
  "templateId": "uuid",
  "toEmail": "a@b.fr",
  "studentId": "uuid?",
  "enrollmentId": "uuid?",
  "variables": { "nom": "Dupont" }
}
```

L'envoi manuel (`sendTemplateEmail`) appelle **Resend de façon synchrone** ; le
statut est enregistré dans `EmailLog` (`SENT`/`FAILED`). Les relances
planifiées (questionnaires, paiements) passent par le **worker** (table `Task`).
Les webhooks Resend (`email.delivered`, `email.bounced`, `email.opened`…)
mettent à jour le statut `EmailLog` (idempotence via `externalId`).

---

## 12. Module Automatisations & Intégrations

### 12.1 Webhooks entrants

| Route | Source | Signature | Action |
|---|---|---|---|
| `POST /api/webhooks/thrivecart` | ThriveCart | HMAC / jeton partagé | `order_created`, `order_refund_*`… |
| `POST /api/webhooks/resend` | Resend | signature Resend | `email.sent/delivered/bounced/...` |
| `POST /api/webhooks/documenso` | Documenso | clé / signature | `document.signed`, `document.completed`… |

Chaque webhook :
1. **Vérifie la signature** (échoue → `400`).
2. **Idempotence** : insère/ignore selon `ExternalEvent.externalEventId` unique.
3. **Enfile** le traitement via `Task` avec retry + rejeu manuel.

### 12.2 Automatisations internes (worker)

Les automatisations sont gérées par le **worker interne** (table `Task`),
sans n8n : relances questionnaires, relances paiement, rappels de sessions,
emails transactionnels, notifications. Retries avec backoff, rejeu manuel.

En cas de besoin d'un webhook sortant (événement métier vers un service
externe), la table `WebhookDelivery` permet de journaliser et retenter la
livraison — l'action métier est toujours persistée avant l'envoi.

### 12.3 Intégrations

| Action | Server Action | Permission |
|---|---|---|
| Lister | page `/automations` | `admin` |
| Créer / modifier | `createIntegration` / `updateIntegration` | `automation.write` |
| Activer / désactiver | `toggleIntegration` | `automation.write` |
| Supprimer | `deleteIntegration` | `automation.write` |
| Sync ThriveCart manuelle | `syncThriveCart` | `automation.write` |
| Rapprocher une commande | `linkOrderStudent` | `billing.write` |
| Créer la fiche élève d'une commande | `createStudentForOrder` | `student.write` + `billing.write` |
| Importer une facture (PDF) | `importInvoiceDocument` | `document.write` |
| Tâches | `simulateTask` / `retryTask` / `deleteTask` | `admin` |
| Webhook sortant | `simulateWebhookDelivery` / `retryWebhookDelivery` / `deleteWebhookDelivery` | `admin` |
| Journal | page `/automations/deliveries` | `admin` |

Le webhook ThriveCart accepte le format **form-encoded** (secret partagé
`thrivecart_secret`, traité) et les **événements JSON granulaires** (vérifiés
via le même `thrivecart_secret`, traités : commandes, refunds, statuts ; un
payload incomplet déclenche un rafraîchissement via l'API REST —
`Task` `thrivecart.order.refresh`). Les ordres/remboursements sont appliqués par
le worker (`Task` `thrivecart.order.sync`), de façon idempotente via
`ExternalEvent.externalEventId` unique.

---

## 13. Admin / transverse

| Action | Server Action | Permission |
|---|---|---|
| Gérer utilisateurs | `createUser` / `updateUser` / `toggleUserActive` | `admin` |
| Gérer rôles/permissions | `updateRolePermissions` | `admin` |
| Audit | page `/admin/audit` | `admin` |
| Tâches | `simulateTask` / `retryTask` / `deleteTask` | `admin` |
| Notifications | `markNotificationRead` / `markAllNotificationsRead` | `self` |
| Amélioration continue | `createAction` / `updateAction` / `deleteAction` | `quality.read/write` |
| Tableau de bord global | page `/` | — |

---

## 14. Cartographie modules ↔ modèles ↔ permissions

| Module | Modèles Prisma | Permissions |
|---|---|---|
| CRM | Student, Company | `student.*`, `company.*` |
| Formations | Training, TrainingVersion | `training.*` |
| Sessions & waitlist | TrainingSession, SessionDate, WaitlistEntry | `session.*` |
| Inscriptions | Enrollment | `enrollment.*` |
| Financements | FundingOrganization, FundingApplication | `funding.*` |
| Commandes & paiements | Order, Payment, Refund, ExternalIntegration, ExternalEvent | `billing.*`, `automation.write` |
| Questionnaires | Questionnaire, QuestionnaireVersion, Question, TrainingSurvey, QuestionnaireResponse, QuestionnaireAnswer | `questionnaire.*` |
| Documents | DocumentTemplate, Document, Signature | `document.*` |
| Communications | CommunicationReference + associations | `communication.*` |
| Emails | EmailTemplate, EmailLog | `email.*` |
| Automatisations | ExternalIntegration, ExternalEvent, WebhookDelivery, Task | `automation.*`, `admin` |
| Qualité | ImprovementAction | `quality.*` |
| Admin | User, RolePermission, AuditLog, Task, Notification | `admin` |

---

## 15. Priorité d'implémentation (alignée ROADMAP)

- **Phase 1** : §2 authentification, §13 (AuditLog, Task, Notification).
- **Phase 2** : §3 CRM, §4 Formations, §5 Inscriptions.
- **Phase 3** : §6 Financements.
- **Phase 4** : §9 Documents, §10 Communications, §11 Emails.
- **Phase 5** : §8 Questionnaires, §13 Amélioration continue.
- **Phase 6** : §7 Commandes & paiements (ThriveCart), §12 Intégrations.

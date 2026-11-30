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

| Méthode | Route / Action | Description |
|---|---|---|
| POST | `/api/auth/login` | Connexion locale (email + mot de passe) |
| POST | `/api/auth/logout` | Déconnexion (révocation session) |
| POST | `/api/auth/forgot-password` | Envoi email de réinitialisation (Resend) |
| POST | `/api/auth/reset-password` | Réinitialisation avec token |
| GET | `/api/auth/session` | Session courante (`{ user, permissions }`) |
| GET | `/api/auth/oidc/callback` | Callback Authentik |

Session : cookie HttpOnly, Secure, SameSite=Lax. Réponse `/api/auth/session` :

```json
{
  "user": { "id": "uuid", "email": "a@b.fr", "name": "...", "role": "ADMIN" },
  "permissions": ["student.read", "billing.write"]
}
```

---

## 3. Module CRM — Étudiants & Entreprises

### 3.1 Étudiants

| Action | Route / Action | Permission | Corps / Params |
|---|---|---|---|
| Lister | `student.list` | `student.read` | `page, pageSize, search, companyId, isArchived, sort` |
| Détail | `student.get` | `student.read` | `id` |
| Créer | `student.create` | `student.write` | voir corps ci-dessous |
| Modifier | `student.update` | `student.write` | `id` + champs partiels |
| Archiver | `student.archive` | `student.write` | `id` (archivage logique) |
| Restaurer | `student.restore` | `student.write` | `id` |
| Fusionner | `student.merge` | `student.write` | `{ keepId, mergeId }` |
| Exporter CSV | `student.exportCsv` | `student.read` | filtres de liste |

Corps de `student.create` :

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
- **Détection de doublons** : email normalisé (minuscules) ; si un doublon est
  détecté, renvoyer `409 DUPLICATE_STUDENT` avec la liste des candidats
  (`suggestedMatches`), l'utilisateur choisit (fusion ou nouvel enregistrement).
- **Jamais** créer une nouvelle fiche pour une inscription existante.

### 3.2 Entreprises

| Action | Route / Action | Permission |
|---|---|---|
| Lister / Chercher | `company.list` | `student.read` |
| Créer | `company.create` | `student.write` |
| Modifier | `company.update` | `student.write` |

---

## 4. Module Formations

### 4.1 Formations

| Action | Route / Action | Permission |
|---|---|---|
| Lister | `training.list` | `training.read` |
| Détail | `training.get` | `training.read` |
| Créer | `training.create` | `training.write` |
| Modifier | `training.update` | `training.write` |
| Archiver / Activer | `training.archive` / `training.activate` | `training.write` |
| Dupliquer | `training.duplicate` | `training.write` |

### 4.2 Versions

| Action | Route / Action | Permission |
|---|---|---|
| Lister | `trainingVersion.list` | `training.read` |
| Créer (devient version courante) | `trainingVersion.create` | `training.write` |
| Définir courante | `trainingVersion.setCurrent` | `training.write` |

Contrainte : une seule version `isCurrent=true` par formation ; les anciennes
versions restent lisibles pour l'interprétation historique.

### 4.3 Sessions & dates

| Action | Route / Action | Permission |
|---|---|---|
| Lister | `trainingSession.list` | `training.read` |
| Détail | `trainingSession.get` | `training.read` |
| Créer | `trainingSession.create` | `training.write` |
| Modifier / statut | `trainingSession.update` | `training.write` |
| Ajouter une date | `sessionDate.add` | `training.write` |
| Modifier capacité | `trainingSession.setCapacity` | `training.write` |
| Export participants | `trainingSession.exportParticipants` | `training.read` |

### 4.4 Liste d'attente

| Action | Route / Action | Permission |
|---|---|---|
| Inscrire en attente | `waitlist.add` | `training.write` |
| Proposer une place | `waitlist.offer` | `training.write` |
| Accepter / refuser | `waitlist.respond` | `training.write` |

---

## 5. Module Inscriptions

| Action | Route / Action | Permission |
|---|---|---|
| Lister | `enrollment.list` | `enrollment.read` |
| Détail | `enrollment.get` | `enrollment.read` |
| Créer | `enrollment.create` | `enrollment.write` |
| Mettre à jour statuts | `enrollment.updateStatus` | `enrollment.write` |
| Annuler | `enrollment.cancel` | `enrollment.write` |

Corps de `enrollment.create` :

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

| Action | Route / Action | Permission |
|---|---|---|
| Lister | `fundingApplication.list` | `funding.read` |
| Détail | `fundingApplication.get` | `funding.read` |
| Créer un dossier | `fundingApplication.create` | `funding.write` |
| Modifier | `fundingApplication.update` | `funding.write` |
| Changer statut | `fundingApplication.setStatus` | `funding.write` |
| Ajouter commentaire | `fundingApplication.addComment` | `funding.write` |
| Organisations | `fundingOrganization.list` / `.create` | `funding.read` / `funding.write` |

Transitions de statut `FundingStatus` (les transitions illégales → `422`) :
```
TO_CREATE → IN_PREPARATION → SENT → PENDING → ACCEPTED | REJECTED
```
(`CANCELLED` possible depuis tout état sauf terminal).

---

## 7. Module Commandes & Paiements

Les commandes proviennent de **ThriveCart** (webhook + synchronisation
manuelle REST) : l'application ne crée ni n'édite de facture. Le module permet
de consulter les commandes, de les **rapprocher** d'un étudiant, d'importer la
facture PDF reçue comme Document, et d'enregistrer des **paiements manuels**
sur une inscription (Enrollment).

### 7.1 Commandes (Orders)

| Action | Route / Action | Permission |
|---|---|---|
| Lister | page `/billing/orders` | `billing.read` |
| Détail | page `/billing/orders/[id]` | `billing.read` |
| Sync ThriveCart manuelle | `syncThriveCart` | `automation.write` |
| Rapprocher une commande | `linkOrderStudent` | `billing.write` |
| Rechercher un étudiant | `searchStudents` | `billing.read` |

La liste expose des KPIs (encaissé, remboursé, en attente, nombre de
commandes) et un badge de rapprochement (email ThriveCart affiché pour les
commandes non rattachées).

### 7.2 Paiements & remboursements

Les paiements ThriveCart sont créés par le webhook / la sync (`Order.payments`),
les remboursements par `Refund`. Un **paiement manuel** peut être enregistré sur
une inscription :

| Action | Route / Action | Permission |
|---|---|---|
| Enregistrer un paiement manuel | `recordEnrollmentPayment` | `billing.write` |

Le montant attendu est stocké sur `Enrollment.totalCents` (réglable dans le
formulaire d'inscription). À chaque paiement manuel, le statut financier
(`UNPAID` / `PARTIALLY_PAID` / `PAID`) est **recalculé** selon la somme des
paiements comparée à `totalCents`.

### 7.3 Import de facture comme Document

| Action | Route / Action | Permission |
|---|---|---|
| Importer la facture (PDF) | `importInvoiceDocument` | `document.write` |
| Télécharger | `GET /api/documents/[id]/download` | `document.read` |

Le PDF est écrit dans `STORAGE_DIR` et un `Document` est créé avec `orderId` ;
l'action renvoie vers la page de la commande.

---

## 8. Module Questionnaires

### 8.1 Créateur

| Action | Route / Action | Permission |
|---|---|---|
| Lister | `questionnaire.list` | `survey.read` |
| Créer | `questionnaire.create` | `survey.write` |
| Créer une version | `questionnaireVersion.create` | `survey.write` |
| Ajouter une question | `question.add` | `survey.write` |
| Réordonner | `question.reorder` | `survey.write` |
| Archiver | `questionnaire.archive` | `survey.write` |
| Associer formation | `trainingSurvey.create` | `survey.write` |

Les 8 types de questions (`QuestionType`) sont gérés via `options` (JSON) et
`required`.

### 8.2 Envoi & suivi

| Action | Route / Action | Permission |
|---|---|---|
| Envoyer à un étudiant | `questionnaireResponse.send` | `survey.write` |
| Relancer | `questionnaireResponse.remind` | `survey.write` |
| Statuts | `questionnaireResponse.list` | `survey.read` |

### 8.3 Réponse publique (lien sécurisé)

| Action | Route / Action | Auth |
|---|---|---|
| Répondre | `GET/POST /api/public/survey/[token]` | **token sécurisé**, pas de session |

Ce token (`secureToken`) permet à l'étudiant de répondre sans compte. Le POST
valide que le statut est `SENT`/`VIEWED` (pas `COMPLETED` ni `EXPIRED`).

### 8.4 Analyse

| Action | Route / Action | Permission |
|---|---|---|
| Statistiques | `questionnaire.analysis` | `survey.read` |
| Exports CSV / PDF | `questionnaire.export` | `survey.read` |

Réponse : taux de réponse, moyenne satisfaction, résultats par question /
formation / session, évolution.

---

## 9. Module Documents & Signatures

| Action | Route / Action | Permission |
|---|---|---|
| Lister modèles | `documentTemplate.list` | `document.read` |
| Créer / modifier modèle | `documentTemplate.create/update` | `document.write` |
| Générer un document | `document.generate` | `document.write` |
| Télécharger | `document.download` | `document.read` |
| Envoyer à signer (Documenso) | `document.sendForSignature` | `document.write` |
| Suivre statut signature | `document.getSignatureStatus` | `document.read` |
| Archiver / versionner | `document.archive` / `document.version` | `document.write` |

`document.generate` :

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

| Action | Route / Action | Permission |
|---|---|---|
| Lister références | `communicationReference.list` | `comm.read` |
| Créer une référence | `communicationReference.create` | `comm.write` |
| Associer à étudiant/formation/session/inscription | `communication.associate` | `comm.write` |
| Dissocier | `communication.disassociate` | `comm.write` |

Le module stocke **uniquement des références (nom + URL)** ; il n'y a pas de
duplication du contenu Mattermost. **Aucune API Mattermost** en V1.

---

## 11. Module Emails

| Action | Route / Action | Permission |
|---|---|---|
| Lister modèles | `emailTemplate.list` | `email.read` |
| Créer / modifier modèle | `emailTemplate.create/update` | `email.write` |
| Envoyer | `email.send` | `email.write` |
| Historique + statuts | `emailLog.list` | `email.read` |

```json
{
  "templateId": "uuid",
  "toEmail": "a@b.fr",
  "studentId": "uuid?",
  "enrollmentId": "uuid?",
  "variables": { "nom": "Dupont" }
}
```

L'envoi passe par une **tâche asynchrone** (`Task`) puis Resend. Les webhooks
Resend (`email.delivered`, `email.bounced`, `email.opened`…) mettent à jour le
statut `EmailLog` (idempotence via `externalId`).

---

## 12. Module Automatisations & Intégrations

### 12.1 Webhooks entrants

| Route | Source | Signature | Action |
|---|---|---|---|
| `POST /api/webhooks/thrivecart` | ThriveCart | HMAC / jeton partagé | `order_created`, `order_refund_*`… |
| `POST /api/webhooks/resend` | Resend | signature Resend | `email.sent/delivered/bounced/...` |
| `POST /api/webhooks/documenso` | Documenso | clé / signature | `document.signed`, `document.completed`… |

Chaque webhook :
1. **Vérifie la signature** (échoue → `401`).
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

| Action | Route / Action | Permission |
|---|---|---|
| Lister | `externalIntegration.list` | `admin` |
| Activer / désactiver | `externalIntegration.setEnabled` | `admin` |
| Sync ThriveCart manuelle | `syncThriveCart` | `automation.write` |
| Rapprocher une commande | `linkOrderStudent` | `billing.write` |
| Importer une facture (PDF) | `importInvoiceDocument` | `document.write` |
| Rejouer événement | `externalEvent.retry` | `admin` |
| Journal | `externalEvent.list` | `admin` |

Le webhook ThriveCart accepte le format **form-encoded** (secret partagé
`thrivecart_secret`, traité) et les **événements JSON granulaires** (journalisés
`SKIPPED`, jamais traités). Les ordres/remboursements sont appliqués par le
worker (`Task` `thrivecart.order.sync`), de façon idempotente via
`ExternalEvent.externalEventId` unique.

---

## 13. Admin / transverse

| Action | Route / Action | Permission |
|---|---|---|
| Gérer utilisateurs | `user.list/create/update` | `admin` |
| Gérer rôles/permissions | `rolePermission.*` | `admin` |
| Audit | `auditLog.list` | `admin` |
| Tâches | `task.list/retry` | `admin` |
| Notifications | `notification.list/markRead` | `self` |
| Amélioration continue | `improvementAction.*` | `quality.read/write` |
| Tableau de bord global | `dashboard.get` | — |

---

## 14. Cartographie modules ↔ modèles ↔ permissions

| Module | Modèles Prisma | Permissions |
|---|---|---|
| CRM | Student, Company | `student.*` |
| Formations | Training, TrainingVersion, TrainingSession, SessionDate, WaitlistEntry | `training.*` |
| Inscriptions | Enrollment | `enrollment.*` |
| Financements | FundingOrganization, FundingApplication | `funding.*` |
| Commandes & paiements | Order, Payment, Refund, ExternalIntegration, ExternalEvent | `billing.*`, `automation.write` |
| Questionnaires | Questionnaire, QuestionnaireVersion, Question, TrainingSurvey, QuestionnaireResponse, QuestionnaireAnswer | `survey.*` |
| Documents | DocumentTemplate, Document, Signature | `document.*` |
| Communications | CommunicationReference + associations | `comm.*` |
| Emails | EmailTemplate, EmailLog | `email.*` |
| Automatisations | ExternalIntegration, ExternalEvent, WebhookDelivery | `admin` |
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

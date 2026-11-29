# DATABASE.md — Modèle relationnel complet et schéma Prisma proposé

> Livrable 2 de la Phase 0 du cahier des charges.
> Projet : ERP de gestion d'un organisme de formation en éco-conception.

---

## 1. Conventions générales

- **Identifiants internes** : UUID v4, indépendants des identifiants externes
  (ThriveCart, Documenso, Resend…). Les identifiants externes sont stockés dans
  des colonnes dédiées (`externalId`) avec contraintes d'unicité *lorsque
  pertinent* (idempotence des webhooks).
- **Montants financiers** : stockés en **centimes** (`Int` ou `BigInt`) —
  jamais en flottants. Les montants ThriveCart étant déjà en centimes, aucun
  arrondi nécessaire.
- **Dates** : `DateTime` UTC en base, conversion vers le fuseau de l'organisme
  à l'affichage.
- **Statuts** : énumérations `Enum` Prisma pour les valeurs fermées ; la
  **distinction** est stricte entre statut administratif, statut pédagogique et
  statut financier (cf. §8 du cahier des charges).
- **Historique** : tables d'audit / modèles versionnés pour la traçabilité
  Qualiopi et le suivi des modifications.
- **Suppression** : archivage logique (`archivedAt`, `deletedAt`) plutôt que
  suppression physique pour les données métier.
- **Index** : index sur toutes les clés étrangères et les colonnes de
  recherche fréquente (email, nom, référence, dates).

---

## 2. Diagramme relationnel (vue d'ensemble)

```
User ──< AuthIdentity >── Authentik/local
Role ──< Permission
       |
Student ─< Enrollment >── Training ─< TrainingVersion ─< TrainingSession ─< SessionDate
  │            │            │              │
  │            ├─< FundingApplication >── FundingOrganization
  │            │
  │            ├─< Invoice ─< InvoiceLine
  │            │      └─< Payment
  │            └─< Order (ThriveCart) ─< Refund
  │
  ├─< QuestionnaireResponse ─< QuestionnaireAnswer ─< Question ─< QuestionnaireVersion ─< Questionnaire
  ├─< Document ─< DocumentTemplate
  │      └─< Signature (Documenso)
  ├─< CommunicationStudent ─< CommunicationReference ─< CommunicationTraining/Session/Enrollment
  ├─< EmailLog ─< EmailTemplate
  └─< AuditLog / Notification / Task / ImprovementAction
```

---

## 3. Schéma Prisma (proposition complète)

```prisma
// ============================================================
// GESTION DES UTILISATEURS
// ============================================================

model User {
  id             String   @id @default(uuid())
  email          String   @unique
  name           String?
  role           Role     @default(ADMIN)
  isActive       Boolean  @default(true)
  lastLoginAt    DateTime?
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  identities     AuthIdentity[]
  auditLogs      AuditLog[]
  tasks          Task[]
  notifications  Notification[]
}

enum Role {
  ADMIN
  TRAINER
  ASSISTANT
  STUDENT // réservé espace étudiant futur
}

model AuthIdentity {
  id           String   @id @default(uuid())
  userId       String
  provider     String // "authentik" | "local"
  providerId   String? // id externe Authentik (sub)
  email        String
  passwordHash String? // Argon2id, uniquement pour "local"
  isVerified   Boolean  @default(false)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([provider, providerId])
  @@unique([userId, provider])
}

// Rôles et permissions (RBAC)
model RolePermission {
  id           String @id @default(uuid())
  role         Role
  permission   String // ex: "student.read", "billing.write"
  @@unique([role, permission])
}

// ============================================================
// CRM — ÉTUDIANTS ET ENTREPRISES
// ============================================================

model Student {
  id                String    @id @default(uuid())
  firstName         String
  lastName          String
  email             String?
  phone             String?
  address           String?
  postalCode        String?
  city              String?
  birthDate         DateTime?
  companyId         String?
  jobTitle          String?
  internalNotes     String?
  // État
  isArchived        Boolean   @default(false)
  archivedAt        DateTime?
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt

  company           Company?            @relation(fields: [companyId], references: [id])
  enrollments       Enrollment[]
  orders            Order[]
  questionnaireResponses QuestionnaireResponse[]
  documents         Document[]
  communicationLinks CommunicationStudent[]
  emailLogs         EmailLog[]
  auditLogs         AuditLog[]

  @@index([lastName, firstName])
  @@index([email])
  // Détection de doublons : normaliser email (minuscules) avant insertion
  @@index([companyId])
}

model Company {
  id           String   @id @default(uuid())
  name         String
  siret        String?
  address      String?
  postalCode   String?
  city         String?
  contactEmail String?
  contactPhone String?
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  students Student[]

  @@unique([siret]) // nullable unique — Prisma ne le permet pas nativement ; gérer en app
}

// ============================================================
// FORMATIONS
// ============================================================

model Training {
  id                String   @id @default(uuid())
  name              String
  reference         String   @unique
  description       String?
  publicTarget      String?
  prerequisites     String?
  durationHours     Int
  priceCents        Int
  pedagogicalMethods String?
  skillsTargeted    String?
  evaluationMethods String?
  thrivecartProductId String? // lien vers produit ThriveCart
  isActive          Boolean  @default(true)
  isArchived        Boolean  @default(false)
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  versions          TrainingVersion[]
  enrollments       Enrollment[]
  surveys           TrainingSurvey[] // questionnaire <-> formation
  communicationLinks CommunicationTraining[]
  documents         Document[]

  @@index([name])
}

model TrainingVersion {
  id               String   @id @default(uuid())
  trainingId       String
  versionNumber    Int
  objectives       String?
  program          String?  // programme détaillé (markdown)
  durationHours    Int
  priceCents       Int
  acceptedFunding  String?  // modes de financement acceptés
  isCurrent        Boolean  @default(false)
  createdAt        DateTime @default(now())

  training Training @relation(fields: [trainingId], references: [id], onDelete: Cascade)

  @@unique([trainingId, versionNumber])
}

model TrainingSession {
  id             String   @id @default(uuid())
  trainingId     String
  name           String?
  startDate      DateTime
  endDate        DateTime
  capacity       Int
  status         SessionStatus @default(PREPARATION)
  notes          String?
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  training Training        @relation(fields: [trainingId], references: [id])
  dates    SessionDate[]
  enrollments Enrollment[]
  waitlist WaitlistEntry[]
  documents Document[]
  communicationLinks CommunicationSession[]

  @@index([trainingId, startDate])
  @@index([status])
}

enum SessionStatus {
  PREPARATION
  OPEN
  FULL
  IN_PROGRESS
  COMPLETED
  CANCELLED
}

model SessionDate {
  id            String   @id @default(uuid())
  sessionId     String
  startAt       DateTime
  endAt         DateTime
  location      String?
  createdAt     DateTime @default(now())

  session TrainingSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)

  @@index([sessionId])
}

model WaitlistEntry {
  id        String   @id @default(uuid())
  sessionId String
  studentId String
  position  Int
  status    WaitlistStatus @default(WAITING)
  createdAt DateTime @default(now())

  session TrainingSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  student Student         @relation(fields: [studentId], references: [id])

  @@unique([sessionId, studentId])
}

enum WaitlistStatus {
  WAITING
  OFFERED
  ACCEPTED
  DECLINED
  CANCELLED
}

// ============================================================
// INSCRIPTIONS
// ============================================================

model Enrollment {
  id            String   @id @default(uuid())
  studentId     String
  trainingId    String
  sessionId     String?

  // Statuts administratifs (distincts du pédagogique/financier)
  adminStatus   EnrollmentAdminStatus @default(RECEIVED)
  pedagogicalStatus EnrollmentPedStatus @default(NOT_STARTED)
  financialStatus EnrollmentFinStatus @default(UNPAID)

  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  student       Student          @relation(fields: [studentId], references: [id])
  training      Training         @relation(fields: [trainingId], references: [id])
  session       TrainingSession? @relation(fields: [sessionId], references: [id])

  fundingApplications FundingApplication[]
  invoices            Invoice[]
  documents           Document[]
  emailLogs           EmailLog[]
  communicationLinks  CommunicationEnrollment[]

  @@index([studentId])
  @@index([trainingId, sessionId])
  @@unique([studentId, trainingId, sessionId]) // une inscription unique par combo
}

enum EnrollmentAdminStatus {
  RECEIVED
  INCOMPLETE
  AWAITING_FUNDING
  VALIDATED
  IN_PROGRESS
  COMPLETED
  CANCELLED
}

enum EnrollmentPedStatus {
  NOT_STARTED
  IN_PROGRESS
  COMPLETED
  ABANDONED
}

enum EnrollmentFinStatus {
  UNPAID
  PARTIALLY_PAID
  PAID
  LATE
  REFUNDED
  CANCELLED
}

// ============================================================
// FINANCEMENTS
// ============================================================

model FundingOrganization {
  id         String   @id @default(uuid())
  name       String
  type       FundingType
  reference  String?
  createdAt  DateTime @default(now())

  fundingApplications FundingApplication[]

  @@index([type])
}

enum FundingType {
  CPF
  OPCO
  COMPANY
  PRIVATE
}

model FundingApplication {
  id                String   @id @default(uuid())
  enrollmentId      String
  organizationId    String?
  type              FundingType
  // Dossier OPCO
  dossierReference  String?
  amountRequestedCents Int?
  amountAcceptedCents  Int?
  requestDate       DateTime?
  acceptanceDate    DateTime?
  invoiceDate       DateTime?
  invoiceNumber     String?
  amountReceivedCents Int?
  receivedDate      DateTime?
  status            FundingStatus @default(TO_CREATE)
  comments          String?
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  enrollment   Enrollment          @relation(fields: [enrollmentId], references: [id])
  organization FundingOrganization? @relation(fields: [organizationId], references: [id])
  documents    Document[]

  @@index([enrollmentId])
  @@index([status])
  @@index([organizationId])
}

enum FundingStatus {
  TO_CREATE
  IN_PREPARATION
  SENT
  PENDING
  ACCEPTED
  REJECTED
  CANCELLED
}

// ============================================================
// FACTURATION ET PAIEMENTS
// ============================================================

model Invoice {
  id            String   @id @default(uuid())
  number        String   @unique
  enrollmentId  String?
  studentId     String?
  issueDate     DateTime
  dueDate       DateTime
  status        InvoiceStatus @default(UNPAID)
  totalCents    Int
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  enrollment Enrollment? @relation(fields: [enrollmentId], references: [id])
  student    Student?    @relation(fields: [studentId], references: [id])
  lines      InvoiceLine[]
  payments   Payment[]
  orders     Order[]
  documents  Document[]

  @@index([studentId])
  @@index([enrollmentId])
  @@index([status])
}

enum InvoiceStatus {
  UNPAID
  PARTIALLY_PAID
  PAID
  LATE
  REFUNDED
  CANCELLED
}

model InvoiceLine {
  id          String  @id @default(uuid())
  invoiceId   String
  description String
  quantity    Int     @default(1)
  unitPriceCents Int
  totalCents  Int

  invoice Invoice @relation(fields: [invoiceId], references: [id], onDelete: Cascade)
}

model Payment {
  id             String      @id @default(uuid())
  invoiceId      String?
  enrollmentId   String?
  amountCents    Int
  paymentDate    DateTime
  method         PaymentMethod
  reference      String?
  comment        String?
  createdAt      DateTime    @default(now())

  invoice    Invoice?    @relation(fields: [invoiceId], references: [id])
  // Un paiement peut être rattaché à une facture ou enregistré directement (OPCO)

  @@index([invoiceId])
  @@index([enrollmentId])
}

enum PaymentMethod {
  BANK_TRANSFER
  CARD
  THRIVECART
  CPF
  CHECK
  OTHER
}

// ============================================================
// COMMANDES THRIVECART (synchronisation)
// ============================================================

model Order {
  id             String    @id @default(uuid())
  externalId     String    @unique // order_id ThriveCart
  studentId      String?
  invoiceId      String?
  productExternalId String?
  productName    String?
  amountCents    Int
  currency       String    @default("EUR")
  status         OrderStatus
  processor      String?
  reference      String?   // référence article ThriveCart
  orderedAt      DateTime?
  rawPayload     Json?     // payload complet du webhook/API (traçabilité)
  createdAt      DateTime  @default(now())

  student Student?  @relation(fields: [studentId], references: [id])
  invoice Invoice?  @relation(fields: [invoiceId], references: [id])
  refunds  Refund[]

  @@index([studentId])
  @@index([productExternalId])
  @@index([status])
}

enum OrderStatus {
  PAID
  PARTIALLY_REFUNDED
  REFUNDED
  PENDING
  FAILED
  CANCELLED
}

model Refund {
  id          String   @id @default(uuid())
  orderId     String
  amountCents Int
  refundedAt  DateTime
  externalId  String?  @unique
  reason      String?
  createdAt   DateTime @default(now())

  order Order @relation(fields: [orderId], references: [id], onDelete: Cascade)
}

// ============================================================
// QUESTIONNAIRES ET ÉVALUATIONS
// ============================================================

model Questionnaire {
  id          String  @id @default(uuid())
  name        String
  description String?
  isArchived  Boolean @default(false)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  versions QuestionnaireVersion[]
  trainings TrainingSurvey[]
}

model QuestionnaireVersion {
  id              String  @id @default(uuid())
  questionnaireId String
  versionNumber   Int
  isCurrent       Boolean @default(false)
  createdAt       DateTime @default(now())

  questionnaire Questionnaire @relation(fields: [questionnaireId], references: [id], onDelete: Cascade)
  questions      Question[]
  responses      QuestionnaireResponse[]

  @@unique([questionnaireId, versionNumber])
}

model Question {
  id              String   @id @default(uuid())
  versionId       String
  type            QuestionType
  label           String
  required        Boolean  @default(false)
  order           Int
  options         Json?    // pour choix unique/multiple : ["A","B",...]
  createdAt       DateTime @default(now())

  version  QuestionnaireVersion @relation(fields: [versionId], references: [id], onDelete: Cascade)
  answers  QuestionnaireAnswer[]
}

enum QuestionType {
  FREE_TEXT
  SHORT_ANSWER
  SINGLE_CHOICE
  MULTIPLE_CHOICE
  YES_NO
  RATING
  SATISFACTION_SCALE
  NUMERIC_SCALE
}

// Association formation <-> questionnaire
model TrainingSurvey {
  id               String @id @default(uuid())
  trainingId       String
  questionnaireId  String
  trigger          SurveyTrigger

  training       Training       @relation(fields: [trainingId], references: [id], onDelete: Cascade)
  questionnaire  Questionnaire  @relation(fields: [questionnaireId], references: [id], onDelete: Cascade)

  @@unique([trainingId, questionnaireId, trigger])
}

enum SurveyTrigger {
  POSITIONING
  ACHIEVEMENT
  SATISFACTION_HOT
  SATISFACTION_COLD
  TRAINER_EVAL
  ORGANIZATION_EVAL
  NEEDS
}

model QuestionnaireResponse {
  id            String    @id @default(uuid())
  versionId     String
  studentId     String
  sentAt        DateTime?
  viewedAt      DateTime?
  completedAt   DateTime?
  status        ResponseStatus @default(TO_SEND)
  reminderCount Int       @default(0)
  secureToken   String    @unique // lien individuel sécurisé
  createdAt     DateTime  @default(now())

  version  QuestionnaireVersion @relation(fields: [versionId], references: [id])
  student  Student              @relation(fields: [studentId], references: [id])
  answers  QuestionnaireAnswer[]

  @@index([studentId])
  @@index([status])
  @@unique([versionId, studentId]) // une réponse par étudiant/version
}

enum ResponseStatus {
  TO_SEND
  SENT
  VIEWED
  COMPLETED
  EXPIRED
}

model QuestionnaireAnswer {
  id         String   @id @default(uuid())
  responseId String
  questionId String
  value      Json?    // texte, note, choix, tableau de choix
  createdAt  DateTime @default(now())

  response QuestionnaireResponse @relation(fields: [responseId], references: [id], onDelete: Cascade)
  question Question              @relation(fields: [questionId], references: [id])

  @@index([responseId])
}

// ============================================================
// DOCUMENTS ET SIGNATURES
// ============================================================

model DocumentTemplate {
  id          String   @id @default(uuid())
  name        String
  type        DocumentType
  body        String   // modèle avec variables {{nom}}, {{formation}}...
  variables   Json?    // liste des variables utilisées
  isArchived  Boolean  @default(false)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  documents Document[]
}

enum DocumentType {
  CONVENTION
  CONTRACT
  CONVOCATION
  PROGRAM
  ATTENDANCE_SHEET
  CERTIFICATE
  COMPLETION_CERTIFICATE
}

model Document {
  id              String   @id @default(uuid())
  templateId      String?
  studentId       String?
  enrollmentId    String?
  trainingId      String?
  sessionId       String?
  filePath        String   // stockage volume persistant
  fileName        String
  mimeType        String
  fileHash        String
  version         Int      @default(1)
  status          DocumentStatus @default(GENERATED)
  thrivecartExternalId String? // id Documenso/Resend externe si applicable
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  template  DocumentTemplate?  @relation(fields: [templateId], references: [id])
  student   Student?           @relation(fields: [studentId], references: [id])
  enrollment Enrollment?       @relation(fields: [enrollmentId], references: [id])
  training  Training?          @relation(fields: [trainingId], references: [id])
  session   TrainingSession?   @relation(fields: [sessionId], references: [id])
  signatures Signature[]

  @@index([studentId])
  @@index([enrollmentId])
}

enum DocumentStatus {
  GENERATED
  PENDING_SIGNATURE
  SIGNED
  ARCHIVED
  ERROR
}

model Signature {
  id             String   @id @default(uuid())
  documentId     String
  signerEmail    String
  signerName     String?
  status         SignatureStatus @default(PENDING)
  externalId     String? // id Documenso
  signedAt       DateTime?
  certificateUrl String? // preuve de signature
  createdAt      DateTime @default(now())

  document Document @relation(fields: [documentId], references: [id], onDelete: Cascade)

  @@index([documentId])
}

enum SignatureStatus {
  PENDING
  SENT
  SIGNED
  REJECTED
  EXPIRED
}

// ============================================================
// COMMUNICATIONS (références Mattermost)
// ============================================================

model CommunicationReference {
  id          String   @id @default(uuid())
  name        String
  type        CommType
  url         String
  externalId  String?  // id canal Mattermost (facultatif V1)
  description String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  students CommunicationStudent[]
  trainings CommunicationTraining[]
  sessions  CommunicationSession[]
  enrollments CommunicationEnrollment[]

  @@index([type])
}

enum CommType {
  PRIVATE_MESSAGE
  STUDENT_CHANNEL
  TRAINING_CHANNEL
  SESSION_CHANNEL
}

model CommunicationStudent {
  id                    String   @id @default(uuid())
  communicationId       String
  studentId             String
  associationUpdatedAt  DateTime @default(now())
  createdAt             DateTime @default(now())

  communication CommunicationReference @relation(fields: [communicationId], references: [id], onDelete: Cascade)
  student       Student                @relation(fields: [studentId], references: [id])

  @@unique([communicationId, studentId])
}

model CommunicationTraining {
  id              String @id @default(uuid())
  communicationId String
  trainingId      String

  communication CommunicationReference @relation(fields: [communicationId], references: [id], onDelete: Cascade)
  training       Training              @relation(fields: [trainingId], references: [id], onDelete: Cascade)

  @@unique([communicationId, trainingId])
}

model CommunicationSession {
  id              String @id @default(uuid())
  communicationId String
  sessionId       String

  communication CommunicationReference @relation(fields: [communicationId], references: [id], onDelete: Cascade)
  session        TrainingSession       @relation(fields: [sessionId], references: [id], onDelete: Cascade)

  @@unique([communicationId, sessionId])
}

model CommunicationEnrollment {
  id              String @id @default(uuid())
  communicationId String
  enrollmentId    String

  communication CommunicationReference @relation(fields: [communicationId], references: [id], onDelete: Cascade)
  enrollment     Enrollment            @relation(fields: [enrollmentId], references: [id], onDelete: Cascade)

  @@unique([communicationId, enrollmentId])
}

// ============================================================
// EMAILS
// ============================================================

model EmailTemplate {
  id         String   @id @default(uuid())
  name       String
  subject    String
  body       String   // template avec variables
  variables  Json?
  isArchived Boolean  @default(false)
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt
}

model EmailLog {
  id          String    @id @default(uuid())
  templateId  String?
  toEmail     String
  subject     String
  body        String?
  studentId   String?
  enrollmentId String?
  status      EmailStatus
  externalId  String?   // id Resend
  error       String?
  sentAt      DateTime?
  createdAt   DateTime  @default(now())

  template  EmailTemplate? @relation(fields: [templateId], references: [id])
  student   Student?       @relation(fields: [studentId], references: [id])
  enrollment Enrollment?   @relation(fields: [enrollmentId], references: [id])

  @@index([studentId])
  @@index([status])
  @@index([externalId])
}

enum EmailStatus {
  QUEUED
  SENT
  DELIVERED
  BOUNCED
  OPENED
  CLICKED
  FAILED
}

// ============================================================
// INTÉGRATIONS ET ÉVÉNEMENTS
// ============================================================

model ExternalIntegration {
  id           String   @id @default(uuid())
  provider     String   // thrivecart | resend | documenso | authentik | mattermost
  name         String
  isEnabled    Boolean  @default(true)
  config       Json?    // URL, clés chiffrées (références à des secrets externes)
  lastSyncAt   DateTime?
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  events ExternalEvent[]
}

model ExternalEvent {
  id             String   @id @default(uuid())
  integrationId  String
  externalEventId String? // id idempotence (ex: event id webhook)
  type           String   // order_created, email.bounced, document.signed...
  status         EventStatus @default(RECEIVED)
  payload        Json?
  error          String?
  attempts       Int      @default(0)
  processedAt    DateTime?
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  integration ExternalIntegration @relation(fields: [integrationId], references: [id])

  @@unique([integrationId, externalEventId])
  @@index([status])
}

enum EventStatus {
  RECEIVED
  PROCESSED
  FAILED
  SKIPPED
}

// Webhooks sortants (éventuels) / journal des livraisons
model WebhookDelivery {
  id          String   @id @default(uuid())
  eventType   String   // nouvel étudiant, inscription, paiement reçu...
  payload     Json?
  targetUrl   String
  status      DeliveryStatus @default(PENDING)
  attempts    Int      @default(0)
  lastError   String?
  createdAt   DateTime @default(now())
  deliveredAt DateTime?

  @@index([status])
}

enum DeliveryStatus {
  PENDING
  SUCCESS
  FAILED
  GIVEN_UP
}

// ============================================================
// GESTION GÉNÉRALE
// ============================================================

model AuditLog {
  id        String   @id @default(uuid())
  userId    String?
  action    String   // CREATE | UPDATE | DELETE | SIGN | PAY...
  entityType String
  entityId  String
  oldValues Json?
  newValues Json?
  ip        String?
  createdAt DateTime @default(now())

  user User? @relation(fields: [userId], references: [id])

  @@index([entityType, entityId])
  @@index([userId])
  @@index([createdAt])
}

model Notification {
  id        String   @id @default(uuid())
  userId    String
  type      String   // dossier_incomplet, facture_impayee...
  title     String
  link      String?
  isRead    Boolean  @default(false)
  createdAt DateTime @default(now())

  user User @relation(fields: [userId], references: [id])

  @@index([userId, isRead])
}

model Task {
  id          String   @id @default(uuid())
  type        String   // send_email, send_webhook, generate_document...
  payload     Json?
  status      TaskStatus @default(PENDING)
  attempts    Int      @default(0)
  nextRunAt   DateTime?
  lastError   String?
  createdById String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  createdBy User? @relation(fields: [createdById], references: [id])

  @@index([status, nextRunAt])
}

enum TaskStatus {
  PENDING
  RUNNING
  SUCCESS
  FAILED
  GIVEN_UP
}

// ============================================================
// QUALIOPI — AMÉLIORATION CONTINUE
// ============================================================

model ImprovementAction {
  id           String   @id @default(uuid())
  title        String
  description  String?
  category     ImprovementCategory
  linkedEntityType String? // training | session | student | complaint
  linkedEntityId   String?
  status       ImprovementStatus @default(OPEN)
  dueDate      DateTime?
  resolvedAt   DateTime?
  evidenceNote String?  // preuve de réalisation
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  @@index([status])
}

enum ImprovementCategory {
  DIFFICULTY
  COMPLAINT
  CORRECTIVE_ACTION
}

enum ImprovementStatus {
  OPEN
  IN_PROGRESS
  DONE
  CANCELLED
}
```

---

## 4. Règles de cohérence et contraintes applicatives

1. **Une inscription** relie un étudiant, une formation et (optionnellement) une
   session. Un même étudiant peut avoir plusieurs inscriptions (multi-formations).
2. **Ne jamais créer une nouvelle fiche étudiant** pour une inscription :
   toujours rattacher à l'étudiant existant (détection de doublons par email
   normalisé).
3. **Financement ≠ paiement** : `FundingApplication.accepted` ne signifie pas
   paiement reçu ; `Payment` est une entité distincte.
4. **Paiement ≠ facture** : une facture peut avoir plusieurs paiements ; un
   paiement peut être enregistré directement (viré OPCO) sans facture.
5. **Idempotence** : `ExternalEvent` avec `@@unique([integrationId, externalEventId])`
   garantit qu'un webhook reçu deux fois n'est traité qu'une fois.
6. **Montants en centimes** : toutes les colonnes `*Cents` sont des `Int`.
7. **Archivage logique** : `isArchived`/`archivedAt` plutôt que suppression.
8. **Traçabilité** : `AuditLog` sur toute modification sensible ; versions des
   formations et questionnaires pour interprétation historique.
9. **Règle de priorité** : une donnée modifiée manuellement par l'admin n'est
   jamais écrasée par une donnée externe sans règle explicite (champ
   `updatedManuallyAt` à ajouter si nécessaire sur les entités synchronisées).

---

## 5. Évolutions futures préparées

- **Espace étudiant** : rôles `STUDENT` + relations déjà présentes (réponses
  aux questionnaires, documents, commandes). Permissions isolées.
- **Extensibilité communications** : `CommunicationReference` est générique
  (type + url), extensible à d'autres outils que Mattermost.
- **Multi-formateurs** : `User` + rôles déjà en place.

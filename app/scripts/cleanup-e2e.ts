import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { ROLE_PERMISSIONS, Role } from '../src/lib/rbac-catalog';

const connectionString =
  process.env.DATABASE_URL ?? 'postgresql://eco:eco@localhost:5432/eco_formation';
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

// Ré-synchronise RolePermission depuis le catalogue (même logique idempotente
// que le seed) : un run e2e rbac interrompu peut laisser un rôle avec une
// permission cochée/décochée en trop, ce qui casse le run suivant.
async function syncRolePermissions() {
  for (const role of Object.values(Role)) {
    const catalog = ROLE_PERMISSIONS[role as Role] ?? [];
    for (const permission of catalog) {
      await prisma.rolePermission.upsert({
        where: { role_permission: { role: role as Role, permission } },
        update: {},
        create: { role: role as Role, permission },
      });
    }
    await prisma.rolePermission.deleteMany({
      where: { role: role as Role, permission: { notIn: catalog as string[] } },
    });
  }
}

async function collect() {
  const ids = {
    users: new Set<string>(),
    students: new Set<string>(),
    companies: new Set<string>(),
    funders: new Set<string>(),
    trainings: new Set<string>(),
    sessions: new Set<string>(),
    questionnaires: new Set<string>(),
    templates: new Set<string>(),
    emailTemplates: new Set<string>(),
    comms: new Set<string>(),
    integrations: new Set<string>(),
    improvements: new Set<string>(),
    invoices: new Set<string>(),
    documents: new Set<string>(),
  };

  const users = await prisma.user.findMany({ where: { name: { startsWith: 'User-' } }, select: { id: true } });
  users.forEach((u) => ids.users.add(u.id));

  const students = await prisma.student.findMany({
    where: {
      OR: [
        { email: { endsWith: '@example.com' } },
        { lastName: { startsWith: 'Test-' } },
      ],
    },
    select: { id: true },
  });
  students.forEach((s) => ids.students.add(s.id));

  const companies = await prisma.company.findMany({
    where: { name: { startsWith: 'Entreprise-' } },
    select: { id: true },
  });
  companies.forEach((c) => ids.companies.add(c.id));

  const linkedCompanies = await prisma.student.findMany({
    where: { companyId: { not: null }, id: { in: [...ids.students] } },
    select: { companyId: true },
  });
  linkedCompanies.forEach((c) => {
    if (c.companyId) ids.companies.add(c.companyId);
  });

  const funders = await prisma.fundingOrganization.findMany({
    where: { name: { startsWith: 'Finauto-' } },
    select: { id: true },
  });
  funders.forEach((f) => ids.funders.add(f.id));

  const trainings = await prisma.training.findMany({
    where: {
      OR: [
        { name: { startsWith: 'Éco-conception ' } },
        { name: { startsWith: 'Formation ' } },
        { name: { startsWith: 'SessForm ' } },
      ],
    },
    select: { id: true },
  });
  trainings.forEach((t) => ids.trainings.add(t.id));

  const sessions = await prisma.trainingSession.findMany({
    where: { trainingId: { in: [...ids.trainings] } },
    select: { id: true },
  });
  sessions.forEach((s) => ids.sessions.add(s.id));

  const questionnaires = await prisma.questionnaire.findMany({
    where: { name: { startsWith: 'Questionnaire ' } },
    select: { id: true },
  });
  questionnaires.forEach((q) => ids.questionnaires.add(q.id));

  const templates = await prisma.documentTemplate.findMany({
    where: { name: { startsWith: 'Convention ' } },
    select: { id: true },
  });
  templates.forEach((t) => ids.templates.add(t.id));

  const emailTemplates = await prisma.emailTemplate.findMany({
    where: { name: { startsWith: 'Convocation ' } },
    select: { id: true },
  });
  emailTemplates.forEach((t) => ids.emailTemplates.add(t.id));

  const comms = await prisma.communicationReference.findMany({
    where: { name: { startsWith: '#etudiant-' } },
    select: { id: true },
  });
  comms.forEach((c) => ids.comms.add(c.id));

  const integrations = await prisma.externalIntegration.findMany({
    where: { name: { startsWith: 'Boutique-' } },
    select: { id: true },
  });
  integrations.forEach((i) => ids.integrations.add(i.id));

  const improvements = await prisma.improvementAction.findMany({
    where: { title: { startsWith: 'Action-Quali-' } },
    select: { id: true },
  });
  improvements.forEach((i) => ids.improvements.add(i.id));

  const invoices = await prisma.invoice.findMany({
    where: { number: { startsWith: 'INV-' } },
    select: { id: true },
  });
  invoices.forEach((i) => ids.invoices.add(i.id));

  const documents = await prisma.document.findMany({
    where: { fileName: { startsWith: 'Convention-' } },
    select: { id: true },
  });
  documents.forEach((d) => ids.documents.add(d.id));

  return ids;
}

async function main() {
  const ids = await collect();
  const {
    users, students, companies, funders, trainings, sessions, questionnaires,
    templates, emailTemplates, comms, integrations, improvements, invoices, documents: docIds,
  } = ids;
  const userArr = [...users];
  const studentArr = [...students];
  const companyArr = [...companies];
  const funderArr = [...funders];
  const trainingArr = [...trainings];
  const sessionArr = [...sessions];
  const questionnaireArr = [...questionnaires];
  const templateArr = [...templates];
  const emailTemplateArr = [...emailTemplates];
  const commArr = [...comms];
  const integrationArr = [...integrations];
  const improvementArr = [...improvements];
  const invoiceArr = [...invoices];

  console.log(
    `Cibles : ${userArr.length} users, ${studentArr.length} students, ${companyArr.length} companies, ` +
    `${funderArr.length} financeurs, ` +
    `${trainingArr.length} trainings, ` +
    `${sessionArr.length} sessions, ${questionnaireArr.length} questionnaires, ${templateArr.length} templates, ` +
    `${emailTemplateArr.length} email templates, ${commArr.length} comms, ${integrationArr.length} integrations, ` +
    `${improvementArr.length} améliorations, ${invoiceArr.length} invoices`,
  );

  if (studentArr.length === 0 && trainingArr.length === 0 && userArr.length === 0 && docIds.size === 0) {
    await prisma.notification.deleteMany({});
    await sweepOrphans();
    await syncRolePermissions();
    console.log('Rien à nettoyer.');
    return;
  }

  const versionArr = (
    await prisma.questionnaireVersion.findMany({
      where: { questionnaireId: { in: questionnaireArr } },
      select: { id: true },
    })
  ).map((v) => v.id);

  const enrollments = await prisma.enrollment.findMany({
    where: {
      OR: [
        { studentId: { in: studentArr } },
        { trainingId: { in: trainingArr } },
        { sessionId: { in: sessionArr } },
      ],
    },
    select: { id: true },
  });
  const enrollmentArr = enrollments.map((e) => e.id);

  const funding = await prisma.fundingApplication.findMany({
    where: { enrollmentId: { in: enrollmentArr } },
    select: { id: true },
  });
  const fundingArr = funding.map((f) => f.id);

  const orders = await prisma.order.findMany({
    where: {
      OR: [
        { studentId: { in: studentArr } },
        { invoiceId: { in: invoiceArr } },
      ],
    },
    select: { id: true },
  });
  const orderArr = orders.map((o) => o.id);

  const documents = await prisma.document.findMany({
    where: {
      OR: [
        { studentId: { in: studentArr } },
        { enrollmentId: { in: enrollmentArr } },
        { trainingId: { in: trainingArr } },
        { sessionId: { in: sessionArr } },
        { invoiceId: { in: invoiceArr } },
        { templateId: { in: templateArr } },
        { fundingApplicationId: { in: fundingArr } },
      ],
    },
    select: { id: true },
  });
  const documentArr = [...new Set([...documents.map((d) => d.id), ...docIds])];

  const responses = await prisma.questionnaireResponse.findMany({
    where: {
      OR: [
        { studentId: { in: studentArr } },
        { versionId: { in: versionArr } },
      ],
    },
    select: { id: true },
  });
  const responseArr = responses.map((r) => r.id);

  const allEntityIds = [
    ...userArr, ...studentArr, ...companyArr, ...funderArr, ...trainingArr, ...sessionArr, ...questionnaireArr,
    ...versionArr, ...templateArr, ...emailTemplateArr, ...commArr, ...integrationArr,
    ...improvementArr, ...invoiceArr, ...enrollmentArr, ...fundingArr, ...orderArr,
    ...documentArr, ...responseArr,
  ];

  await prisma.$transaction([
    prisma.questionnaireAnswer.deleteMany({ where: { responseId: { in: responseArr } } }),
    prisma.questionnaireResponse.deleteMany({ where: { id: { in: responseArr } } }),
    prisma.question.deleteMany({ where: { versionId: { in: versionArr } } }),
    prisma.questionnaireVersion.deleteMany({ where: { id: { in: versionArr } } }),
    prisma.trainingSurvey.deleteMany({
      where: {
        OR: [
          { trainingId: { in: trainingArr } },
          { questionnaireId: { in: questionnaireArr } },
        ],
      },
    }),
    prisma.questionnaire.deleteMany({ where: { id: { in: questionnaireArr } } }),
    prisma.waitlistEntry.deleteMany({
      where: {
        OR: [
          { sessionId: { in: sessionArr } },
          { studentId: { in: studentArr } },
        ],
      },
    }),
    prisma.signature.deleteMany({ where: { documentId: { in: documentArr } } }),
    prisma.document.deleteMany({ where: { id: { in: documentArr } } }),
    prisma.sessionDate.deleteMany({ where: { sessionId: { in: sessionArr } } }),
    prisma.communicationEnrollment.deleteMany({
      where: {
        OR: [
          { enrollmentId: { in: enrollmentArr } },
          { communicationId: { in: commArr } },
        ],
      },
    }),
    prisma.communicationStudent.deleteMany({
      where: {
        OR: [
          { studentId: { in: studentArr } },
          { communicationId: { in: commArr } },
        ],
      },
    }),
    prisma.communicationTraining.deleteMany({
      where: {
        OR: [
          { trainingId: { in: trainingArr } },
          { communicationId: { in: commArr } },
        ],
      },
    }),
    prisma.communicationSession.deleteMany({
      where: {
        OR: [
          { sessionId: { in: sessionArr } },
          { communicationId: { in: commArr } },
        ],
      },
    }),
    prisma.communicationReference.deleteMany({ where: { id: { in: commArr } } }),
    prisma.refund.deleteMany({ where: { orderId: { in: orderArr } } }),
    prisma.order.deleteMany({ where: { id: { in: orderArr } } }),
    prisma.payment.deleteMany({
      where: {
        OR: [
          { invoiceId: { in: invoiceArr } },
          { enrollmentId: { in: enrollmentArr } },
        ],
      },
    }),
    prisma.invoiceLine.deleteMany({ where: { invoiceId: { in: invoiceArr } } }),
    prisma.invoice.deleteMany({ where: { id: { in: invoiceArr } } }),
    prisma.fundingApplication.deleteMany({ where: { id: { in: fundingArr } } }),
    prisma.fundingOrganization.deleteMany({ where: { id: { in: funderArr } } }),
    prisma.enrollment.deleteMany({ where: { id: { in: enrollmentArr } } }),
    prisma.trainingVersion.deleteMany({ where: { trainingId: { in: trainingArr } } }),
    prisma.trainingSession.deleteMany({ where: { id: { in: sessionArr } } }),
    prisma.training.deleteMany({ where: { id: { in: trainingArr } } }),
    prisma.emailLog.deleteMany({
      where: {
        OR: [
          { studentId: { in: studentArr } },
          { enrollmentId: { in: enrollmentArr } },
        ],
      },
    }),
    prisma.emailLog.deleteMany({ where: { emailTemplateId: { in: emailTemplateArr } } }),
    prisma.emailTemplate.deleteMany({ where: { id: { in: emailTemplateArr } } }),
    prisma.student.deleteMany({ where: { id: { in: studentArr } } }),
    prisma.company.deleteMany({ where: { id: { in: companyArr } } }),
    prisma.auditLog.deleteMany({
      where: {
        OR: [
          { userId: { in: userArr } },
          { studentId: { in: studentArr } },
          { entityId: { in: allEntityIds } },
        ],
      },
    }),
    prisma.authIdentity.deleteMany({ where: { userId: { in: userArr } } }),
    prisma.notification.deleteMany({}),
    prisma.task.deleteMany({ where: { createdById: { in: userArr } } }),
    prisma.user.deleteMany({ where: { id: { in: userArr } } }),
    prisma.improvementAction.deleteMany({ where: { id: { in: improvementArr } } }),
    prisma.documentTemplate.deleteMany({ where: { id: { in: templateArr } } }),
    prisma.externalEvent.deleteMany({ where: { integrationId: { in: integrationArr } } }),
    prisma.externalIntegration.deleteMany({ where: { id: { in: integrationArr } } }),
    prisma.webhookDelivery.deleteMany({}),
  ]);

  // Orphelins d'audit : toute entrée dont l'entityId (UUID) ne référence plus
  // aucune ligne existante. Balaye les tables citées par le journal.
  await sweepOrphans();

  // Restaure l'état RBAC du seed (un run rbac interrompu peut laisser des
  // permissions modifiées qui casseraient le prochain run).
  await syncRolePermissions();

  console.log('✓ Nettoyage terminé.');
}

async function sweepOrphans() {
  interface IdDelegate {
    findMany(args: { select: { id: true } }): Promise<Array<{ id: string }>>;
  }
  type IdClient = { [K in string]: IdDelegate };
  const client = prisma as unknown as IdClient;

  const entityNames = [
    'User', 'Student', 'Company', 'Training', 'TrainingSession', 'Enrollment', 'Invoice',
    'Payment', 'Order', 'Questionnaire', 'QuestionnaireVersion', 'DocumentTemplate',
    'Document', 'CommunicationReference', 'FundingApplication', 'FundingOrganization',
    'ImprovementAction',
    'ExternalIntegration', 'Notification', 'Task', 'EmailLog', 'EmailTemplate', 'WaitlistEntry',
    'WebhookDelivery',
  ] as const;
  const entityDelegates = [
    'user', 'student', 'company', 'training', 'trainingSession', 'enrollment', 'invoice',
    'payment', 'order', 'questionnaire', 'questionnaireVersion', 'documentTemplate',
    'document',     'communicationReference', 'fundingApplication', 'fundingOrganization',
    'improvementAction',
    'externalIntegration', 'notification', 'task', 'emailLog', 'emailTemplate', 'waitlistEntry',
    'webhookDelivery',
  ] as const;
  const existing = new Set<string>();
  for (const delegate of entityDelegates) {
    const rows = await client[delegate].findMany({ select: { id: true } });
    for (const r of rows) existing.add(r.id);
  }
  const orphans = await prisma.auditLog.findMany({
    where: {
      entityType: { in: [...entityNames] },
      entityId: { not: { in: [...existing] } },
    },
    select: { id: true },
  });
  if (orphans.length > 0) {
    await prisma.auditLog.deleteMany({
      where: { id: { in: orphans.map((o) => o.id) } },
    });
    console.log(`✓ ${orphans.length} entrées d'audit orphelines supprimées`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { hash as argon2Hash, argon2id } from 'argon2';
import { ROLE_PERMISSIONS, Role } from '../src/lib/rbac-catalog';

const connectionString =
  process.env.DATABASE_URL ?? 'postgresql://eco:eco@localhost:5432/eco_formation';
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  const adminEmail = (process.env.ADMIN_EMAIL ?? 'admin@exemple.fr').toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD ?? 'ChangeMe123!';
  const adminName = process.env.ADMIN_NAME ?? 'Administrateur';

  const adminPasswordHash = await argon2Hash(adminPassword, {
    type: argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { isActive: true },
    create: { email: adminEmail, name: adminName, role: 'ADMIN' },
  });

  await prisma.authIdentity.upsert({
    where: { userId_provider: { userId: admin.id, provider: 'local' } },
    update: { passwordHash: adminPasswordHash },
    create: {
      userId: admin.id,
      provider: 'local',
      email: adminEmail,
      passwordHash: adminPasswordHash,
      isVerified: true,
    },
  });

  console.log(`✓ Compte admin prêt : ${adminEmail}`);

  // RBAC : synchronise le catalogue de permissions (ROLE_PERMISSIONS) dans la
  // table `RolePermission` (Phase 2). Idempotent — upsert par (role, permission),
  // supprime toute ligne orpheline qui ne figure plus dans le catalogue.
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
  console.log('✓ Permissions RBAC synchronisées (RolePermission)');

  // Données de démonstration (uniquement si la base est vide)
  const studentCount = await prisma.student.count();
  if (studentCount === 0) {
    const training = await prisma.training.create({
      data: {
        name: 'Initiation à l’éco-conception de produits',
        reference: 'ECO-101',
        durationHours: 14,
        priceCents: 120000,
      },
    });

    const session = await prisma.trainingSession.create({
      data: {
        trainingId: training.id,
        name: 'Session Mars 2026',
        startDate: new Date('2026-03-02T09:00:00Z'),
        endDate: new Date('2026-03-13T17:00:00Z'),
        capacity: 12,
      },
    });

    await prisma.sessionDate.createMany({
      data: [
        { sessionId: session.id, startAt: new Date('2026-03-02T09:00:00Z'), endAt: new Date('2026-03-02T17:00:00Z') },
        { sessionId: session.id, startAt: new Date('2026-03-03T09:00:00Z'), endAt: new Date('2026-03-03T17:00:00Z') },
        { sessionId: session.id, startAt: new Date('2026-03-09T09:00:00Z'), endAt: new Date('2026-03-09T17:00:00Z') },
      ],
    });

    const student = await prisma.student.create({
      data: { firstName: 'Camille', lastName: 'Martin', email: 'camille.martin@exemple.fr' },
    });

    await prisma.enrollment.create({
      data: { studentId: student.id, trainingId: training.id, sessionId: session.id },
    });

    console.log('✓ Données de démonstration créées (formation, session, étudiant, inscription)');
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

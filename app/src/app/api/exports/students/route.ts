import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { Role, canAsync } from '@/lib/rbac';
import { toCsv } from '@/lib/csv';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Non authentifié.' }, { status: 401 });
  }
  if (!(await canAsync(user.role as Role, 'student.read'))) {
    return NextResponse.json({ error: 'Non autorisé.' }, { status: 403 });
  }

  const students = await prisma.student.findMany({
    where: { isArchived: false },
    orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
    include: {
      company: true,
      enrollments: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        include: { training: true },
      },
    },
  });

  const rows: unknown[][] = [
    ['Nom', 'Prénom', 'Email', 'Téléphone', 'Ville', 'Entreprise', 'Poste', 'Formation', 'Créé le'],
    ...students.map((s) => [
      s.lastName,
      s.firstName,
      s.email,
      s.phone,
      s.city,
      s.company?.name,
      s.jobTitle,
      s.enrollments[0]?.training.name,
      s.createdAt,
    ]),
  ];

  return new NextResponse(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="etudiants-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}

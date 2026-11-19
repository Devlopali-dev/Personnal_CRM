import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { Role, canAsync } from '@/lib/rbac';
import { toCsv } from '@/lib/csv';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Non authentifié.' }, { status: 401 });
  }
  if (!(await canAsync(user.role as Role, 'session.read'))) {
    return NextResponse.json({ error: 'Non autorisé.' }, { status: 403 });
  }

  const { id } = await params;

  const session = await prisma.trainingSession.findUnique({
    where: { id },
    include: { training: true },
  });
  if (!session) {
    return NextResponse.json({ error: 'Session introuvable.' }, { status: 404 });
  }

  const enrollments = await prisma.enrollment.findMany({
    where: { trainingSessionId: id },
    orderBy: { createdAt: 'asc' },
    include: { student: { include: { company: true } } },
  });

  const rows: unknown[][] = [
    ['Nom', 'Prénom', 'Email', 'Téléphone', 'Ville', 'Entreprise', 'Statut admin', 'Statut pédagogique', 'Statut financier'],
    ...enrollments.map((e) => [
      e.student.lastName,
      e.student.firstName,
      e.student.email,
      e.student.phone,
      e.student.city,
      e.student.company?.name,
      e.adminStatus,
      e.pedagogicalStatus,
      e.financialStatus,
    ]),
  ];

  return new NextResponse(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="participants-${session.startDate.toISOString().slice(0, 10)}.csv"`,
    },
  });
}

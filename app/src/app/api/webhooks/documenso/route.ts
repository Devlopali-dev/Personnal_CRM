import { timingSafeEqual } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSetting } from '@/lib/settings';
import { logAudit } from '@/lib/audit';

type DocumensoPayload = {
  id: number;
  externalId: string | null;
  status: string;
  completedAt: string | null;
  recipients: Array<{
    email: string;
    signedAt: string | null;
    signingStatus: string;
    rejectionReason: string | null;
  }>;
};

async function secretMatches(received: string | null): Promise<boolean> {
  const expected = await getSetting('DOCUMENSO_WEBHOOK_SECRET');
  if (!expected) return false;
  if (!received) return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  const webhookSecret = await getSetting('DOCUMENSO_WEBHOOK_SECRET');
  if (!webhookSecret) {
    return NextResponse.json({ error: 'Webhook Documenso non configuré.' }, { status: 400 });
  }

  if (!(await secretMatches(request.headers.get('x-documenso-secret')))) {
    return NextResponse.json({ error: 'Signature invalide.' }, { status: 401 });
  }

  let body: { event: string; payload?: DocumensoPayload };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Payload JSON invalide.' }, { status: 400 });
  }

  const externalId = body.payload?.externalId;
  if (!externalId) return NextResponse.json({ ok: true });

  const signature = await prisma.signature.findUnique({ where: { id: externalId } });
  if (!signature) return NextResponse.json({ ok: true });

  switch (body.event) {
    case 'DOCUMENT_SIGNED':
    case 'DOCUMENT_COMPLETED': {
      const signedAt = body.payload?.completedAt
        ? new Date(body.payload.completedAt)
        : new Date();
      await prisma.$transaction([
        prisma.signature.update({
          where: { id: signature.id },
          data: { status: 'SIGNED', signedAt },
        }),
        prisma.document.update({
          where: { id: signature.documentId },
          data: { status: 'SIGNED' },
        }),
      ]);
      await logAudit({
        action: 'sign',
        entityType: 'Document',
        entityId: signature.documentId,
        newValues: { status: 'SIGNED', signerEmail: signature.signerEmail },
      });
      break;
    }
    case 'DOCUMENT_REJECTED': {
      await prisma.$transaction([
        prisma.signature.update({
          where: { id: signature.id },
          data: { status: 'REJECTED' },
        }),
        prisma.document.update({
          where: { id: signature.documentId },
          data: { status: 'ERROR' },
        }),
      ]);
      await logAudit({
        action: 'reject',
        entityType: 'Document',
        entityId: signature.documentId,
        newValues: { status: 'ERROR', signerEmail: signature.signerEmail },
      });
      break;
    }
    default:
      break;
  }

  return NextResponse.json({ ok: true });
}

import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { Resend, WebhookEventPayload } from 'resend';
import { prisma } from '@/lib/db';
import { getSetting } from '@/lib/settings';

const STATUS_BY_EVENT: Record<string, 'DELIVERED' | 'BOUNCED' | 'OPENED' | 'CLICKED' | 'FAILED'> = {
  'email.delivered': 'DELIVERED',
  'email.bounced': 'BOUNCED',
  'email.opened': 'OPENED',
  'email.clicked': 'CLICKED',
  'email.failed': 'FAILED',
  'email.complained': 'FAILED',
  'email.suppressed': 'FAILED',
};

export async function POST(request: NextRequest) {
  const webhookSecret = await getSetting('RESEND_WEBHOOK_SECRET');
  if (!webhookSecret) {
    return NextResponse.json({ error: 'Webhook Resend non configuré.' }, { status: 400 });
  }

  const payload = await request.text();

  const id = request.headers.get('svix-id');
  const timestamp = request.headers.get('svix-timestamp');
  const signature = request.headers.get('svix-signature');
  if (!id || !timestamp || !signature) {
    return NextResponse.json({ error: 'En-têtes de signature manquants.' }, { status: 400 });
  }

  let event: WebhookEventPayload;
  try {
    const resend = new Resend((await getSetting('RESEND_API_KEY')) || undefined);
    event = resend.webhooks.verify({
      payload,
      headers: { id, timestamp, signature },
      webhookSecret,
    });
  } catch {
    return NextResponse.json({ error: 'Signature invalide.' }, { status: 400 });
  }

  const status = STATUS_BY_EVENT[event.type];
  const externalId =
    event.type.startsWith('email.') ? (event.data as { email_id?: string }).email_id : undefined;

  if (status && externalId) {
    await prisma.emailLog.updateMany({
      where: { externalId },
      data: { status },
    });
  }

  return NextResponse.json({ ok: true });
}

import { timingSafeEqual } from 'node:crypto';
import type { OrderStatus } from '@prisma/client';

// ============================================================
// Noyau ThriveCart — parsing des webhooks, normalisation et
// application des commandes/remboursements sur une surface Prisma
// minimale (injectable, voir worker/types.ts pour la même logique).
// ============================================================

export const THRIVECART_BASE_URL = 'https://thrivecart.com/api/external';
export const THRIVECART_API_VERSION = '1.0.0';
export const THRIVECART_PER_PAGE_DEFAULT = 25;
export const THRIVECART_PER_PAGE_MAX = 100;

export type ThriveCartTransactionType = 'any' | 'charge' | 'rebill' | 'refund' | 'cancel';

// ============================================================
// Types d'entrée normalisés (indépendants du transport)
// ============================================================

export type ThriveCartOrderInput = {
  externalId: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  productExternalId?: string;
  productName?: string;
  amountCents: number;
  currency: string;
  status: OrderStatus;
  processor?: string;
  reference?: string;
  orderedAt?: Date;
};

export type ThriveCartRefundInput = {
  /** Identifiant externe ThriveCart de la commande. */
  orderId: string;
  amountCents: number;
  refundedAt: Date;
  externalId?: string;
  reason?: string;
};

/** Payload de la tâche worker `thrivecart.order.sync`. */
export type ThriveCartTaskPayload =
  | { kind: 'order'; order: ThriveCartOrderInput; eventId?: string }
  | { kind: 'refund'; refund: ThriveCartRefundInput; eventId?: string };

// ============================================================
// Surface minimale de base de données (étudiant / commande / paiement / remboursement)
// ============================================================

export type ThriveCartRow = Record<string, unknown> & { id: string };

export interface ThriveCartDb {
  student: {
    findFirst(args: { where?: Record<string, unknown> }): Promise<ThriveCartRow | null>;
    findMany(args: {
      where?: Record<string, unknown>;
      orderBy?: Array<Record<string, string>> | Record<string, string>;
      take?: number;
    }): Promise<ThriveCartRow[]>;
    update(args: { where: { id: string }; data: Record<string, unknown> }): Promise<ThriveCartRow>;
  };
  order: {
    findUnique(args: { where: { externalId: string } }): Promise<ThriveCartRow | null>;
    create(args: { data: Record<string, unknown> }): Promise<ThriveCartRow>;
    update(args: { where: { id: string }; data: Record<string, unknown> }): Promise<ThriveCartRow>;
  };
  payment: {
    findFirst(args: { where?: Record<string, unknown> }): Promise<ThriveCartRow | null>;
    create(args: { data: Record<string, unknown> }): Promise<ThriveCartRow>;
  };
  refund: {
    findFirst(args: { where?: Record<string, unknown> }): Promise<ThriveCartRow | null>;
    create(args: { data: Record<string, unknown> }): Promise<ThriveCartRow>;
  };
}

// ============================================================
// Vérification du secret
// ============================================================

export function verifyThriveCartSecret(received: string | null, expected: string): boolean {
  if (!expected || !received) return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

// ============================================================
// Normalisation
// ============================================================

/** Montants ThriveCart toujours en centimes. */
export function toCents(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.round(value) : null;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number.parseFloat(value);
    return Number.isFinite(n) ? Math.round(n) : null;
  }
  return null;
}

export function normalizeOrderStatus(status: unknown): OrderStatus {
  switch (String(status ?? '').toLowerCase()) {
    case 'paid':
      return 'PAID';
    case 'partially_refunded':
      return 'PARTIALLY_REFUNDED';
    case 'refunded':
      return 'REFUNDED';
    case 'pending':
      return 'PENDING';
    case 'failed':
      return 'FAILED';
    case 'cancelled':
    case 'canceled':
      return 'CANCELLED';
    default:
      return 'PENDING';
  }
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value : undefined;
}

/** Combine `order_date` (YYYY-MM-DD) et `order_time` (HH:MM:SS) en Date. */
function parseOrderDate(date?: unknown, time?: unknown): Date | undefined {
  if (typeof date === 'string' && date.trim() !== '') {
    const iso = typeof time === 'string' && time.trim() !== '' ? `${date} ${time}` : `${date}T00:00:00`;
    const parsed = new Date(iso);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return undefined;
}

// ============================================================
// Parsing du webhook catch-all (form-encoded)
// ============================================================

export type ParsedThriveCartWebhook = ThriveCartTaskPayload;

/**
 * Transforme un corps de webhook catch-all ThriveCart en action à traiter.
 * Retourne null si aucune commande exploitable n'est présente.
 */
export function parseFormWebhook(body: Record<string, unknown>): ParsedThriveCartWebhook | null {
  const orderId = asString(body.order_id);
  if (!orderId) return null;

  const amountCents = toCents(body.amount ?? body.total);
  if (amountCents === null) return null;

  const status = normalizeOrderStatus(body.order_status);
  const eventId = asString(body.event_id);
  const orderedAt = parseOrderDate(body.order_date, body.order_time);
  const refunding = String(body.transaction_type ?? '').toLowerCase() === 'refund';

  if (status === 'REFUNDED' || status === 'PARTIALLY_REFUNDED' || refunding) {
    return {
      kind: 'refund',
      eventId,
      refund: {
        orderId,
        amountCents,
        refundedAt: orderedAt ?? new Date(),
        externalId: eventId,
        reason: asString(body.refund_reason),
      },
    };
  }

  return {
    kind: 'order',
    eventId,
    order: {
      externalId: orderId,
      email: asString(body.customer_email),
      firstName: asString(body.customer_first_name),
      lastName: asString(body.customer_last_name),
      productExternalId: asString(body.product_id),
      productName: asString(body.product_name),
      amountCents,
      currency: asString(body.currency) ?? 'EUR',
      status,
      processor: asString(body.processor) ?? asString(body.payment_processor),
      reference: asString(body.reference),
      orderedAt,
    },
  };
}

// ============================================================
// Parsing du webhook JSON granulaire (Event Subscription API)
// Aucun mécanisme de signature ne permet de valider l'émetteur :
// ces événements sont journalisés SKIPPED, jamais traités.
// ============================================================

export type ParsedGranularEvent = {
  eventId?: string;
  event?: string;
  raw: Record<string, unknown>;
};

export function parseGranularEvent(body: Record<string, unknown>): ParsedGranularEvent {
  return {
    eventId: asString(body.event_id) ?? asString(body.id),
    event: asString(body.event) ?? asString(body.event_type),
    raw: body,
  };
}

// ============================================================
// Application d'une commande
// ============================================================

export type ApplyOrderResult = {
  order: ThriveCartRow;
  paymentCreated: boolean;
};

function findStudentByEmail(db: ThriveCartDb, email?: string): Promise<ThriveCartRow | null> {
  if (!email) return Promise.resolve(null);
  return db.student.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
  });
}

export async function applyOrder(db: ThriveCartDb, input: ThriveCartOrderInput): Promise<ApplyOrderResult> {
  const existing = await db.order.findUnique({ where: { externalId: input.externalId } });
  if (existing) {
    const studentId = (existing.studentId as string | null) ?? null;
    const student = studentId ? null : await findStudentByEmail(db, input.email);
    const order = await db.order.update({
      where: { id: existing.id },
      data: {
        ...(studentId ? {} : student ? { studentId: student.id } : {}),
        email: input.email ?? existing.email ?? null,
        firstName: input.firstName ?? existing.firstName ?? null,
        lastName: input.lastName ?? existing.lastName ?? null,
        productExternalId: input.productExternalId ?? existing.productExternalId ?? null,
        productName: input.productName ?? existing.productName ?? null,
        amountCents: input.amountCents,
        currency: input.currency,
        status: input.status,
        processor: input.processor ?? existing.processor ?? null,
        reference: input.reference ?? existing.reference ?? null,
        orderedAt: input.orderedAt ?? existing.orderedAt ?? null,
      },
    });

    const payment = await ensurePayment(db, order.id, input);
    return { order, paymentCreated: payment };
  }

  const student = await findStudentByEmail(db, input.email);
  const order = await db.order.create({
    data: {
      externalId: input.externalId,
      studentId: student?.id ?? null,
      email: input.email ?? null,
      firstName: input.firstName ?? null,
      lastName: input.lastName ?? null,
      productExternalId: input.productExternalId ?? null,
      productName: input.productName ?? null,
      amountCents: input.amountCents,
      currency: input.currency,
      status: input.status,
      processor: input.processor ?? null,
      reference: input.reference ?? null,
      orderedAt: input.orderedAt ?? null,
    },
  });

  const payment = await ensurePayment(db, order.id, input);
  return { order, paymentCreated: payment };
}

/** Crée le paiement ThriveCart seulement si la commande est réglée et aucun paiement n'existe. */
async function ensurePayment(
  db: ThriveCartDb,
  orderId: string,
  input: ThriveCartOrderInput,
): Promise<boolean> {
  if (input.status !== 'PAID' && input.status !== 'PARTIALLY_REFUNDED') return false;
  const existing = await db.payment.findFirst({ where: { orderId } });
  if (existing) return false;
  await db.payment.create({
    data: {
      orderId,
      amountCents: input.amountCents,
      paymentDate: input.orderedAt ?? new Date(),
      method: 'THRIVECART',
      reference: input.reference ?? null,
      comment: null,
    },
  });
  return true;
}

// ============================================================
// Application d'un remboursement
// ============================================================

export type ApplyRefundResult = {
  refundCreated: boolean;
  order: ThriveCartRow;
};

export async function applyRefund(db: ThriveCartDb, input: ThriveCartRefundInput): Promise<ApplyRefundResult> {
  const existing = await db.order.findUnique({ where: { externalId: input.orderId } });
  if (!existing) {
    throw new Error(`Commande ThriveCart inconnue (${input.orderId}).`);
  }

  if (input.externalId) {
    const duplicate = await db.refund.findFirst({ where: { externalId: input.externalId } });
    if (duplicate) return { refundCreated: false, order: existing };
  }

  const amountCents = Math.min(input.amountCents, (existing.amountCents as number) ?? input.amountCents);
  await db.refund.create({
    data: {
      orderId: existing.id,
      amountCents,
      refundedAt: input.refundedAt,
      externalId: input.externalId ?? null,
      reason: input.reason ?? null,
    },
  });

  const refunded = (existing.amountCents as number) !== undefined && amountCents >= (existing.amountCents as number);
  const order = await db.order.update({
    where: { id: existing.id },
    data: { status: refunded ? 'REFUNDED' : 'PARTIALLY_REFUNDED' },
  });

  return { refundCreated: true, order };
}

// ============================================================
// Recherche d'étudiants pour le rapprochement commande ↔ étudiant
// ============================================================

export async function searchStudentsByQuery(
  db: ThriveCartDb,
  query: string,
  limit = 10,
): Promise<ThriveCartRow[]> {
  const q = query.trim();
  if (!q) return [];
  return db.student.findMany({
    where: {
      isArchived: false,
      OR: [
        { firstName: { contains: q, mode: 'insensitive' } },
        { lastName: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
      ],
    },
    orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
    take: limit,
  });
}

// ============================================================
// API REST ThriveCart
// ============================================================

export type ThriveCartTransaction = {
  order_id: string;
  item_type?: string;
  item_id?: string;
  item_name?: string;
  processor?: string;
  amount?: number;
  currency?: string;
  status?: string;
  reference?: string;
  transaction_type?: string;
  customer_email?: string;
  customer_first_name?: string;
  customer_last_name?: string;
  date?: string;
};

export type ThriveCartTransactionsResponse = {
  transactions: ThriveCartTransaction[];
  meta: { total: number };
};

export type ThriveCartTransactionsParams = {
  query?: string;
  transactionType?: ThriveCartTransactionType;
  page?: number;
  perPage?: number;
};

export async function fetchThriveCartTransactions(
  apiKey: string,
  params: ThriveCartTransactionsParams = {},
  opts: { mode?: 'live' | 'test'; fetchImpl?: typeof fetch } = {},
): Promise<ThriveCartTransactionsResponse> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const perPage = Math.min(
    params.perPage ?? THRIVECART_PER_PAGE_DEFAULT,
    THRIVECART_PER_PAGE_MAX,
  );
  const query = new URLSearchParams();
  if (params.query) query.set('query', params.query);
  if (params.transactionType) query.set('transactionType', params.transactionType);
  query.set('page', String(params.page ?? 1));
  query.set('perPage', String(perPage));

  const response = await fetchImpl(`${THRIVECART_BASE_URL}/transactions?${query.toString()}`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'X-TC-Mode': opts.mode ?? 'live',
      'X-TC-Version': THRIVECART_API_VERSION,
    },
  });

  if (!response.ok) {
    throw new Error(`ThriveCart API HTTP ${response.status}`);
  }

  const data = (await response.json()) as Partial<ThriveCartTransactionsResponse> & {
    error?: string;
  };
  if (data.error) throw new Error(data.error);
  return { transactions: data.transactions ?? [], meta: data.meta ?? { total: 0 } };
}

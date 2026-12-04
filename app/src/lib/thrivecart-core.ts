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

export type ThriveCartStatusInput = {
  /** Identifiant externe ThriveCart de la commande. */
  orderId: string;
  status: OrderStatus;
};

/** Payload de la tâche worker `thrivecart.order.sync`. */
export type ThriveCartTaskPayload =
  | { kind: 'order'; order: ThriveCartOrderInput; eventId?: string }
  | { kind: 'refund'; refund: ThriveCartRefundInput; eventId?: string }
  | { kind: 'status'; status: ThriveCartStatusInput; eventId?: string };

/** Payload limité aux actions commande/refund (webhook catch-all et API REST). */
export type ThriveCartOrderOrRefundPayload =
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

export function asString(value: unknown): string | undefined {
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

export type ParsedThriveCartWebhook = ThriveCartOrderOrRefundPayload;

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
// Les événements sont livrés en JSON et portent `thrivecart_secret`
// (le secret word du compte), ce qui permet de vérifier l'émetteur
// de la même façon que le webhook form-encoded. Il n'y a ni HMAC ni
// timestamp : la protection anti-rejeu repose sur l'idempotence
// (`webhook_id` comme clé, stable sur les retries).
// ============================================================

export type ParsedGranularEvent = {
  /** Identifiant de livraison (UUID, stable sur retries) — clé d'idempotence. */
  webhookId?: string;
  /** Identifiant d'événement hérité ; peut manquer sur certains types. */
  eventId?: string;
  event?: string;
  /** 1 = mode test, 2 = mode live. */
  mode?: number;
  account?: string;
  raw: Record<string, unknown>;
};

export function parseGranularEvent(body: Record<string, unknown>): ParsedGranularEvent {
  return {
    webhookId: asString(body.webhook_id),
    eventId: asString(body.event_id) ?? asString(body.id),
    event: asString(body.event) ?? asString(body.event_type),
    mode: typeof body.mode_int === 'number' ? body.mode_int : undefined,
    account: asString(body.thrivecart_account),
    raw: body,
  };
}

/** Événements granulaire mappés vers une action « commande ». */
const GRANULAR_ORDER_EVENTS = new Set([
  'order_created',
  'order_payment_product',
  'order_payment_bump',
  'order_payment_upsell',
  'order_payment_downsell',
  'order_rebill',
  'order_rebill_completed',
]);

/** Événements granulaire mappés vers une action « remboursement ». */
const GRANULAR_REFUND_EVENTS = new Set([
  'order_refund_product',
  'order_refund_bump',
  'order_refund_upsell',
  'order_refund_downsell',
]);

/** Événements granulaire mappés vers une mise à jour de statut de commande. */
const GRANULAR_STATUS_EVENTS: Record<string, OrderStatus> = {
  order_rebill_failed: 'FAILED',
  order_rebill_cancelled: 'CANCELLED',
  subscription_paused: 'CANCELLED',
  subscription_resumed: 'PAID',
};

/** Lit une valeur depuis des chemins flat et/ou imbriqués, en priorité de gauche à droite. */
function pick(
  body: Record<string, unknown>,
  paths: Array<Array<string | number>>,
): unknown {
  for (const path of paths) {
    let value: unknown = body;
    let found = true;
    for (const key of path) {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        const obj = value as Record<string, unknown>;
        if (key in obj) {
          value = obj[key];
        } else {
          found = false;
          break;
        }
      } else {
        found = false;
        break;
      }
    }
    if (found && value !== undefined && value !== null && value !== '') return value;
  }
  return undefined;
}

export type ParsedGranularWebhook = {
  /** Clé d'idempotence (webhook_id, fallback event_id). */
  externalEventId: string;
  /** Nom de l'événement tel que reçu. */
  event: string;
  /** Action à traiter (payload pour le worker), ou null si non exploitable. */
  payload: ThriveCartTaskPayload | null;
  /** true quand l'événement porte un order_id mais des champs incomplets. */
  incomplete: boolean;
};

function granularOrderId(body: Record<string, unknown>): string | undefined {
  return asString(pick(body, [['order_id'], ['order', 'id'], ['data', 'order_id']]));
}

function granularAmount(body: Record<string, unknown>): number | null {
  const raw = pick(body, [
    ['amount'],
    ['order', 'total'],
    ['total'],
    ['order', 'amount'],
    ['refund', 'amount'],
    ['data', 'amount'],
  ]);
  return toCents(raw);
}

function granularCustomer(body: Record<string, unknown>): {
  email?: string;
  firstName?: string;
  lastName?: string;
} {
  return {
    email: asString(pick(body, [['customer_email'], ['customer', 'email'], ['email'], ['data', 'customer_email']])),
    firstName: asString(pick(body, [['customer_first_name'], ['customer', 'first name'], ['customer', 'first_name'], ['customer', 'firstname'], ['first_name']])),
    lastName: asString(pick(body, [['customer_last_name'], ['customer', 'last name'], ['customer', 'last_name'], ['customer', 'lastname'], ['last_name']])),
  };
}

function granularProduct(body: Record<string, unknown>): {
  productExternalId?: string;
  productName?: string;
} {
  return {
    productExternalId: asString(pick(body, [['product_id'], ['product', 'id'], ['item_id'], ['base_product'], ['data', 'product_id']])),
    productName: asString(pick(body, [['product_name'], ['product', 'name'], ['item_name'], ['data', 'product_name']])),
  };
}

function granularOrderDate(body: Record<string, unknown>): Date | undefined {
  const raw = pick(body, [
    ['order_date'],
    ['order', 'date'],
    ['date'],
    ['order_timestamp'],
    ['data', 'order_date'],
  ]);
  if (typeof raw === 'string' && raw.trim() !== '') {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return undefined;
}

/**
 * Transforme un corps d'événement granulaire (JSON) en action à traiter.
 * ThriveCart ne documentant pas le schéma des champs, l'extraction est
 * volontairement tolérante (chemins flat et imbriqués). Retourne :
 *  - payload non nul quand l'événement est exploitable,
 *  - `incomplete` à true quand un order_id est présent mais que les champs
 *    (montant, email, produit) manquent — un rafraîchissement API est requis,
 *  - payload null pour les événements sans action (cart_abandoned, affiliés).
 */
export function parseGranularWebhook(body: Record<string, unknown>): ParsedGranularWebhook {
  const envelope = parseGranularEvent(body);
  const event = envelope.event ?? 'event';
  const externalEventId = envelope.webhookId ?? envelope.eventId ?? `granular:${crypto.randomUUID()}`;
  const orderId = granularOrderId(body);

  if (!orderId) {
    return { externalEventId, event, payload: null, incomplete: false };
  }

  if (GRANULAR_ORDER_EVENTS.has(event)) {
    const amountCents = granularAmount(body);
    if (amountCents === null) {
      return { externalEventId, event, payload: null, incomplete: true };
    }
    const customer = granularCustomer(body);
    const product = granularProduct(body);
    const explicitStatus = pick(body, [['order_status'], ['order', 'status'], ['status'], ['data', 'order_status']]);
    const status = explicitStatus === undefined ? 'PAID' : normalizeOrderStatus(explicitStatus);
    return {
      externalEventId,
      event,
      incomplete: false,
      payload: {
        kind: 'order',
        eventId: externalEventId,
        order: {
          externalId: orderId,
          email: customer.email,
          firstName: customer.firstName,
          lastName: customer.lastName,
          productExternalId: product.productExternalId,
          productName: product.productName,
          amountCents,
          currency: asString(pick(body, [['currency'], ['order', 'currency'], ['data', 'currency']])) ?? 'EUR',
          status,
          processor: asString(pick(body, [['processor'], ['payment_processor'], ['order', 'processor']])),
          reference: asString(pick(body, [['reference'], ['order', 'reference']])),
          orderedAt: granularOrderDate(body),
        },
      },
    };
  }

  if (GRANULAR_REFUND_EVENTS.has(event)) {
    const amountCents = granularAmount(body);
    if (amountCents === null) {
      return { externalEventId, event, payload: null, incomplete: true };
    }
    return {
      externalEventId,
      event,
      incomplete: false,
      payload: {
        kind: 'refund',
        eventId: externalEventId,
        refund: {
          orderId,
          amountCents,
          refundedAt: granularOrderDate(body) ?? new Date(),
          externalId: externalEventId,
          reason: asString(pick(body, [['refund_reason'], ['refund', 'reason']])),
        },
      },
    };
  }

  if (event in GRANULAR_STATUS_EVENTS) {
    return {
      externalEventId,
      event,
      incomplete: false,
      payload: {
        kind: 'status',
        eventId: externalEventId,
        status: { orderId, status: GRANULAR_STATUS_EVENTS[event] },
      },
    };
  }

  return { externalEventId, event, payload: null, incomplete: false };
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
// Mise à jour du statut d'une commande (événements granulaire
// type rebill/abonnement)
// ============================================================

export async function applyOrderStatus(
  db: ThriveCartDb,
  input: ThriveCartStatusInput,
): Promise<ThriveCartRow> {
  const existing = await db.order.findUnique({ where: { externalId: input.orderId } });
  if (!existing) {
    throw new Error(`Commande ThriveCart inconnue (${input.orderId}).`);
  }
  return db.order.update({
    where: { id: existing.id },
    data: { status: input.status },
  });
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
  /** Champs client plats (anciens webhooks) — fallback. */
  customer_email?: string;
  customer_first_name?: string;
  customer_last_name?: string;
  /** Client imbriqué (format actuel de l'API transactions). */
  customer?: {
    id?: string;
    name?: string;
    email?: string;
    'first name'?: string;
    'last name'?: string;
  };
  date?: string;
  time?: string;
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

// ============================================================
// Conversion d'une transaction API en payload de tâche
// ============================================================

/** Statut d'une transaction de l'API : la réponse n'expose pas de champ `status`, on le déduit du type. */
function apiTransactionStatus(tx: ThriveCartTransaction): OrderStatus {
  if (typeof tx.status === 'string' && tx.status.trim() !== '') {
    return normalizeOrderStatus(tx.status);
  }
  switch (String(tx.transaction_type ?? '').toLowerCase()) {
    case 'refund':
    case 'chargeback':
      return 'REFUNDED';
    case 'cancel':
    case 'cancelled':
    case 'void':
      return 'CANCELLED';
    case 'failed':
    case 'failure':
      return 'FAILED';
    case 'charge':
    case 'rebill':
    default:
      return 'PAID';
  }
}

/** Date d'une transaction API (`time` complet si présent, sinon `date` seule). */
function apiTransactionDate(tx: ThriveCartTransaction): Date | undefined {
  for (const raw of [tx.time, tx.date]) {
    if (typeof raw === 'string' && raw.trim() !== '') {
      const parsed = new Date(raw);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
  }
  return undefined;
}

export function transactionToPayload(tx: ThriveCartTransaction): {
  kind: 'order' | 'refund';
  eventId: string;
  payload: ThriveCartOrderOrRefundPayload;
} {
  const isRefund = String(tx.transaction_type ?? '').toLowerCase() === 'refund';
  const status = apiTransactionStatus(tx);
  const refunding = isRefund || status === 'REFUNDED' || status === 'PARTIALLY_REFUNDED';
  const eventId = `sync:${tx.order_id}`;
  const orderedAt = apiTransactionDate(tx);

  if (refunding) {
    return {
      kind: 'refund',
      eventId,
      payload: {
        kind: 'refund',
        eventId,
        refund: {
          orderId: tx.order_id,
          amountCents: toCents(tx.amount) ?? 0,
          refundedAt: orderedAt ?? new Date(),
          externalId: `sync:${tx.order_id}:${tx.date ?? 'now'}`,
          reason: undefined,
        },
      },
    };
  }

  return {
    kind: 'order',
    eventId,
    payload: {
      kind: 'order',
      eventId,
      order: {
        externalId: tx.order_id,
        email: asString(tx.customer_email) ?? asString(tx.customer?.email),
        firstName: asString(tx.customer_first_name) ?? asString(tx.customer?.['first name']),
        lastName: asString(tx.customer_last_name) ?? asString(tx.customer?.['last name']),
        productExternalId: tx.item_id,
        productName: tx.item_name,
        amountCents: toCents(tx.amount) ?? 0,
        currency: tx.currency ?? 'EUR',
        status,
        processor: tx.processor,
        reference: tx.reference,
        orderedAt,
      },
    },
  };
}

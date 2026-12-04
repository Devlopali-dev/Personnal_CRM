import { describe, it, expect, vi } from 'vitest';
import {
  toCents,
  normalizeOrderStatus,
  parseFormWebhook,
  parseGranularEvent,
  parseGranularWebhook,
  verifyThriveCartSecret,
  applyOrder,
  applyOrderStatus,
  applyRefund,
  searchStudentsByQuery,
  fetchThriveCartTransactions,
  transactionToPayload,
  THRIVECART_BASE_URL,
  type ThriveCartDb,
  type ThriveCartRow,
} from '@/lib/thrivecart-core';

// ============================================================
// Fausse base de données (même approche que worker.test.ts)
// ============================================================

type Cond = Record<string, unknown>;

function matches(record: Record<string, unknown>, where: Cond | undefined): boolean {
  if (!where) return true;
  for (const [key, cond] of Object.entries(where)) {
    if (key === 'OR') {
      const ors = cond as Cond[];
      if (!ors.some((w) => matches(record, w))) return false;
      continue;
    }
    const actual = record[key];
    if (cond && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof Date)) {
      const op = cond as Cond;
      if ('equals' in op) {
        if (String(actual ?? '').toLowerCase() !== String(op.equals).toLowerCase()) return false;
        continue;
      }
      if ('contains' in op) {
        if (typeof actual !== 'string' || !actual.toLowerCase().includes(String(op.contains).toLowerCase()))
          return false;
        continue;
      }
      if ('in' in op) {
        if (!(op.in as unknown[]).includes(actual)) return false;
        continue;
      }
    }
    if (actual !== cond) return false;
  }
  return true;
}

function clone<T extends ThriveCartRow>(row: T): T {
  return { ...row };
}

function createFakeDb(initial: Record<string, ThriveCartRow[]> = {}) {
  const store: Record<string, ThriveCartRow[]> = { student: [], order: [], payment: [], refund: [] };
  for (const [model, rows] of Object.entries(initial)) {
    store[model] = rows.map(clone);
  }
  let counter = 0;
  const nextId = () => `id_${++counter}`;

  function findRows(model: string, args: { where?: Cond; orderBy?: unknown; take?: number }): ThriveCartRow[] {
    let rows = (store[model] ?? []).filter((r) => matches(r, args.where));
    if (args.orderBy) {
      const sorters = Array.isArray(args.orderBy) ? args.orderBy : [args.orderBy];
      rows = [...rows].sort((a, b) => {
        for (const s of sorters as Array<Record<string, string>>) {
          for (const [key, dir] of Object.entries(s)) {
            const av = a[key] as string;
            const bv = b[key] as string;
            if (av === bv) continue;
            const cmp = (av ?? '') < (bv ?? '') ? -1 : 1;
            return dir === 'asc' ? cmp : -cmp;
          }
        }
        return 0;
      });
    }
    if (typeof args.take === 'number') rows = rows.slice(0, args.take);
    return rows.map(clone);
  }

  const db: ThriveCartDb = {
    student: {
      findFirst: async (args) => findRows('student', args)[0] ?? null,
      findMany: async (args) => findRows('student', args),
      update: async (args) => {
        const row = store.student.find((r) => r.id === args.where.id);
        if (!row) throw new Error(`student introuvable (${args.where.id}).`);
        Object.assign(row, args.data);
        return clone(row);
      },
    },
    order: {
      findUnique: async (args) =>
        store.order.find((r) => r.externalId === args.where.externalId) ?? null,
      create: async (args) => {
        const row = { id: nextId(), ...args.data } as ThriveCartRow;
        store.order.push(row);
        return clone(row);
      },
      update: async (args) => {
        const row = store.order.find((r) => r.id === args.where.id);
        if (!row) throw new Error(`order introuvable (${args.where.id}).`);
        Object.assign(row, args.data);
        return clone(row);
      },
    },
    payment: {
      findFirst: async (args) => findRows('payment', args)[0] ?? null,
      create: async (args) => {
        const row = { id: nextId(), ...args.data } as ThriveCartRow;
        store.payment.push(row);
        return clone(row);
      },
    },
    refund: {
      findFirst: async (args) => findRows('refund', args)[0] ?? null,
      create: async (args) => {
        const row = { id: nextId(), ...args.data } as ThriveCartRow;
        store.refund.push(row);
        return clone(row);
      },
    },
  };

  return { db, store };
}

// ============================================================
// Helpers
// ============================================================

describe('toCents', () => {
  it('convertit nombres et chaînes en centimes', () => {
    expect(toCents(1500)).toBe(1500);
    expect(toCents(15.5)).toBe(16);
    expect(toCents('2500')).toBe(2500);
    expect(toCents('1250.75')).toBe(1251);
  });

  it('retourne null pour les valeurs non exploitables', () => {
    expect(toCents(undefined)).toBeNull();
    expect(toCents(null)).toBeNull();
    expect(toCents('abc')).toBeNull();
    expect(toCents('')).toBeNull();
    expect(toCents(Number.NaN)).toBeNull();
  });
});

describe('normalizeOrderStatus', () => {
  it('mappe les statuts ThriveCart vers l’énumération', () => {
    expect(normalizeOrderStatus('paid')).toBe('PAID');
    expect(normalizeOrderStatus('partially_refunded')).toBe('PARTIALLY_REFUNDED');
    expect(normalizeOrderStatus('refunded')).toBe('REFUNDED');
    expect(normalizeOrderStatus('pending')).toBe('PENDING');
    expect(normalizeOrderStatus('failed')).toBe('FAILED');
    expect(normalizeOrderStatus('cancelled')).toBe('CANCELLED');
    expect(normalizeOrderStatus('inconnu')).toBe('PENDING');
  });
});

describe('verifyThriveCartSecret', () => {
  it('accepte un secret identique et rejette les autres', () => {
    expect(verifyThriveCartSecret('abc123', 'abc123')).toBe(true);
    expect(verifyThriveCartSecret('abc124', 'abc123')).toBe(false);
    expect(verifyThriveCartSecret(null, 'abc123')).toBe(false);
    expect(verifyThriveCartSecret('abc123', '')).toBe(false);
  });
});

describe('parseFormWebhook', () => {
  it('extrait une commande payée', () => {
    const parsed = parseFormWebhook({
      order_id: 'ORD-1',
      customer_email: 'Jean@Example.com',
      customer_first_name: 'Jean',
      customer_last_name: 'Dupont',
      product_id: '123',
      product_name: 'Formation',
      amount: '49900',
      currency: 'EUR',
      order_status: 'paid',
      order_date: '2025-01-15',
      order_time: '14:30:00',
      event_id: 'evt_1',
    });
    expect(parsed).toEqual({
      kind: 'order',
      eventId: 'evt_1',
      order: {
        externalId: 'ORD-1',
        email: 'Jean@Example.com',
        firstName: 'Jean',
        lastName: 'Dupont',
        productExternalId: '123',
        productName: 'Formation',
        amountCents: 49900,
        currency: 'EUR',
        status: 'PAID',
        processor: undefined,
        reference: undefined,
        orderedAt: new Date('2025-01-15T14:30:00'),
      },
    });
  });

  it('détecte un remboursement via transaction_type refund', () => {
    const parsed = parseFormWebhook({
      order_id: 'ORD-2',
      transaction_type: 'refund',
      amount: '49900',
      order_status: 'refunded',
      order_date: '2025-01-20',
      event_id: 'evt_2',
    });
    expect(parsed?.kind).toBe('refund');
    if (parsed?.kind === 'refund') {
      expect(parsed.refund).toMatchObject({ orderId: 'ORD-2', amountCents: 49900, externalId: 'evt_2' });
    }
  });

  it('retourne null sans order_id ou sans montant', () => {
    expect(parseFormWebhook({ amount: '10' })).toBeNull();
    expect(parseFormWebhook({ order_id: 'ORD-3' })).toBeNull();
  });
});

describe('parseGranularEvent', () => {
  it('extrait l’identifiant et le type d’événement', () => {
    const parsed = parseGranularEvent({ event_id: 'e1', event: 'order_created', foo: 'bar' });
    expect(parsed).toMatchObject({ eventId: 'e1', event: 'order_created' });
    expect(parsed.raw.foo).toBe('bar');
  });

  it('extrait webhook_id, mode_int et thrivecart_account', () => {
    const parsed = parseGranularEvent({
      webhook_id: 'w-1',
      event: 'order_created',
      mode_int: 1,
      thrivecart_account: 'acct-1',
    });
    expect(parsed.webhookId).toBe('w-1');
    expect(parsed.mode).toBe(1);
    expect(parsed.account).toBe('acct-1');
  });

  it('préfère webhook_id à event_id et gère event_type', () => {
    const parsed = parseGranularEvent({ webhook_id: 'w-2', event_id: 'e-2', event_type: 'order_refund_product' });
    expect(parsed.webhookId).toBe('w-2');
    expect(parsed.eventId).toBe('e-2');
    expect(parsed.event).toBe('order_refund_product');
  });
});

describe('parseGranularWebhook', () => {
  const base = {
    webhook_id: 'wh-1',
    thrivecart_secret: 'secret',
    mode_int: 1,
  };

  it('mappe order_created vers un payload order exploitable', () => {
    const parsed = parseGranularWebhook({
      ...base,
      event: 'order_created',
      order_id: 'ORD-1',
      amount: 49900,
      currency: 'EUR',
      customer_email: 'jean@example.com',
      product_id: 'P-1',
      product_name: 'React Avancé',
      order_date: '2025-01-20T10:00:00.000Z',
    });

    expect(parsed.incomplete).toBe(false);
    expect(parsed.externalEventId).toBe('wh-1');
    expect(parsed.payload?.kind).toBe('order');
    if (parsed.payload?.kind !== 'order') throw new Error('attendu order');
    expect(parsed.payload.order).toMatchObject({
      externalId: 'ORD-1',
      email: 'jean@example.com',
      productName: 'React Avancé',
      amountCents: 49900,
      currency: 'EUR',
    });
  });

  it('marque incomplete quand le montant manque (refresh requis)', () => {
    const parsed = parseGranularWebhook({
      ...base,
      event: 'order_payment_product',
      order_id: 'ORD-2',
    });
    expect(parsed.payload).toBeNull();
    expect(parsed.incomplete).toBe(true);
  });

  it('mappe order_refund_* vers un payload refund', () => {
    const parsed = parseGranularWebhook({
      ...base,
      event: 'order_refund_product',
      order_id: 'ORD-1',
      amount: 10000,
    });
    expect(parsed.incomplete).toBe(false);
    expect(parsed.payload?.kind).toBe('refund');
  });

  it('mappe les événements de statut vers un payload status', () => {
    const failed = parseGranularWebhook({ ...base, event: 'order_rebill_failed', order_id: 'ORD-1' });
    expect(failed.payload?.kind).toBe('status');
    if (failed.payload?.kind !== 'status') throw new Error('attendu status');
    expect(failed.payload.status).toMatchObject({ orderId: 'ORD-1', status: 'FAILED' });

    const paused = parseGranularWebhook({ ...base, event: 'subscription_paused', order_id: 'ORD-1' });
    expect(paused.payload?.kind).toBe('status');
    if (paused.payload?.kind !== 'status') throw new Error('attendu status');
    expect(paused.payload.status.status).toBe('CANCELLED');
  });

  it('retourne payload null et non incomplet pour les événements non commande', () => {
    const parsed = parseGranularWebhook({ ...base, event: 'cart_abandoned' });
    expect(parsed.payload).toBeNull();
    expect(parsed.incomplete).toBe(false);
  });

  it('gère les chemins imbriqués (order.id, customer.email)', () => {
    const parsed = parseGranularWebhook({
      ...base,
      event: 'order_created',
      order: { id: 'ORD-9' },
      customer: { email: 'anna@example.com' },
      amount: 9900,
      currency: 'EUR',
    });
    expect(parsed.payload?.kind).toBe('order');
    if (parsed.payload?.kind !== 'order') throw new Error('attendu order');
    expect(parsed.payload.order.externalId).toBe('ORD-9');
    expect(parsed.payload.order.email).toBe('anna@example.com');
  });
});

// ============================================================
// applyOrder
// ============================================================

describe('applyOrder', () => {
  it('crée la commande, rattache l’étudiant par email et crée le paiement', async () => {
    const { db, store } = createFakeDb({
      student: [
        { id: 's1', firstName: 'Jean', lastName: 'Dupont', email: 'jean@example.com' },
      ],
    });

    const result = await applyOrder(db, {
      externalId: 'ORD-1',
      email: 'JEAN@example.com',
      firstName: 'Jean',
      lastName: 'Dupont',
      amountCents: 49900,
      currency: 'EUR',
      status: 'PAID',
    });

    expect(result.paymentCreated).toBe(true);
    expect(store.order).toHaveLength(1);
    expect(store.order[0].studentId).toBe('s1');
    expect(store.payment).toHaveLength(1);
    expect(store.payment[0]).toMatchObject({ orderId: store.order[0].id, method: 'THRIVECART', amountCents: 49900 });
  });

  it('ne crée pas de paiement pour une commande en attente', async () => {
    const { db, store } = createFakeDb({});
    await applyOrder(db, { externalId: 'ORD-2', amountCents: 1000, currency: 'EUR', status: 'PENDING' });
    expect(store.payment).toHaveLength(0);
  });

  it('met à jour une commande existante sans dupliquer le paiement', async () => {
    const { db, store } = createFakeDb({
      student: [{ id: 's1', firstName: 'Jean', lastName: 'Dupont', email: 'jean@example.com' }],
      order: [{ id: 'o1', externalId: 'ORD-1', studentId: 's1', amountCents: 1000, currency: 'EUR', status: 'PENDING' }],
      payment: [{ id: 'p1', orderId: 'o1', amountCents: 1000, method: 'THRIVECART' }],
    });

    const result = await applyOrder(db, {
      externalId: 'ORD-1',
      email: 'jean@example.com',
      amountCents: 1000,
      currency: 'EUR',
      status: 'PAID',
    });

    expect(result.order.studentId).toBe('s1');
    expect(store.order).toHaveLength(1);
    expect(store.payment).toHaveLength(1);
    expect(store.order[0].status).toBe('PAID');
  });

  it('ne remplace pas un étudiant déjà rattaché', async () => {
    const { db, store } = createFakeDb({
      student: [
        { id: 's1', email: 'jean@example.com' },
        { id: 's2', email: 'autre@example.com' },
      ],
      order: [{ id: 'o1', externalId: 'ORD-1', studentId: 's2', amountCents: 1000, currency: 'EUR', status: 'PAID' }],
    });

    await applyOrder(db, {
      externalId: 'ORD-1',
      email: 'jean@example.com',
      amountCents: 1000,
      currency: 'EUR',
      status: 'PAID',
    });

    expect(store.order[0].studentId).toBe('s2');
  });
});

// ============================================================
// applyRefund
// ============================================================

describe('applyRefund', () => {
  it('crée le remboursement et marque la commande REFUNDED', async () => {
    const { db, store } = createFakeDb({
      order: [{ id: 'o1', externalId: 'ORD-1', amountCents: 49900, currency: 'EUR', status: 'PAID' }],
    });

    const result = await applyRefund(db, {
      orderId: 'ORD-1',
      amountCents: 49900,
      refundedAt: new Date('2025-01-20T00:00:00Z'),
      externalId: 'ref_1',
    });

    expect(result.refundCreated).toBe(true);
    expect(store.refund).toHaveLength(1);
    expect(store.order[0].status).toBe('REFUNDED');
  });

  it('marque PARTIALLY_REFUNDED pour un remboursement partiel', async () => {
    const { db, store } = createFakeDb({
      order: [{ id: 'o1', externalId: 'ORD-1', amountCents: 49900, currency: 'EUR', status: 'PAID' }],
    });

    await applyRefund(db, { orderId: 'ORD-1', amountCents: 10000, refundedAt: new Date(), externalId: 'ref_2' });

    expect(store.refund).toHaveLength(1);
    expect(store.order[0].status).toBe('PARTIALLY_REFUNDED');
  });

  it('ignore un remboursement déjà appliqué (externalId unique)', async () => {
    const { db, store } = createFakeDb({
      order: [{ id: 'o1', externalId: 'ORD-1', amountCents: 49900, currency: 'EUR', status: 'REFUNDED' }],
      refund: [{ id: 'r1', orderId: 'o1', externalId: 'ref_1', amountCents: 49900 }],
    });

    const result = await applyRefund(db, { orderId: 'ORD-1', amountCents: 49900, refundedAt: new Date(), externalId: 'ref_1' });

    expect(result.refundCreated).toBe(false);
    expect(store.refund).toHaveLength(1);
  });

  it('lève une erreur pour une commande inconnue', async () => {
    const { db } = createFakeDb({});
    await expect(
      applyRefund(db, { orderId: 'ORD-X', amountCents: 1000, refundedAt: new Date() }),
    ).rejects.toThrow('Commande ThriveCart inconnue');
  });
});

// ============================================================
// searchStudentsByQuery
// ============================================================

describe('searchStudentsByQuery', () => {
  const students = [
    { id: 's1', firstName: 'Jean', lastName: 'Dupont', email: 'jean@example.com', isArchived: false },
    { id: 's2', firstName: 'Anna', lastName: 'Martin', email: 'anna@example.com', isArchived: false },
    { id: 's3', firstName: 'Hugo', lastName: 'Dupont', email: 'hugo@example.com', isArchived: false },
    { id: 's4', firstName: 'Old', lastName: 'Dupont', email: 'old@example.com', isArchived: true },
  ];

  it('trouve par prénom, nom ou email, insensible à la casse, sans les archivés', async () => {
    const { db } = createFakeDb({ student: students });

    expect((await searchStudentsByQuery(db, 'ANNA')).map((s) => s.id)).toEqual(['s2']);
    expect((await searchStudentsByQuery(db, 'dupont')).map((s) => s.id).sort()).toEqual(['s1', 's3']);
    expect((await searchStudentsByQuery(db, 'ANNA@example.com')).map((s) => s.id)).toEqual(['s2']);
  });

  it('retourne une liste vide pour une requête vide', async () => {
    const { db } = createFakeDb({ student: students });
    expect(await searchStudentsByQuery(db, '  ')).toEqual([]);
  });

  it('respecte la limite', async () => {
    const { db } = createFakeDb({ student: students });
    const result = await searchStudentsByQuery(db, 'd', 1);
    expect(result).toHaveLength(1);
  });
});

// ============================================================
// fetchThriveCartTransactions
// ============================================================

describe('fetchThriveCartTransactions', () => {
  it('appelle l’endpoint avec le bearer token et parse la réponse', async () => {
    const fetchImpl = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        transactions: [{ order_id: 'ORD-1', amount: 49900, currency: 'EUR', status: 'paid' }],
        meta: { total: 1 },
      }),
    }));

    const result = await fetchThriveCartTransactions('key_123', { query: 'jean@example.com' }, { fetchImpl: fetchImpl as unknown as typeof fetch });

    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain(THRIVECART_BASE_URL);
    expect(url).toContain('query=jean%40example.com');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer key_123' });
    expect(result.transactions[0].order_id).toBe('ORD-1');
    expect(result.meta.total).toBe(1);
  });

  it('borne perPage à 100', async () => {
    const fetchImpl = vi.fn(async () => ({ ok: true, json: async () => ({ transactions: [], meta: { total: 0 } }) }));
    await fetchThriveCartTransactions('k', { perPage: 500 }, { fetchImpl: fetchImpl as unknown as typeof fetch });
    const [url] = fetchImpl.mock.calls[0] as unknown as [string];
    expect(url).toContain('perPage=100');
  });

  it('lève une erreur sur réponse HTTP en échec ou erreur API', async () => {
    const bad = vi.fn(async () => ({ ok: false, status: 429 }));
    await expect(
      fetchThriveCartTransactions('k', {}, { fetchImpl: bad as unknown as typeof fetch }),
    ).rejects.toThrow('HTTP 429');

    const apiError = vi.fn(async () => ({ ok: true, json: async () => ({ error: 'Invalid API key' }) }));
    await expect(
      fetchThriveCartTransactions('k', {}, { fetchImpl: apiError as unknown as typeof fetch }),
    ).rejects.toThrow('Invalid API key');
  });
});

// ============================================================
// applyOrderStatus
// ============================================================

describe('applyOrderStatus', () => {
  it('met à jour le statut de la commande trouvée', async () => {
    const { db, store } = createFakeDb({
      order: [{ id: 'o1', externalId: 'ORD-1', amountCents: 49900, currency: 'EUR', status: 'PAID' }],
    });

    await applyOrderStatus(db, { orderId: 'ORD-1', status: 'FAILED' });
    expect(store.order[0].status).toBe('FAILED');
  });

  it('lève une erreur pour une commande inconnue', async () => {
    const { db } = createFakeDb({});
    await expect(applyOrderStatus(db, { orderId: 'ORD-X', status: 'CANCELLED' })).rejects.toThrow(
      'Commande ThriveCart inconnue',
    );
  });
});

// ============================================================
// transactionToPayload
// ============================================================

describe('transactionToPayload', () => {
  it('construit un payload order pour une transaction non refund', () => {
    const { kind, payload } = transactionToPayload({
      order_id: 'ORD-1',
      item_name: 'React Avancé',
      amount: 49900,
      currency: 'EUR',
      status: 'paid',
      customer_email: 'jean@example.com',
    });

    expect(kind).toBe('order');
    expect(payload.kind).toBe('order');
    if (payload.kind !== 'order') throw new Error('attendu order');
    expect(payload.order).toMatchObject({ externalId: 'ORD-1', amountCents: 49900, currency: 'EUR' });
  });

  it('construit un payload refund pour une transaction type refund', () => {
    const { kind, payload } = transactionToPayload({
      order_id: 'ORD-1',
      amount: 10000,
      transaction_type: 'refund',
    });

    expect(kind).toBe('refund');
    expect(payload.kind).toBe('refund');
    if (payload.kind !== 'refund') throw new Error('attendu refund');
    expect(payload.refund.orderId).toBe('ORD-1');
    expect(payload.refund.amountCents).toBe(10000);
  });

  it('mappe une transaction API réelle (client imbriqué, pas de status)', () => {
    const { kind, payload } = transactionToPayload({
      order_id: '43189398',
      item_name: 'Graphic for Good',
      amount: 17280,
      currency: 'EUR',
      transaction_type: 'rebill',
      date: '2026-12-02',
      time: '2026-12-02 10:30:27',
      customer: {
        email: 'anais@example.com',
        'first name': 'Anaïs',
        'last name': 'Canevet',
      },
    });

    expect(kind).toBe('order');
    if (payload.kind !== 'order') throw new Error('attendu order');
    expect(payload.order).toMatchObject({
      externalId: '43189398',
      email: 'anais@example.com',
      firstName: 'Anaïs',
      lastName: 'Canevet',
      productName: 'Graphic for Good',
      productExternalId: undefined,
      amountCents: 17280,
      currency: 'EUR',
      status: 'PAID',
    });
    expect(payload.order.orderedAt?.getTime()).toBe(new Date('2026-12-02 10:30:27').getTime());
  });

  it('déduit un statut PAID pour une charge/rebill sans champ status', () => {
    const { payload } = transactionToPayload({
      order_id: 'ORD-2',
      transaction_type: 'charge',
      amount: 1000,
    });
    if (payload.kind !== 'order') throw new Error('attendu order');
    expect(payload.order.status).toBe('PAID');
  });

  it('préfère les champs plats quand le client imbriqué est absent', () => {
    const { payload } = transactionToPayload({
      order_id: 'ORD-3',
      transaction_type: 'charge',
      amount: 1000,
      customer_first_name: 'Marc',
      customer_last_name: 'Durand',
      customer_email: 'marc@example.com',
    });
    if (payload.kind !== 'order') throw new Error('attendu order');
    expect(payload.order).toMatchObject({
      email: 'marc@example.com',
      firstName: 'Marc',
      lastName: 'Durand',
    });
  });
});

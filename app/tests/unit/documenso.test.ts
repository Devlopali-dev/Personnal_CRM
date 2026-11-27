import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/config', () => ({
  config: {
    get documensoApiUrl() {
      return process.env.DOCUMENSO_API_URL ?? 'https://app.documenso.com/api/v2';
    },
    get documensoApiToken() {
      return process.env.DOCUMENSO_API_TOKEN ?? '';
    },
    get documensoWebhookSecret() {
      return process.env.DOCUMENSO_WEBHOOK_SECRET ?? '';
    },
  },
}));

import { isDocumensoConfigured, renderPdf, sendForSignature } from '@/lib/documenso-core';

const PDF_SIGNATURE = /^%PDF/;

const baseInput = {
  pdf: Buffer.from('%PDF-1.4 fake'),
  filename: 'convention.pdf',
  title: 'Convention',
  externalId: 'signature-id',
  signer: { email: 'a@b.c', name: 'Alice' },
};

function jsonResponse(status: number, data: unknown): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('documenso core', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.DOCUMENSO_API_TOKEN;
  });

  it('isDocumensoConfigured is false without a token', () => {
    expect(isDocumensoConfigured()).toBe(false);
  });

  it('isDocumensoConfigured is true with a token', () => {
    process.env.DOCUMENSO_API_TOKEN = 'dm_token';
    expect(isDocumensoConfigured()).toBe(true);
  });

  it('renderPdf produces a valid PDF buffer', async () => {
    const pdf = await renderPdf('Convention entre {{organisme}} et {{nom}} {{prenom}}', {
      organisme: 'Eco',
      nom: 'Durand',
      prenom: 'Alice',
    });
    expect(pdf).toBeInstanceOf(Buffer);
    expect(pdf.subarray(0, 5).toString()).toMatch(PDF_SIGNATURE);
  });

  it('sendForSignature degrades gracefully without a token', async () => {
    const fetchImpl = vi.fn();
    const result = await sendForSignature(baseInput, fetchImpl);
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(result).toEqual({ ok: false, error: expect.stringContaining('DOCUMENSO_API_TOKEN') });
  });

  it('sendForSignature creates and distributes the envelope', async () => {
    process.env.DOCUMENSO_API_TOKEN = 'dm_token';
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(200, { id: 'env_123' }))
      .mockResolvedValueOnce(jsonResponse(200, { ok: true }));

    const result = await sendForSignature(baseInput, fetchImpl);

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(fetchImpl.mock.calls[0][0]).toBe('https://app.documenso.com/api/v2/envelope/create');
    const form = fetchImpl.mock.calls[0][1].body as FormData;
    const payload = JSON.parse(String(form.get('payload'))) as { externalId: string; title: string };
    expect(payload.externalId).toBe('signature-id');
    expect(payload.title).toBe('Convention');
    expect(fetchImpl.mock.calls[1][0]).toBe('https://app.documenso.com/api/v2/envelope/distribute');
    expect(fetchImpl.mock.calls[1][1].body).toBe(JSON.stringify({ envelopeId: 'env_123' }));
    expect(result).toEqual({ ok: true, envelopeId: 'env_123' });
  });

  it('sendForSignature returns the error message on create failure', async () => {
    process.env.DOCUMENSO_API_TOKEN = 'dm_token';
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(400, { message: 'Bad request' }));

    const result = await sendForSignature(baseInput, fetchImpl);
    expect(result).toEqual({ ok: false, error: expect.stringContaining('Bad request') });
  });

  it('sendForSignature returns the error message on distribute failure', async () => {
    process.env.DOCUMENSO_API_TOKEN = 'dm_token';
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(200, { id: 'env_123' }))
      .mockResolvedValueOnce(jsonResponse(500, { error: 'boom' }));

    const result = await sendForSignature(baseInput, fetchImpl);
    expect(result).toEqual({ ok: false, error: expect.stringContaining('boom') });
  });
});

import 'server-only';

import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { getSetting } from '@/lib/settings';

const FIELD_POSITION = { page: 1, positionX: 30, positionY: 700, width: 30, height: 5 };

export type SignerInput = {
  email: string;
  name?: string;
};

export type SendForSignatureInput = {
  pdf: Buffer;
  filename: string;
  title: string;
  externalId: string;
  signer: SignerInput;
};

export type SendForSignatureResult =
  | { ok: true; envelopeId: string }
  | { ok: false; error: string };

export async function isDocumensoConfigured(): Promise<boolean> {
  return Boolean(await getSetting('DOCUMENSO_API_TOKEN'));
}

export async function renderPdf(
  body: string,
  variables: Record<string, string> = {},
): Promise<Buffer> {
  const text = Object.entries(variables).reduce(
    (acc, [key, value]) => acc.replaceAll(`{{${key}}}`, value),
    body,
  );

  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const margin = 50;
  const lineHeight = 16;
  const titleHeight = 70;

  const pageHeight = 842;

  let page = doc.addPage();
  let y = pageHeight - titleHeight - lineHeight;

  page.setFont(bold);
  page.setFontSize(16);
  page.drawText('Document', { x: margin, y, color: rgb(0.067, 0.09, 0.15) });
  y -= lineHeight * 2;

  page.setFont(font);
  page.setFontSize(11);

  const maxWidth = page.getWidth() - margin * 2;

  function ensureSpace() {
    if (y > margin) return;
    page = doc.addPage();
    y = pageHeight - margin - lineHeight;
  }

  for (const rawLine of text.split('\n')) {
    if (rawLine === '') {
      ensureSpace();
      y -= lineHeight;
      continue;
    }
    for (const line of wrap(font, rawLine, maxWidth, 11)) {
      ensureSpace();
      page.drawText(line, { x: margin, y, size: 11, color: rgb(0.216, 0.247, 0.318) });
      y -= lineHeight;
    }
  }

  const bytes = await doc.save();
  return Buffer.from(bytes);
}

function wrap(font: { widthOfTextAtSize(text: string, size: number): number }, text: string, maxWidth: number, size: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

async function createEnvelope(
  fetchImpl: typeof fetch,
  input: SendForSignatureInput,
  apiUrl: string,
  apiToken: string,
): Promise<{ ok: true; envelopeId: string } | { ok: false; error: string }> {
  const form = new FormData();
  form.append(
    'payload',
    JSON.stringify({
      type: 'DOCUMENT',
      title: input.title,
      externalId: input.externalId,
      recipients: [
        {
          email: input.signer.email,
          name: input.signer.name ?? input.signer.email,
          role: 'SIGNER',
          signingOrder: 1,
          fields: [
            { identifier: 0, type: 'SIGNATURE', ...FIELD_POSITION },
            { identifier: 0, type: 'DATE', page: 1, positionX: 62, positionY: 700, width: 20, height: 3 },
          ],
        },
      ],
      meta: {
        subject: `Veuillez signer : ${input.title}`,
        message: 'Veuillez consulter et signer le document joint.',
      },
    }),
  );
  form.append('files', new Blob([new Uint8Array(input.pdf)], { type: 'application/pdf' }), input.filename);

  let response: Response;
  try {
    response = await fetchImpl(`${apiUrl}/envelope/create`, {
      method: 'POST',
      headers: { Authorization: apiToken },
      body: form,
    });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur réseau lors de la création de l’enveloppe.',
    };
  }

  if (!response.ok) {
    const message = await safeError(response);
    return { ok: false, error: `Création de l’enveloppe échouée (${response.status}) : ${message}` };
  }

  const body = (await response.json()) as { id?: string };
  if (!body.id) return { ok: false, error: 'Réponse Documenso sans identifiant d’enveloppe.' };

  return { ok: true, envelopeId: body.id };
}

async function distributeEnvelope(
  fetchImpl: typeof fetch,
  envelopeId: string,
  apiUrl: string,
  apiToken: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  let response: Response;
  try {
    response = await fetchImpl(`${apiUrl}/envelope/distribute`, {
      method: 'POST',
      headers: { Authorization: apiToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ envelopeId }),
    });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur réseau lors de l’envoi de l’enveloppe.',
    };
  }

  if (!response.ok) {
    const message = await safeError(response);
    return { ok: false, error: `Envoi de l’enveloppe échoué (${response.status}) : ${message}` };
  }

  return { ok: true };
}

async function safeError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { message?: string; error?: string };
    return data.message ?? data.error ?? response.statusText;
  } catch {
    return response.statusText;
  }
}

export async function sendForSignature(
  input: SendForSignatureInput,
  fetchImpl: typeof fetch = fetch,
): Promise<SendForSignatureResult> {
  if (!(await isDocumensoConfigured())) {
    return { ok: false, error: 'Documenso non configuré (DOCUMENSO_API_TOKEN manquant).' };
  }

  const [apiUrl, apiToken] = await Promise.all([
    getSetting('DOCUMENSO_API_URL'),
    getSetting('DOCUMENSO_API_TOKEN'),
  ]);

  const created = await createEnvelope(fetchImpl, input, apiUrl, apiToken);
  if (!created.ok) return created;

  const distributed = await distributeEnvelope(fetchImpl, created.envelopeId, apiUrl, apiToken);
  if (!distributed.ok) return distributed;

  return { ok: true, envelopeId: created.envelopeId };
}

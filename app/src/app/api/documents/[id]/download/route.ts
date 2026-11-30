import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { Readable } from 'node:stream';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { config } from '@/lib/config';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await requirePermission('document.read');

  const { id } = await params;
  const document = await prisma.document.findUnique({ where: { id } });
  if (!document) {
    return new NextResponse('Document introuvable.', { status: 404 });
  }

  const baseDir = config.storageDir;
  const filePath = isAbsolute(document.filePath)
    ? document.filePath
    : join(baseDir, document.filePath.replace(/^\/+/, ''));

  if (!filePath.startsWith(baseDir)) {
    return new NextResponse('Chemin invalide.', { status: 400 });
  }

  let size: number;
  try {
    const info = await stat(filePath);
    if (!info.isFile()) throw new Error('not a file');
    size = info.size;
  } catch {
    return new NextResponse('Fichier introuvable.', { status: 404 });
  }

  const stream = Readable.toWeb(createReadStream(filePath)) as unknown as ReadableStream;

  return new NextResponse(stream, {
    headers: {
      'Content-Type': document.mimeType || 'application/octet-stream',
      'Content-Length': String(size),
      'Content-Disposition': `inline; filename="${document.fileName.replace(/"/g, '')}"`,
      'Cache-Control': 'no-store',
    },
  });
}

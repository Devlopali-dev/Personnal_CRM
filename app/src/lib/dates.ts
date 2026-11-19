import { config } from './config';

const fmt = (opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('fr-FR', { timeZone: config.timezone, ...opts });

export function fmtDate(d: Date | string | null | undefined): string {
  if (!d) return '—';
  return fmt({ day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(d));
}

export function fmtDateLong(d: Date | string | null | undefined): string {
  if (!d) return '—';
  return fmt({ dateStyle: 'long' }).format(new Date(d));
}

export function fmtDateTime(d: Date | string | null | undefined): string {
  if (!d) return '—';
  return fmt({ dateStyle: 'long', timeStyle: 'short' }).format(new Date(d));
}

export function fmtDateTimeShort(d: Date | string | null | undefined): string {
  if (!d) return '—';
  return fmt({
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(d));
}

export function fmtTime(d: Date | string | null | undefined): string {
  if (!d) return '—';
  return fmt({ hour: '2-digit', minute: '2-digit' }).format(new Date(d));
}

export const DELIVERY_STATUS_LABELS: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  PENDING: { label: 'En attente', tone: 'blue' },
  SUCCESS: { label: '✓ Livré', tone: 'green' },
  FAILED: { label: '⚠ Échec', tone: 'red' },
  GIVEN_UP: { label: '✖ Abandonné', tone: 'slate' },
};

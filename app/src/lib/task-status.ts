export const TASK_STATUS_LABELS: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  PENDING: { label: 'En attente', tone: 'blue' },
  RUNNING: { label: 'En cours', tone: 'amber' },
  SUCCESS: { label: '✓ Terminé', tone: 'green' },
  FAILED: { label: '⚠ Échec', tone: 'red' },
  GIVEN_UP: { label: '✖ Abandonné', tone: 'slate' },
};

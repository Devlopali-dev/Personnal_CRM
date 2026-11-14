import { describe, it, expect } from 'vitest';
import { Role, can, hasAny, ROLE_PERMISSIONS } from '@/lib/rbac';

describe('can()', () => {
  it('gives ADMIN every permission', () => {
    for (const permission of ROLE_PERMISSIONS[Role.ADMIN]) {
      expect(can(Role.ADMIN, permission)).toBe(true);
    }
  });

  it('lets TRAINER read sessions but not write billing', () => {
    expect(can(Role.TRAINER, 'session.read')).toBe(true);
    expect(can(Role.TRAINER, 'session.write')).toBe(true);
    expect(can(Role.TRAINER, 'billing.write')).toBe(false);
  });

  it('lets ASSISTANT handle enrollments and billing but not admin', () => {
    expect(can(Role.ASSISTANT, 'enrollment.write')).toBe(true);
    expect(can(Role.ASSISTANT, 'billing.write')).toBe(true);
    expect(can(Role.ASSISTANT, 'admin.read')).toBe(false);
  });

  it('restricts STUDENT to read + questionnaires', () => {
    expect(can(Role.STUDENT, 'dashboard.read')).toBe(true);
    expect(can(Role.STUDENT, 'questionnaire.write')).toBe(true);
    expect(can(Role.STUDENT, 'billing.read')).toBe(false);
    expect(can(Role.STUDENT, 'admin.read')).toBe(false);
  });
});

describe('hasAny()', () => {
  it('returns true when the role holds at least one permission', () => {
    expect(hasAny(Role.STUDENT, ['admin.read', 'document.read'])).toBe(true);
  });

  it('returns false when the role holds none', () => {
    expect(hasAny(Role.STUDENT, ['admin.read', 'billing.write'])).toBe(false);
  });
});

describe('ROLE_PERMISSIONS integrity', () => {
  it('defines an entry for every role', () => {
    for (const role of Object.values(Role)) {
      expect(Array.isArray(ROLE_PERMISSIONS[role])).toBe(true);
      expect(ROLE_PERMISSIONS[role].length).toBeGreaterThan(0);
    }
  });

  it('ADMIN is a superset of every other role', () => {
    const admin = new Set(ROLE_PERMISSIONS[Role.ADMIN]);
    for (const role of [Role.TRAINER, Role.ASSISTANT, Role.STUDENT]) {
      for (const p of ROLE_PERMISSIONS[role]) {
        expect(admin.has(p)).toBe(true);
      }
    }
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mocks } = vi.hoisted(() => ({
  mocks: {
    Resend: vi.fn(),
  },
}));

vi.mock('resend', () => ({
  Resend: mocks.Resend,
}));

vi.mock('@/lib/config', () => ({
  config: {
    get resendApiKey() {
      return process.env.RESEND_API_KEY ?? '';
    },
    get emailFrom() {
      return process.env.EMAIL_FROM ?? 'ERP Formation <onboarding@resend.dev>';
    },
  },
}));

import { sendEmail, isEmailProviderConfigured } from '@/lib/email';

describe('email service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.RESEND_API_KEY;
    delete (globalThis as unknown as { resend?: unknown }).resend;
  });

  it('isEmailProviderConfigured is false without an API key', () => {
    expect(isEmailProviderConfigured()).toBe(false);
  });

  it('isEmailProviderConfigured is true with an API key', () => {
    process.env.RESEND_API_KEY = 're_test';
    expect(isEmailProviderConfigured()).toBe(true);
  });

  it('sendEmail degrades gracefully without an API key', async () => {
    const result = await sendEmail({ to: 'a@b.c', subject: 'S', text: 'T' });
    expect(mocks.Resend).not.toHaveBeenCalled();
    expect(result.ok).toBe(false);
  });

  it('sendEmail returns the external id on success', async () => {
    process.env.RESEND_API_KEY = 're_test';
    const send = vi.fn().mockResolvedValue({ data: { id: 'msg_123' }, error: null });
    mocks.Resend.mockImplementation(function () { return { emails: { send } }; });

    const result = await sendEmail({ to: 'a@b.c', subject: 'S', text: 'T' });
    expect(mocks.Resend).toHaveBeenCalledWith('re_test');
    expect(send).toHaveBeenCalledWith({
      from: 'ERP Formation <onboarding@resend.dev>',
      to: 'a@b.c',
      subject: 'S',
      text: 'T',
    });
    expect(result).toEqual({ ok: true, externalId: 'msg_123' });
  });

  it('sendEmail returns the error message on provider failure', async () => {
    process.env.RESEND_API_KEY = 're_test';
    const send = vi.fn().mockResolvedValue({ data: null, error: { message: 'Domain not verified' } });
    mocks.Resend.mockImplementation(function () { return { emails: { send } }; });

    const result = await sendEmail({ to: 'a@b.c', subject: 'S', text: 'T' });
    expect(result).toEqual({ ok: false, error: 'Domain not verified' });
  });

  it('sendEmail catches thrown exceptions', async () => {
    process.env.RESEND_API_KEY = 're_test';
    const send = vi.fn().mockRejectedValue(new Error('network down'));
    mocks.Resend.mockImplementation(function () { return { emails: { send } }; });

    const result = await sendEmail({ to: 'a@b.c', subject: 'S', text: 'T' });
    expect(result).toEqual({ ok: false, error: 'network down' });
  });
});

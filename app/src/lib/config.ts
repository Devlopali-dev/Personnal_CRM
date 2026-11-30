export const config = {
  get timezone(): string {
    return process.env.ORG_TIMEZONE ?? 'Europe/Paris';
  },
  get appUrl(): string {
    return process.env.APP_URL ?? 'http://localhost:3000';
  },
  get sessionSecret(): string {
    return process.env.SESSION_SECRET ?? 'dev-only-session-secret-change-me-0123456789abcdef';
  },
  get resendApiKey(): string {
    return process.env.RESEND_API_KEY ?? '';
  },
  get emailFrom(): string {
    return process.env.EMAIL_FROM ?? 'ERP Formation <onboarding@resend.dev>';
  },
  get resendWebhookSecret(): string {
    return process.env.RESEND_WEBHOOK_SECRET ?? '';
  },
  get documensoApiUrl(): string {
    return process.env.DOCUMENSO_API_URL ?? 'https://app.documenso.com/api/v2';
  },
  get documensoApiToken(): string {
    return process.env.DOCUMENSO_API_TOKEN ?? '';
  },
  get documensoWebhookSecret(): string {
    return process.env.DOCUMENSO_WEBHOOK_SECRET ?? '';
  },
  get thrivecartAccountId(): string {
    return process.env.THRIVECART_ACCOUNT_ID ?? '';
  },
  get thrivecartApiKey(): string {
    return process.env.THRIVECART_API_KEY ?? '';
  },
  get thrivecartWebhookSecret(): string {
    return process.env.THRIVECART_WEBHOOK_SECRET ?? '';
  },
  get storageDir(): string {
    return process.env.STORAGE_DIR ?? '/app/storage';
  },
};

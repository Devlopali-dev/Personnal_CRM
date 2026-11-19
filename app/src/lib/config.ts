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
};

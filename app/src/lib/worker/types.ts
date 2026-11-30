import type { Task } from '@prisma/client';
import type { SendEmailResult } from '@/lib/email-core';

/**
 * Surface minimale de PrismaClient utilisée par le worker.
 * Permet d'injecter un vrai client (scripts/worker.ts) ou un faux en test.
 * Les signatures restent volontairement souples : le worker ne dépend que
 * des champs qu'il utilise réellement.
 */
export interface PrismaLike {
  $transaction<T>(fn: (tx: PrismaLike) => Promise<T>): Promise<T>;
  $disconnect?(): Promise<void>;

  task: {
    findMany<T = Task>(args: Record<string, unknown>): Promise<T[]>;
    findFirst<T = Task>(args: Record<string, unknown>): Promise<T | null>;
    create<T = Task>(args: Record<string, unknown>): Promise<T>;
    update<T = Task>(args: Record<string, unknown>): Promise<T>;
    updateMany(args: Record<string, unknown>): Promise<{ count: number }>;
  };

  webhookDelivery: {
    findMany<T = unknown>(args: Record<string, unknown>): Promise<T[]>;
    update<T = unknown>(args: Record<string, unknown>): Promise<T>;
    updateMany(args: Record<string, unknown>): Promise<{ count: number }>;
  };

  emailLog: {
    create<T = unknown>(args: Record<string, unknown>): Promise<T>;
  };

  questionnaireResponse: {
    findMany<T = unknown>(args: Record<string, unknown>): Promise<T[]>;
    findUnique<T = unknown>(args: Record<string, unknown>): Promise<T | null>;
    update<T = unknown>(args: Record<string, unknown>): Promise<T>;
    upsert<T = unknown>(args: Record<string, unknown>): Promise<T>;
  };

  student: {
    findFirst<T = unknown>(args: Record<string, unknown>): Promise<T | null>;
    findMany<T = unknown>(args: Record<string, unknown>): Promise<T[]>;
    update<T = unknown>(args: Record<string, unknown>): Promise<T>;
  };

  order: {
    findUnique<T = unknown>(args: Record<string, unknown>): Promise<T | null>;
    create<T = unknown>(args: Record<string, unknown>): Promise<T>;
    update<T = unknown>(args: Record<string, unknown>): Promise<T>;
  };

  payment: {
    findFirst<T = unknown>(args: Record<string, unknown>): Promise<T | null>;
    create<T = unknown>(args: Record<string, unknown>): Promise<T>;
  };

  refund: {
    findFirst<T = unknown>(args: Record<string, unknown>): Promise<T | null>;
    create<T = unknown>(args: Record<string, unknown>): Promise<T>;
  };

  externalEvent: {
    updateMany(args: Record<string, unknown>): Promise<{ count: number }>;
  };

  trainingSession: {
    findMany<T = unknown>(args: Record<string, unknown>): Promise<T[]>;
    findUnique<T = unknown>(args: Record<string, unknown>): Promise<T | null>;
  };

  trainingSurvey: {
    findMany<T = unknown>(args: Record<string, unknown>): Promise<T[]>;
  };

  questionnaireVersion: {
    findFirst<T = unknown>(args: Record<string, unknown>): Promise<T | null>;
  };
}

export type EmailSender = (input: {
  to: string;
  subject: string;
  text: string;
}) => Promise<SendEmailResult>;

export interface HandlerContext {
  prisma: PrismaLike;
  sendEmail: EmailSender;
  appUrl: string;
  emailFrom: string;
}

export type TaskHandler = (task: Task, ctx: HandlerContext) => Promise<void>;

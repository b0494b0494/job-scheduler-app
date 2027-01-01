import { initTRPC } from '@trpc/server';
import type { Cipher } from './crypto.js';
import type { Db } from './db.js';
import type { LlmClient } from './llm.js';

export type Context = { db: Db; llm: LlmClient; cipher: Cipher };

export const t = initTRPC.context<Context>().create();

export const publicProcedure = t.procedure;
export const router = t.router;

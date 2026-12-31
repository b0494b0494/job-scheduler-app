import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { timed } from './timing.js';

const replySchema = z.object({ reply: z.string() });

export const classificationSchema = z.object({
  impression: z.string().default(''),
  attraction: z.string().default(''),
  concern: z.string().default(''),
  aspiration: z.string().default(''),
  next_step: z.string().default(''),
  other: z.string().default(''),
});

export type ChatMessage = { sender: 'user' | 'llm'; text: string };

export function createLlmClient(
  baseUrl = process.env.LLM_SERVICE_URL ?? 'http://localhost:8000',
  fetchImpl: typeof fetch = fetch,
) {
  const post = <T>(path: string, body: unknown, schema: z.ZodType<T>) =>
    timed(`llm ${path}`, () => send(path, body, schema));

  async function send<T>(path: string, body: unknown, schema: z.ZodType<T>): Promise<T> {
    const response = await fetchImpl(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      // llm-service may call the model twice (60s each) for one request
      signal: AbortSignal.timeout(150_000),
    });
    if (response.status === 503) {
      throw new TRPCError({
        code: 'SERVICE_UNAVAILABLE',
        message: 'モデルを準備中です。少し待ってから、もう一度送ってください。',
      });
    }
    if (!response.ok) {
      throw new Error(`LLM service ${path} failed with status ${response.status}`);
    }
    return schema.parse(await response.json());
  }

  return {
    chat: (messages: ChatMessage[]) => post('/chat', { messages }, replySchema),
    rephrase: (text: string) => post('/chat/rephrase', { text }, replySchema),
    deepDive: (text: string) => post('/chat/deep_dive_questions', { text }, replySchema),
    classify: (text: string) => post('/classify-feedback', { text }, classificationSchema),
  };
}

export type LlmClient = ReturnType<typeof createLlmClient>;

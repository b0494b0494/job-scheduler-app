import type { PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { createLlmClient } from '../src/llm';
import { appRouter } from '../src/router';

// Scenarios come from openspec/specs.
function setup(replies: Record<string, unknown> = {}, status = 200) {
  const db = {
    schedule: { findUnique: vi.fn(), findMany: vi.fn().mockResolvedValue([]) },
    feedback: { findUnique: vi.fn(), findMany: vi.fn().mockResolvedValue([]) },
  };
  const fetchMock = vi.fn(async (url: string | URL | Request, _init?: RequestInit) => {
    const path = new URL(String(url)).pathname;
    return new Response(JSON.stringify(replies[path] ?? {}), { status });
  });
  const caller = appRouter.createCaller({
    db: db as unknown as PrismaClient,
    llm: createLlmClient('http://llm.test', fetchMock),
  });
  const sentBody = (call: number) => JSON.parse(String(fetchMock.mock.calls[call]?.[1]?.body));
  return { db, caller, fetchMock, sentBody };
}

describe('schedules', () => {
  it('returns a schedule with its feedback', async () => {
    const { db, caller } = setup();
    db.schedule.findUnique.mockResolvedValue({ id: 1, feedback: { id: 2 } });
    await expect(caller.getScheduleById(1)).resolves.toMatchObject({ feedback: { id: 2 } });
    expect(db.schedule.findUnique).toHaveBeenCalledWith({
      where: { id: 1 },
      include: { feedback: true },
    });
  });

  it('fails with NOT_FOUND for an unknown id', async () => {
    const { db, caller } = setup();
    db.schedule.findUnique.mockResolvedValue(null);
    await expect(caller.getScheduleById(9)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('filters one UTC day', async () => {
    const { db, caller } = setup();
    await caller.getSchedulesByDate('2026-12-31');
    expect(db.schedule.findMany.mock.calls[0]?.[0].where.date).toEqual({
      gte: new Date('2026-12-31T00:00:00Z'),
      lt: new Date('2027-01-01T00:00:00Z'),
    });
  });

  it('rejects a malformed date', async () => {
    const { caller } = setup();
    await expect(caller.getSchedulesByDate('tomorrow')).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    });
  });
});

describe('feedbacks', () => {
  it('returns a feedback with its schedule', async () => {
    const { db, caller } = setup();
    db.feedback.findUnique.mockResolvedValue({ id: 2, schedule: { id: 1 } });
    await expect(caller.getFeedbackById(2)).resolves.toMatchObject({ schedule: { id: 1 } });
  });

  it('fails with NOT_FOUND for an unknown id', async () => {
    const { db, caller } = setup();
    db.feedback.findUnique.mockResolvedValue(null);
    await expect(caller.getFeedbackById(9)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('llm-assist', () => {
  it('relays a chat', async () => {
    const { caller } = setup({ '/chat': { reply: 'なぜですか？' } });
    await expect(caller.chat({ messages: [{ sender: 'user', text: '迷う' }] })).resolves.toEqual({
      reply: 'なぜですか？',
    });
  });

  it('rephrases, then asks about the rephrased text', async () => {
    const { caller, sentBody } = setup({
      '/chat/rephrase': { reply: '整理した文' },
      '/chat/deep_dive_questions': { reply: '1. 質問' },
    });
    const { reply } = await caller.analyzeChat({ text: '長い文' });
    expect(sentBody(1)).toEqual({ text: '整理した文' });
    expect(reply).toContain('整理した文');
    expect(reply).toContain('1. 質問');
  });

  it('returns all six categories', async () => {
    const { caller } = setup({ '/classify-feedback': { impression: '良い' } });
    await expect(caller.classifyFeedback({ text: '面談' })).resolves.toEqual({
      impression: '良い',
      attraction: '',
      concern: '',
      aspiration: '',
      next_step: '',
      other: '',
    });
  });

  it('surfaces a service failure as an error', async () => {
    const { caller } = setup({}, 500);
    await expect(caller.classifyFeedback({ text: '面談' })).rejects.toThrow('status 500');
  });
});

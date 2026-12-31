import type { PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { createLlmClient } from '../src/llm';
import { appRouter } from '../src/router';

// Scenarios come from openspec/specs.
function setup(replies: Record<string, unknown> = {}, status = 200) {
  const db = {
    interview: {
      findUnique: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    message: { create: vi.fn() },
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
  const saved = () => db.message.create.mock.calls.map(([args]) => args.data);
  return { db, caller, fetchMock, sentBody, saved };
}

const row = (overrides: Record<string, unknown> = {}) => ({
  id: 1,
  company: 'A社',
  date: new Date('2026-12-31T00:00:00Z'),
  notes: null,
  impression: null,
  attraction: null,
  concern: null,
  aspiration: null,
  next_step: null,
  other: null,
  messages: [],
  ...overrides,
});

const said = (text: string, sender: 'user' | 'llm' = 'user') => ({ id: 1, sender, text });

describe('interviews', () => {
  it('creates an interview from a company and a date', async () => {
    const { db, caller } = setup();
    db.interview.create.mockResolvedValue(row());
    await expect(
      caller.createInterview({ company: 'A社', date: '2026-12-31' }),
    ).resolves.toMatchObject({ date: '2026-12-31', impression: '', aspiration: '', other: '' });
    expect(db.interview.create).toHaveBeenCalledWith({
      data: { company: 'A社', date: new Date('2026-12-31T00:00:00Z') },
    });
  });

  it('rejects a blank company', async () => {
    const { caller } = setup();
    await expect(
      caller.createInterview({ company: '  ', date: '2026-12-31' }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
  });

  it('lists the newest date first', async () => {
    const { db, caller } = setup();
    await caller.listInterviews();
    expect(db.interview.findMany).toHaveBeenCalledWith({
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
    });
  });

  it('returns an interview with its conversation', async () => {
    const { db, caller } = setup();
    db.interview.findUnique.mockResolvedValue(row({ messages: [said('迷う')] }));
    await expect(caller.getInterview(1)).resolves.toMatchObject({ messages: [{ text: '迷う' }] });
    expect(db.interview.findUnique).toHaveBeenCalledWith({
      where: { id: 1 },
      include: { messages: { orderBy: { id: 'asc' } } },
    });
  });

  it('fails with NOT_FOUND for an unknown id', async () => {
    const { db, caller } = setup();
    db.interview.findUnique.mockResolvedValue(null);
    await expect(caller.getInterview(9)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('updates only the given fields', async () => {
    const { db, caller } = setup();
    db.interview.update.mockResolvedValue(row({ concern: '給与' }));
    await caller.updateInterview({ id: 1, concern: '給与' });
    expect(db.interview.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { concern: '給与', date: undefined },
    });
  });

  it('rejects a value outside the choices', async () => {
    const { caller } = setup();
    await expect(
      caller.updateInterview({ id: 1, aspiration: 'とても高い' as '高め' }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
  });

  it('deletes an interview', async () => {
    const { db, caller } = setup();
    await caller.deleteInterview({ id: 1 });
    expect(db.interview.delete).toHaveBeenCalledWith({ where: { id: 1 } });
  });

  it('saves the message, then the reply', async () => {
    const { db, caller, saved } = setup({ '/chat': { reply: 'なぜですか？' } });
    db.interview.findUnique.mockResolvedValue(row());
    await caller.sendMessage({ id: 1, text: '迷う' });
    expect(saved()).toEqual([
      { interviewId: 1, sender: 'user', text: '迷う' },
      { interviewId: 1, sender: 'llm', text: 'なぜですか？' },
    ]);
  });

  it('keeps the message when the LLM fails', async () => {
    const { db, caller, saved } = setup({}, 500);
    db.interview.findUnique.mockResolvedValue(row());
    await expect(caller.sendMessage({ id: 1, text: '迷う' })).rejects.toThrow('status 500');
    expect(saved()).toEqual([{ interviewId: 1, sender: 'user', text: '迷う' }]);
  });
});

describe('llm-assist', () => {
  it('sends the saved conversation with the new message', async () => {
    const { db, caller, sentBody } = setup({ '/chat': { reply: 'なぜですか？' } });
    db.interview.findUnique.mockResolvedValue(row({ messages: [said('どうでした？', 'llm')] }));
    await expect(caller.sendMessage({ id: 1, text: '迷う' })).resolves.toEqual({
      reply: 'なぜですか？',
    });
    expect(sentBody(0)).toEqual({
      messages: [
        { sender: 'llm', text: 'どうでした？' },
        { sender: 'user', text: '迷う' },
      ],
    });
  });

  it('drops old messages but keeps the new one', async () => {
    const { db, caller, sentBody } = setup({ '/chat': { reply: 'はい' } });
    db.interview.findUnique.mockResolvedValue(row({ messages: [said('あ'.repeat(2000))] }));
    const text = 'い'.repeat(3500);
    await caller.sendMessage({ id: 1, text });
    expect(sentBody(0)).toEqual({ messages: [{ sender: 'user', text }] });
  });

  it('rephrases, then asks about the rephrased text', async () => {
    const { db, caller, sentBody } = setup({
      '/chat/rephrase': { reply: '整理した文' },
      '/chat/deep_dive_questions': { reply: '1. 質問' },
    });
    db.interview.findUnique.mockResolvedValue(row());
    const { reply } = await caller.sendMessage({ id: 1, mode: 'analyze', text: '長い文' });
    expect(sentBody(1)).toEqual({ text: '整理した文' });
    expect(reply).toContain('整理した文');
    expect(reply).toContain('1. 質問');
  });

  it('returns all six categories without saving them', async () => {
    const { db, caller, sentBody } = setup({ '/classify-feedback': { impression: '良い' } });
    db.interview.findUnique.mockResolvedValue(
      row({ messages: [said('面談'), said('なぜ？', 'llm'), said('楽しい')] }),
    );
    await expect(caller.summarizeInterview({ id: 1 })).resolves.toEqual({
      impression: '良い',
      attraction: '',
      concern: '',
      aspiration: '',
      next_step: '',
      other: '',
    });
    expect(sentBody(0)).toEqual({ text: '面談\n楽しい' });
    expect(db.interview.update).not.toHaveBeenCalled();
  });

  it('keeps fields that are already filled', async () => {
    const { db, caller } = setup({
      '/classify-feedback': { impression: '分類結果', concern: '給与' },
    });
    db.interview.findUnique.mockResolvedValue(row({ messages: [said('面談')] }));
    await expect(
      caller.summarizeInterview({ id: 1, current: { impression: '手で書いた' } }),
    ).resolves.toMatchObject({ impression: '手で書いた', concern: '給与' });
  });

  it('needs something the user said', async () => {
    const { db, caller } = setup();
    db.interview.findUnique.mockResolvedValue(row());
    await expect(caller.summarizeInterview({ id: 1 })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    });
  });

  it('surfaces a service failure as an error', async () => {
    const { db, caller } = setup({}, 500);
    db.interview.findUnique.mockResolvedValue(row({ messages: [said('面談')] }));
    await expect(caller.summarizeInterview({ id: 1 })).rejects.toThrow('status 500');
  });
});

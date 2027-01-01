import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { createCipher } from '../src/crypto';
import type { Db } from '../src/db';
import { createLlmClient } from '../src/llm';
import { appRouter } from '../src/router';

// a throwaway key for this run only
const cipher = createCipher(randomBytes(32));

// Scenarios come from openspec/specs and openspec/changes.
function setup(replies: Record<string, unknown> = {}, status = 200) {
  type Order = (row: unknown) => unknown;
  const interview = {
    first: vi.fn(),
    all: vi.fn().mockResolvedValue([]),
    include: vi.fn((_name: string, _refine: (messages: unknown) => unknown) => interview),
    orderBy: vi.fn((_order: Order[]) => interview),
    where: vi.fn((_filter: object) => interview),
    create: vi.fn(),
    updateFirst: vi.fn(),
    deleteFirst: vi.fn().mockResolvedValue({}),
  };
  const db = { Interview: interview, Message: { create: vi.fn() } };
  const fetchMock = vi.fn(async (url: string | URL | Request, _init?: RequestInit) => {
    const path = new URL(String(url)).pathname;
    return new Response(JSON.stringify(replies[path] ?? {}), { status });
  });
  const caller = appRouter.createCaller({
    db: db as unknown as Db,
    llm: createLlmClient('http://llm.test', fetchMock),
    cipher,
  });
  const sentBody = (call: number) => JSON.parse(String(fetchMock.mock.calls[call]?.[1]?.body));
  const saved = () =>
    db.Message.create.mock.calls.map(([data]) => ({
      ...data,
      text: cipher.decrypt('Message.text', data.text),
    }));
  return { db, caller, fetchMock, sentBody, saved };
}

const row = (overrides: Record<string, unknown> = {}) => ({
  id: 1,
  company: 'A社',
  date: '2026-12-31',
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
    db.Interview.create.mockResolvedValue(row());
    await expect(
      caller.createInterview({ company: 'A社', date: '2026-12-31' }),
    ).resolves.toMatchObject({ date: '2026-12-31', impression: '', aspiration: '', other: '' });
    const [data] = db.Interview.create.mock.calls[0] ?? [];
    expect(data.date).toBe('2026-12-31');
    expect(cipher.decrypt('Interview.company', data.company)).toBe('A社');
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
    const column = (name: string) => ({ desc: () => `${name} desc` });
    const orders = db.Interview.orderBy.mock.calls[0]?.[0] ?? [];
    expect(orders.map((order) => order({ date: column('date'), id: column('id') }))).toEqual([
      'date desc',
      'id desc',
    ]);
  });

  it('returns an interview with its conversation', async () => {
    const { db, caller } = setup();
    db.Interview.first.mockResolvedValue(row({ messages: [said('迷う')] }));
    await expect(caller.getInterview(1)).resolves.toMatchObject({ messages: [{ text: '迷う' }] });
    expect(db.Interview.first).toHaveBeenCalledWith({ id: 1 });
    const orderBy = vi.fn((order: (m: unknown) => unknown) =>
      order({ id: { asc: () => 'id asc' } }),
    );
    db.Interview.include.mock.calls[0]?.[1]({ orderBy });
    expect(orderBy).toHaveReturnedWith('id asc');
  });

  it('fails with NOT_FOUND for an unknown id', async () => {
    const { db, caller } = setup();
    db.Interview.first.mockResolvedValue(null);
    await expect(caller.getInterview(9)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('updates only the given fields', async () => {
    const { db, caller } = setup();
    db.Interview.updateFirst.mockResolvedValue(row({ concern: '給与' }));
    await caller.updateInterview({ id: 1, concern: '給与' });
    expect(db.Interview.where).toHaveBeenCalledWith({ id: 1 });
    const [data] = db.Interview.updateFirst.mock.calls[0] ?? [];
    expect(Object.keys(data)).toEqual(['concern']);
    expect(cipher.decrypt('Interview.concern', data.concern)).toBe('給与');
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
    expect(db.Interview.where).toHaveBeenCalledWith({ id: 1 });
    expect(db.Interview.deleteFirst).toHaveBeenCalled();
  });

  it('saves the message, then the reply', async () => {
    const { db, caller, saved } = setup({ '/chat': { reply: 'なぜですか？' } });
    db.Interview.first.mockResolvedValue(row());
    await caller.sendMessage({ id: 1, text: '迷う' });
    expect(saved()).toEqual([
      { interviewId: 1, sender: 'user', text: '迷う' },
      { interviewId: 1, sender: 'llm', text: 'なぜですか？' },
    ]);
  });

  it('says the model is getting ready on 503', async () => {
    const { db, caller } = setup({}, 503);
    db.Interview.first.mockResolvedValue(row());
    await expect(caller.sendMessage({ id: 1, text: '迷う' })).rejects.toThrow('モデルを準備中です');
  });

  it('keeps the message when the LLM fails', async () => {
    const { db, caller, saved } = setup({}, 500);
    db.Interview.first.mockResolvedValue(row());
    await expect(caller.sendMessage({ id: 1, text: '迷う' })).rejects.toThrow('status 500');
    expect(saved()).toEqual([{ interviewId: 1, sender: 'user', text: '迷う' }]);
  });
});

describe('llm-assist', () => {
  it('sends the saved conversation with the new message', async () => {
    const { db, caller, sentBody } = setup({ '/chat': { reply: 'なぜですか？' } });
    db.Interview.first.mockResolvedValue(row({ messages: [said('どうでした？', 'llm')] }));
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

  it('logs how long each step took, without what was said', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const { db, caller } = setup({ '/chat': { reply: '返事' } });
    db.Interview.first.mockResolvedValue(row());
    await caller.sendMessage({ id: 1, text: '秘密の話' });
    const lines = log.mock.calls.map(([line]) => String(line));
    log.mockRestore();
    expect(lines.map((line) => line.replace(/ \d+ms/, ''))).toEqual([
      'timing db read ok',
      'timing db save user ok',
      'timing llm /chat ok',
      'timing db save reply ok',
    ]);
  });

  it('drops old messages but keeps the new one', async () => {
    const { db, caller, sentBody } = setup({ '/chat': { reply: 'はい' } });
    db.Interview.first.mockResolvedValue(row({ messages: [said('あ'.repeat(2000))] }));
    const text = 'い'.repeat(3500);
    await caller.sendMessage({ id: 1, text });
    expect(sentBody(0)).toEqual({ messages: [{ sender: 'user', text }] });
  });

  it('rephrases, then asks about the rephrased text', async () => {
    const { db, caller, sentBody } = setup({
      '/chat/rephrase': { reply: '整理した文' },
      '/chat/deep_dive_questions': { reply: '1. 質問' },
    });
    db.Interview.first.mockResolvedValue(row());
    const { reply } = await caller.sendMessage({ id: 1, mode: 'analyze', text: '長い文' });
    expect(sentBody(1)).toEqual({ text: '整理した文' });
    expect(reply).toContain('整理した文');
    expect(reply).toContain('1. 質問');
  });

  it.each([
    ['整理した文', '整理した文。'],
    ['整理した文。', '整理した文。'],
    ['どうする？', 'どうする？'],
  ])('ends the rephrased %s with one mark', async (rephrased, ended) => {
    const { db, caller } = setup({
      '/chat/rephrase': { reply: rephrased },
      '/chat/deep_dive_questions': { reply: '1. 質問' },
    });
    db.Interview.first.mockResolvedValue(row());
    const { reply } = await caller.sendMessage({ id: 1, mode: 'analyze', text: '長い文' });
    expect(reply).toBe(`こんな感じですね、${ended}\n\n1. 質問`);
  });

  it('returns all six categories without saving them', async () => {
    const { db, caller, sentBody } = setup({ '/classify-feedback': { impression: '良い' } });
    db.Interview.first.mockResolvedValue(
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
    expect(db.Interview.updateFirst).not.toHaveBeenCalled();
  });

  it('keeps fields that are already filled', async () => {
    const { db, caller } = setup({
      '/classify-feedback': { impression: '分類結果', concern: '給与' },
    });
    db.Interview.first.mockResolvedValue(row({ messages: [said('面談')] }));
    await expect(
      caller.summarizeInterview({ id: 1, current: { impression: '手で書いた' } }),
    ).resolves.toMatchObject({ impression: '手で書いた', concern: '給与' });
  });

  it('needs something the user said', async () => {
    const { db, caller } = setup();
    db.Interview.first.mockResolvedValue(row());
    await expect(caller.summarizeInterview({ id: 1 })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    });
  });

  it('surfaces a service failure as an error', async () => {
    const { db, caller } = setup({}, 500);
    db.Interview.first.mockResolvedValue(row({ messages: [said('面談')] }));
    await expect(caller.summarizeInterview({ id: 1 })).rejects.toThrow('status 500');
  });
});

describe('encrypted text', () => {
  const columns = ['company', 'notes', 'impression', 'attraction', 'concern', 'other'] as const;
  const sealed = () =>
    Object.fromEntries(
      columns.map((name) => [name, cipher.encrypt(`Interview.${name}`, `${name}の本文`)]),
    );
  const plain = Object.fromEntries(columns.map((name) => [name, `${name}の本文`]));
  const sealedMessage = (text: string) => said(cipher.encrypt('Message.text', text));
  // one changed character inside the ciphertext, after `v1:<iv>:<tag>:`
  const tamper = (stored: string) => {
    const at = stored.lastIndexOf(':') + 1;
    return stored.slice(0, at) + (stored[at] === 'A' ? 'B' : 'A') + stored.slice(at + 1);
  };

  it('stores ciphertext and returns the plain text', async () => {
    const { db, caller } = setup();
    db.Interview.updateFirst.mockImplementation(async (data) => row(data));
    await expect(
      caller.updateInterview({ id: 1, ...plain, aspiration: '高め' }),
    ).resolves.toMatchObject({ ...plain, aspiration: '高め' });
    const [data] = db.Interview.updateFirst.mock.calls[0] ?? [];
    expect(data.aspiration).toBe('高め');
    for (const name of columns) {
      expect(data[name]).toMatch(/^v1:/);
      expect(data[name]).not.toContain('本文');
    }
  });

  it('stores the conversation as ciphertext', async () => {
    const { db, caller } = setup({ '/chat': { reply: '返事' } });
    db.Interview.first.mockResolvedValue(row({ messages: [sealedMessage('前の話')] }));
    await expect(caller.sendMessage({ id: 1, text: '迷う' })).resolves.toEqual({ reply: '返事' });
    for (const [data] of db.Message.create.mock.calls) {
      expect(data.text).toMatch(/^v1:/);
    }
    expect(db.Message.create).toHaveBeenCalledTimes(2);
  });

  it('decrypts what it lists and shows', async () => {
    const { db, caller } = setup();
    db.Interview.all.mockResolvedValue([row(sealed())]);
    db.Interview.first.mockResolvedValue(row({ ...sealed(), messages: [sealedMessage('迷う')] }));
    await expect(caller.listInterviews()).resolves.toMatchObject([plain]);
    await expect(caller.getInterview(1)).resolves.toMatchObject({
      ...plain,
      messages: [{ text: '迷う' }],
    });
  });

  it('sends plain text to the model', async () => {
    const chat = setup({ '/chat': { reply: 'はい' } });
    chat.db.Interview.first.mockResolvedValue(row({ messages: [sealedMessage('前の話')] }));
    await chat.caller.sendMessage({ id: 1, text: '迷う' });
    expect(chat.sentBody(0).messages.map((m: { text: string }) => m.text)).toEqual([
      '前の話',
      '迷う',
    ]);

    const classify = setup({ '/classify-feedback': {} });
    classify.db.Interview.first.mockResolvedValue(
      row({ ...sealed(), messages: [sealedMessage('面談')] }),
    );
    await expect(classify.caller.summarizeInterview({ id: 1 })).resolves.toMatchObject({
      impression: 'impressionの本文',
      other: 'otherの本文',
    });
    expect(classify.sentBody(0)).toEqual({ text: '面談' });
  });

  it('fails when a stored value was tampered with', async () => {
    const { db, caller } = setup();
    const notes = tamper(cipher.encrypt('Interview.notes', 'メモ'));
    db.Interview.first.mockResolvedValue(row({ notes }));
    db.Interview.all.mockResolvedValue([row({ notes })]);
    await expect(caller.getInterview(1)).rejects.toThrow();
    await expect(caller.listInterviews()).rejects.toThrow();

    const text = tamper(cipher.encrypt('Message.text', '迷う'));
    db.Interview.first.mockResolvedValue(row({ messages: [said(text)] }));
    await expect(caller.getInterview(1)).rejects.toThrow();
  });

  it('fails when a value was moved to another column', async () => {
    const { db, caller } = setup();
    db.Interview.first.mockResolvedValue(
      row({ concern: cipher.encrypt('Interview.notes', 'メモ') }),
    );
    await expect(caller.getInterview(1)).rejects.toThrow();
  });
});

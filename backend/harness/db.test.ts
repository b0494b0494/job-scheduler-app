// Black-box checks of every database procedure against a real PostgreSQL.
// It only uses the router and createDb, so it must pass unchanged across ORM upgrades.
import { afterAll, describe, expect, it } from 'vitest';
import { createCipher, loadKey } from '../src/crypto';
import { createDb } from '../src/db';
import { createLlmClient } from '../src/llm';
import { appRouter } from '../src/router';

const { db, close } = createDb(process.env.DATABASE_URL);
afterAll(close);

const sent: unknown[] = [];
let llmDown = false;
const llmFetch = async (url: string | URL | Request, init?: RequestInit) => {
  sent.push(JSON.parse(String(init?.body)));
  const path = new URL(String(url)).pathname;
  const body =
    path === '/classify-feedback' ? { impression: '分類', concern: '給与' } : { reply: path };
  return new Response(JSON.stringify(body), { status: llmDown ? 500 : 200 });
};
const api = appRouter.createCaller({
  db,
  llm: createLlmClient('http://llm.test', llmFetch),
  // harness.sh makes a throwaway key for each run
  cipher: createCipher(loadKey(process.env.ENCRYPTION_KEY_FILE)),
});

const empty = {
  notes: '',
  impression: '',
  attraction: '',
  concern: '',
  aspiration: '',
  next_step: '',
  other: '',
};

describe('rows already in the database (seeded by SQL)', () => {
  it('reads dates, nulls, the enum and message order', async () => {
    await expect(api.getInterview(1000)).resolves.toEqual({
      ...empty,
      id: 1000,
      company: 'legacy',
      date: '2026-03-01',
      messages: [
        { id: 1000, sender: 'llm', text: 'どうでした？' },
        { id: 1001, sender: 'user', text: '迷う' },
      ],
    });
  });
});

describe('interviews', () => {
  let id = 0;

  it('creates', async () => {
    const created = await api.createInterview({ company: 'A社', date: '2026-05-10' });
    id = created.id;
    expect(created).toEqual({ ...empty, id, company: 'A社', date: '2026-05-10' });
  });

  it('lists the newest date first, then the newest id', async () => {
    const later = await api.createInterview({ company: 'B社', date: '2026-12-01' });
    const sameDay = await api.createInterview({ company: 'C社', date: '2026-05-10' });
    const ids = (await api.listInterviews()).map((i) => i.id);
    expect(ids).toEqual([later.id, sameDay.id, id, 1000]);
  });

  it('updates only the given fields', async () => {
    await api.updateInterview({ id, notes: 'メモ', aspiration: '高め' });
    const updated = await api.updateInterview({ id, date: '2026-05-11' });
    expect(updated).toEqual({
      ...empty,
      id,
      company: 'A社',
      date: '2026-05-11',
      notes: 'メモ',
      aspiration: '高め',
    });
    await expect(api.updateInterview({ id })).resolves.toEqual(updated);
  });

  it('saves the conversation in order and sends it to the model', async () => {
    await api.sendMessage({ id, text: '一つ目' });
    await api.sendMessage({ id, text: '二つ目', mode: 'analyze' });
    sent.length = 0;
    await api.sendMessage({ id, text: '三つ目' });
    const { messages } = await api.getInterview(id);
    expect(messages.map((m) => m.sender)).toEqual(['user', 'llm', 'user', 'llm', 'user', 'llm']);
    expect(sent[0]).toEqual({
      messages: messages.slice(0, 5).map(({ sender, text }) => ({ sender, text })),
    });
  });

  it('keeps the message when the model fails', async () => {
    llmDown = true;
    await expect(api.sendMessage({ id, text: '四つ目' })).rejects.toThrow('status 500');
    llmDown = false;
    expect((await api.getInterview(id)).messages.at(-1)).toMatchObject({ text: '四つ目' });
  });

  it('summarizes what the user said without saving', async () => {
    await expect(api.summarizeInterview({ id })).resolves.toMatchObject({
      impression: '分類',
      concern: '給与',
      aspiration: '高め',
    });
    expect((await api.getInterview(id)).impression).toBe('');
  });

  it('deletes with its conversation', async () => {
    await expect(api.deleteInterview({ id })).resolves.toEqual({ id });
    await expect(api.getInterview(id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('fails when the interview does not exist', async () => {
    await expect(api.updateInterview({ id: 999999, notes: 'x' })).rejects.toThrow();
    await expect(api.deleteInterview({ id: 999999 })).rejects.toThrow();
    await expect(api.sendMessage({ id: 999999, text: 'x' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(api.summarizeInterview({ id: 999999 })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  // left in place: harness.sh checks its timestamps in the database
  it('writes a row for the timestamp check', async () => {
    const row = await api.createInterview({ company: 'stamp', date: '2026-01-01' });
    await new Promise((resolve) => setTimeout(resolve, 50));
    await api.updateInterview({ id: row.id, notes: 'touched' });
    await api.sendMessage({ id: row.id, text: 'stamp' });
  });
});

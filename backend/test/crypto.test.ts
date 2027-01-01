import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { createCipher, isEncryptedForm, loadKey } from '../src/crypto';
import type { Db } from '../src/db';
import { encryptExisting } from '../src/encrypt-existing';

const cipher = createCipher(randomBytes(32));

describe('cipher', () => {
  it.each(['本文です', '', 'v1:これは本文', 'v1:a:b:c'])('round-trips %j', (plain) => {
    const stored = cipher.encrypt('Interview.notes', plain);
    expect(isEncryptedForm(stored)).toBe(true);
    expect(cipher.decrypt('Interview.notes', stored)).toBe(plain);
  });

  it('uses a new IV each time', () => {
    const once = cipher.encrypt('Message.text', '同じ');
    expect(cipher.encrypt('Message.text', '同じ')).not.toBe(once);
  });

  it('returns legacy plaintext unchanged', () => {
    expect(cipher.decrypt('Interview.notes', '平文')).toBe('平文');
  });

  const stored = cipher.encrypt('Interview.notes', 'secret text');
  const [version, iv = '', tag = '', data = ''] = stored.split(':');
  const flip = (part: string) => {
    const bytes = Buffer.from(part, 'base64');
    bytes[0] = (bytes[0] ?? 0) ^ 1;
    return bytes.toString('base64');
  };
  const shortTag = Buffer.from(tag, 'base64').subarray(0, 12).toString('base64');

  it.each([
    ['IV', [version, flip(iv), tag, data]],
    ['tag', [version, iv, flip(tag), data]],
    ['ciphertext', [version, iv, tag, flip(data)]],
    ['short tag', [version, iv, shortTag, data]],
    ['missing part', [version, iv, tag]],
    ['junk', [version, iv, tag, `${data}!`]],
  ])('rejects an altered value: %s', (_name, parts) => {
    expect(() => cipher.decrypt('Interview.notes', parts.join(':'))).toThrow(/^Cannot decrypt/);
  });

  it('rejects another column and another key', () => {
    expect(() => cipher.decrypt('Interview.other', stored)).toThrow(/^Cannot decrypt/);
    const other = createCipher(randomBytes(32));
    expect(() => other.decrypt('Interview.notes', stored)).toThrow(/^Cannot decrypt/);
  });

  it('requires a 32 byte key', () => {
    expect(() => createCipher(randomBytes(16))).toThrow('32 bytes');
  });
});

describe('loadKey', () => {
  const dir = mkdtempSync(join(tmpdir(), 'key-test-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const file = (content: string) => {
    const path = join(dir, 'key');
    writeFileSync(path, content);
    return path;
  };

  it('reads base64 with surrounding whitespace', () => {
    const key = randomBytes(32);
    expect(loadKey(file(`  ${key.toString('base64')}\n`))).toEqual(key);
  });

  it('fails when unset or unreadable, without echoing the path', () => {
    expect(() => loadKey(undefined)).toThrow('not set');
    expect(() => loadKey('')).toThrow('not set');
    const path = join(dir, 'missing');
    expect(() => loadKey(path)).toThrow('ENOENT');
    expect(() => loadKey(path)).not.toThrow(path);
  });

  it.each([randomBytes(16).toString('base64'), randomBytes(33).toString('base64'), 'not a key'])(
    'fails on wrong content without echoing it (%#)',
    (content) => {
      expect(() => loadKey(file(content))).toThrow('base64 of 32 bytes');
      expect(() => loadKey(file(content))).not.toThrow(content);
    },
  );
});

describe('encryptExisting', () => {
  type Row = { id: number; [field: string]: string | number | null };

  function table(rows: Row[], failAfter = Number.POSITIVE_INFINITY) {
    let writes = 0;
    return {
      orderBy: () => ({ all: async () => rows.map((row) => ({ ...row })) }),
      where: (filter: Row) => ({
        updateFirst: async (data: object) => {
          if (writes >= failAfter) throw new Error('interrupted');
          writes += 1;
          const row = rows.find((r) => Object.entries(filter).every(([k, v]) => r[k] === v));
          return row ? Object.assign(row, data) : null;
        },
      }),
    };
  }

  const interview = (): Row => ({
    id: 1,
    company: 'A社',
    date: '2026-12-31',
    updatedAt: new Date('2026-01-02T03:04:05Z'),
    notes: 'v1:メモ',
    impression: '',
    attraction: null,
    concern: null,
    aspiration: '高め',
    next_step: null,
    other: null,
  });
  const fake = (interviews: Row[], messages: Row[], failAfter?: number) =>
    ({
      Interview: table(interviews),
      Message: table(messages, failAfter),
    }) as unknown as Db;

  it('encrypts only the text columns, and a second run changes nothing', async () => {
    const interviews = [interview()];
    const messages = [{ id: 1, text: '迷う' }];
    const db = fake(interviews, messages);

    await expect(encryptExisting(db, cipher)).resolves.toEqual({
      interviews: 1,
      messages: 1,
      skipped: 0,
    });
    const row = interviews[0] as Row;
    expect(cipher.decrypt('Interview.company', row.company as string)).toBe('A社');
    expect(cipher.decrypt('Interview.notes', row.notes as string)).toBe('v1:メモ');
    expect(isEncryptedForm(row.impression as string)).toBe(true);
    expect(row).toMatchObject({ attraction: null, aspiration: '高め', date: '2026-12-31' });
    expect(cipher.decrypt('Message.text', messages[0]?.text as string)).toBe('迷う');

    const snapshot = structuredClone({ interviews, messages });
    await expect(encryptExisting(db, cipher)).resolves.toEqual({
      interviews: 0,
      messages: 0,
      skipped: 0,
    });
    expect({ interviews, messages }).toEqual(snapshot);
  });

  it('finishes after an interruption', async () => {
    const messages = [
      { id: 1, text: 'one' },
      { id: 2, text: 'two' },
    ];
    await expect(encryptExisting(fake([], messages, 1), cipher)).rejects.toThrow('interrupted');
    await expect(encryptExisting(fake([], messages), cipher)).resolves.toMatchObject({
      messages: 1,
    });
    expect(messages.map((m) => cipher.decrypt('Message.text', m.text))).toEqual(['one', 'two']);
  });

  it('writes nothing when an existing value was encrypted with another key', async () => {
    const interviews = [interview()];
    const messages = [{ id: 1, text: createCipher(randomBytes(32)).encrypt('Message.text', 'x') }];
    await expect(encryptExisting(fake(interviews, messages), cipher)).rejects.toThrow(
      'Cannot decrypt Message.text',
    );
    expect(interviews).toEqual([interview()]);
  });

  it('counts a row edited during the run as skipped', async () => {
    const messages = [{ id: 1, text: 'before' }];
    const db = fake([], messages);
    const editing = {
      ...cipher,
      encrypt: (...args: Parameters<typeof cipher.encrypt>) => {
        (messages[0] as Row).text = 'after';
        return cipher.encrypt(...args);
      },
    };
    await expect(encryptExisting(db, editing)).resolves.toMatchObject({ messages: 0, skipped: 1 });
    expect(messages[0]?.text).toBe('after');
  });

  it('keeps the time of the last edit', async () => {
    const interviews = [interview()];
    const edited = interviews[0]?.updatedAt;
    const db = fake(interviews, []);
    const where = db.Interview.where;
    const written: Record<string, unknown>[] = [];
    db.Interview.where = (filter) => {
      const found = where(filter);
      return {
        ...found,
        updateFirst: (data: Record<string, unknown>) => {
          written.push(data);
          return found.updateFirst(data);
        },
      };
    };
    await encryptExisting(db, cipher);
    expect(written[0]?.updatedAt).toEqual(edited);
  });
});

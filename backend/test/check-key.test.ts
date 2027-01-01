import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { checkKey } from '../src/check-key.js';
import { createCipher } from '../src/crypto.js';
import type { Db } from '../src/db.js';

const cipher = createCipher(randomBytes(32));

function db(interviews: object[], messages: object[]) {
  const table = (rows: object[]) => ({ orderBy: () => ({ all: async () => rows }) });
  return { Interview: table(interviews), Message: table(messages) } as unknown as Db;
}

const interview = (company: string) => ({
  id: 1,
  company,
  notes: null,
  impression: null,
  attraction: null,
  concern: null,
  other: null,
});

describe('checkKey', () => {
  it('accepts the key that wrote the values, and plaintext', async () => {
    const stored = db(
      [interview(cipher.encrypt('Interview.company', 'A社'))],
      [{ id: 1, text: '平文' }],
    );
    await expect(checkKey(stored, cipher)).resolves.toBeUndefined();
  });

  it('rejects another key', async () => {
    const other = createCipher(randomBytes(32));
    const stored = db([], [{ id: 1, text: other.encrypt('Message.text', '本文') }]);
    await expect(checkKey(stored, cipher)).rejects.toThrow('Cannot decrypt Message.text');
  });
});

// One-off conversion of plaintext rows. Stop the backend, take a backup, then run
//   node dist/encrypt-existing.js   (DATABASE_URL, ENCRYPTION_KEY_FILE)
// Running it again, or after an interruption, only converts what is left.
import {
  type Cipher,
  type Column,
  createCipher,
  DecryptError,
  isEncryptedForm,
  loadKey,
} from './crypto.js';
import { createDb, type Db } from './db.js';

const INTERVIEW_FIELDS = [
  'company',
  'notes',
  'impression',
  'attraction',
  'concern',
  'other',
] as const;

type Fields = Partial<Record<(typeof INTERVIEW_FIELDS)[number], string>>;

export async function encryptExisting(db: Db, cipher: Cipher) {
  const interviews = await db.Interview.orderBy((i) => i.id.asc()).all();
  const messages = await db.Message.orderBy((m) => m.id.asc()).all();

  // Check every encrypted value before the first write, so that a wrong key changes nothing
  // instead of leaving rows under two keys. Text that only starts with "v1:" is still plaintext.
  const isPlain = (column: Column, value: string) => {
    if (!isEncryptedForm(value)) return true;
    cipher.decrypt(column, value);
    return false;
  };

  const interviewWrites = interviews.flatMap((row) => {
    const before: Fields = {};
    const after: Fields = {};
    for (const field of INTERVIEW_FIELDS) {
      const value = row[field];
      const column = `Interview.${field}` as const;
      if (value === null || !isPlain(column, value)) continue;
      before[field] = value;
      after[field] = cipher.encrypt(column, value);
    }
    if (Object.keys(after).length === 0) return [];
    // supplied so that converting does not count as editing
    return [{ id: row.id, before, after: { ...after, updatedAt: row.updatedAt } }];
  });
  const messageWrites = messages.filter((row) => isPlain('Message.text', row.text));

  const counts = { interviews: 0, messages: 0, skipped: 0 };
  // The old values are part of each filter: a row edited in the meantime is left for the next run.
  for (const { id, before, after } of interviewWrites) {
    const written = await db.Interview.where({ id, ...before }).updateFirst(after);
    counts[written ? 'interviews' : 'skipped'] += 1;
  }
  for (const { id, text } of messageWrites) {
    const written = await db.Message.where({ id, text }).updateFirst({
      text: cipher.encrypt('Message.text', text),
    });
    counts[written ? 'messages' : 'skipped'] += 1;
  }
  return counts;
}

async function main() {
  const cipher = createCipher(loadKey(process.env.ENCRYPTION_KEY_FILE));
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const { db, close } = createDb(url);
  try {
    const counts = await encryptExisting(db, cipher);
    console.log(
      `Encrypted ${counts.interviews} interviews and ${counts.messages} messages; skipped ${counts.skipped}`,
    );
    if (counts.skipped > 0) process.exitCode = 1;
  } catch (error) {
    // database errors can quote the values or the connection string, so only the kind is shown
    const reason =
      error instanceof DecryptError
        ? error.message
        : `database error (${error instanceof Error ? error.name : 'unknown'})`;
    throw new Error(`Conversion stopped: ${reason}`);
  } finally {
    await close();
  }
}

if (import.meta.main) {
  main().catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

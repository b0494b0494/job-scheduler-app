import type { Cipher } from './crypto.js';
import { isEncryptedForm } from './crypto.js';
import type { Db } from './db.js';

const INTERVIEW_FIELDS = [
  'company',
  'notes',
  'impression',
  'attraction',
  'concern',
  'other',
] as const;

/**
 * Throws unless the key opens every encrypted value already stored. Without this, a replaced key
 * would start up and write new values that the old key cannot read, and the other way round.
 */
export async function checkKey(db: Db, cipher: Cipher) {
  for (const row of await db.Interview.orderBy((i) => i.id.asc()).all()) {
    for (const field of INTERVIEW_FIELDS) {
      const value = row[field];
      if (value !== null && isEncryptedForm(value)) {
        cipher.decrypt(`Interview.${field}`, value);
      }
    }
  }
  for (const row of await db.Message.orderBy((m) => m.id.asc()).all()) {
    if (isEncryptedForm(row.text)) cipher.decrypt('Message.text', row.text);
  }
}

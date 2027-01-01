// Field encryption for interview text (openspec/changes/encrypt-interview-text).
// Errors never carry the key, the key file's path or any text.
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';

export type Column =
  | 'Interview.company'
  | 'Interview.notes'
  | 'Interview.impression'
  | 'Interview.attraction'
  | 'Interview.concern'
  | 'Interview.other'
  | 'Message.text';

export type Cipher = {
  encrypt(column: Column, plain: string): string;
  decrypt(column: Column, stored: string): string;
};

const ALGORITHM = 'aes-256-gcm';
const PREFIX = 'v1:';
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;

export class DecryptError extends Error {
  constructor(column: Column) {
    super(`Cannot decrypt ${column}: wrong key or altered value`);
    this.name = 'DecryptError';
  }
}

/** Rejects anything Buffer.from would silently repair. */
function fromBase64(text: string): Buffer | null {
  const bytes = Buffer.from(text, 'base64');
  return bytes.toString('base64') === text ? bytes : null;
}

function parse(stored: string) {
  if (!stored.startsWith(PREFIX)) return null;
  const parts = stored.slice(PREFIX.length).split(':');
  if (parts.length !== 3) return null;
  const [iv, tag, data] = parts.map(fromBase64);
  if (iv?.length !== IV_BYTES || tag?.length !== TAG_BYTES || !data) return null;
  return { iv, tag, data };
}

/** Whether a stored value has the exact shape encrypt() produces. It does not check the key. */
export const isEncryptedForm = (stored: string) => parse(stored) !== null;

export function createCipher(key: Buffer): Cipher {
  if (key.length !== KEY_BYTES) throw new Error(`The encryption key must be ${KEY_BYTES} bytes`);
  return {
    // Every value is encrypted, including text that itself starts with "v1:".
    encrypt(column, plain) {
      const iv = randomBytes(IV_BYTES);
      const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });
      cipher.setAAD(Buffer.from(column));
      const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
      const parts = [iv, cipher.getAuthTag(), data].map((part) => part.toString('base64'));
      return PREFIX + parts.join(':');
    },
    // A value without the prefix is plaintext from before the conversion. Legacy plaintext that
    // starts with "v1:" cannot be told apart from a damaged value, so it is an error until
    // encrypt-existing has converted it.
    decrypt(column, stored) {
      if (!stored.startsWith(PREFIX)) return stored;
      const parsed = parse(stored);
      if (!parsed) throw new DecryptError(column);
      try {
        const decipher = createDecipheriv(ALGORITHM, key, parsed.iv, { authTagLength: TAG_BYTES });
        decipher.setAAD(Buffer.from(column));
        decipher.setAuthTag(parsed.tag);
        return Buffer.concat([decipher.update(parsed.data), decipher.final()]).toString('utf8');
      } catch {
        throw new DecryptError(column);
      }
    },
  };
}

export function loadKey(path: string | undefined): Buffer {
  if (!path) throw new Error('ENCRYPTION_KEY_FILE is not set');
  let content: string;
  try {
    content = readFileSync(path, 'utf8');
  } catch (error) {
    // the path is left out: a key pasted into the variable by mistake would be printed
    const code = (error as NodeJS.ErrnoException).code ?? 'unknown error';
    throw new Error(`Cannot read the file named by ENCRYPTION_KEY_FILE (${code})`);
  }
  const key = fromBase64(content.trim());
  if (key?.length !== KEY_BYTES) {
    throw new Error(`The encryption key file must hold base64 of ${KEY_BYTES} bytes`);
  }
  return key;
}

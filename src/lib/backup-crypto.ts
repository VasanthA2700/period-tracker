import { APP_ID } from "./backup-config";

/**
 * Encrypts backups on this device before they leave it, so Google (or anyone
 * else holding the file) sees only scrambled bytes. AES-GCM with a key made
 * from the user's backup password by PBKDF2.
 */

export type EncryptedBackup = {
  app: string;
  format: 1;
  kdf: { name: "PBKDF2"; hash: "SHA-256"; iterations: number; salt: string };
  iv: string;
  data: string;
};

export const PBKDF2_ITERATIONS = 310_000;

const enc = new TextEncoder();
const dec = new TextDecoder();

function toB64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export function newSalt(): string {
  return toB64(crypto.getRandomValues(new Uint8Array(16)));
}

/** The key cannot be read back out (extractable: false), only used. */
export async function deriveKey(
  password: string,
  salt: string,
  iterations = PBKDF2_ITERATIONS,
): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: fromB64(salt), iterations },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptBackup(
  plain: string,
  key: CryptoKey,
  salt: string,
  iterations = PBKDF2_ITERATIONS,
): Promise<EncryptedBackup> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(plain));
  return {
    app: APP_ID,
    format: 1,
    kdf: { name: "PBKDF2", hash: "SHA-256", iterations, salt },
    iv: toB64(iv),
    data: toB64(new Uint8Array(ct)),
  };
}

export class WrongPasswordError extends Error {
  constructor() {
    super("That backup password doesn't match.");
  }
}

export async function decryptBackup(file: EncryptedBackup, key: CryptoKey): Promise<string> {
  try {
    const pt = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromB64(file.iv) },
      key,
      fromB64(file.data),
    );
    return dec.decode(pt);
  } catch {
    throw new WrongPasswordError();
  }
}

export function parseEncryptedBackup(text: string): EncryptedBackup {
  const raw = JSON.parse(text);
  if (
    raw?.app !== APP_ID ||
    raw.format !== 1 ||
    typeof raw.iv !== "string" ||
    typeof raw.data !== "string" ||
    typeof raw.kdf?.salt !== "string"
  )
    throw new Error("The backup in Google Drive isn't one this app can read.");
  return raw as EncryptedBackup;
}

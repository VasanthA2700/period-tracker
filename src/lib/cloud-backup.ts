"use client";

import { useSyncExternalStore } from "react";
import {
  decryptBackup,
  deriveKey,
  encryptBackup,
  newSalt,
  parseEncryptedBackup,
  PBKDF2_ITERATIONS,
} from "./backup-crypto";
import {
  accountEmail,
  downloadBackup,
  findBackup,
  hasValidToken,
  NeedsSignInError,
  signIn,
  signOut,
  uploadBackup,
} from "./google-drive";
import { APP_ID, AppData, countItems, parseData, serializeData } from "./backup-config";

/**
 * Backup to the user's own Google Drive, encrypted on this device.
 *
 * What is kept where:
 * - App data: this device, as before.
 * - Encrypted copy: the hidden app folder in the user's Google Drive. Survives
 *   clearing site data, a new phone, or a new browser.
 * - Backup key: IndexedDB on this device, as a key that can't be read out.
 *   If site data is cleared, the user types their backup password once more.
 * - Nothing goes to our own server.
 */

export type CloudState = {
  email: string;
  fileId?: string;
  salt?: string;
  iterations?: number;
  lastBackupAt?: string;
  /** Set when an automatic backup couldn't run, so the screen can say so. */
  pending?: boolean;
};

const STATE_KEY = `${APP_ID}:cloud`;
const DB = `${APP_ID}-keys`;
const listeners = new Set<() => void>();
let cache: { raw: string | null; state: CloudState | null } | null = null;

function readState(): CloudState | null {
  const raw = localStorage.getItem(STATE_KEY);
  if (cache && cache.raw === raw) return cache.state;
  let state: CloudState | null = null;
  try {
    state = raw ? (JSON.parse(raw) as CloudState) : null;
  } catch {
    state = null;
  }
  cache = { raw, state };
  return state;
}

function writeState(s: CloudState | null) {
  if (s) localStorage.setItem(STATE_KEY, JSON.stringify(s));
  else localStorage.removeItem(STATE_KEY);
  listeners.forEach((l) => l());
}

function patchState(p: Partial<CloudState>) {
  const s = readState();
  if (s) writeState({ ...s, ...p });
}

export function useCloudState(): CloudState | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    readState,
    () => null,
  );
}

// ---------- the key lives in IndexedDB, which can hold a CryptoKey object ----------

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore("keys");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function keyOp<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction("keys", mode).objectStore("keys"));
    req.onsuccess = () => resolve(req.result as T);
    req.onerror = () => reject(req.error);
  });
}

const getKey = () => keyOp<CryptoKey | undefined>("readonly", (s) => s.get("backup"));
const putKey = (k: CryptoKey) => keyOp<unknown>("readwrite", (s) => s.put(k, "backup"));
const dropKey = () => keyOp<unknown>("readwrite", (s) => s.delete("backup"));

export async function hasKey(): Promise<boolean> {
  return !!(await getKey().catch(() => undefined));
}

// ---------- steps the settings screen walks through ----------

export type ConnectResult =
  | { next: "create-password" }
  | { next: "unlock"; remoteAt: string }
  | { next: "ready" };

/** Call from a tap. Signs in, then says whether a backup already exists. */
export async function connect(): Promise<ConnectResult> {
  const prev = readState();
  await signIn(prev?.email);
  const email = await accountEmail();
  const remote = await findBackup();
  const sameAccount = prev?.email === email;
  writeState({
    ...(sameAccount ? prev : {}),
    email,
    fileId: remote?.id,
    pending: false,
  });
  if (sameAccount && prev?.salt && (await hasKey())) return { next: "ready" };
  if (remote) return { next: "unlock", remoteAt: remote.modifiedTime };
  return { next: "create-password" };
}

export async function createPassword(password: string, data: AppData) {
  const salt = newSalt();
  const key = await deriveKey(password, salt);
  await putKey(key);
  patchState({ salt, iterations: PBKDF2_ITERATIONS });
  await backupNow(data);
}

/** Opens the Drive backup with the password. Returns the data in it. */
export async function unlockRemote(password: string): Promise<AppData> {
  const remote = await findBackup();
  if (!remote) throw new Error("There's no backup in this Google account yet.");
  const file = parseEncryptedBackup(await downloadBackup(remote.id));
  const key = await deriveKey(password, file.kdf.salt, file.kdf.iterations);
  const plain = await decryptBackup(file, key);
  const data = parseData(plain);
  await putKey(key);
  patchState({
    fileId: remote.id,
    salt: file.kdf.salt,
    iterations: file.kdf.iterations,
    lastBackupAt: remote.modifiedTime,
  });
  return data;
}

/** Fetches the latest Drive backup with the stored key. */
export async function restoreRemote(): Promise<AppData> {
  const key = await getKey();
  if (!key) throw new Error("Enter your backup password first.");
  const remote = await findBackup();
  if (!remote) throw new Error("There's no backup in this Google account yet.");
  const file = parseEncryptedBackup(await downloadBackup(remote.id));
  return parseData(await decryptBackup(file, key));
}

let running: Promise<void> | null = null;

export async function backupNow(data: AppData): Promise<void> {
  const s = readState();
  const key = await getKey();
  if (!s?.salt || !key) throw new Error("Set up the backup password first.");
  const body = JSON.stringify(
    await encryptBackup(serializeData(data), key, s.salt, s.iterations ?? PBKDF2_ITERATIONS),
  );
  const job = (async () => {
    let file;
    try {
      file = await uploadBackup(body, s.fileId);
    } catch (e) {
      // The file was deleted (e.g. the user removed the app's Drive data): start a new one.
      if (s.fileId && !(e instanceof NeedsSignInError)) file = await uploadBackup(body);
      else throw e;
    }
    patchState({ fileId: file.id, lastBackupAt: file.modifiedTime, pending: false });
  })();
  running = job;
  try {
    await job;
  } finally {
    if (running === job) running = null;
  }
}

let timer: ReturnType<typeof setTimeout> | null = null;

/**
 * Called after every change. Backs up a few seconds later while Google
 * sign-in is still fresh (about an hour); otherwise marks the backup as
 * waiting, and the next sign-in tap catches up.
 */
export function scheduleAutoBackup(data: AppData) {
  const s = readState();
  if (!s?.salt) return;
  // Never overwrite the Drive copy with nothing by accident; "Back up now" still can.
  if (countItems(data) === 0) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(async () => {
    timer = null;
    if (!hasValidToken()) {
      if (!readState()?.pending) patchState({ pending: true });
      return;
    }
    try {
      await (running ?? Promise.resolve());
      await backupNow(data);
    } catch {
      patchState({ pending: true });
    }
  }, 4000);
}

export async function disconnect() {
  if (timer) clearTimeout(timer);
  signOut();
  await dropKey().catch(() => {});
  writeState(null);
}

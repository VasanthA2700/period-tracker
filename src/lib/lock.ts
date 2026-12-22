"use client";

/**
 * A simple PIN screen so someone picking up the phone can't read the log.
 * It hides the app; it does not encrypt the data in the browser's storage.
 */
const PIN_KEY = "cycle-tracker:pin";

async function hash(pin: string, salt: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${salt}:${pin}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function hasPin(): boolean {
  return localStorage.getItem(PIN_KEY) !== null;
}

export async function setPin(pin: string) {
  const salt = crypto.randomUUID();
  localStorage.setItem(PIN_KEY, JSON.stringify({ salt, hash: await hash(pin, salt) }));
}

export function clearPin() {
  localStorage.removeItem(PIN_KEY);
}

export async function checkPin(pin: string): Promise<boolean> {
  const raw = localStorage.getItem(PIN_KEY);
  if (!raw) return true;
  try {
    const { salt, hash: stored } = JSON.parse(raw);
    return (await hash(pin, salt)) === stored;
  } catch {
    return false;
  }
}

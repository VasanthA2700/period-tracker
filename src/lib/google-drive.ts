import { APP_ID } from "./backup-config";

/**
 * Google sign-in and the hidden app folder in the user's own Google Drive.
 *
 * Uses Google Identity Services' token flow in the browser, so there is no
 * server and no client secret: only the public client ID. The only permission
 * asked for is drive.appdata, which can see nothing in Drive except this app's
 * own hidden folder.
 */

export const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
export const SCOPE = "https://www.googleapis.com/auth/drive.appdata";
const FILE_NAME = `${APP_ID}-backup.json`;
const TOKEN_KEY = `${APP_ID}:google-token`;

type TokenResponse = {
  access_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
};

type TokenClient = { requestAccessToken: (o?: { prompt?: string; login_hint?: string }) => void };

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (cfg: {
            client_id: string;
            scope: string;
            callback: (r: TokenResponse) => void;
            error_callback?: (e: { type: string; message?: string }) => void;
          }) => TokenClient;
          revoke: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

let gisLoading: Promise<void> | null = null;

function loadGis(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  gisLoading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      gisLoading = null;
      reject(new Error("Couldn't reach Google. Check your connection."));
    };
    document.head.appendChild(s);
  });
  return gisLoading;
}

/** Load Google's script early, so a later tap can open the popup straight away. */
export function preloadGoogle() {
  if (CLIENT_ID) loadGis().catch(() => {});
}

/** Kept for this tab only, so a reload within the hour doesn't ask again. */
function savedToken(): string | null {
  try {
    const raw = sessionStorage.getItem(TOKEN_KEY);
    if (!raw) return null;
    const t = JSON.parse(raw) as { token: string; expiresAt: number };
    return t.expiresAt - 60_000 > Date.now() ? t.token : null;
  } catch {
    return null;
  }
}

export function hasValidToken(): boolean {
  return savedToken() !== null;
}

/**
 * Opens Google's sign-in popup. Must be called from a tap or click, or the
 * browser blocks the popup. After the first consent the popup closes itself.
 */
export async function signIn(loginHint?: string): Promise<string> {
  if (!CLIENT_ID) throw new Error("Google sign-in isn't set up for this app yet.");
  await loadGis();
  return new Promise((resolve, reject) => {
    const client = window.google!.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPE,
      callback: (r) => {
        if (r.error || !r.access_token) {
          reject(new Error(r.error_description || "Google sign-in didn't finish."));
          return;
        }
        if (r.scope && !r.scope.split(" ").includes(SCOPE)) {
          reject(new Error("Please allow access to the app's Drive folder to back up."));
          return;
        }
        sessionStorage.setItem(
          TOKEN_KEY,
          JSON.stringify({
            token: r.access_token,
            expiresAt: Date.now() + (r.expires_in ?? 3600) * 1000,
          }),
        );
        resolve(r.access_token);
      },
      error_callback: (e) =>
        reject(
          new Error(
            e.type === "popup_closed"
              ? "Sign-in was closed before it finished."
              : e.type === "popup_failed_to_open"
                ? "Your browser blocked the Google sign-in window."
                : e.message || "Google sign-in didn't finish.",
          ),
        ),
    });
    client.requestAccessToken(loginHint ? { prompt: "", login_hint: loginHint } : undefined);
  });
}

export function signOut() {
  const token = savedToken();
  sessionStorage.removeItem(TOKEN_KEY);
  if (token && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(token);
}

export class NeedsSignInError extends Error {
  constructor() {
    super("Sign in with Google again to back up.");
  }
}

async function drive(path: string, init: RequestInit = {}): Promise<Response> {
  const token = savedToken();
  if (!token) throw new NeedsSignInError();
  const res = await fetch(`https://www.googleapis.com${path}`, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) {
    sessionStorage.removeItem(TOKEN_KEY);
    throw new NeedsSignInError();
  }
  if (!res.ok) throw new Error(`Google Drive said no (${res.status}). Try again in a moment.`);
  return res;
}

export async function accountEmail(): Promise<string> {
  const res = await drive("/drive/v3/about?fields=user(emailAddress)");
  const j = (await res.json()) as { user?: { emailAddress?: string } };
  return j.user?.emailAddress ?? "your Google account";
}

export type RemoteFile = { id: string; modifiedTime: string };

export async function findBackup(): Promise<RemoteFile | null> {
  const q = encodeURIComponent(`name='${FILE_NAME}' and trashed=false`);
  const res = await drive(
    `/drive/v3/files?spaces=appDataFolder&q=${q}&orderBy=modifiedTime desc&fields=files(id,modifiedTime)&pageSize=1`,
  );
  const j = (await res.json()) as { files?: RemoteFile[] };
  return j.files?.[0] ?? null;
}

export async function downloadBackup(id: string): Promise<string> {
  const res = await drive(`/drive/v3/files/${encodeURIComponent(id)}?alt=media`);
  return res.text();
}

/** Creates the file the first time, then overwrites it in place. */
export async function uploadBackup(body: string, existingId?: string): Promise<RemoteFile> {
  const boundary = "backup" + Math.random().toString(36).slice(2);
  const meta = existingId ? {} : { name: FILE_NAME, parents: ["appDataFolder"] };
  const multipart =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`;
  const res = await drive(
    existingId
      ? `/upload/drive/v3/files/${encodeURIComponent(existingId)}?uploadType=multipart&fields=id,modifiedTime`
      : `/upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime`,
    {
      method: existingId ? "PATCH" : "POST",
      headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
      body: multipart,
    },
  );
  return (await res.json()) as RemoteFile;
}

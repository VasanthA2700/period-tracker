"use client";

import { useEffect, useState } from "react";
import { WrongPasswordError } from "@/lib/backup-crypto";
import {
  backupNow,
  connect,
  createPassword,
  disconnect,
  hasKey,
  restoreRemote,
  unlockRemote,
  useCloudState,
} from "@/lib/cloud-backup";
import { CLIENT_ID, hasValidToken, preloadGoogle, signIn } from "@/lib/google-drive";
import { ACCENT_BUTTON, AppData, countItems, ITEMS } from "@/lib/backup-config";

type Step =
  | { kind: "idle" }
  | { kind: "create-password" }
  | { kind: "unlock"; remoteAt: string }
  | { kind: "confirm-restore"; incoming: AppData };

const btn = "rounded-xl bg-stone-100 py-3 text-sm font-medium disabled:opacity-50 dark:bg-stone-800";
const primary = `rounded-xl py-3 text-sm font-medium text-white disabled:opacity-50 ${ACCENT_BUTTON}`;
const input =
  "w-full rounded-xl border border-stone-200 bg-white px-3 py-3 text-base dark:border-stone-700 dark:bg-stone-900";

function when(iso?: string) {
  if (!iso) return "not yet";
  return new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function DriveBackup({
  data,
  onRestore,
}: {
  data: AppData;
  onRestore: (d: AppData) => void;
}) {
  const cloud = useCloudState();
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [keyReady, setKeyReady] = useState<boolean | null>(null);

  useEffect(() => {
    if (!CLIENT_ID) return;
    preloadGoogle();
    hasKey().then(setKeyReady);
  }, [cloud?.salt]);

  if (!CLIENT_ID) return null;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "Something went wrong.", bad: true });
    } finally {
      setBusy(false);
    }
  };

  const start = () =>
    run(async () => {
      const r = await connect();
      setPw("");
      setPw2("");
      if (r.next === "ready") {
        setKeyReady(true);
        setStep({ kind: "idle" });
        if (cloud?.pending) {
          await backupNow(data);
          setMsg({ text: "Signed in and backed up." });
        } else setMsg({ text: "Signed in." });
      } else
        setStep(
          r.next === "unlock" ? { kind: "unlock", remoteAt: r.remoteAt } : { kind: "create-password" },
        );
    });

  const ensureSignedIn = async () => {
    if (!hasValidToken()) await signIn(cloud?.email);
  };

  const askRestore = (incoming: AppData) => {
    if (countItems(data) === 0) {
      onRestore(incoming);
      setStep({ kind: "idle" });
      setMsg({ text: `Restored ${countItems(incoming)} ${ITEMS} from Google Drive.` });
    } else setStep({ kind: "confirm-restore", incoming });
  };

  const header = (
    <>
      <h3 className="text-sm font-medium text-stone-600 dark:text-stone-400">Google Drive backup</h3>
    </>
  );
  const note = msg && (
    <p
      role="status"
      className={`text-sm ${msg.bad ? "text-red-600 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400"}`}
    >
      {msg.text}
    </p>
  );

  if (step.kind === "create-password")
    return (
      <section className="mt-6 space-y-2">
        {header}
        <p className="text-sm text-stone-500">
          Choose a backup password. Your data is locked with it on this phone before they go
          to Google Drive, so only you can open them. If you forget it, the backup can&apos;t be
          opened.
        </p>
        <input
          className={input}
          type="password"
          autoComplete="new-password"
          placeholder="Backup password (8+ characters)"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
        />
        <input
          className={input}
          type="password"
          autoComplete="new-password"
          placeholder="Type it again"
          value={pw2}
          onChange={(e) => setPw2(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-2">
          <button className={btn} disabled={busy} onClick={() => setStep({ kind: "idle" })}>
            Cancel
          </button>
          <button
            className={primary}
            disabled={busy || pw.length < 8 || pw !== pw2}
            onClick={() =>
              run(async () => {
                await createPassword(pw, data);
                setPw("");
                setPw2("");
                setKeyReady(true);
                setStep({ kind: "idle" });
                setMsg({ text: "Backed up to Google Drive." });
              })
            }
          >
            {busy ? "Backing up…" : "Turn on backup"}
          </button>
        </div>
        {pw2.length > 0 && pw !== pw2 && (
          <p className="text-sm text-stone-500">The two passwords don&apos;t match yet.</p>
        )}
        {note}
      </section>
    );

  if (step.kind === "unlock")
    return (
      <section className="mt-6 space-y-2">
        {header}
        <p className="text-sm text-stone-500">
          Found a backup from {when(step.remoteAt)} in {cloud?.email}. Enter your backup password
          to open it.
        </p>
        <input
          className={input}
          type="password"
          autoComplete="current-password"
          placeholder="Backup password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-2">
          <button className={btn} disabled={busy} onClick={() => setStep({ kind: "idle" })}>
            Cancel
          </button>
          <button
            className={primary}
            disabled={busy || pw.length === 0}
            onClick={() =>
              run(async () => {
                try {
                  const incoming = await unlockRemote(pw);
                  setPw("");
                  setKeyReady(true);
                  askRestore(incoming);
                } catch (e) {
                  if (e instanceof WrongPasswordError) setPw("");
                  throw e;
                }
              })
            }
          >
            {busy ? "Opening…" : "Open backup"}
          </button>
        </div>
        {note}
      </section>
    );

  if (step.kind === "confirm-restore")
    return (
      <section className="mt-6 space-y-2">
        {header}
        <p className="text-sm text-stone-500">
          The backup has {countItems(step.incoming)} {ITEMS}. Restoring replaces the{" "}
          {countItems(data)} {ITEMS} on this device.
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            className={btn}
            onClick={() => {
              setStep({ kind: "idle" });
              setMsg({ text: `Kept the ${ITEMS} on this device. They'll back up over the old copy.` });
            }}
          >
            Keep this device&apos;s
          </button>
          <button
            className={primary}
            onClick={() => {
              onRestore(step.incoming);
              setStep({ kind: "idle" });
              setMsg({ text: `Restored ${countItems(step.incoming)} ${ITEMS} from Google Drive.` });
            }}
          >
            Use the backup
          </button>
        </div>
      </section>
    );

  if (!cloud || !cloud.salt || keyReady === false)
    return (
      <section className="mt-6 space-y-2">
        {header}
        <p className="text-sm text-stone-500">
          {cloud?.email && cloud.salt
            ? `Sign in again as ${cloud.email} to keep backing up.`
            : "Keep an encrypted copy in your own Google Drive, so your data comes back even if you clear this browser or change phones. It's stored in a hidden app folder and uses none of our servers."}
        </p>
        <button className={`${primary} w-full`} disabled={busy} onClick={start}>
          {busy ? "Waiting for Google…" : "Sign in with Google"}
        </button>
        {note}
      </section>
    );

  return (
    <section className="mt-6 space-y-2">
      {header}
      <p className="text-sm text-stone-500">
        Backing up to {cloud.email}. Last backup: {when(cloud.lastBackupAt)}.
        {cloud.pending && " New changes are waiting. Tap Back up now."}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button
          className={btn}
          disabled={busy}
          onClick={() =>
            run(async () => {
              await ensureSignedIn();
              await backupNow(data);
              setMsg({ text: "Backed up to Google Drive." });
            })
          }
        >
          Back up now
        </button>
        <button
          className={btn}
          disabled={busy}
          onClick={() =>
            run(async () => {
              await ensureSignedIn();
              askRestore(await restoreRemote());
            })
          }
        >
          Restore from Drive
        </button>
      </div>
      <button
        className="w-full py-2 text-sm text-stone-500"
        disabled={busy}
        onClick={() =>
          run(async () => {
            await disconnect();
            setKeyReady(null);
            setMsg({ text: "Signed out. The backup stays in your Google Drive." });
          })
        }
      >
        Sign out of Google
      </button>
      {note}
    </section>
  );
}

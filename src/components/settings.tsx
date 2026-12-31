"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { AppData, parseBackup, Settings as CycleSettings } from "@/lib/cycle";
import { clearPin, hasPin, setPin } from "@/lib/lock";
import { ThemeChoice, useTheme } from "@/lib/store";
import { DriveBackup } from "./drive-backup";
import { Sheet } from "./sheet";

function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="flex items-center justify-between py-3">
      <span>{label}</span>
      <div className="flex items-center gap-3">
        <button
          onClick={() => onChange(Math.max(min, value - 1))}
          aria-label={`Fewer days for ${label}`}
          className="grid size-9 place-items-center rounded-full bg-stone-100 text-lg dark:bg-stone-800"
        >
          −
        </button>
        <span className="w-20 text-center font-medium tabular-nums">{value} days</span>
        <button
          onClick={() => onChange(Math.min(max, value + 1))}
          aria-label={`More days for ${label}`}
          className="grid size-9 place-items-center rounded-full bg-stone-100 text-lg dark:bg-stone-800"
        >
          +
        </button>
      </div>
    </div>
  );
}

const pinListeners = new Set<() => void>();

export function Settings({
  data,
  today,
  onSettings,
  onImport,
  onDeleteAll,
  onClose,
}: {
  data: AppData;
  today: string;
  onSettings: (patch: Partial<CycleSettings>) => void;
  onImport: (d: AppData) => void;
  onDeleteAll: () => void;
  onClose: () => void;
}) {
  const [theme, setTheme] = useTheme();
  const [message, setMessage] = useState<string | null>(null);
  const [pinDraft, setPinDraft] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const pinOn = useSyncExternalStore(
    (cb) => {
      pinListeners.add(cb);
      return () => pinListeners.delete(cb);
    },
    hasPin,
    () => false,
  );
  const s = data.settings;

  const exportData = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cycle-backup-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage("Backup saved to your downloads. Keep it somewhere private.");
  };

  const importFile = async (file: File) => {
    try {
      const parsed = parseBackup(await file.text());
      onImport(parsed);
      setMessage(`Restored ${parsed.periods.length} periods from the backup.`);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not read that file.");
    }
  };

  const savePin = async () => {
    if (!pinDraft || !/^\d{4}$/.test(pinDraft)) return;
    await setPin(pinDraft);
    setPinDraft(null);
    pinListeners.forEach((l) => l());
    setMessage("PIN set. The app will ask for it when you open it.");
  };

  const h3 = "text-sm font-medium text-stone-600 dark:text-stone-400";
  const box = "rounded-2xl bg-stone-50 px-4 dark:bg-stone-800/50";

  return (
    <Sheet title="Settings" onClose={onClose}>
      <section className="space-y-2">
        <h3 className={h3}>Your cycle</h3>
        <div className={`${box} divide-y divide-stone-200/70 dark:divide-stone-700`}>
          <Stepper label="Cycle length" value={s.cycleLength} min={18} max={50} onChange={(n) => onSettings({ cycleLength: n })} />
          <Stepper label="Period length" value={s.periodLength} min={1} max={10} onChange={(n) => onSettings({ periodLength: n })} />
          <label className="flex items-center justify-between py-3">
            <span>Show fertile window</span>
            <input
              type="checkbox"
              checked={s.showFertile}
              onChange={(e) => onSettings({ showFertile: e.target.checked })}
              className="size-5 accent-rose-500"
            />
          </label>
        </div>
        <p className="text-xs text-stone-500">
          The lengths are used until you have logged two periods. After that, the app uses your own average.
        </p>
      </section>

      <section className="mt-6 space-y-2">
        <h3 className={h3}>Privacy</h3>
        <p className="text-sm text-stone-500">
          Everything you log stays on this device. There is no account, no server and no tracking.
        </p>
        <div className={box}>
          {pinDraft !== null ? (
            <div className="flex items-center gap-2 py-3">
              <input
                autoFocus
                inputMode="numeric"
                maxLength={4}
                value={pinDraft}
                onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, ""))}
                placeholder="4-digit PIN"
                className="w-32 rounded-xl bg-white px-3 py-2 tracking-[.4em] outline-none focus:ring-2 focus:ring-rose-400 dark:bg-stone-900"
              />
              <button
                onClick={savePin}
                disabled={pinDraft.length !== 4}
                className="rounded-xl bg-rose-500 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
              >
                Save
              </button>
              <button onClick={() => setPinDraft(null)} className="px-2 text-sm text-stone-500">
                Cancel
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between py-3">
              <span>PIN lock</span>
              {pinOn ? (
                <button
                  onClick={() => {
                    clearPin();
                    pinListeners.forEach((l) => l());
                    setMessage("PIN removed.");
                  }}
                  className="text-sm font-medium text-rose-600 dark:text-rose-400"
                >
                  Turn off
                </button>
              ) : (
                <button onClick={() => setPinDraft("")} className="text-sm font-medium text-rose-600 dark:text-rose-400">
                  Set a PIN
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="mt-6 space-y-2">
        <h3 className={h3}>Theme</h3>
        <div className="flex gap-1 rounded-2xl bg-stone-100 p-1 dark:bg-stone-800">
          {(["system", "light", "dark"] as ThemeChoice[]).map((t) => (
            <button
              key={t}
              onClick={() => setTheme(t)}
              className={`flex-1 rounded-xl py-2 text-sm font-medium capitalize ${
                theme === t ? "bg-white shadow-sm dark:bg-stone-700" : "text-stone-500"
              }`}
            >
              {t === "system" ? "Auto" : t}
            </button>
          ))}
        </div>
      </section>

      <section className="mt-6 space-y-2">
        <h3 className={h3}>Your data</h3>
        <p className="text-sm text-stone-500">Your log is kept on this device. You can also download a backup file and restore it on a new phone.</p>
        <div className="grid grid-cols-2 gap-2 text-sm font-medium">
          <button onClick={exportData} className="rounded-xl bg-stone-100 py-3 dark:bg-stone-800">
            Download backup
          </button>
          <button onClick={() => fileRef.current?.click()} className="rounded-xl bg-stone-100 py-3 dark:bg-stone-800">
            Restore from file
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) importFile(f);
              e.target.value = "";
            }}
          />
        </div>
        {confirmDelete ? (
          <div className="rounded-2xl bg-rose-50 p-3 text-sm dark:bg-rose-500/10">
            <p className="text-rose-800 dark:text-rose-200">
              Delete every period, symptom and note from this device? This can&apos;t be undone.
            </p>
            <div className="mt-2 flex gap-2">
              <button
                onClick={() => {
                  onDeleteAll();
                  setConfirmDelete(false);
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 font-medium text-white"
              >
                Delete everything
              </button>
              <button onClick={() => setConfirmDelete(false)} className="px-3 py-2 text-stone-600 dark:text-stone-300">
                Keep my data
              </button>
            </div>
          </div>
        ) : (
          <button onClick={() => setConfirmDelete(true)} className="w-full py-2 text-sm font-medium text-rose-600 dark:text-rose-400">
            Delete all data
          </button>
        )}
        {message && <p className="text-sm text-emerald-700 dark:text-emerald-400">{message}</p>}
      </section>

      <DriveBackup data={data} onRestore={onImport} />
    </Sheet>
  );
}

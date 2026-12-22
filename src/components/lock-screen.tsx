"use client";

import { useState } from "react";
import { checkPin } from "@/lib/lock";

export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const [pin, setPin] = useState("");
  const [wrong, setWrong] = useState(false);

  const press = async (digit: string) => {
    const next = (pin + digit).slice(0, 4);
    setPin(next);
    setWrong(false);
    if (next.length === 4) {
      if (await checkPin(next)) onUnlock();
      else {
        setWrong(true);
        setPin("");
      }
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-xs flex-col items-center justify-center px-6">
      <svg viewBox="0 0 24 24" className="size-8 text-rose-500" fill="none" stroke="currentColor" strokeWidth={2}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
      <h1 className="mt-3 text-lg font-semibold">Enter your PIN</h1>
      <div className="mt-6 flex gap-4" aria-live="polite">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`size-3.5 rounded-full ${i < pin.length ? "bg-rose-500" : "bg-stone-300 dark:bg-stone-700"}`}
          />
        ))}
      </div>
      <p className="mt-3 h-5 text-sm text-rose-600">{wrong ? "That PIN didn't match." : ""}</p>
      <div className="mt-4 grid grid-cols-3 gap-4">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"].map((k) =>
          k === "" ? (
            <span key="blank" />
          ) : (
            <button
              key={k}
              onClick={() => (k === "⌫" ? setPin((p) => p.slice(0, -1)) : press(k))}
              aria-label={k === "⌫" ? "Delete" : k}
              className="grid size-16 place-items-center rounded-full bg-white text-xl font-medium shadow-sm ring-1 ring-stone-200 active:bg-stone-100 dark:bg-stone-900 dark:ring-stone-800"
            >
              {k}
            </button>
          ),
        )}
      </div>
      <p className="mt-8 text-center text-xs text-stone-500">
        Forgot it? Clear this site&apos;s data in your browser settings. That also deletes your log, so keep a backup.
      </p>
    </main>
  );
}

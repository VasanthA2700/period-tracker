"use client";

import { useState } from "react";
import { addDays, Day } from "@/lib/dates";
import { DropIcon } from "./day-sheet";

export function Onboarding({
  today,
  onDone,
  onRestore,
}: {
  today: Day;
  onDone: (lastStart: Day, cycleLength: number, periodLength: number) => void;
  onRestore: () => void;
}) {
  const [start, setStart] = useState<Day>(addDays(today, -10));
  const [cycle, setCycle] = useState(28);
  const [period, setPeriod] = useState(5);

  const row = "flex items-center justify-between rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-stone-200/70 dark:bg-stone-900 dark:ring-stone-800";
  const btn = "grid size-9 place-items-center rounded-full bg-stone-100 text-lg dark:bg-stone-800";

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pt-[max(2.5rem,env(safe-area-inset-top))] pb-8">
      <div className="grid size-16 place-items-center rounded-3xl bg-rose-500 text-white shadow-lg shadow-rose-500/30">
        <DropIcon className="size-8" />
      </div>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">Know your cycle</h1>
      <p className="mt-2 text-stone-600 dark:text-stone-400">
        Log your period, see when the next one is coming, and spot patterns in how you feel.
      </p>
      <p className="mt-3 flex items-center gap-2 text-sm text-stone-500">
        <svg viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
        Private by design: your data never leaves this phone.
      </p>

      <div className="mt-8 space-y-3">
        <label className={`${row} gap-3`}>
          <span>Last period started</span>
          <input
            type="date"
            value={start}
            max={today}
            min={addDays(today, -90)}
            onChange={(e) => e.target.value && setStart(e.target.value)}
            className="rounded-xl bg-stone-100 px-3 py-2 text-sm dark:bg-stone-800"
          />
        </label>
        <div className={row}>
          <span>Cycle usually lasts</span>
          <div className="flex items-center gap-3">
            <button className={btn} aria-label="Shorter cycle" onClick={() => setCycle((c) => Math.max(18, c - 1))}>−</button>
            <span className="w-16 text-center font-medium tabular-nums">{cycle} days</span>
            <button className={btn} aria-label="Longer cycle" onClick={() => setCycle((c) => Math.min(50, c + 1))}>+</button>
          </div>
        </div>
        <div className={row}>
          <span>Period usually lasts</span>
          <div className="flex items-center gap-3">
            <button className={btn} aria-label="Shorter period" onClick={() => setPeriod((p) => Math.max(1, p - 1))}>−</button>
            <span className="w-16 text-center font-medium tabular-nums">{period} days</span>
            <button className={btn} aria-label="Longer period" onClick={() => setPeriod((p) => Math.min(10, p + 1))}>+</button>
          </div>
        </div>
        <p className="px-1 text-sm text-stone-500">Not sure? Keep 28 and 5. The app learns your real numbers as you log.</p>
      </div>

      <button
        onClick={() => onDone(start, cycle, period)}
        className="mt-auto w-full rounded-2xl bg-rose-500 py-4 font-medium text-white shadow-lg shadow-rose-500/25 active:scale-[.98]"
      >
        Start tracking
      </button>
      <button onClick={onRestore} className="mt-2 w-full py-3 text-sm font-medium text-stone-500">
        I have a backup
      </button>
    </main>
  );
}

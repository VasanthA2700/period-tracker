"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { addDays, Day, formatLong, toDay } from "@/lib/dates";
import {
  AppData,
  EMPTY_DATA,
  endPeriod,
  periodDays,
  startPeriod,
  status,
  togglePeriodDay,
  updateLog,
} from "@/lib/cycle";
import { hasPin } from "@/lib/lock";
import { useAppData } from "@/lib/store";
import { scheduleAutoBackup } from "@/lib/cloud-backup";
import { Calendar } from "./calendar";
import { DaySheet } from "./day-sheet";
import { Insights } from "./insights";
import { LockScreen } from "./lock-screen";
import { Onboarding } from "./onboarding";
import { Settings } from "./settings";
import { Today } from "./today";

function subscribeDay(cb: () => void) {
  const onVis = () => document.visibilityState === "visible" && cb();
  document.addEventListener("visibilitychange", onVis);
  const t = setInterval(cb, 60_000);
  return () => {
    document.removeEventListener("visibilitychange", onVis);
    clearInterval(t);
  };
}

/** Today's date, only on the client, refreshed when the app comes back to the front. */
function useToday(): Day | null {
  return useSyncExternalStore(subscribeDay, () => toDay(new Date()), () => null);
}

/** Locked when a PIN is set: on open, and again whenever the app goes to the background. */
function useLock(): [boolean | null, () => void] {
  const [locked, setLocked] = useState<boolean | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads localStorage once on the client
    setLocked(hasPin());
    const onVis = () => document.visibilityState === "hidden" && hasPin() && setLocked(true);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);
  return [locked, () => setLocked(false)];
}

type Tab = "today" | "calendar" | "insights";

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  {
    id: "today",
    label: "Today",
    icon: <circle cx="12" cy="12" r="8" />,
  },
  {
    id: "calendar",
    label: "Calendar",
    icon: (
      <>
        <rect x="4" y="5" width="16" height="15" rx="3" />
        <path d="M4 10h16M9 3v4M15 3v4" />
      </>
    ),
  },
  {
    id: "insights",
    label: "Insights",
    icon: <path d="M5 19V11M12 19V5M19 19v-6" />,
  },
];

export function CycleApp() {
  const [data, update] = useAppData();
  const today = useToday();
  const [locked, unlock] = useLock();
  const [tab, setTab] = useState<Tab>("today");
  const [openDay, setOpenDay] = useState<Day | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const lastSeen = useRef<AppData | null>(null);

  // Back up to Google Drive a few seconds after each change (not on first load).
  useEffect(() => {
    if (!data) return;
    if (lastSeen.current && lastSeen.current !== data) scheduleAutoBackup(data);
    lastSeen.current = data;
  }, [data]);

  if (!data || !today || locked === null) return <Loading />;
  if (locked) return <LockScreen onUnlock={unlock} />;

  if (data.periods.length === 0)
    return (
      <>
      <Onboarding
        onRestore={() => setShowSettings(true)}
        today={today}
        onDone={(start, cycleLength, periodLength) =>
          update((d) => {
            const end = addDays(start, periodLength - 1);
            return {
              ...d,
              settings: { ...d.settings, cycleLength, periodLength },
              periods: [{ start, end: end < today ? end : null }],
            };
          })
        }
      />
      {showSettings && (
        <Settings
          data={data}
          today={today}
          onSettings={(patch) => update((x) => ({ ...x, settings: { ...x.settings, ...patch } }))}
          onImport={(d) => {
            // Restoring leaves the welcome screen; close settings so the restored log shows.
            update(() => d);
            setShowSettings(false);
          }}
          onDeleteAll={() => {
            update(() => EMPTY_DATA);
            setShowSettings(false);
          }}
          onClose={() => setShowSettings(false)}
        />
      )}
      </>
    );

  const s = status(data, today);
  const logged = periodDays(data, today);

  return (
    <div className="mx-auto min-h-dvh max-w-md px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-28">
      <header className="mb-5 flex items-center justify-between">
        <div>
          <p className="text-sm text-stone-500">{formatLong(today)}</p>
          <h1 className="text-2xl font-semibold tracking-tight">
            {tab === "today" ? "Your cycle" : tab === "calendar" ? "Calendar" : "Insights"}
          </h1>
        </div>
        <button
          onClick={() => setShowSettings(true)}
          aria-label="Settings"
          className="grid size-10 place-items-center rounded-full bg-white shadow-sm ring-1 ring-stone-200 dark:bg-stone-900 dark:ring-stone-800"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
            <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
            <circle cx="16" cy="7" r="2" />
            <circle cx="10" cy="17" r="2" />
          </svg>
        </button>
      </header>

      {tab === "today" &&
        (s ? (
          <Today
            data={data}
            today={today}
            s={s}
            onStart={(d) => update((x) => startPeriod(x, d))}
            onEnd={(d) => update((x) => endPeriod(x, d))}
            onOpenDay={setOpenDay}
          />
        ) : (
          <p className="text-stone-500">Your first logged period is in the future. Check the calendar.</p>
        ))}
      {tab === "calendar" && <Calendar data={data} today={today} onOpenDay={setOpenDay} />}
      {tab === "insights" && <Insights data={data} today={today} />}

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200/70 bg-stone-50/90 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-stone-800 dark:bg-stone-950/90">
        <div className="mx-auto flex max-w-md">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id ? "page" : undefined}
              className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-medium ${
                tab === t.id ? "text-rose-600 dark:text-rose-400" : "text-stone-500"
              }`}
            >
              <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                {t.icon}
              </svg>
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      {openDay && (
        <DaySheet
          day={openDay}
          today={today}
          data={data}
          isPeriod={logged.has(openDay)}
          onTogglePeriod={() => update((x) => togglePeriodDay(x, openDay, today))}
          onLog={(patch) => update((x) => updateLog(x, openDay, patch))}
          onClose={() => setOpenDay(null)}
        />
      )}
      {showSettings && (
        <Settings
          data={data}
          today={today}
          onSettings={(patch) => update((x) => ({ ...x, settings: { ...x.settings, ...patch } }))}
          onImport={(d) => update(() => d)}
          onDeleteAll={() => {
            update(() => EMPTY_DATA);
            setShowSettings(false);
          }}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}

function Loading() {
  return <div className="min-h-dvh" />;
}

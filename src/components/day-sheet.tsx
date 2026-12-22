"use client";

import { Day, formatLong } from "@/lib/dates";
import { AppData, DayLog, Flow, FLOWS, MOODS, SYMPTOMS } from "@/lib/cycle";
import { Sheet } from "./sheet";

const FLOW_DROPS: Record<Flow, number> = { spotting: 0, light: 1, medium: 2, heavy: 3 };

export function FlowIcon({ flow, className = "size-4" }: { flow: Flow; className?: string }) {
  const n = FLOW_DROPS[flow];
  if (n === 0)
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor">
        <circle cx="8" cy="12" r="2" />
        <circle cx="16" cy="12" r="2" />
      </svg>
    );
  return (
    <span className="inline-flex">
      {Array.from({ length: n }, (_, i) => (
        <DropIcon key={i} className={className} />
      ))}
    </span>
  );
}

export function DropIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M12 2.5c-3.6 4.6-6.5 8.4-6.5 12a6.5 6.5 0 0 0 13 0c0-3.6-2.9-7.4-6.5-12z" />
    </svg>
  );
}

function Chip({
  on,
  onClick,
  children,
  tone = "rose",
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
  tone?: "rose" | "violet" | "stone";
}) {
  const onCls = {
    rose: "bg-rose-500 text-white",
    violet: "bg-violet-500 text-white",
    stone: "bg-stone-800 text-white dark:bg-stone-200 dark:text-stone-900",
  }[tone];
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${
        on ? onCls : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300"
      }`}
    >
      {children}
    </button>
  );
}

export function DaySheet({
  day,
  today,
  data,
  isPeriod,
  onTogglePeriod,
  onLog,
  onClose,
}: {
  day: Day;
  today: Day;
  data: AppData;
  isPeriod: boolean;
  onTogglePeriod: () => void;
  onLog: (patch: Partial<DayLog>) => void;
  onClose: () => void;
}) {
  const log = data.logs[day] ?? {};
  const toggleIn = (key: "symptoms" | "moods", value: string) => {
    const list = log[key] ?? [];
    onLog({ [key]: list.includes(value) ? list.filter((x) => x !== value) : [...list, value] });
  };
  const future = day > today;

  return (
    <Sheet title={day === today ? "Today" : formatLong(day)} onClose={onClose}>
      {future ? (
        <p className="rounded-2xl bg-stone-100 p-4 text-sm text-stone-600 dark:bg-stone-800 dark:text-stone-300">
          This day hasn&apos;t happened yet. You can log it when it comes.
        </p>
      ) : (
        <div className="space-y-6">
          <section className="space-y-3">
            <button
              onClick={onTogglePeriod}
              className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-left font-medium ${
                isPeriod
                  ? "bg-rose-500 text-white"
                  : "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
              }`}
            >
              <DropIcon className="size-5" />
              <span className="flex-1">{isPeriod ? "Period day" : "Mark as a period day"}</span>
              <span className="text-sm opacity-80">{isPeriod ? "Tap to remove" : ""}</span>
            </button>
            <div>
              <h3 className="mb-2 text-sm font-medium text-stone-600 dark:text-stone-400">Flow</h3>
              <div className="flex flex-wrap gap-2">
                {FLOWS.map((f) => (
                  <Chip
                    key={f}
                    on={log.flow === f}
                    onClick={() => onLog({ flow: log.flow === f ? undefined : f })}
                  >
                    <span className="flex items-center gap-1.5 capitalize">
                      <FlowIcon flow={f} className="size-3.5" />
                      {f}
                    </span>
                  </Chip>
                ))}
              </div>
            </div>
          </section>

          <section>
            <h3 className="mb-2 text-sm font-medium text-stone-600 dark:text-stone-400">How you feel</h3>
            <div className="flex flex-wrap gap-2">
              {MOODS.map((m) => (
                <Chip key={m} tone="violet" on={!!log.moods?.includes(m)} onClick={() => toggleIn("moods", m)}>
                  {m}
                </Chip>
              ))}
            </div>
          </section>

          <section>
            <h3 className="mb-2 text-sm font-medium text-stone-600 dark:text-stone-400">Symptoms</h3>
            <div className="flex flex-wrap gap-2">
              {SYMPTOMS.map((s) => (
                <Chip key={s} tone="stone" on={!!log.symptoms?.includes(s)} onClick={() => toggleIn("symptoms", s)}>
                  {s}
                </Chip>
              ))}
            </div>
          </section>

          <section>
            <h3 className="mb-2 text-sm font-medium text-stone-600 dark:text-stone-400">Note</h3>
            <textarea
              value={log.note ?? ""}
              onChange={(e) => onLog({ note: e.target.value })}
              rows={3}
              placeholder="Anything else worth remembering"
              className="w-full resize-none rounded-2xl bg-stone-100 p-3 text-sm outline-none focus:ring-2 focus:ring-rose-400 dark:bg-stone-800"
            />
          </section>

          <button
            onClick={onClose}
            className="w-full rounded-2xl bg-stone-900 py-3.5 font-medium text-white dark:bg-stone-100 dark:text-stone-900"
          >
            Done
          </button>
        </div>
      )}
    </Sheet>
  );
}

"use client";

import { useState } from "react";
import { addDays, Day, fromDay, toDay, WEEKDAY_LETTER } from "@/lib/dates";
import { AppData, dayKind, periodDays, predictions } from "@/lib/cycle";

function monthStart(day: Day): Day {
  return day.slice(0, 8) + "01";
}

function shiftMonth(first: Day, n: number): Day {
  const d = fromDay(first);
  d.setMonth(d.getMonth() + n, 1);
  return toDay(d);
}

export function Calendar({
  data,
  today,
  onOpenDay,
}: {
  data: AppData;
  today: Day;
  onOpenDay: (day: Day) => void;
}) {
  const [month, setMonth] = useState(() => monthStart(today));
  const logged = periodDays(data, today);
  const preds = predictions(data, today, 6);
  const first = fromDay(month);
  const lead = (first.getDay() + 6) % 7; // Monday first
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells: (Day | null)[] = [
    ...Array<null>(lead).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => addDays(month, i)),
  ];
  const title = first.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-stone-200/70 dark:bg-stone-900 dark:ring-stone-800">
        <div className="mb-3 flex items-center justify-between">
          <button
            onClick={() => setMonth(shiftMonth(month, -1))}
            aria-label="Previous month"
            className="grid size-9 place-items-center rounded-full hover:bg-stone-100 dark:hover:bg-stone-800"
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M15 6l-6 6 6 6" /></svg>
          </button>
          <button onClick={() => setMonth(monthStart(today))} className="font-semibold">
            {title}
          </button>
          <button
            onClick={() => setMonth(shiftMonth(month, 1))}
            aria-label="Next month"
            className="grid size-9 place-items-center rounded-full hover:bg-stone-100 dark:hover:bg-stone-800"
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M9 6l6 6-6 6" /></svg>
          </button>
        </div>
        <div className="grid grid-cols-7 gap-y-1 text-center">
          {[1, 2, 3, 4, 5, 6, 0].map((w) => (
            <div key={w} className="pb-1 text-xs font-medium text-stone-400">{WEEKDAY_LETTER[w]}</div>
          ))}
          {cells.map((day, i) => {
            if (!day) return <div key={`e${i}`} />;
            const kind = dayKind(day, logged, preds, data.settings.showFertile);
            const log = data.logs[day];
            const hasLog = !!(log?.symptoms?.length || log?.moods?.length || log?.note);
            const cls =
              kind === "period"
                ? "bg-rose-500 text-white font-semibold"
                : kind === "predicted-period"
                  ? "border-2 border-dashed border-rose-400 text-rose-600 dark:text-rose-300"
                  : kind === "ovulation"
                    ? "bg-teal-500 text-white font-semibold"
                    : kind === "fertile"
                      ? "bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-200"
                      : "";
            return (
              <button
                key={day}
                onClick={() => onOpenDay(day)}
                className="relative grid aspect-square place-items-center"
                aria-label={day}
              >
                <span
                  className={`grid size-10 place-items-center rounded-full text-sm ${cls} ${
                    day === today ? "ring-2 ring-stone-900 ring-offset-2 ring-offset-white dark:ring-white dark:ring-offset-stone-900" : ""
                  } ${day > today && !kind ? "text-stone-400" : ""}`}
                >
                  {Number(day.slice(8))}
                </span>
                {hasLog && <span className="absolute bottom-0.5 size-1.5 rounded-full bg-violet-500" />}
              </button>
            );
          })}
        </div>
      </div>

      <ul className="grid grid-cols-2 gap-2 text-sm text-stone-600 dark:text-stone-400">
        <li className="flex items-center gap-2"><span className="size-4 rounded-full bg-rose-500" /> Period</li>
        <li className="flex items-center gap-2"><span className="size-4 rounded-full border-2 border-dashed border-rose-400" /> Predicted period</li>
        {data.settings.showFertile && (
          <>
            <li className="flex items-center gap-2"><span className="size-4 rounded-full bg-teal-100 dark:bg-teal-500/30" /> Fertile window</li>
            <li className="flex items-center gap-2"><span className="size-4 rounded-full bg-teal-500" /> Ovulation (est.)</li>
          </>
        )}
        <li className="flex items-center gap-2"><span className="grid size-4 place-items-center"><span className="size-1.5 rounded-full bg-violet-500" /></span> Notes or symptoms</li>
      </ul>
      <p className="text-sm text-stone-500">Tap any day to mark it as a period day or log how you felt.</p>
    </div>
  );
}

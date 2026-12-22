"use client";

import { addDays, Day, daysBetween, formatShort } from "@/lib/dates";
import { AppData, Phase, stats, Status } from "@/lib/cycle";
import { DropIcon, FlowIcon } from "./day-sheet";

const PHASE_TEXT: Record<Phase, { title: string; body: string }> = {
  period: {
    title: "Period",
    body: "Rest when you can. Warmth and gentle movement help many people with cramps.",
  },
  follicular: {
    title: "Follicular phase",
    body: "Energy often picks up after a period ends.",
  },
  fertile: {
    title: "Fertile window",
    body: "Higher chance of pregnancy on these days.",
  },
  ovulation: {
    title: "Ovulation (estimated)",
    body: "The most fertile day of this cycle, by estimate.",
  },
  luteal: {
    title: "Luteal phase",
    body: "Some people notice PMS signs, like bloating or mood changes, in the last week.",
  },
  late: {
    title: "Period is late",
    body: "Cycles shift with stress, travel, illness and more. If you might be pregnant, a test can tell you.",
  },
};

function polar(cx: number, cy: number, r: number, a: number) {
  const rad = ((a - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function arc(cx: number, cy: number, r: number, from: number, to: number) {
  const [x1, y1] = polar(cx, cy, r, from);
  const [x2, y2] = polar(cx, cy, r, to);
  const large = to - from > 180 ? 1 : 0;
  return `M${x1} ${y1}A${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
}

function CycleRing({ data, s, today }: { data: AppData; s: Status; today: Day }) {
  const total = Math.max(s.cycleLength, s.cycleDay);
  const per = 360 / total;
  const gap = 1.2;
  const st = stats(data, today);
  const lastStart = addDays(today, 1 - s.cycleDay);
  const periodLen = s.openPeriod ? Math.max(s.periodDay ?? 0, st.periodLength) : st.periodLength;
  const fertileFrom = daysBetween(lastStart, s.next.fertileStart);
  const fertileTo = daysBetween(lastStart, s.next.fertileEnd) + 1;
  const ov = daysBetween(lastStart, s.next.ovulation);
  const [mx, my] = polar(120, 120, 100, (s.cycleDay - 0.5) * per);
  const showFertile = data.settings.showFertile && fertileFrom > 0;

  return (
    <svg viewBox="0 0 240 240" className="size-64" aria-hidden>
      <circle cx="120" cy="120" r="100" fill="none" strokeWidth="18" className="stroke-stone-200 dark:stroke-stone-800" />
      <path d={arc(120, 120, 100, gap, periodLen * per - gap)} fill="none" strokeWidth="18" strokeLinecap="round" className="stroke-rose-400" />
      {showFertile && (
        <path d={arc(120, 120, 100, fertileFrom * per + gap, fertileTo * per - gap)} fill="none" strokeWidth="18" strokeLinecap="round" className="stroke-teal-300 dark:stroke-teal-600" />
      )}
      {showFertile && (() => {
        const [ox, oy] = polar(120, 120, 100, (ov + 0.5) * per);
        return <circle cx={ox} cy={oy} r="6" className="fill-teal-600 dark:fill-teal-300" />;
      })()}
      <circle cx={mx} cy={my} r="14" className="fill-white stroke-stone-900 dark:fill-stone-950 dark:stroke-white" strokeWidth="4" />
    </svg>
  );
}

export function Today({
  data,
  today,
  s,
  onStart,
  onEnd,
  onOpenDay,
}: {
  data: AppData;
  today: Day;
  s: Status;
  onStart: (day: Day) => void;
  onEnd: (day: Day) => void;
  onOpenDay: (day: Day) => void;
}) {
  const phase = s.phase === "fertile" || s.phase === "ovulation"
    ? data.settings.showFertile ? s.phase : s.daysUntilPeriod > 14 ? "follicular" : "luteal"
    : s.phase;
  const text = PHASE_TEXT[phase];
  const log = data.logs[today];

  let big: string;
  let small: string;
  if (s.phase === "period") {
    big = `Day ${s.periodDay}`;
    small = "of your period";
  } else if (s.daysUntilPeriod > 1) {
    big = `${s.daysUntilPeriod} days`;
    small = "until your next period";
  } else if (s.daysUntilPeriod === 1) {
    big = "Tomorrow";
    small = "your period is due";
  } else if (s.daysUntilPeriod === 0) {
    big = "Today";
    small = "your period is due";
  } else {
    const late = -s.daysUntilPeriod;
    big = `${late} ${late === 1 ? "day" : "days"} late`;
    small = `due ${formatShort(s.next.periodStart)}`;
  }

  return (
    <div className="space-y-4">
      <div className="relative mx-auto grid w-fit place-items-center">
        <CycleRing data={data} s={s} today={today} />
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-xs font-medium tracking-wide text-stone-500 uppercase">Cycle day {s.cycleDay}</p>
            <p className="mt-1 text-3xl font-semibold tracking-tight">{big}</p>
            <p className="text-sm text-stone-500">{small}</p>
          </div>
        </div>
      </div>

      {s.openPeriod ? (
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => onEnd(today)}
            className="rounded-2xl bg-rose-500 py-3.5 font-medium text-white active:scale-[.98]"
          >
            Period ended today
          </button>
          <button
            onClick={() => onEnd(addDays(today, -1))}
            className="rounded-2xl bg-rose-50 py-3.5 font-medium text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
          >
            Ended yesterday
          </button>
        </div>
      ) : s.phase !== "period" ? (
        <button
          onClick={() => onStart(today)}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-500 py-3.5 font-medium text-white active:scale-[.98]"
        >
          <DropIcon className="size-5" />
          My period started today
        </button>
      ) : null}

      <button
        onClick={() => onOpenDay(today)}
        className="w-full rounded-3xl bg-white p-4 text-left shadow-sm ring-1 ring-stone-200/70 dark:bg-stone-900 dark:ring-stone-800"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">How are you today?</h2>
          <span className="text-sm font-medium text-rose-600 dark:text-rose-400">{log ? "Edit" : "Log"}</span>
        </div>
        {log ? (
          <div className="mt-3 flex flex-wrap gap-1.5 text-sm">
            {log.flow && (
              <span className="flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-1 text-rose-700 capitalize dark:bg-rose-500/20 dark:text-rose-300">
                <FlowIcon flow={log.flow} className="size-3" /> {log.flow}
              </span>
            )}
            {log.moods?.map((m) => (
              <span key={m} className="rounded-full bg-violet-100 px-2.5 py-1 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">{m}</span>
            ))}
            {log.symptoms?.map((m) => (
              <span key={m} className="rounded-full bg-stone-100 px-2.5 py-1 text-stone-700 dark:bg-stone-800 dark:text-stone-300">{m}</span>
            ))}
            {log.note && <p className="mt-1 w-full truncate text-stone-500">“{log.note}”</p>}
          </div>
        ) : (
          <p className="mt-1 text-sm text-stone-500">Flow, mood, symptoms or a note.</p>
        )}
      </button>

      <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-stone-200/70 dark:bg-stone-900 dark:ring-stone-800">
        <h2 className="font-semibold">{text.title}</h2>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">{text.body}</p>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-2xl bg-rose-50 p-3 dark:bg-rose-500/10">
            <dt className="text-rose-700 dark:text-rose-300">Next period</dt>
            <dd className="mt-0.5 font-semibold">{formatShort(s.next.periodStart)}</dd>
          </div>
          {data.settings.showFertile ? (
            <div className="rounded-2xl bg-teal-50 p-3 dark:bg-teal-500/10">
              <dt className="text-teal-700 dark:text-teal-300">Fertile window</dt>
              <dd className="mt-0.5 font-semibold">
                {formatShort(s.next.fertileStart)} – {formatShort(s.next.fertileEnd)}
              </dd>
            </div>
          ) : (
            <div className="rounded-2xl bg-stone-100 p-3 dark:bg-stone-800">
              <dt className="text-stone-600 dark:text-stone-400">Cycle length</dt>
              <dd className="mt-0.5 font-semibold">{s.cycleLength} days</dd>
            </div>
          )}
        </dl>
      </div>
    </div>
  );
}

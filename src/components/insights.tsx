"use client";

import { addDays, Day, formatShort } from "@/lib/dates";
import { AppData, cycles, stats, topSymptoms } from "@/lib/cycle";

function Tile({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200/70 dark:bg-stone-900 dark:ring-stone-800">
      <p className="text-sm text-stone-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">
        {value}
        {unit && <span className="ml-1 text-base font-normal text-stone-500">{unit}</span>}
      </p>
    </div>
  );
}

export function Insights({ data, today }: { data: AppData; today: Day }) {
  const s = stats(data, today);
  const history = cycles(data, today).reverse();
  const max = Math.max(35, ...history.map((c) => c.length ?? 0));
  const symptoms = topSymptoms(data, addDays(today, -90));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <Tile label="Average cycle" value={String(s.cycleLength)} unit="days" />
        <Tile label="Average period" value={String(s.periodLength)} unit="days" />
        <Tile
          label="Shortest – longest"
          value={s.shortest ? `${s.shortest}–${s.longest}` : "–"}
          unit={s.shortest ? "days" : undefined}
        />
        <Tile
          label="Your cycle"
          value={s.regular === null ? "–" : s.regular ? "Regular" : "Irregular"}
        />
      </div>
      {!s.fromHistory && (
        <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          These are the lengths you set up with. After two logged periods, the app learns your real cycle.
        </p>
      )}
      {s.regular === false && (
        <p className="rounded-2xl bg-stone-100 p-3 text-sm text-stone-600 dark:bg-stone-800 dark:text-stone-300">
          Your recent cycles vary by more than a week, so predictions are rougher. That&apos;s common, but worth
          mentioning to a doctor if it&apos;s new for you.
        </p>
      )}

      <section className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-stone-200/70 dark:bg-stone-900 dark:ring-stone-800">
        <h2 className="font-semibold">Cycle history</h2>
        {history.length === 0 ? (
          <p className="mt-2 text-sm text-stone-500">No periods logged yet.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {history.slice(0, 12).map((c) => {
              const len = c.length;
              const shown = len ?? Math.max(s.cycleLength, c.periodLength);
              return (
                <li key={c.start}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{formatShort(c.start)}</span>
                    <span className="text-stone-500">
                      {len ? `${len} days` : "Current"} · period {c.periodLength}d
                    </span>
                  </div>
                  <div className="flex h-2.5 overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800" style={{ width: `${(shown / max) * 100}%` }}>
                    <div className="bg-rose-400" style={{ width: `${(c.periodLength / shown) * 100}%` }} />
                    <div className={len ? "flex-1 bg-rose-200 dark:bg-rose-900/60" : "flex-1"} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-stone-200/70 dark:bg-stone-900 dark:ring-stone-800">
        <h2 className="font-semibold">Common symptoms</h2>
        <p className="text-sm text-stone-500">Last 3 months</p>
        {symptoms.length === 0 ? (
          <p className="mt-2 text-sm text-stone-500">Log symptoms on the days you have them and they&apos;ll show up here.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {symptoms.map((x) => (
              <li key={x.name} className="flex items-center gap-3 text-sm">
                <span className="w-32 shrink-0">{x.name}</span>
                <span className="h-2 rounded-full bg-violet-400" style={{ width: `${(x.count / symptoms[0].count) * 50}%` }} />
                <span className="text-stone-500">{x.count}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="px-1 text-xs text-stone-500">
        Predictions are estimates based on your past cycles. Don&apos;t rely on them for birth control,
        and talk to a doctor about anything that worries you.
      </p>
    </div>
  );
}

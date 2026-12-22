import { addDays, Day, daysBetween } from "./dates";

export type Flow = "spotting" | "light" | "medium" | "heavy";

export interface DayLog {
  flow?: Flow;
  symptoms?: string[];
  moods?: string[];
  note?: string;
}

/** A logged period. `end` is null while it is still going. */
export interface Period {
  start: Day;
  end: Day | null;
}

export interface Settings {
  /** Used for predictions until two real cycles are logged. */
  cycleLength: number;
  periodLength: number;
  /** Days from ovulation to the next period. 14 for most people. */
  lutealLength: number;
  showFertile: boolean;
}

export interface AppData {
  version: 1;
  settings: Settings;
  periods: Period[];
  logs: Record<Day, DayLog>;
}

export const DEFAULT_SETTINGS: Settings = {
  cycleLength: 28,
  periodLength: 5,
  lutealLength: 14,
  showFertile: true,
};

export const EMPTY_DATA: AppData = {
  version: 1,
  settings: DEFAULT_SETTINGS,
  periods: [],
  logs: {},
};

export const SYMPTOMS = [
  "Cramps",
  "Headache",
  "Back pain",
  "Bloating",
  "Tender breasts",
  "Acne",
  "Tired",
  "Cravings",
  "Nausea",
  "Trouble sleeping",
  "Discharge",
];

export const MOODS = [
  "Happy",
  "Calm",
  "Energetic",
  "Sensitive",
  "Irritable",
  "Anxious",
  "Sad",
  "Low energy",
];

export const FLOWS: Flow[] = ["spotting", "light", "medium", "heavy"];

/** An open period that nobody closed stops counting after this many days. */
export const MAX_OPEN_PERIOD = 10;
/** Cycles outside this range are treated as a missed log, not a real cycle. */
const MIN_CYCLE = 15;
const MAX_CYCLE = 60;
/** How many recent cycles the averages use. */
const RECENT = 6;

function sorted(periods: Period[]): Period[] {
  return [...periods].sort((a, b) => (a.start < b.start ? -1 : 1));
}

/** Last day of a period. An open one runs to today, but no longer than MAX_OPEN_PERIOD days. */
export function periodEnd(p: Period, today: Day): Day {
  if (p.end) return p.end;
  const cap = addDays(p.start, MAX_OPEN_PERIOD - 1);
  return today < cap ? (today < p.start ? p.start : today) : cap;
}

export function periodLength(p: Period, today: Day): number {
  return daysBetween(p.start, periodEnd(p, today)) + 1;
}

/** Every logged period day. */
export function periodDays(data: AppData, today: Day): Set<Day> {
  const set = new Set<Day>();
  for (const p of data.periods) {
    const end = periodEnd(p, today);
    for (let d = p.start; d <= end; d = addDays(d, 1)) set.add(d);
  }
  return set;
}

/** Rebuild period ranges from a set of days. Runs of days next to each other become one period. */
function regroup(days: Set<Day>): Period[] {
  const list = [...days].sort();
  const out: Period[] = [];
  for (const d of list) {
    const last = out[out.length - 1];
    if (last && addDays(last.end!, 1) === d) last.end = d;
    else out.push({ start: d, end: d });
  }
  return out;
}

/**
 * Mark a day as a period day, or unmark it. Neighbouring days join into one period,
 * and unmarking a day in the middle splits a period in two.
 */
export function togglePeriodDay(data: AppData, day: Day, today: Day): AppData {
  const days = periodDays(data, today);
  const open = data.periods.find((p) => p.end === null);
  if (days.has(day)) days.delete(day);
  else days.add(day);
  const periods = regroup(days);
  // A period that was still going stays open if it still reaches today.
  if (open) {
    const last = periods[periods.length - 1];
    if (last && last.end === today && last.start <= today) last.end = null;
  }
  const logs = { ...data.logs };
  if (!days.has(day) && logs[day]?.flow && logs[day].flow !== "spotting") {
    const { flow: _flow, ...rest } = logs[day];
    void _flow;
    logs[day] = rest;
  }
  return { ...data, periods, logs };
}

/** "My period started today" (or on another day). */
export function startPeriod(data: AppData, day: Day): AppData {
  const periods = sorted(data.periods.filter((p) => p.start !== day));
  // Close any period that was left open.
  const closed = periods.map((p) =>
    p.end === null ? { ...p, end: p.start <= addDays(day, -1) ? periodEnd(p, addDays(day, -1)) : p.start } : p,
  );
  return { ...data, periods: sorted([...closed, { start: day, end: null }]) };
}

/** "My period ended" on `day` (usually today or yesterday). */
export function endPeriod(data: AppData, day: Day): AppData {
  return {
    ...data,
    periods: data.periods.map((p) =>
      p.end === null ? { ...p, end: day < p.start ? p.start : day } : p,
    ),
  };
}

export function updateLog(data: AppData, day: Day, patch: Partial<DayLog>): AppData {
  const next: DayLog = { ...data.logs[day], ...patch };
  const empty =
    !next.flow && !next.symptoms?.length && !next.moods?.length && !next.note?.trim();
  const logs = { ...data.logs };
  if (empty) delete logs[day];
  else logs[day] = next;
  return { ...data, logs };
}

export interface Cycle {
  start: Day;
  /** Days from this period's start to the next one's. Null for the current cycle. */
  length: number | null;
  periodLength: number;
}

export function cycles(data: AppData, today: Day): Cycle[] {
  const ps = sorted(data.periods);
  return ps.map((p, i) => ({
    start: p.start,
    length: i + 1 < ps.length ? daysBetween(p.start, ps[i + 1].start) : null,
    periodLength: periodLength(p, today),
  }));
}

function mean(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

export interface Stats {
  /** Average cycle length, from history if there is enough, else from settings. */
  cycleLength: number;
  periodLength: number;
  /** True when the averages come from logged cycles rather than settings. */
  fromHistory: boolean;
  /** Completed cycles that count (not outliers). */
  cycleCount: number;
  shortest: number | null;
  longest: number | null;
  /** Regular means the recent cycles vary by 7 days or less. */
  regular: boolean | null;
}

export function stats(data: AppData, today: Day): Stats {
  const cs = cycles(data, today);
  const lengths = cs
    .map((c) => c.length)
    .filter((l): l is number => l !== null && l >= MIN_CYCLE && l <= MAX_CYCLE)
    .slice(-RECENT);
  const closedPeriods = sorted(data.periods)
    .filter((p) => p.end !== null)
    .map((p) => periodLength(p, today))
    .slice(-RECENT);
  const fromHistory = lengths.length >= 1;
  const shortest = lengths.length ? Math.min(...lengths) : null;
  const longest = lengths.length ? Math.max(...lengths) : null;
  return {
    cycleLength: fromHistory ? Math.round(mean(lengths)) : data.settings.cycleLength,
    periodLength: closedPeriods.length
      ? Math.round(mean(closedPeriods))
      : data.settings.periodLength,
    fromHistory,
    cycleCount: lengths.length,
    shortest,
    longest,
    regular: lengths.length >= 3 ? longest! - shortest! <= 7 : null,
  };
}

export interface Prediction {
  periodStart: Day;
  periodEnd: Day;
  ovulation: Day;
  fertileStart: Day;
  fertileEnd: Day;
}

/** The next `count` predicted cycles after the last logged period. */
export function predictions(data: AppData, today: Day, count = 3): Prediction[] {
  const last = sorted(data.periods).at(-1);
  if (!last) return [];
  const s = stats(data, today);
  const luteal = Math.min(data.settings.lutealLength, s.cycleLength - 5);
  const out: Prediction[] = [];
  let start = addDays(last.start, s.cycleLength);
  // A late period keeps its predicted date, so the app can say how late it is.
  for (let i = 0; i < count; i++) {
    const ovulation = addDays(start, -luteal);
    out.push({
      periodStart: start,
      periodEnd: addDays(start, s.periodLength - 1),
      ovulation,
      fertileStart: addDays(ovulation, -5),
      fertileEnd: addDays(ovulation, 1),
    });
    start = addDays(start, s.cycleLength);
  }
  return out;
}

export type Phase = "period" | "follicular" | "fertile" | "ovulation" | "luteal" | "late";

export interface Status {
  phase: Phase;
  /** Day of the current cycle, counting the period's first day as 1. */
  cycleDay: number;
  cycleLength: number;
  /** Day of the period, when on it. */
  periodDay: number | null;
  /** Days until the next predicted period; negative when late. */
  daysUntilPeriod: number;
  next: Prediction;
  openPeriod: Period | null;
}

export function status(data: AppData, today: Day): Status | null {
  const ps = sorted(data.periods);
  const last = ps.at(-1);
  if (!last || last.start > today) return null;
  const s = stats(data, today);
  const [next] = predictions(data, today, 1);
  const cycleDay = daysBetween(last.start, today) + 1;
  const end = periodEnd(last, today);
  const onPeriod = today <= end;
  const openPeriod = last.end === null && onPeriod ? last : null;
  const daysUntilPeriod = daysBetween(today, next.periodStart);

  let phase: Phase;
  if (onPeriod) phase = "period";
  else if (daysUntilPeriod < 0) phase = "late";
  else if (today === next.ovulation) phase = "ovulation";
  else if (today >= next.fertileStart && today <= next.fertileEnd) phase = "fertile";
  else if (today < next.fertileStart) phase = "follicular";
  else phase = "luteal";

  return {
    phase,
    cycleDay,
    cycleLength: s.cycleLength,
    periodDay: onPeriod ? cycleDay : null,
    daysUntilPeriod,
    next,
    openPeriod,
  };
}

export type DayKind =
  | "period"
  | "predicted-period"
  | "fertile"
  | "ovulation"
  | null;

/** What the calendar shows on a day. Logged periods win over predictions. */
export function dayKind(
  day: Day,
  logged: Set<Day>,
  preds: Prediction[],
  showFertile: boolean,
): DayKind {
  if (logged.has(day)) return "period";
  for (const p of preds) {
    if (day >= p.periodStart && day <= p.periodEnd) return "predicted-period";
    if (showFertile && day === p.ovulation) return "ovulation";
    if (showFertile && day >= p.fertileStart && day <= p.fertileEnd) return "fertile";
  }
  return null;
}

/** Symptoms logged most often in recent cycles. */
export function topSymptoms(data: AppData, since: Day, limit = 5) {
  const counts = new Map<string, number>();
  for (const [day, log] of Object.entries(data.logs)) {
    if (day < since) continue;
    for (const s of log.symptoms ?? []) counts.set(s, (counts.get(s) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name, count]) => ({ name, count }));
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseBackup(text: string): AppData {
  const raw = JSON.parse(text);
  if (!raw || !Array.isArray(raw.periods) || typeof raw.logs !== "object")
    throw new Error("This file is not a cycle tracker backup.");
  const periods: Period[] = raw.periods
    .filter(
      (p: Period) =>
        p && DAY_RE.test(p.start) && (p.end === null || DAY_RE.test(p.end ?? "")),
    )
    .map((p: Period) => ({ start: p.start, end: p.end ?? null }));
  const logs: Record<Day, DayLog> = {};
  for (const [day, log] of Object.entries(raw.logs ?? {})) {
    if (!DAY_RE.test(day) || !log || typeof log !== "object") continue;
    const l = log as DayLog;
    logs[day] = {
      ...(FLOWS.includes(l.flow as Flow) ? { flow: l.flow } : {}),
      ...(Array.isArray(l.symptoms) ? { symptoms: l.symptoms.filter((s) => typeof s === "string") } : {}),
      ...(Array.isArray(l.moods) ? { moods: l.moods.filter((s) => typeof s === "string") } : {}),
      ...(typeof l.note === "string" ? { note: l.note } : {}),
    };
  }
  const settings: Settings = { ...DEFAULT_SETTINGS };
  const rs = raw.settings ?? {};
  for (const k of ["cycleLength", "periodLength", "lutealLength"] as const)
    if (Number.isInteger(rs[k]) && rs[k] > 0 && rs[k] < 100) settings[k] = rs[k];
  if (typeof rs.showFertile === "boolean") settings.showFertile = rs.showFertile;
  return { version: 1, settings, periods: sorted(periods), logs };
}

import { describe, expect, it } from "vitest";
import {
  AppData,
  dayKind,
  EMPTY_DATA,
  endPeriod,
  parseBackup,
  periodDays,
  predictions,
  startPeriod,
  stats,
  status,
  togglePeriodDay,
  updateLog,
} from "./cycle";

const TODAY = "2026-12-22";

function data(periods: [string, string | null][]): AppData {
  return { ...EMPTY_DATA, periods: periods.map(([start, end]) => ({ start, end })) };
}

describe("stats", () => {
  it("falls back to settings with no history", () => {
    const s = stats(data([["2026-12-10", "2026-12-14"]]), TODAY);
    expect(s.cycleLength).toBe(28);
    expect(s.periodLength).toBe(5);
    expect(s.fromHistory).toBe(false);
  });

  it("averages logged cycles and periods", () => {
    const d = data([
      ["2026-09-01", "2026-09-04"], // 30
      ["2026-10-01", "2026-10-04"], // 28
      ["2026-10-29", "2026-11-02"], // 32
      ["2026-11-30", "2026-12-03"],
    ]);
    const s = stats(d, TODAY);
    expect(s.cycleLength).toBe(30);
    expect(s.periodLength).toBe(4); // 4,4,5,4 → 4.25
    expect(s.shortest).toBe(28);
    expect(s.longest).toBe(32);
    expect(s.regular).toBe(true);
  });

  it("ignores a gap that looks like a missed log", () => {
    const d = data([
      ["2026-06-01", "2026-06-05"], // 91 days: outlier
      ["2026-08-31", "2026-09-04"], // 29
      ["2026-09-29", "2026-10-03"],
    ]);
    expect(stats(d, TODAY).cycleLength).toBe(29);
    expect(stats(d, TODAY).cycleCount).toBe(1);
  });

  it("calls cycles irregular when they vary by more than a week", () => {
    const d = data([
      ["2026-07-01", "2026-07-05"], // 24
      ["2026-07-25", "2026-07-29"], // 35
      ["2026-08-29", "2026-09-02"], // 26
      ["2026-09-24", "2026-09-28"],
    ]);
    expect(stats(d, TODAY).regular).toBe(false);
  });
});

describe("predictions", () => {
  it("predicts the next period, ovulation and fertile window", () => {
    const [p] = predictions(data([["2026-12-10", "2026-12-14"]]), TODAY);
    expect(p.periodStart).toBe("2027-01-07");
    expect(p.periodEnd).toBe("2027-01-11");
    expect(p.ovulation).toBe("2026-12-24");
    expect(p.fertileStart).toBe("2026-12-19");
    expect(p.fertileEnd).toBe("2026-12-25");
  });

  it("returns several cycles ahead", () => {
    const ps = predictions(data([["2026-12-10", "2026-12-14"]]), TODAY, 3);
    expect(ps.map((p) => p.periodStart)).toEqual(["2027-01-07", "2027-02-04", "2027-03-04"]);
  });

  it("keeps ovulation inside very short cycles", () => {
    const d = { ...data([["2026-12-01", "2026-12-03"]]), settings: { ...EMPTY_DATA.settings, cycleLength: 18 } };
    const [p] = predictions(d, TODAY);
    expect(p.ovulation > "2026-12-03").toBe(true);
  });
});

describe("status", () => {
  it("is null before any period is logged", () => {
    expect(status(EMPTY_DATA, TODAY)).toBeNull();
  });

  it("counts period days for an open period", () => {
    const s = status(data([["2026-12-20", null]]), TODAY)!;
    expect(s.phase).toBe("period");
    expect(s.periodDay).toBe(3);
    expect(s.openPeriod).not.toBeNull();
  });

  it("knows the fertile window and ovulation day", () => {
    const d = data([["2026-12-10", "2026-12-14"]]);
    expect(status(d, "2026-12-15")!.phase).toBe("follicular");
    expect(status(d, "2026-12-20")!.phase).toBe("fertile");
    expect(status(d, "2026-12-24")!.phase).toBe("ovulation");
    expect(status(d, "2027-01-01")!.phase).toBe("luteal");
    expect(status(d, "2027-01-01")!.daysUntilPeriod).toBe(6);
  });

  it("says when a period is late", () => {
    const s = status(data([["2026-11-10", "2026-11-14"]]), TODAY)!;
    expect(s.phase).toBe("late");
    expect(s.daysUntilPeriod).toBe(-14);
    expect(s.cycleDay).toBe(43);
  });

  it("stops an open period that was never closed", () => {
    const s = status(data([["2026-12-01", null]]), TODAY)!;
    expect(s.phase).not.toBe("period");
  });
});

describe("logging", () => {
  it("starts and ends a period", () => {
    let d = startPeriod(EMPTY_DATA, "2026-12-18");
    expect(d.periods).toEqual([{ start: "2026-12-18", end: null }]);
    d = endPeriod(d, "2026-12-21");
    expect(d.periods).toEqual([{ start: "2026-12-18", end: "2026-12-21" }]);
  });

  it("closes a forgotten open period when a new one starts", () => {
    const d = startPeriod(data([["2026-11-20", null]]), TODAY);
    expect(d.periods[0].end).toBe("2026-11-29");
    expect(d.periods[1]).toEqual({ start: TODAY, end: null });
  });

  it("joins, extends and splits periods when days are tapped", () => {
    let d = data([["2026-12-10", "2026-12-12"]]);
    d = togglePeriodDay(d, "2026-12-13", TODAY);
    expect(d.periods).toEqual([{ start: "2026-12-10", end: "2026-12-13" }]);
    d = togglePeriodDay(d, "2026-12-11", TODAY);
    expect(d.periods).toEqual([
      { start: "2026-12-10", end: "2026-12-10" },
      { start: "2026-12-12", end: "2026-12-13" },
    ]);
    d = togglePeriodDay(d, "2026-12-11", TODAY);
    expect(d.periods).toEqual([{ start: "2026-12-10", end: "2026-12-13" }]);
  });

  it("keeps a running period open when an earlier day is added", () => {
    let d = data([["2026-12-21", null]]);
    d = togglePeriodDay(d, "2026-12-20", TODAY);
    expect(d.periods).toEqual([{ start: "2026-12-20", end: null }]);
  });

  it("lists period days", () => {
    const days = periodDays(data([["2026-12-20", null]]), TODAY);
    expect([...days]).toEqual(["2026-12-20", "2026-12-21", "2026-12-22"]);
  });

  it("drops a day's log once everything on it is cleared", () => {
    let d = updateLog(EMPTY_DATA, TODAY, { symptoms: ["Cramps"] });
    expect(d.logs[TODAY]).toEqual({ symptoms: ["Cramps"] });
    d = updateLog(d, TODAY, { symptoms: [] });
    expect(d.logs[TODAY]).toBeUndefined();
  });
});

describe("calendar", () => {
  it("marks logged, predicted and fertile days", () => {
    const d = data([["2026-12-10", "2026-12-14"]]);
    const logged = periodDays(d, TODAY);
    const preds = predictions(d, TODAY);
    expect(dayKind("2026-12-11", logged, preds, true)).toBe("period");
    expect(dayKind("2026-12-20", logged, preds, true)).toBe("fertile");
    expect(dayKind("2026-12-24", logged, preds, true)).toBe("ovulation");
    expect(dayKind("2026-12-24", logged, preds, false)).toBeNull();
    expect(dayKind("2027-01-08", logged, preds, true)).toBe("predicted-period");
    expect(dayKind("2026-12-30", logged, preds, true)).toBeNull();
  });
});

describe("backup", () => {
  it("round-trips and drops bad entries", () => {
    const d = updateLog(data([["2026-12-10", "2026-12-14"]]), "2026-12-11", {
      flow: "heavy",
      symptoms: ["Cramps"],
    });
    expect(parseBackup(JSON.stringify(d))).toEqual(d);
    const messy = JSON.stringify({
      periods: [{ start: "2026-12-10", end: null }, { start: "nope" }],
      logs: { "2026-12-10": { flow: "lava", note: "hi" }, bad: {} },
      settings: { cycleLength: 31, periodLength: -2 },
    });
    const parsed = parseBackup(messy);
    expect(parsed.periods).toEqual([{ start: "2026-12-10", end: null }]);
    expect(parsed.logs).toEqual({ "2026-12-10": { note: "hi" } });
    expect(parsed.settings.cycleLength).toBe(31);
    expect(parsed.settings.periodLength).toBe(5);
  });

  it("rejects other files", () => {
    expect(() => parseBackup('{"habits":[]}')).toThrow(/not a cycle tracker backup/);
  });
});

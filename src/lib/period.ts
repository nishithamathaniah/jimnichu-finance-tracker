export type FrequencyUnit = "WEEK" | "MONTH";

export function addPeriod(date: Date, unit: FrequencyUnit, count: number): Date {
  const d = new Date(date);
  if (unit === "WEEK") {
    d.setDate(d.getDate() + count * 7);
  } else {
    d.setMonth(d.getMonth() + count);
  }
  return d;
}

// A stable, sortable string identifying which period a date falls in —
// used to guard against accruing twice into the same week or month.
// Weeks use ISO 8601 numbering (Monday start, week 1 contains the
// year's first Thursday) since that's what most calendars agree on.
export function periodKey(date: Date, unit: FrequencyUnit): string {
  if (unit === "MONTH") {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  }
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = (d.getUTCDay() + 6) % 7; // Mon=0 .. Sun=6
  d.setUTCDate(d.getUTCDate() - dayNum + 3); // Thursday of this ISO week
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const firstDayNum = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNum + 3);
  const week = 1 + Math.round((d.getTime() - firstThursday.getTime()) / (7 * 24 * 3600 * 1000));
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

// Inverse of periodKey: the date the period *starts* on (the 1st of the
// month, or the Monday of the ISO week) — used to resume accrual from
// just after the last period it ran for.
export function periodStart(key: string, unit: FrequencyUnit): Date {
  if (unit === "MONTH") {
    return new Date(`${key}-01T00:00:00`);
  }
  const [yearStr, weekStr] = key.split("-W");
  const year = Number(yearStr);
  const week = Number(weekStr);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4DayNum = (jan4.getUTCDay() + 6) % 7;
  const week1Monday = new Date(jan4.getTime() - jan4DayNum * 24 * 3600 * 1000);
  return new Date(week1Monday.getTime() + (week - 1) * 7 * 24 * 3600 * 1000);
}

export function frequencyLabel(unit: FrequencyUnit, count: number): string {
  const noun = unit === "WEEK" ? "week" : "month";
  return count === 1 ? noun : `${count} ${noun}s`;
}

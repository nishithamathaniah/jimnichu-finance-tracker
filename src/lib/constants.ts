// Central registry of the string-enum-like values used across the app.
// Prisma's SQLite connector doesn't support native enums, so these are
// plain strings in the schema — validated and labeled here instead.

export const ACCOUNT_PURPOSES = {
  INCOME_LANDING: "Income landing",
  BILLS_RESERVE: "Periodic bills reserve (multi-month accrual)",
  SPENDING: "Everyday spending — every monthly budget lives here",
  RESERVE: "Family emergency fund & buffer",
  LONG_TERM_SAVINGS: "Long-term savings & goals",
  UNUSED: "Unused / dormant — consider closing",
} as const;
export type AccountPurpose = keyof typeof ACCOUNT_PURPOSES;

export const CATEGORY_KINDS = {
  INCOME: "Income",
  EXPENSE: "Expense",
  GIVING: "Giving",
  TRANSFER: "Transfer",
  CUSTODIAL: "Custodial (not yours)",
} as const;
export type CategoryKind = keyof typeof CATEGORY_KINDS;

export const ENVELOPE_KINDS = {
  EMERGENCY_FUND: "Emergency Fund",
  EMERGENCY_BUFFER: "Emergency Buffer",
  PURCHASE_PLANNING: "Purchase Planning",
  VACATION: "Vacation",
  WEDDING: "Wedding",
  BIG_PURCHASE: "Big Purchase",
  CONFERENCE: "Conference",
  PERIODIC_BILL: "Periodic Bill",
  OTHER: "Other",
} as const;
export type EnvelopeKind = keyof typeof ENVELOPE_KINDS;

export const DIRECTIONS = {
  IN: "Money in",
  OUT: "Money out",
} as const;
export type Direction = keyof typeof DIRECTIONS;

export const RECURRING_DIRECTIONS = {
  IN: "Income",
  OUT: "Bill / expense",
  TRANSFER: "Transfer between accounts",
} as const;
export type RecurringDirection = keyof typeof RECURRING_DIRECTIONS;

export const ENVELOPE_ENTRY_REASONS = {
  ACCRUAL: "Monthly accrual",
  CONTRIBUTION: "Contribution",
  SPEND: "Spend (bill paid)",
  WITHDRAWAL: "Withdrawal",
  MANUAL_ADJUST: "Manual adjustment",
} as const;
export type EnvelopeEntryReason = keyof typeof ENVELOPE_ENTRY_REASONS;

export const REPORT_GROUPS = [
  "Housing",
  "Bills",
  "Giving",
  "Food & Household",
  "Personal Care",
  "Transport",
  "Occasions",
  "Other",
] as const;
export type ReportGroup = (typeof REPORT_GROUPS)[number];

// --- dataviz reference palette (categorical, fixed order — see the
// dataviz skill). Assigned once here, in this order, and never re-cycled
// or re-ordered by filters.
export const CHART_SERIES = [
  { slot: 1, hue: "blue", light: "#2a78d6", dark: "#3987e5" },
  { slot: 2, hue: "orange", light: "#eb6834", dark: "#d95926" },
  { slot: 3, hue: "aqua", light: "#1baf7a", dark: "#199e70" },
  { slot: 4, hue: "yellow", light: "#eda100", dark: "#c98500" },
  { slot: 5, hue: "magenta", light: "#e87ba4", dark: "#d55181" },
  { slot: 6, hue: "green", light: "#008300", dark: "#008300" },
  { slot: 7, hue: "violet", light: "#4a3aa7", dark: "#9085e9" },
  { slot: 8, hue: "red", light: "#e34948", dark: "#e66767" },
] as const;

// REPORT_GROUPS -> fixed categorical slot (order never changes, so a
// group that drops out of the data one month never repaints the rest).
export const REPORT_GROUP_SERIES: Record<ReportGroup, (typeof CHART_SERIES)[number]> = {
  Housing: CHART_SERIES[0],
  Bills: CHART_SERIES[1],
  Giving: CHART_SERIES[2],
  "Food & Household": CHART_SERIES[3],
  "Personal Care": CHART_SERIES[4],
  Transport: CHART_SERIES[5],
  Occasions: CHART_SERIES[6],
  Other: CHART_SERIES[7],
};

export const STATUS_COLORS = {
  good: { light: "#0ca30c", dark: "#0ca30c" },
  warning: { light: "#fab219", dark: "#fab219" },
  serious: { light: "#ec835a", dark: "#ec835a" },
  critical: { light: "#d03b3b", dark: "#d03b3b" },
} as const;

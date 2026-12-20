const TZ = "Asia/Bangkok";

export function baht(v: number | string | null | undefined, opts: { decimals?: boolean } = {}) {
  const n = Number(v ?? 0);
  const decimals = opts.decimals ?? !Number.isInteger(n);
  return "฿" + n.toLocaleString("th-TH", { minimumFractionDigits: decimals ? 2 : 0, maximumFractionDigits: 2 });
}
export function num(v: number | string | null | undefined) {
  return Number(v ?? 0).toLocaleString("th-TH");
}
/** DB stores UTC; UI always shows Asia/Bangkok */
export function dateTime(v: string | Date | null | undefined) {
  if (!v) return "-";
  return new Date(v).toLocaleString("th-TH", { timeZone: TZ, day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" });
}
export function timeOnly(v: string | Date | null | undefined) {
  if (!v) return "-";
  return new Date(v).toLocaleTimeString("th-TH", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }) + " น.";
}
export function dateOnly(v: string | Date | null | undefined) {
  if (!v) return "-";
  return new Date(v).toLocaleDateString("th-TH", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" });
}
export function km(v: number | string | null | undefined) {
  return `${Number(v ?? 0).toLocaleString("th-TH", { maximumFractionDigits: 1 })} กม.`;
}
export function daysLeft(until: string | null | undefined) {
  if (!until) return 0;
  return Math.max(0, Math.ceil((new Date(until).getTime() - Date.now()) / 86_400_000));
}
/** Start of "today" in Bangkok, as an ISO UTC string for DB filters */
export function bangkokDayStart(offsetDays = 0) {
  const now = new Date();
  const bkk = new Date(now.toLocaleString("en-US", { timeZone: TZ }));
  const diff = now.getTime() - bkk.getTime();
  bkk.setHours(0, 0, 0, 0);
  bkk.setDate(bkk.getDate() + offsetDays);
  return new Date(bkk.getTime() + diff).toISOString();
}

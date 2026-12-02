/**
 * Batas otomatis Jejakarsa menggunakan hari kalender WIB (UTC+07:00), bukan
 * zona waktu server ataupun jam yang disebut penyelenggara.
 *
 * Deadline 2026-11-20 masih dapat dilihat sepanjang 20 November WIB,
 * dan mulai disembunyikan pada 2026-11-21 00:00:00 WIB.
 */
const DAY=/^\d{4}-\d{2}-\d{2}$/;
const WIB_OFFSET_MS=7*60*60*1000;

export function calendarDayWib(now:Date=new Date()):string {
  if(!Number.isFinite(now.getTime())) throw new Error("Waktu sistem tidak valid.");
  return new Date(now.getTime()+WIB_OFFSET_MS).toISOString().slice(0,10);
}

/** Strict date-only parsing, independent of browser timezone. */
export function parseCalendarDay(value: string | null | undefined): Date | null {
  if (!value || !DAY.test(value)) return null;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

export function calendarDaysUntilWib(value: string, now: Date = new Date()): number | null {
  const target = parseCalendarDay(value);
  if (!target || !Number.isFinite(now.getTime())) return null;
  return (target.getTime() - Date.parse(`${calendarDayWib(now)}T12:00:00Z`)) / 86400000;
}

export function isPastDeadlineWib(deadline:string|null|undefined,now:Date=new Date()):boolean {
  // Tanggal kosong/tidak valid tidak boleh secara tidak sengaja dianggap kadaluarsa.
  const days = deadline ? calendarDaysUntilWib(deadline, now) : null;
  return days !== null && days < 0;
}

export function expiryInstantWib(deadline:string):Date {
  // Tengah malam setelah hari deadline dalam WIB = 17.00 UTC pada tanggal deadline.
  if(!DAY.test(deadline) || !Number.isFinite(Date.parse(`${deadline}T12:00:00Z`)) ||
    new Date(`${deadline}T12:00:00Z`).toISOString().slice(0,10)!==deadline) {
    throw new Error("Tanggal tenggat tidak valid.");
  }
  return new Date(`${deadline}T17:00:00Z`);
}

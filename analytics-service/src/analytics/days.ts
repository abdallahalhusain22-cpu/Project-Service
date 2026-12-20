// "Today" means today in Cairo, also when the server runs in another country.
export const SHOP_TIMEZONE = 'Africa/Cairo';

const DAY_MS = 24 * 60 * 60 * 1000;
const cairoDay = new Intl.DateTimeFormat('en-CA', { timeZone: SHOP_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' });

// lastDays(3, 20 Dec 2026) -> ['2026-12-18', '2026-12-19', '2026-12-20']
export function lastDays(count: number, now = new Date()): string[] {
  // Count back from the Cairo date at 12:00 UTC, so a clock change never skips or repeats a day.
  const today = new Date(`${cairoDay.format(now)}T12:00:00Z`).getTime();
  return Array.from({ length: count }, (_, i) => new Date(today - (count - 1 - i) * DAY_MS).toISOString().slice(0, 10));
}

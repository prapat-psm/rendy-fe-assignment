const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export const formatMoney = (amount: number) => money.format(amount);

export const formatPerDay = (amount: number) => `${formatMoney(amount)} / day`;

const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** `yyyy-mm-dd` in, "Dec 18, 2026" out. */
export const formatDate = (isoDate: string) => shortDate.format(new Date(`${isoDate.slice(0, 10)}T00:00:00Z`));

export const formatDateRange = (start: string, end: string) => `${formatDate(start)} to ${formatDate(end)}`;

export function nightsBetween(start: string, end: string): number {
  const ms = new Date(`${end}T00:00:00Z`).getTime() - new Date(`${start}T00:00:00Z`).getTime();
  return Math.max(0, Math.round(ms / 86_400_000));
}

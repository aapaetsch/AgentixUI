/** Validate date-only keys without converting them to local time or changing display order. */
export function assertCalendarDates(days: readonly { date: string }[]) {
  const seen = new Set<string>();
  for (const { date } of days) {
    if (!/^\d{4}-\d\d-\d\d$/.test(date) ||
        new Date(date + "T00:00:00Z").toJSON()?.slice(0, 10) !== date) {
      throw new RangeError(`Invalid calendar date "${date}". Expected YYYY-MM-DD.`);
    }
    if (seen.has(date)) throw new RangeError(`Duplicate calendar date "${date}".`);
    seen.add(date);
  }
}

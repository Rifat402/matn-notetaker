const format = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

/** "in 10 minutes", "tomorrow", "in 3 days": when a card comes due, from now. */
export function whenDue(dueAt: string, now = Date.now()): string {
  const minutes = Math.round((Date.parse(dueAt) - now) / 60_000);
  if (minutes < 1) return 'now';
  if (minutes < 60) return format.format(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (hours < 24) return format.format(hours, 'hour');
  const days = Math.round(hours / 24);
  if (days < 30) return format.format(days, 'day');
  const months = Math.round(days / 30);
  return months < 12 ? format.format(months, 'month') : format.format(Math.round(days / 365), 'year');
}

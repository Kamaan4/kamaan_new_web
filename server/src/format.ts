/** Match PHP PDO-style datetime strings in JSON where possible. */
export function pgTimestampString(d: unknown): string | null {
  if (d == null) return null;
  if (d instanceof Date && !Number.isNaN(d.getTime())) {
    const pad = (n: number) => String(n).padStart(2, '0');
    const y = d.getFullYear();
    const m = pad(d.getMonth() + 1);
    const day = pad(d.getDate());
    const h = pad(d.getHours());
    const min = pad(d.getMinutes());
    const s = pad(d.getSeconds());
    return `${y}-${m}-${day} ${h}:${min}:${s}`;
  }
  return String(d);
}

export function pgDateString(d: unknown): string | null {
  if (d == null) return null;
  if (d instanceof Date && !Number.isNaN(d.getTime())) {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d)) return d.slice(0, 10);
  return String(d);
}

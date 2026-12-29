/** Shared formatting helpers. */

/** Seconds to m:ss, or h:mm:ss past an hour. Returns --:-- for unknown values. */
export function formatTime(total?: number | null): string {
  if (total == null || !isFinite(total) || total < 0) return '--:--';
  const s = Math.floor(total % 60);
  const m = Math.floor((total / 60) % 60);
  const h = Math.floor(total / 3600);
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** Bytes to a short "12.4 MB" style label. */
export function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '';
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

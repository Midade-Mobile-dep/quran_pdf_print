const STATS_URL: string =
  import.meta.env.VITE_STATS_URL || 'https://km.midadedev.com/api/set/quran_print/0?plus=1';

/** Count one export. Fire-and-forget: a failure here must never affect the download. */
export function trackExport() {
  try {
    fetch(STATS_URL, { mode: 'no-cors', keepalive: true, cache: 'no-store' }).catch(() => undefined);
  } catch {
    /* ignore */
  }
}

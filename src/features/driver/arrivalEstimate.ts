export type ProgressReading = { timestamp: number; remaining: number };
export function advanceWindow(history: readonly ProgressReading[], next: ProgressReading) {
  const last = history.at(-1);
  if (!Number.isFinite(next.remaining) || next.remaining < 0 || !Number.isFinite(next.timestamp) ||
    (last && next.timestamp <= last.timestamp)) return history;
  if (last) {
    const seconds = (next.timestamp-last.timestamp)/1000;
    const movement = last.remaining-next.remaining;
    if (seconds > 25 || movement < -30 || movement > seconds*55+25) return [next];
  }
  return [...history.filter(r => next.timestamp-r.timestamp <= 90000), next];
}

// Blend short-term progress with the initial traffic estimate. Never price from this.
export function adjustedMinutes(history: readonly ProgressReading[], baseSeconds: number) {
  const first = history[0], last = history.at(-1);
  if (!first || !last || !Number.isFinite(baseSeconds) || baseSeconds < 0) return;
  if (last.remaining <= 15) return 0;
  const span = (last.timestamp-first.timestamp)/1000;
  const covered = first.remaining-last.remaining;
  let seconds = baseSeconds;
  if (span >= 25 && history.length >= 4) {
    const observed = last.remaining * span / Math.max(1,covered);
    const bounded = Math.min(baseSeconds*1.8,Math.max(baseSeconds*0.65,observed));
    seconds += (bounded-baseSeconds)*Math.min(0.55,span/120);
  }
  return Math.max(1,Math.round(seconds/60));
}

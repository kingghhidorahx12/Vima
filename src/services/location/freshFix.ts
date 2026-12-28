export function freshFix(time: number, accuracy: number | null, now = Date.now()) {
  return Number.isFinite(time) && time <= now + 2000 && now - time <= 30000 &&
    accuracy !== null && Number.isFinite(accuracy) && accuracy >= 0 && accuracy <= 50;
}

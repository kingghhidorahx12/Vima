import type { TripLifecycle } from '../src/services/matching/lifecycle.ts';

export function summarizeTrips(records: readonly { state: string; lifecycle?: TripLifecycle }[]) {
  const totals = {receivedMinor:0, pendingMinor:0, disputedMinor:0, incidents:0, early:0, meters:0};
  let active = 0, completed = 0, cancelled = 0, unmatched = 0;
  for (const trip of records) {
    switch (trip.state) {
      case 'COMPLETED': completed++; break;
      case 'CANCELLED': cancelled++; break;
      case 'NO_DRIVER_FOUND': unmatched++; break;
      default: active++;
    }
    const life = trip.lifecycle;
    const settlement = life?.settlement;
    if (!settlement || !life) continue;
    const amount = settlement.price.totalMinor;
    if (settlement.kind === 'early') totals.early++;
    totals.meters += settlement.metrics.distanceMeters;
    if (life.paymentOutcome === 'cash_received') totals.receivedMinor += amount;
    else if (life.paymentOutcome === 'cash_problem') {
      totals.disputedMinor += amount;
      totals.incidents++;
    } else totals.pendingMinor += amount;
  }
  return { requests:records.length, active, completed, cancelled, unmatched, totals };
}

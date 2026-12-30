import type { CashReceipt, TripHistoryItem } from '../../services/matching/tripHistory.ts';

export type CashFilter = 'all' | CashReceipt['outcome'];

export function cashActivity(items: readonly TripHistoryItem[], filter: CashFilter) {
  const unique = new Map(items.map(item => [item.id, item]));
  const totals = { cash_received: 0, pending: 0, cash_problem: 0 };
  const counts = { cash_received: 0, pending: 0, cash_problem: 0 };
  let meters = 0, seconds = 0;
  const rows = [...unique.values()].filter(item => {
    if (!item.cash) return false;
    const { outcome, totalMinor, distanceMeters, durationSeconds } = item.cash;
    totals[outcome] += totalMinor;
    counts[outcome]++;
    meters += distanceMeters;
    seconds += durationSeconds;
    return filter === 'all' || outcome === filter;
  });
  return { rows, totals, counts, meters, seconds };
}

// A personal estimate for recorded trip distance only. Never part of a receipt.
export function fuelCostMinor(meters: number, price: string, efficiency: string) {
  const decimal = (s: string) => /^\d{1,3}([.,]\d{1,2})?$/.test(s) ? Number(s.replace(',', '.')) : 0;
  const mxn = decimal(price), kmPerLiter = decimal(efficiency);
  if (mxn <= 0 || kmPerLiter <= 0 || !Number.isFinite(meters) || meters <= 0) return;
  return Math.round(meters / 1000 / kmPerLiter * mxn * 100);
}

export type TripHistoryView = 'trips' | 'cash';
export const tripHistoryPageSize = 20;

interface TripHistoryPlacePair {
  rating?: number;
  id: string;
  createdAt: number;
  origin: string;
  destination: string;
}

export interface CashReceipt {
  totalMinor: number;
  currency: 'MXN';
  distanceMeters: number;
  durationSeconds: number;
  outcome: 'pending' | 'cash_received' | 'cash_problem';
  disputeId?: string;
}

export type TripHistoryItem = TripHistoryPlacePair & (
  | { status: 'CANCELLED' | 'NO_DRIVER_FOUND'; cash?: never }
  | { status: 'PAYMENT_PENDING' | 'COMPLETED'; cash: CashReceipt }
);

export interface TripHistoryPage {
  items: TripHistoryItem[];
  nextCursor: string | null;
}

export type TripHistoryCursor = Pick<TripHistoryItem, 'createdAt' | 'id'>;
const validId = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9._:-]{1,128}$/.test(value);
const natural = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const placeName = (value: unknown): value is string => typeof value === 'string' && !!value.trim();
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const invalid = (): never => { throw new Error('invalid_trip_history_response'); };

export function parseTripHistoryCursor(value: string): TripHistoryCursor | undefined {
  const match = /^(\d{1,16})\.([A-Za-z0-9._:-]{1,128})$/.exec(value);
  if (!match) return;
  const createdAt = Number(match[1]);
  if (natural(createdAt)) return { createdAt, id: match[2]! };
}

export function compareTripHistory(a: TripHistoryCursor, b: TripHistoryCursor) {
  return b.createdAt - a.createdAt || (a.id === b.id ? 0 : a.id < b.id ? -1 : 1);
}

function decodeItem(value: unknown): TripHistoryItem {
  if (!object(value) || !validId(value.id) || !natural(value.createdAt) || value.createdAt > 8.64e15 ||
    !placeName(value.origin) || !placeName(value.destination)) return invalid();
  if (value.rating !== undefined && (value.status !== 'COMPLETED' || !natural(value.rating) || value.rating < 1 || value.rating > 5)) return invalid();
  const item = { ...(typeof value.rating === 'number' ? {rating:value.rating} : {}), id: value.id, createdAt: value.createdAt, origin: value.origin, destination: value.destination };
  if (value.status === 'CANCELLED' || value.status === 'NO_DRIVER_FOUND') {
    if (value.cash !== undefined) return invalid();
    return { ...item, status: value.status };
  }
  if (value.status !== 'PAYMENT_PENDING' && value.status !== 'COMPLETED') return invalid();
  const cash = value.cash;
  if (!object(cash) || cash.currency !== 'MXN' || !natural(cash.totalMinor) || !natural(cash.distanceMeters) || !natural(cash.durationSeconds) ||
    (value.status === 'PAYMENT_PENDING' ? cash.outcome !== 'pending' : cash.outcome !== 'cash_received' && cash.outcome !== 'cash_problem') ||
    (cash.disputeId !== undefined && (!validId(cash.disputeId) || cash.outcome !== 'cash_problem'))) return invalid();
  return { ...item, status: value.status, cash: { totalMinor: cash.totalMinor, currency: cash.currency,
    distanceMeters: cash.distanceMeters, durationSeconds: cash.durationSeconds,
    outcome: cash.outcome as CashReceipt['outcome'], ...(cash.disputeId ? { disputeId: cash.disputeId } : {}) } };
}

export function decodeTripHistoryPage(raw: unknown, view: TripHistoryView): TripHistoryPage {
  if (!object(raw) || !Array.isArray(raw.items) || raw.items.length > tripHistoryPageSize) return invalid();
  const items = raw.items.map(decodeItem);
  const ids = new Set(items.map(({ id }) => id));
  if (ids.size !== items.length || (view === 'cash' && items.some(item => !item.cash)) ||
    items.some((item, index) => index > 0 && compareTripHistory(items[index - 1]!, item) >= 0)) return invalid();
  const last = items.at(-1);
  if (raw.nextCursor === null) return { items, nextCursor: null };
  if (!last || raw.nextCursor !== `${last.createdAt}.${last.id}`) return invalid();
  return { items, nextCursor: raw.nextCursor };
}

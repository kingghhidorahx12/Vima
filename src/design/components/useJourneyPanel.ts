import { useCallback, useMemo, useState } from 'react';
import type { RideSheetInteraction } from './VimaRideSheet';
import { nearestSheetSnap } from './rideSheetGeometry';

// Keep the full content mounted and measured while moving it below the map.
export const foldedHeight = 32;

export function useJourneyPanel(base: RideSheetInteraction | undefined, tripId?: string, inset = 0) {
  const [hiddenId, setHiddenId] = useState<string>();
  // A temporary lock (sync, offline, critical action) must not erase the trip preference.
  if (tripId && hiddenId !== undefined && hiddenId !== tripId) setHiddenId(undefined);
  const height = base?.height ?? 0;
  const foldOffset = height - foldedHeight - inset;
  const enabled = !!tripId && !!base && foldOffset > Math.max(...base.allowedOffsets);
  const folded = enabled && hiddenId === tripId;
  const interaction = useMemo(() => {
    if (!enabled || !base) return base;
    const allowedOffsets = [...base.allowedOffsets, foldOffset];
    return { ...base, allowedOffsets, minOffset: Math.min(...allowedOffsets), maxOffset: foldOffset,
      targetOffset: folded ? foldOffset : base.targetOffset,
      activeOffsetY: [-6, 6] as [number, number],
      settle: (offset: number) => {
        'worklet';
        return nearestSheetSnap(offset, allowedOffsets);
      } };
  }, [base, enabled, foldOffset, folded]);
  const onSnap = useCallback((offset: number) => {
    setHiddenId(offset === foldOffset ? tripId : undefined);
  }, [foldOffset, tripId]);
  return { interaction, enabled, folded, onSnap, toggle: () => setHiddenId(folded ? undefined : tripId),
    openHeight: enabled ? height - base.targetOffset : undefined };
}

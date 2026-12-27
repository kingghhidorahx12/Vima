import { visualTokens as t } from '../../design/tokens';
import { motionTokens } from '../../motion/tokens';
import { fitBounds, type Coordinate } from '../../map/models';

const pinSize = t.components.iconSizesPx[2]!;
const rotatedExtension = pinSize * (Math.SQRT2 - 1) / 2;
const markerGap = t.spacing.scalePx[1]!;

/** Clearance from the bottom-anchored coordinate to the complete Vima pin artwork. */
export const passengerPinClearance = {
  top: Math.ceil(pinSize + t.spacing.scalePx[0]! + rotatedExtension +
    Math.abs(Math.min(0, motionTokens.interactionRules.pinEnterTranslateYPx)) + markerGap),
  bottom: Math.ceil(Math.max(0, rotatedExtension - t.spacing.scalePx[0]!) + markerGap),
  side: Math.ceil(pinSize * Math.SQRT2 / 2 + markerGap),
} as const;

export const mapControlSize = 44;
export const mapControlGap = t.spacing.scalePx[1]!;
export const passengerMapInset = 4;
export const mapControlsRightFootprint = t.spacing.mobileHorizontalMarginPx + mapControlSize;
export const mapControlsRightInset = mapControlsRightFootprint + mapControlGap;

export function mapControlsHeight(count: number) {
  return count * mapControlSize + (count - 1) * mapControlGap;
}
export const mapLayersMenuWidth = 192;

export interface MapControlRail { readonly left: number; readonly top: number; readonly bottom: number }

/** Keep the largest north-up fit that clears the lower-right controls, in map-local dp. */
export function centeredFitSidePadding(coordinates: readonly Coordinate[], viewport: { width: number; height: number },
  padding: { top: number; bottom: number }, rail: MapControlRail, minimum: number, maximum: number) {
  const [west, south, east, north] = fitBounds(coordinates);
  const relativeX = (lng: number) => (lng - west + 360) % 360;
  const mercatorY = (lat: number) => {
    const radians = Math.max(-85.051129, Math.min(85.051129, lat)) * Math.PI / 180;
    return -180 / Math.PI * Math.asinh(Math.tan(radians));
  };
  const northY = mercatorY(north);
  const width = relativeX(east), height = mercatorY(south) - northY;
  const centerX = viewport.width / 2;
  const centerY = (padding.top + viewport.height - padding.bottom) / 2;
  const offsets = coordinates.map(([lng, lat]) => [relativeX(lng) - width / 2, mercatorY(lat) - northY - height / 2] as const);
  const verticalScale = (viewport.height - padding.top - padding.bottom) / height;
  for (let side = minimum; side < maximum; side += 4) {
    const scale = Math.min((viewport.width - 2 * side) / width, verticalScale);
    if (!Number.isFinite(scale) || scale <= 0) break;
    if (!offsets.some(([dx, dy]) => {
      const x = centerX + dx * scale, y = centerY + dy * scale;
      return x + passengerPinClearance.side >= rail.left && y + passengerPinClearance.bottom >= rail.top &&
        y - passengerPinClearance.top <= rail.bottom;
    })) return side;
  }
  return maximum;
}

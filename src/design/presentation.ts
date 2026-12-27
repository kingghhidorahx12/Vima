import { visualTokens as t } from './tokens/index.ts';
import { elevationStyle } from './themes/light.ts';
import { useVimaTheme } from './themes/index.tsx';

export const passengerControlShadow = {
  boxShadow: [
    { offsetX: 0, offsetY: 6, blurRadius: 12, color: 'rgba(13, 54, 49, 0.25)' },
    { offsetX: 0, offsetY: 2, blurRadius: 4, color: 'rgba(11, 15, 14, 0.12)' },
  ],
};

/** Geometry is shared. Presentation colors always come from the active global theme. */
export const passengerSurfaces = {
  card: { borderRadius: t.radii.cardPx, borderWidth: t.borders.standardWidthPx },
  floating: { borderRadius: t.radii.cardPx, borderWidth: t.borders.standardWidthPx,
    ...elevationStyle('level2', t.colors.carbon) },
  field: { borderRadius: t.radii.fieldPx, borderWidth: t.borders.standardWidthPx },
  control: { borderRadius: t.radii.fieldPx, ...elevationStyle('level2', t.colors.carbon) },
  panel: { borderRadius: 24, ...elevationStyle('level1', t.colors.carbon) },
} as const;

export function usePassengerPresentation() {
  const { roles } = useVimaTheme();
  return {
    card: { backgroundColor: roles.elevatedSurface, borderColor: roles.border },
    floating: { backgroundColor: roles.elevatedSurface, borderColor: roles.border },
    field: { backgroundColor: roles.subtleSurface, borderColor: roles.border },
    pressed: { backgroundColor: roles.locationWash, borderColor: roles.location },
    focus: { borderColor: roles.location, boxShadow: [{ offsetX: 0, offsetY: 0,
      blurRadius: 0, spreadDistance: 2, color: roles.locationWash }] },
  } as const;
}

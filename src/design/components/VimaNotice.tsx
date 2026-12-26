import type { PropsWithChildren } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { VimaText } from '../primitives';
import { useVimaTheme } from '../themes';
import { visualTokens as t } from '../tokens';
import { VimaGlyph, type VimaGlyphName } from './VimaGlyph';

export function VimaNotice({ children, tone = 'info', icon, variant = 'bodySmall', numberOfLines, announce = true, style }: PropsWithChildren<{
  tone?: 'info' | 'danger'; icon?: VimaGlyphName; variant?: 'bodySmall' | 'caption'; numberOfLines?: number;
  announce?: boolean; style?: StyleProp<ViewStyle>;
}>) {
  const { roles } = useVimaTheme();
  const danger = tone === 'danger';
  return <View accessibilityRole={danger && announce ? 'alert' : undefined}
    accessibilityLiveRegion={announce ? 'polite' : undefined}
    style={[styles.notice, { backgroundColor: danger ? roles.dangerWash : roles.locationWash }, style]}>
    <VimaGlyph name={icon ?? (danger ? 'warning' : 'info')} color={danger ? roles.danger : roles.locationStrong} size={20} />
    <VimaText variant={variant} numberOfLines={numberOfLines} style={[styles.message, { color: roles.textPrimary }]}>{children}</VimaText>
  </View>;
}

const styles = StyleSheet.create({
  notice: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.scalePx[1], padding: t.spacing.scalePx[2], borderRadius: t.radii.fieldPx },
  message: { flex: 1, minWidth: 0 },
});

import { ReactNode } from 'react';
import { View, ViewStyle } from 'react-native';
import { useTheme } from '../theme';

/** A rounded panel. */
export default function GlassCard({
  children,
  style,
}: {
  children: ReactNode;
  intensity?: number; // kept for callers; the card is solid now
  style?: ViewStyle;
}) {
  const theme = useTheme();
  return (
    <View style={[{ borderRadius: theme.radius.xl, overflow: 'hidden', backgroundColor: theme.colors.card }, style]}>
      <View style={{ padding: theme.spacing(3) }}>{children}</View>
    </View>
  );
}

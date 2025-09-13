import { BlurView } from 'expo-blur';
import { ReactNode } from 'react';
import { View, ViewStyle } from 'react-native';
import { theme } from '../theme';

export default function GlassCard({
  children,
  intensity = 35,
  style,
}: {
  children: ReactNode;
  intensity?: number; // 0–100
  style?: ViewStyle;
}) {
  return (
    <View
      style={[
        {
          borderRadius: theme.radius.xl,
          overflow: 'hidden',
          borderWidth: 1,
          // soft inner/outer “glass” border
          borderColor: 'rgba(255,255,255,0.14)',
        },
        style,
      ]}
    >
      <BlurView
        intensity={intensity}
        tint="dark" /* keeps it on-brand with your dark theme */
        style={{
          padding: theme.spacing(3),
          // translucent fill for extra frost
          backgroundColor: 'rgba(255,255,255,0.06)',
        }}
      >
        {children}
      </BlurView>
    </View>
  );
}

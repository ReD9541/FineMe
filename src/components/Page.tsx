import type { ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme';

const BG = require('../../assets/images/backgroud.jpg') as any;

/** What sits behind every page: the theme's page colour, with the line art showing through at night. */
export default function Page({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      {theme.dark && (
        // "screen" keeps only the light lines, so the black in the picture takes the page's colour.
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { mixBlendMode: 'screen', opacity: 0.7 }]}>
          <Image source={BG} resizeMode="cover" style={{ width: '100%', height: '100%' }} />
        </View>
      )}
      <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1 }}>
        {children}
      </SafeAreaView>
    </View>
  );
}

import { Image, Text, View } from 'react-native';
import { theme } from '../theme';

// NOTE: path is from /app/(auth)/... up to project root /assets
// The screen will import this component; the require below stays here.
const logo = require('../../assets/logo/FineMe_logo.png');

export default function BrandHeader({ subtitle }: { subtitle?: string }) {
  return (
    <View style={{ alignItems: 'center', marginBottom: theme.spacing(3) }}>
      <Image
        source={logo}
        style={{ width: 96, height: 96, marginBottom: theme.spacing(1), resizeMode: 'contain' }}
      />
      <Text style={{ color: theme.colors.text, fontSize: 24, fontWeight: '800', letterSpacing: 1 }}>
        FINME
      </Text>
      {!!subtitle && (
        <Text style={{ color: theme.colors.subtext, marginTop: 6, letterSpacing: 1 }}>
          {subtitle}
        </Text>
      )}
    </View>
  );
}

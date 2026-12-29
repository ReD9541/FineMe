import { Pressable, Text, View } from 'react-native';
import { looks, makeTheme, useTheme, type Look, type Tone } from '../theme';

const tones: [Tone, string][] = [['phone', 'Like the phone'], ['light', 'Light'], ['dark', 'Dark']];

/** Choosing the theme and the brightness. Both are remembered on this device. */
export default function LookPicker() {
  const theme = useTheme();
  return (
    <View style={{ backgroundColor: theme.colors.card, borderRadius: theme.radius.xl, padding: theme.spacing(2), gap: 12 }}>
      <Text accessibilityRole="header" style={{ color: theme.colors.text, fontSize: 18, fontFamily: theme.font.bold }}>Appearance</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {(Object.keys(looks) as Look[]).map((key) => {
          const on = key === theme.look;
          const own = makeTheme(key, theme.dark).colors;
          return (
            <Pressable key={key} onPress={() => theme.setLook(key)} accessibilityRole="button" accessibilityState={{ selected: on }}
              accessibilityLabel={`${looks[key].name}. ${looks[key].about}`} style={{ flex: 1, alignItems: 'center', gap: 7 }}>
              <View style={{ alignSelf: 'stretch', height: 62, borderRadius: 14, backgroundColor: own.bg, alignItems: 'center', justifyContent: 'center', borderWidth: on ? 2.5 : 1, borderColor: on ? theme.colors.accent : theme.colors.track }}>
                <View style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 7, borderColor: own.cardHigh, borderTopColor: own.accent, borderRightColor: own.accent, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: own.trim }} />
                </View>
              </View>
              <Text style={{ color: on ? theme.colors.accent : theme.colors.text, fontSize: 13, fontWeight: on ? '700' : '500' }}>{looks[key].name}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={{ color: theme.colors.subtext, fontSize: 13 }}>Brightness</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {tones.map(([key, name]) => {
          const on = key === theme.tone;
          return (
            <Pressable key={key} onPress={() => theme.setTone(key)} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={{ flexGrow: 1, minHeight: 44, paddingHorizontal: 12, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? theme.colors.accent : theme.colors.cardHigh }}>
              <Text style={{ color: on ? theme.colors.onAccent : theme.colors.text, fontWeight: '600' }}>{name}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

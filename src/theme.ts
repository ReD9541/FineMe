// The three themes, each with a day and a night version. Every colour and font in the app comes from here.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, createElement, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, useColorScheme } from 'react-native';

export const looks = {
  contract: { name: 'Contract', about: 'Violet night with gold trim' },
  haruki: { name: 'Haruki', about: 'Cherry blossom: blush paper and plum ink' },
  neutral: { name: 'Neutral', about: 'Quiet greys with one steel blue' },
};
export type Look = keyof typeof looks;
export type Tone = 'phone' | 'light' | 'dark';

//                        page       card       cardHigh   ink        inkSoft    accent     onAccent   track      trim       danger
const rows = {
  contract: { light: ['#F6F3FB', '#EDE7F6', '#E7E0F2', '#1D1726', '#5E5470', '#6544B0', '#FFFFFF', '#D8CFE6', '#A8862A', '#B3261E'],
              dark:  ['#110C1B', '#211932', '#2A2040', '#F3F5FC', '#B4BDD6', '#B69BFF', '#2A1A57', '#3B2F55', '#C9A43A', '#FF7A6B'] },
  haruki:   { light: ['#FFF5F7', '#FDEBF0', '#FBE4EA', '#2E1E24', '#6F5660', '#8C3A5E', '#FFFFFF', '#EFCFD9', '#D9577F', '#B3261E'],
              dark:  ['#1A1114', '#2A1D23', '#33242B', '#EEDFE4', '#D2BFC6', '#F2A7C3', '#4A1028', '#4A3840', '#F48FB1', '#FF7B8A'] },
  neutral:  { light: ['#F3F4F6', '#EAECEF', '#E6E8EC', '#1D2024', '#4A4F57', '#3D5A80', '#FFFFFF', '#DADDE2', '#5B7BA3', '#A01F18'],
              dark:  ['#141517', '#222427', '#2A2D31', '#ECEEF0', '#BCC0C6', '#9DB7D6', '#14263D', '#33363B', '#7F9FC6', '#FF8A80'] },
};

export function makeTheme(look: Look, dark: boolean) {
  const [bg, card, cardHigh, text, subtext, accent, onAccent, track, trim, danger] = rows[look][dark ? 'dark' : 'light'];
  return {
    look,
    dark,
    colors: { bg, card, cardHigh, text, subtext, accent, onAccent, track, trim, danger, inputBg: bg, inputBorder: track, primary: accent, accentBg: accent, selected: accent + '26' },
    // Space Grotesk, for titles and big numbers.
    font: { bold: 'SpaceGrotesk-Bold', medium: 'SpaceGrotesk-Medium' },
    radius: { lg: 14, xl: 24 },
    spacing: (n: number) => n * 8,
  };
}
export type Theme = ReturnType<typeof makeTheme>;

/** The old fixed colours, used by screens that have not been restyled yet. */
export const theme = makeTheme('contract', true);

type Choice = { look: Look; tone: Tone; setLook: (l: Look) => void; setTone: (t: Tone) => void };
const Ctx = createContext<(Theme & Choice) | null>(null);
const LOOK = 'finme:look';
const TONE = 'finme:tone';

/** Holds the chosen theme and brightness, remembered on this device. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const phone = useColorScheme();
  const [look, setLookState] = useState<Look>('contract');
  const [tone, setToneState] = useState<Tone>('phone');

  useEffect(() => {
    AsyncStorage.multiGet([LOOK, TONE]).then(([[, l], [, t]]) => {
      if (l && l in looks) setLookState(l as Look);
      if (t === 'light' || t === 'dark') setToneState(t);
    }).catch(() => {});
  }, []);

  // So the keyboard, alerts and date picker match the app.
  useEffect(() => {
    Appearance.setColorScheme?.(tone === 'phone' ? null : tone);
  }, [tone]);

  const value = useMemo(() => ({
    ...makeTheme(look, (tone === 'phone' ? phone : tone) === 'dark'),
    tone,
    setLook: (l: Look) => { setLookState(l); AsyncStorage.setItem(LOOK, l).catch(() => {}); },
    setTone: (t: Tone) => { setToneState(t); AsyncStorage.setItem(TONE, t).catch(() => {}); },
  }), [look, tone, phone]);

  return createElement(Ctx.Provider, { value }, children);
}

export function useTheme() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTheme must be used within ThemeProvider');
  return v;
}

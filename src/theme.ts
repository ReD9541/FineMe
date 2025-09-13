// Single source of truth
export const theme = {
  colors: {
    bg: '#111111',
    text: '#fafafa',
    subtext: '#9e9e9e',
    card: '#1a1a1a',
    inputBg: '#121212',
    inputBorder: '#2a2a2a',
    primary: '#ffffff',
    accent: '#f7e56a',
    accentBg: '#f7e56a',
  },
  radius: {
    lg: 14,
    xl: 18,
  },
  spacing: (n: number) => n * 8,
};
export type Theme = typeof theme;

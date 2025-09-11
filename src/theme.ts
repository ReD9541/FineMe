export const theme = {
  colors: {
    bg: '#101010',        // near-black background
    card: '#171717',      // panels/cards
    text: '#FFFFFF',      // primary text
    subtext: '#B5B5B5',   // muted text
    accent: '#CFCFCF',    // light gray accents/dividers
    primary: '#FFFFFF',   // CTA text (on dark)
    inputBg: '#1E1E1E',
    inputBorder: '#2B2B2B',
  },
  radius: {
    lg: 14,
    xl: 18,
  },
  spacing: (n: number) => n * 8,
};

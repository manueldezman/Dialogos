export const colors = {
  // Doop design tokens.
  ground: "#0E0E0C",
  surface: "#161613",
  raised: "#201F1B",
  line: "#2B2924",
  ink: "#F4F0E6",
  muted: "#A6A092",
  faint: "#6E6A60",
  accent: "#FF9A62",
  accentInk: "#14120C",
  // Compatibility names used across the app.
  background: "#0E0E0C",
  surfaceMuted: "#201F1B",
  text: "#F4F0E6",
  border: "#2B2924",
  accentSoft: "rgba(255, 154, 98, 0.13)",
  danger: "#FF7A6B",
  dangerSoft: "rgba(255, 122, 107, 0.14)",
} as const;

export const fonts = {
  displayLight: "SourceSerif4_300Light",
  display: "SourceSerif4_400Regular",
  displayMedium: "SourceSerif4_500Medium",
  ui: "DMSans_400Regular",
  uiMedium: "DMSans_500Medium",
  uiSemibold: "DMSans_600SemiBold",
  mono: "JetBrainsMono_400Regular",
  monoMedium: "JetBrainsMono_500Medium",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  sm2: 12,
  md: 16,
  md2: 20,
  lg: 24,
  xl: 32,
  xl2: 40,
} as const;

export const radii = {
  sm: 10,
  md: 16,
  lg: 24,
  pill: 999,
} as const;

export const type = {
  display: {
    fontFamily: fonts.displayLight,
    fontSize: 42,
    lineHeight: 43,
    letterSpacing: -1.26,
  },
  title: {
    fontFamily: fonts.displayLight,
    fontSize: 30,
    lineHeight: 35,
  },
  heading: {
    fontFamily: fonts.display,
    fontSize: 21,
    lineHeight: 24,
  },
  lead: {
    fontFamily: fonts.display,
    fontSize: 17,
    lineHeight: 26,
  },
  body: {
    fontFamily: fonts.ui,
    fontSize: 15,
    lineHeight: 22,
  },
  small: {
    fontFamily: fonts.ui,
    fontSize: 13,
    lineHeight: 20,
  },
  micro: {
    fontFamily: fonts.monoMedium,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 1.5,
    textTransform: "uppercase" as const,
  },
} as const;

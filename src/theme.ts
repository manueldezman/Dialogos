export type ThemeColors = {
  ground: string;
  surface: string;
  raised: string;
  line: string;
  lineStrong: string;
  ink: string;
  muted: string;
  faint: string;
  soft: string;
  accent: string;
  accentInk: string;
  highlight: string;
  page: string;
  body: string;
  title: string;
  background: string;
  surfaceMuted: string;
  text: string;
  border: string;
  accentSoft: string;
  danger: string;
  dangerSoft: string;
};

export const lightColors: ThemeColors = {
  ground: "#EDE8D8",
  surface: "#F6F2E6",
  raised: "#FFFFFF",
  line: "#D6CFBC",
  lineStrong: "#C9C2B0",
  ink: "#0B1410",
  muted: "#5E6F64",
  faint: "#8CA396",
  soft: "#3B382F",
  accent: "#C9F24A",
  accentInk: "#0B1410",
  highlight: "#DCEFA8",
  page: "#FFFFFF",
  body: "#1A2218",
  title: "#4E6114",
  background: "#EDE8D8",
  surfaceMuted: "#F6F2E6",
  text: "#0B1410",
  border: "#D6CFBC",
  accentSoft: "rgba(201, 242, 74, 0.30)",
  danger: "#A33B2B",
  dangerSoft: "rgba(163, 59, 43, 0.12)",
};

export const darkColors: ThemeColors = {
  ground: "#0B1410",
  surface: "#111E18",
  raised: "#16241D",
  line: "#22332A",
  lineStrong: "#2E4437",
  ink: "#EDE8D8",
  muted: "#8CA396",
  faint: "#5E6F64",
  soft: "#CFCBBD",
  accent: "#C9F24A",
  accentInk: "#0B1410",
  highlight: "#2A3A1A",
  page: "#111E18",
  body: "#D6D2C4",
  title: "#C9F24A",
  background: "#0B1410",
  surfaceMuted: "#111E18",
  text: "#EDE8D8",
  border: "#22332A",
  accentSoft: "rgba(201, 242, 74, 0.13)",
  danger: "#FF7A6B",
  dangerSoft: "rgba(255, 122, 107, 0.14)",
};

export type ThemeScheme = "light" | "dark";

let activeScheme: ThemeScheme = "dark";
let activeColors: ThemeColors = darkColors;

export function setActiveTheme(scheme: ThemeScheme) {
  activeScheme = scheme;
  activeColors = scheme === "light" ? lightColors : darkColors;
}

export function getActiveTheme() {
  return { scheme: activeScheme, colors: activeColors };
}

const DARK_TO_LIGHT = new Map<string, string>();
const LIGHT_TO_DARK = new Map<string, string>();

for (const key of Object.keys(darkColors) as (keyof ThemeColors)[]) {
  DARK_TO_LIGHT.set(darkColors[key], lightColors[key]);
  LIGHT_TO_DARK.set(lightColors[key], darkColors[key]);
}

export function resolveThemeColor(value: string) {
  if (activeScheme === "light") {
    return DARK_TO_LIGHT.get(value) ?? value;
  }

  return LIGHT_TO_DARK.get(value) ?? value;
}

// Reads return the palette of the active theme at render time. Static
// StyleSheet values are created once, so the color preprocessor in
// ThemeContext remaps those when the theme changes.
export const colors: ThemeColors = new Proxy({} as ThemeColors, {
  get: (_target, property) => {
    if (typeof property !== "string") {
      return undefined;
    }

    return activeColors[property as keyof ThemeColors];
  },
});

export const fonts = {
  displayLight: "Newsreader_400Regular",
  display: "Newsreader_400Regular",
  displayMedium: "Newsreader_500Medium",
  displayItalic: "Newsreader_400Regular_Italic",
  displayMediumItalic: "Newsreader_500Medium_Italic",
  ui: "Inter_400Regular",
  uiMedium: "Inter_500Medium",
  uiSemibold: "Inter_600SemiBold",
  mono: "Inter_400Regular",
  monoMedium: "Inter_500Medium",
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
    fontFamily: fonts.display,
    fontSize: 42,
    lineHeight: 48,
    letterSpacing: -1.26,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 35,
  },
  heading: {
    fontFamily: fonts.displayMedium,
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
    fontFamily: fonts.uiSemibold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 1.5,
    textTransform: "uppercase" as const,
  },
} as const;

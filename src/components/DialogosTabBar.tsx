import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  LibraryIcon,
  NotesIcon,
  PlayerIcon,
  ReaderIcon,
} from "@/components/icons";
import { fonts, darkColors, lightColors, type ThemeColors } from "@/theme";
import { useTheme, useThemedStyles } from "@/context/ThemeContext";

export type TabBarState = {
  index: number;
  routes: { key: string; name: string }[];
};

export type TabBarEmitter = {
  emit: (event: {
    type: string;
    target: string;
    canPreventDefault?: boolean;
  }) => { defaultPrevented: boolean };
};

export type DialogosTabBarProps = {
  state: TabBarState;
  emitter: TabBarEmitter;
  navigateToTab: (key: string) => void;
};

const TABS: Record<string, { label: string; Icon: typeof LibraryIcon }> = {
  index: { label: "Library", Icon: LibraryIcon },
  reader: { label: "Reader", Icon: ReaderIcon },
  player: { label: "Player", Icon: PlayerIcon },
  notes: { label: "Notes", Icon: NotesIcon },
};

export function DialogosTabBar({
  state,
  emitter,
  navigateToTab,
}: DialogosTabBarProps) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const tab = TABS[route.name] ?? TABS.index;
        const Icon = tab.Icon;

        return (
          <Pressable
            accessibilityRole="button"
            accessibilityState={focused ? { selected: true } : {}}
            key={route.key}
            onLongPress={() =>
              emitter.emit({
                type: "tabLongPress",
                target: route.key,
              })
            }
            onPress={() => {
              const event = emitter.emit({
                type: "tabPress",
                target: route.key,
                canPreventDefault: true,
              });

              if (!focused && !event.defaultPrevented) {
                navigateToTab(route.key);
              }
            }}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
          >
            {focused ? <View style={styles.activeRule} /> : null}
            <Icon color={focused ? colors.ink : colors.faint} size={16} />
            <Text
              style={[
                styles.label,
                { color: focused ? colors.ink : colors.faint },
              ]}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    bar: {
      flexDirection: "row",
      borderTopColor: colors.line,
      borderTopWidth: 1,
      backgroundColor: colors.ground,
    },
    item: {
      flex: 1,
      alignItems: "center",
      gap: 6,
      paddingTop: 11,
      paddingBottom: 4,
    },
    activeRule: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      height: 2,
      backgroundColor: colors.accent,
    },
    pressed: {
      opacity: 0.6,
    },
    label: {
      fontFamily: fonts.uiMedium,
      fontSize: 9,
    },
  });

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);

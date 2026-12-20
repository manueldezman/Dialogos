import { Tabs } from "expo-router";
import { StyleSheet, View } from "react-native";

import {
  DialogosTabBar,
  type DialogosTabBarProps,
} from "@/components/DialogosTabBar";
import { darkColors, lightColors, type ThemeColors } from "@/theme";
import { useTheme, useThemedStyles } from "@/context/ThemeContext";

export default function TabsLayout() {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors } = useTheme();
  return (
    <View style={styles.root}>
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: {
            backgroundColor: colors.background,
          },
        }}
        tabBar={(props) => (
          <DialogosTabBar {...(props as unknown as DialogosTabBarProps)} />
        )}
      >
        <Tabs.Screen name="index" options={{ title: "Library" }} />
        <Tabs.Screen name="reader" options={{ title: "Reader" }} />
        <Tabs.Screen name="player" options={{ title: "Player" }} />
        <Tabs.Screen name="notes" options={{ title: "Notes" }} />
      </Tabs>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
});

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);


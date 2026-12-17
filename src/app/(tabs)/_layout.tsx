import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router";
import { StyleSheet, View } from "react-native";

import { colors, fonts } from "@/theme";

type TabIconProps = {
  color: unknown;
  size: number;
  focused: boolean;
};

function tabIcon(
  outline: keyof typeof Ionicons.glyphMap,
  filled: keyof typeof Ionicons.glyphMap,
) {
  return function TabIcon({ color, size, focused }: TabIconProps) {
    return (
      <Ionicons
        color={typeof color === "string" ? color : colors.muted}
        name={focused ? filled : outline}
        size={size}
      />
    );
  };
}

export default function TabsLayout() {
  return (
    <View style={styles.root}>
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: {
            backgroundColor: colors.background,
          },
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.line,
            borderTopWidth: 1,
            height: 64,
            paddingTop: 6,
            paddingBottom: 8,
          },
          tabBarLabelStyle: {
            fontFamily: fonts.uiMedium,
            fontSize: 11,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Library",
            tabBarIcon: tabIcon("library-outline", "library"),
          }}
        />
        <Tabs.Screen
          name="reader"
          options={{
            title: "Reader",
            tabBarIcon: tabIcon("book-outline", "book"),
          }}
        />
        <Tabs.Screen
          name="player"
          options={{
            title: "Player",
            tabBarIcon: tabIcon("play-circle-outline", "play-circle"),
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            title: "Settings",
            tabBarIcon: tabIcon("settings-outline", "settings"),
          }}
        />
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
});

import { Tabs } from "expo-router";
import { StyleSheet, View } from "react-native";

import {
  LibraryIcon,
  PlayerIcon,
  ReaderIcon,
  SettingsIcon,
} from "@/components/icons";
import { colors, fonts } from "@/theme";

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
          tabBarInactiveTintColor: colors.faint,
          tabBarStyle: {
            backgroundColor: colors.ground,
            borderTopColor: colors.line,
            borderTopWidth: 1,
            paddingTop: 10,
            height: 76,
          },
          tabBarLabelStyle: {
            fontFamily: fonts.uiMedium,
            fontSize: 11,
            letterSpacing: 0.1,
          },
          tabBarItemStyle: {
            paddingBottom: 12,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Library",
            tabBarIcon: ({ color }) => (
              <LibraryIcon
                color={typeof color === "string" ? color : colors.faint}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="reader"
          options={{
            title: "Reader",
            tabBarIcon: ({ color }) => (
              <ReaderIcon
                color={typeof color === "string" ? color : colors.faint}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="player"
          options={{
            title: "Player",
            tabBarIcon: ({ color }) => (
              <PlayerIcon
                color={typeof color === "string" ? color : colors.faint}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            title: "Settings",
            tabBarIcon: ({ color }) => (
              <SettingsIcon
                color={typeof color === "string" ? color : colors.faint}
              />
            ),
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

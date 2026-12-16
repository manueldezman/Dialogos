import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { DocumentsProvider } from "@/context/DocumentsContext";
import { PreferencesProvider } from "@/context/PreferencesContext";
import { useWindowRecovery } from "@/hooks/useWindowRecovery";
import { colors } from "@/theme";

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

export default function RootLayout() {
  useWindowRecovery();

  return (
    <SafeAreaProvider>
      <PreferencesProvider>
        <DocumentsProvider>
          <StatusBar style="dark" />
          <View style={styles.root}>
            <View style={styles.navigation}>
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
                    borderTopColor: colors.border,
                  },
                  tabBarLabelStyle: {
                    fontSize: 12,
                    fontWeight: "600",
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
                  name="preparation"
                  options={{
                    title: "Preparation",
                    tabBarIcon: tabIcon("headset-outline", "headset"),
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
          </View>
        </DocumentsProvider>
      </PreferencesProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  navigation: {
    flex: 1,
    backgroundColor: colors.background,
  },
});

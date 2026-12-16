import { Tabs } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { DocumentsProvider } from "@/context/DocumentsContext";
import { PreferencesProvider } from "@/context/PreferencesContext";
import { colors } from "@/theme";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <PreferencesProvider>
        <DocumentsProvider>
          <StatusBar style="dark" />
          <Tabs
            screenOptions={{
              headerShown: false,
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
            <Tabs.Screen name="index" options={{ title: "Library" }} />
            <Tabs.Screen name="reader" options={{ title: "Reader" }} />
            <Tabs.Screen name="preparation" options={{ title: "Preparation" }} />
            <Tabs.Screen name="settings" options={{ title: "Settings" }} />
          </Tabs>
        </DocumentsProvider>
      </PreferencesProvider>
    </SafeAreaProvider>
  );
}

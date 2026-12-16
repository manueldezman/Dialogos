import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { DocumentsProvider } from "@/context/DocumentsContext";
import { PreferencesProvider } from "@/context/PreferencesContext";
import { useWindowRecovery } from "@/hooks/useWindowRecovery";
import { colors } from "@/theme";

export default function RootLayout() {
  useWindowRecovery();

  return (
    <SafeAreaProvider>
      <PreferencesProvider>
        <DocumentsProvider>
          <StatusBar style="dark" />
          <View style={styles.root}>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="preparation" />
            </Stack>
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
});

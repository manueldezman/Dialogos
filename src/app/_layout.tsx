import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { DocumentsProvider } from "@/context/DocumentsContext";
import { NotesProvider } from "@/notes/NotesContext";
import { PreferencesProvider } from "@/context/PreferencesContext";
import { useWindowRecovery } from "@/hooks/useWindowRecovery";
import { colors } from "@/theme";

export default function RootLayout() {
  useWindowRecovery();
  const [fontsLoaded] = useFonts({
    SourceSerif4_300Light: require("../../assets/fonts/SourceSerif4_300Light.ttf"),
    SourceSerif4_400Regular: require("../../assets/fonts/SourceSerif4_400Regular.ttf"),
    SourceSerif4_500Medium: require("../../assets/fonts/SourceSerif4_500Medium.ttf"),
    DMSans_400Regular: require("../../assets/fonts/DMSans_400Regular.ttf"),
    DMSans_500Medium: require("../../assets/fonts/DMSans_500Medium.ttf"),
    DMSans_600SemiBold: require("../../assets/fonts/DMSans_600SemiBold.ttf"),
    JetBrainsMono_400Regular: require("../../assets/fonts/JetBrainsMono_400Regular.ttf"),
    JetBrainsMono_500Medium: require("../../assets/fonts/JetBrainsMono_500Medium.ttf"),
  });

  if (!fontsLoaded) {
    return (
      <View style={styles.loading}>
        <StatusBar style="light" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <PreferencesProvider>
        <NotesProvider>
          <DocumentsProvider>
            <StatusBar style="light" />
            <View style={styles.root}>
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="preparation" />
                <Stack.Screen name="notes" />
                <Stack.Screen name="note/[id]" />
              </Stack>
            </View>
          </DocumentsProvider>
        </NotesProvider>
      </PreferencesProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loading: {
    flex: 1,
    backgroundColor: colors.background,
  },
});

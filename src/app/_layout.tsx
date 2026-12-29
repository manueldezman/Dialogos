import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { DocumentsProvider } from "@/context/DocumentsContext";
import { NotesProvider } from "@/notes/NotesContext";
import { PreferencesProvider } from "@/context/PreferencesContext";
import { ThemeProvider, useThemedStyles } from "@/context/ThemeContext";
import { useWindowRecovery } from "@/hooks/useWindowRecovery";
import { darkColors, lightColors, type ThemeColors } from "@/theme";

export default function RootLayout() {
  return (
    <ThemeProvider>
      <ThemedRoot />
    </ThemeProvider>
  );
}

function ThemedRoot() {
  const styles = useThemedStyles(lightStyles, darkStyles);
  useWindowRecovery();
  const [fontsLoaded] = useFonts({
    Inter_400Regular: require("../../assets/fonts/Inter_400Regular.ttf"),
    Inter_500Medium: require("../../assets/fonts/Inter_500Medium.ttf"),
    Inter_600SemiBold: require("../../assets/fonts/Inter_600SemiBold.ttf"),
    Newsreader_400Regular: require("../../assets/fonts/Newsreader_400Regular.ttf"),
    Newsreader_400Regular_Italic: require("../../assets/fonts/Newsreader_400Regular_Italic.ttf"),
    Newsreader_500Medium: require("../../assets/fonts/Newsreader_500Medium.ttf"),
    Newsreader_500Medium_Italic: require("../../assets/fonts/Newsreader_500Medium_Italic.ttf"),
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
                <Stack.Screen name="settings" />
                <Stack.Screen name="setup" />
                <Stack.Screen name="voice-sample" />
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

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
    },
    loading: {
      flex: 1,
      backgroundColor: colors.background,
    },
  });

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);

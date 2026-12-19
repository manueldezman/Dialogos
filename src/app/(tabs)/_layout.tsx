import { Tabs } from "expo-router";
import { StyleSheet, View } from "react-native";

import {
  DialogosTabBar,
  type DialogosTabBarProps,
} from "@/components/DialogosTabBar";
import { colors } from "@/theme";

export default function TabsLayout() {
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

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
});

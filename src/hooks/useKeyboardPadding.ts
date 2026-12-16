import { useEffect, useState } from "react";
import { AppState, Dimensions, Keyboard, Platform } from "react-native";

function shouldAvoidKeyboardWithPadding(keyboardHeight: number) {
  if (Platform.OS !== "android") {
    return true;
  }

  const screenHeight = Dimensions.get("screen").height;
  const windowHeight = Dimensions.get("window").height;

  // Some Android versions resize the window for the keyboard. In that case
  // the system already handled the keyboard, and extra padding shifts content
  // twice. Edge-to-edge versions keep the full window and need padding.
  return windowHeight >= screenHeight - keyboardHeight * 0.5;
}

export function useKeyboardPadding() {
  const [padding, setPadding] = useState(0);

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSubscription = Keyboard.addListener(showEvent, (event) => {
      const keyboardHeight = event.endCoordinates.height;
      setPadding(
        shouldAvoidKeyboardWithPadding(keyboardHeight) ? keyboardHeight : 0,
      );
    });
    const hideSubscription = Keyboard.addListener(hideEvent, () => {
      setPadding(0);
    });
    const appStateSubscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        setPadding(0);
      }
    });

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
      appStateSubscription.remove();
    };
  }, []);

  return padding;
}

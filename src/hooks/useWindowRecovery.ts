import { useEffect, useRef } from "react";
import {
  AppState,
  Dimensions,
  Keyboard,
  Platform,
  StatusBar,
} from "react-native";

const RECOVERY_DELAY_MS = 450;
const STATUS_BAR_FLASH_MS = 120;
const MIN_HEALTHY_HEIGHT_RATIO = 0.8;

function isWindowHeightHealthy() {
  const screenHeight = Dimensions.get("screen").height;

  if (screenHeight <= 0) {
    return true;
  }

  return (
    Dimensions.get("window").height >=
    screenHeight * MIN_HEALTHY_HEIGHT_RATIO
  );
}

export function useWindowRecovery() {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const healthyAtLaunchRef = useRef(isWindowHeightHealthy());
  const recoveringRef = useRef(false);

  useEffect(() => {
    if (Platform.OS !== "android") {
      return;
    }

    const clearTimer = () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const recoverWindow = () => {
      if (recoveringRef.current || !healthyAtLaunchRef.current) {
        return;
      }

      if (isWindowHeightHealthy()) {
        return;
      }

      recoveringRef.current = true;
      Keyboard.dismiss();

      // A status bar visibility change asks Android to send fresh window
      // insets. Some devices keep the old keyboard-sized window until then.
      StatusBar.setHidden(true, "fade");
      flashTimerRef.current = setTimeout(() => {
        StatusBar.setHidden(false, "fade");
        flashTimerRef.current = null;
        recoveringRef.current = false;
      }, STATUS_BAR_FLASH_MS);
    };

    const scheduleRecovery = () => {
      clearTimer();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        recoverWindow();
      }, RECOVERY_DELAY_MS);
    };

    const keyboardSubscription = Keyboard.addListener(
      "keyboardDidHide",
      scheduleRecovery,
    );
    const appStateSubscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        scheduleRecovery();
      }
    });

    return () => {
      clearTimer();

      if (flashTimerRef.current) {
        clearTimeout(flashTimerRef.current);
        flashTimerRef.current = null;
      }

      keyboardSubscription.remove();
      appStateSubscription.remove();
    };
  }, []);
}

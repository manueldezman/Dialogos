import { useEffect, useRef } from "react";
import {
  AppState,
  Dimensions,
  Keyboard,
  Platform,
  StatusBar,
} from "react-native";

const RECOVERY_DELAY_MS = 450;
const RETRY_DELAY_MS = 1200;
const STATUS_BAR_FLASH_MS = 120;
const MAX_RECOVERY_ATTEMPTS = 4;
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
  const attemptsRef = useRef(0);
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

    const scheduleRecovery = (delay: number) => {
      clearTimer();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        recoverWindow();
      }, delay);
    };

    const recoverWindow = () => {
      if (recoveringRef.current) {
        return;
      }

      if (isWindowHeightHealthy()) {
        attemptsRef.current = 0;
        return;
      }

      if (attemptsRef.current >= MAX_RECOVERY_ATTEMPTS) {
        return;
      }

      attemptsRef.current += 1;
      recoveringRef.current = true;
      Keyboard.dismiss();

      // A status bar visibility change asks Android to send fresh window
      // insets. Some devices keep an old keyboard-sized window until then.
      // This also runs at launch because the window can start at half height.
      StatusBar.setHidden(true, "fade");
      flashTimerRef.current = setTimeout(() => {
        StatusBar.setHidden(false, "fade");
        flashTimerRef.current = null;
        recoveringRef.current = false;

        if (isWindowHeightHealthy()) {
          attemptsRef.current = 0;
          return;
        }

        scheduleRecovery(RETRY_DELAY_MS);
      }, STATUS_BAR_FLASH_MS);
    };

    // Run at launch as well as after native UI changes.
    scheduleRecovery(RECOVERY_DELAY_MS);

    const keyboardSubscription = Keyboard.addListener("keyboardDidHide", () => {
      scheduleRecovery(RECOVERY_DELAY_MS);
    });
    const appStateSubscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        attemptsRef.current = 0;
        scheduleRecovery(RECOVERY_DELAY_MS);
      }
    });

    return () => {
      clearTimer();

      if (flashTimerRef.current) {
        clearTimeout(flashTimerRef.current);
        flashTimerRef.current = null;
        StatusBar.setHidden(false, "fade");
      }

      keyboardSubscription.remove();
      appStateSubscription.remove();
    };
  }, []);
}

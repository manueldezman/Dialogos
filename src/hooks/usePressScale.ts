import { useState } from "react";
import { Animated } from "react-native";

export function usePressScale(pressedScale = 0.97) {
  const [scale] = useState(() => new Animated.Value(1));

  function pressIn() {
    Animated.spring(scale, {
      toValue: pressedScale,
      useNativeDriver: true,
      stiffness: 246,
      damping: 31,
      mass: 1,
    }).start();
  }

  function pressOut() {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      stiffness: 246,
      damping: 31,
      mass: 1,
    }).start();
  }

  return { scale, pressIn, pressOut };
}

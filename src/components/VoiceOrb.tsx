import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  PanResponder,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from "react-native";
import Svg, { Path, Rect } from "react-native-svg";

import { darkColors, lightColors, type ThemeColors } from "@/theme";
import { useTheme, useThemedStyles } from "@/context/ThemeContext";

const STORAGE_KEY = "@dialogos/voice-button-position";
const TOUCH_SIZE = 64;
const ORB_SIZE = 54;
const MARGIN = 12;
const DECELERATION_RATE = 0.998;

function rubberband(overshoot: number) {
  const dimension = 200;
  const constant = 0.55;

  return (overshoot * dimension * constant) / (dimension + constant * overshoot);
}

function rubberbandCoordinate(value: number, min: number, max: number) {
  if (value < min) {
    return min - rubberband(min - value);
  }

  if (value > max) {
    return max + rubberband(value - max);
  }

  return value;
}

function projectVelocity(velocity: number) {
  return (
    ((velocity / 1000) * DECELERATION_RATE) / (1 - DECELERATION_RATE)
  );
}

type StoredPosition = {
  xRatio: number;
  yRatio: number;
};

type VoiceOrbProps = {
  active: boolean;
  onPress: () => void;
};

function MicGlyph({ color }: { color: string }) {
  return (
    <Svg width={21} height={21} viewBox="0 0 24 24" fill="none">
      <Rect x="8.8" y="3" width="6.4" height="11.2" rx="3.2" fill={color} />
      <Path
        d="M5.4 11.4a6.6 6.6 0 0 0 13.2 0"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
      />
      <Path
        d="M12 18v3"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
      />
      <Path
        d="M9.4 21h5.2"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function VoiceOrb({ active, onPress }: VoiceOrbProps) {
  const styles = useThemedStyles(lightStyles, darkStyles);
  const { colors } = useTheme();
  const boundsRef = useRef({ width: 0, height: 0 });
  const positionRef = useRef({ x: MARGIN, y: MARGIN });
  const startRef = useRef({ x: MARGIN, y: MARGIN });
  const movedRef = useRef(false);
  const restoredRef = useRef(false);
  const onPressRef = useRef(onPress);
  const [position] = useState(
    () => new Animated.ValueXY({ x: MARGIN, y: MARGIN }),
  );
  const [halo] = useState(() => new Animated.Value(0));
  const [ring] = useState(() => new Animated.Value(0));
  const [ringTwo] = useState(() => new Animated.Value(0));
  // The PanResponder handlers run on gestures, not during render.
  // eslint-disable-next-line react-hooks/refs
  const [panResponder] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        movedRef.current = false;
        // Interrupt from the live on-screen value, not the spring target.
        position.stopAnimation();
        startRef.current = { ...positionRef.current };
        position.setOffset(startRef.current);
        position.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: (_event, gesture) => {
        if (Math.abs(gesture.dx) > 6 || Math.abs(gesture.dy) > 6) {
          movedRef.current = true;
        }

        const { width, height } = boundsRef.current;
        const maxX = Math.max(MARGIN, width - TOUCH_SIZE - MARGIN);
        const maxY = Math.max(MARGIN, height - TOUCH_SIZE - MARGIN);
        const x = rubberbandCoordinate(
          startRef.current.x + gesture.dx,
          MARGIN,
          maxX,
        );
        const y = rubberbandCoordinate(
          startRef.current.y + gesture.dy,
          MARGIN,
          maxY,
        );

        position.setValue({
          x: x - startRef.current.x,
          y: y - startRef.current.y,
        });
      },
      onPanResponderRelease: (_event, gesture) => {
        position.flattenOffset();

        if (!movedRef.current) {
          position.setValue(positionRef.current);
          onPressRef.current();
          return;
        }

        const { width, height } = boundsRef.current;
        const maxX = Math.max(MARGIN, width - TOUCH_SIZE - MARGIN);
        const maxY = Math.max(MARGIN, height - TOUCH_SIZE - MARGIN);
        const velocityX = gesture.vx * 1000;
        const velocityY = gesture.vy * 1000;
        const nextY = Math.min(
          Math.max(MARGIN, startRef.current.y + gesture.dy),
          maxY,
        );
        const projectedX =
          startRef.current.x + gesture.dx + projectVelocity(velocityX);
        const nextX = projectedX + TOUCH_SIZE / 2 < width / 2 ? MARGIN : maxX;

        Animated.spring(position, {
          toValue: { x: nextX, y: nextY },
          velocity: { x: velocityX, y: velocityY },
          stiffness: 246,
          damping: 31,
          mass: 1,
          useNativeDriver: false,
        }).start(() => {
          positionRef.current = { x: nextX, y: nextY };
          const stored: StoredPosition = {
            xRatio: maxX > MARGIN ? (nextX - MARGIN) / (maxX - MARGIN) : 0,
            yRatio: maxY > MARGIN ? (nextY - MARGIN) / (maxY - MARGIN) : 0,
          };
          void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(stored)).catch(
            () => undefined,
          );
        });
      },
    }),
  );

  useEffect(() => {
    onPressRef.current = onPress;
  }, [onPress]);

  useEffect(() => {
    const listener = position.addListener((value) => {
      positionRef.current = value;
    });

    return () => position.removeListener(listener);
  }, [position]);

  useEffect(() => {
    if (active) {
      return;
    }

    halo.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(halo, {
          toValue: 1,
          duration: 2200,
          useNativeDriver: true,
        }),
        Animated.timing(halo, {
          toValue: 0,
          duration: 2200,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();

    return () => loop.stop();
  }, [active, halo]);

  useEffect(() => {
    if (!active) {
      ring.setValue(0);
      ringTwo.setValue(0);
      return;
    }

    function pulse(value: Animated.Value, delay: number) {
      return Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(value, {
            toValue: 1,
            duration: 2100,
            useNativeDriver: true,
          }),
          Animated.timing(value, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ]),
      );
    }

    const first = pulse(ring, 0);
    const second = pulse(ringTwo, 1050);
    first.start();
    second.start();

    return () => {
      first.stop();
      second.stop();
    };
  }, [active, ring, ringTwo]);

  function handleLayout(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    boundsRef.current = { width, height };

    if (restoredRef.current) {
      return;
    }

    restoredRef.current = true;
    const maxX = Math.max(MARGIN, width - TOUCH_SIZE - MARGIN);
    const maxY = Math.max(MARGIN, height - TOUCH_SIZE - MARGIN);

    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        let stored: StoredPosition | null = null;

        if (raw) {
          try {
            const parsed: unknown = JSON.parse(raw);

            if (parsed && typeof parsed === "object") {
              const value = parsed as Record<string, unknown>;
              stored = {
                xRatio: typeof value.xRatio === "number" ? value.xRatio : 1,
                yRatio: typeof value.yRatio === "number" ? value.yRatio : 0.6,
              };
            }
          } catch {
            stored = null;
          }
        }

        const x = Math.min(
          Math.max(MARGIN, MARGIN + (stored?.xRatio ?? 1) * (maxX - MARGIN)),
          maxX,
        );
        const y = Math.min(
          Math.max(MARGIN, MARGIN + (stored?.yRatio ?? 0.6) * (maxY - MARGIN)),
          maxY,
        );
        position.setValue({ x, y });
        positionRef.current = { x, y };
      })
      .catch(() => undefined);
  }

  const haloScale = halo.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.12],
  });
  const haloOpacity = halo.interpolate({
    inputRange: [0, 1],
    outputRange: [0.75, 0.2],
  });
  const ringScale = ring.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.7],
  });
  const ringOpacity = ring.interpolate({
    inputRange: [0, 1],
    outputRange: [0.55, 0],
  });
  const ringTwoScale = ringTwo.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.7],
  });
  const ringTwoOpacity = ringTwo.interpolate({
    inputRange: [0, 1],
    outputRange: [0.55, 0],
  });

  return (
    <View
      onLayout={handleLayout}
      pointerEvents="box-none"
      style={StyleSheet.absoluteFill}
    >
      <Animated.View
        {...panResponder.panHandlers}
        accessibilityLabel={
          active ? "End voice conversation" : "Start voice conversation"
        }
        accessibilityRole="button"
        style={[styles.touch, { transform: position.getTranslateTransform() }]}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            styles.halo,
            active
              ? styles.hiddenRing
              : { transform: [{ scale: haloScale }], opacity: haloOpacity },
          ]}
        />
        <Animated.View
          pointerEvents="none"
          style={[
            styles.ring,
            !active
              ? styles.hiddenRing
              : { transform: [{ scale: ringScale }], opacity: ringOpacity },
          ]}
        />
        <Animated.View
          pointerEvents="none"
          style={[
            styles.ring,
            !active
              ? styles.hiddenRing
              : {
                  transform: [{ scale: ringTwoScale }],
                  opacity: ringTwoOpacity,
                },
          ]}
        />
        <View
          pointerEvents="none"
          style={[styles.face, active ? styles.faceActive : null]}
        >
          {active ? (
            <View style={styles.stopSquare} />
          ) : (
            <MicGlyph color={colors.accentInk} />
          )}
        </View>
      </Animated.View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
  touch: {
    position: "absolute",
    width: TOUCH_SIZE,
    height: TOUCH_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  halo: {
    position: "absolute",
    left: 1,
    top: 1,
    width: 62,
    height: 62,
    borderRadius: 31,
    borderColor: "rgba(201, 242, 74, 0.30)",
    borderWidth: 1,
  },
  ring: {
    position: "absolute",
    left: 5,
    top: 5,
    width: ORB_SIZE,
    height: ORB_SIZE,
    borderRadius: ORB_SIZE / 2,
    borderColor: "rgba(201, 242, 74, 0.50)",
    borderWidth: 1,
  },
  hiddenRing: {
    opacity: 0,
  },
  face: {
    width: ORB_SIZE,
    height: ORB_SIZE,
    borderRadius: ORB_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
    shadowColor: colors.accent,
    shadowOpacity: 0.65,
    shadowRadius: 13,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  faceActive: {
    shadowOpacity: 0.7,
    shadowRadius: 15,
  },
  stopSquare: {
    width: 13,
    height: 13,
    borderRadius: 2.5,
    backgroundColor: colors.accentInk,
  },
});

const lightStyles = createStyles(lightColors);
const darkStyles = createStyles(darkColors);


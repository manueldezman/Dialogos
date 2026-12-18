import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  PanResponder,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from "react-native";

import { WaveformIcon } from "@/components/icons";
import { colors } from "@/theme";

const STORAGE_KEY = "@dialogos/voice-button-position";
const SIZE = 56;
const MARGIN = 12;

type StoredPosition = {
  xRatio: number;
  yRatio: number;
};

type VoiceButtonProps = {
  active: boolean;
  onPress: () => void;
};

export function VoiceButton({ active, onPress }: VoiceButtonProps) {
  const boundsRef = useRef({ width: 0, height: 0 });
  const positionRef = useRef({ x: MARGIN, y: MARGIN });
  const startRef = useRef({ x: MARGIN, y: MARGIN });
  const movedRef = useRef(false);
  const restoredRef = useRef(false);
  const onPressRef = useRef(onPress);

  useEffect(() => {
    onPressRef.current = onPress;
  }, [onPress]);

  const [position] = useState(
    () => new Animated.ValueXY({ x: MARGIN, y: MARGIN }),
  );
  // The PanResponder handlers run on gestures, not during render.
  // eslint-disable-next-line react-hooks/refs
  const [panResponder] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        movedRef.current = false;
        startRef.current = { ...positionRef.current };
        position.setOffset(startRef.current);
        position.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: (_event, gesture) => {
        if (Math.abs(gesture.dx) > 6 || Math.abs(gesture.dy) > 6) {
          movedRef.current = true;
        }

        position.setValue({ x: gesture.dx, y: gesture.dy });
      },
      onPanResponderRelease: (_event, gesture) => {
        position.flattenOffset();

        if (!movedRef.current) {
          position.setValue(positionRef.current);
          onPressRef.current();
          return;
        }

        const { width, height } = boundsRef.current;
        const maxX = Math.max(MARGIN, width - SIZE - MARGIN);
        const maxY = Math.max(MARGIN, height - SIZE - MARGIN);
        const nextY = Math.min(
          Math.max(MARGIN, startRef.current.y + gesture.dy),
          maxY,
        );
        const rawX = startRef.current.x + gesture.dx;
        const nextX = rawX + SIZE / 2 < width / 2 ? MARGIN : maxX;

        Animated.spring(position, {
          toValue: { x: nextX, y: nextY },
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

  function handleLayout(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    boundsRef.current = { width, height };

    if (restoredRef.current) {
      return;
    }

    restoredRef.current = true;
    const maxX = Math.max(MARGIN, width - SIZE - MARGIN);
    const maxY = Math.max(MARGIN, height - SIZE - MARGIN);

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
        style={[
          styles.button,
          active ? styles.buttonActive : null,
          { transform: position.getTranslateTransform() },
        ]}
      >
        {active ? (
          <View style={styles.stopSquare} />
        ) : (
          <WaveformIcon color={colors.accentInk} size={20} />
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    position: "absolute",
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
    shadowColor: "#000000",
    shadowOpacity: 0.45,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  buttonActive: {
    borderColor: colors.accent,
    borderWidth: 2,
    backgroundColor: colors.surface,
  },
  stopSquare: {
    width: 16,
    height: 16,
    borderRadius: 4,
    backgroundColor: colors.accent,
  },
});

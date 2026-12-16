import { useMemo } from "react";
import { StyleSheet, Text, View, type TextStyle } from "react-native";

import { parseMarkdownBlocks } from "@/documents/markdownBlocks";
import { colors, spacing } from "@/theme";

type MarkdownViewProps = {
  markdown: string;
};

const headingStyles: Record<number, TextStyle> = {
  1: {
    fontSize: 28,
    lineHeight: 35,
    fontWeight: "700",
  },
  2: {
    fontSize: 23,
    lineHeight: 30,
    fontWeight: "700",
  },
  3: {
    fontSize: 19,
    lineHeight: 27,
    fontWeight: "700",
  },
  4: {
    fontSize: 17,
    lineHeight: 25,
    fontWeight: "700",
  },
};

export function MarkdownView({ markdown }: MarkdownViewProps) {
  const blocks = useMemo(() => parseMarkdownBlocks(markdown), [markdown]);

  return (
    <View style={styles.container}>
      {blocks.map((block, blockIndex) => {
        if (block.type === "heading") {
          const level = Math.min(4, Math.max(1, block.level));

          return (
            <Text
              key={`heading-${blockIndex}`}
              style={[styles.heading, headingStyles[level]]}
            >
              {block.text}
            </Text>
          );
        }

        if (block.type === "list") {
          return (
            <View key={`list-${blockIndex}`} style={styles.list}>
              {block.items.map((item, itemIndex) => (
                <View key={`item-${blockIndex}-${itemIndex}`} style={styles.listRow}>
                  <Text style={styles.listMarker}>
                    {block.ordered ? `${itemIndex + 1}.` : "•"}
                  </Text>
                  <Text style={styles.listText}>{item}</Text>
                </View>
              ))}
            </View>
          );
        }

        return (
          <Text key={`paragraph-${blockIndex}`} style={styles.paragraph}>
            {block.text}
          </Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  heading: {
    color: colors.text,
    fontFamily: "serif",
  },
  paragraph: {
    fontSize: 17,
    lineHeight: 28,
    color: colors.text,
  },
  list: {
    gap: spacing.sm,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  listMarker: {
    width: 22,
    fontSize: 17,
    lineHeight: 27,
    fontWeight: "700",
    color: colors.accent,
  },
  listText: {
    flex: 1,
    fontSize: 17,
    lineHeight: 27,
    color: colors.text,
  },
});

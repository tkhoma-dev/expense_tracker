import { Image, StyleSheet, Text } from 'react-native';

import type { Category } from '../expenses';

type Props = {
  category: Category;
  /** Edge length of the icon in points. */
  size: number;
};

/**
 * A category's icon: its artwork when it has one, otherwise its emoji, sized so
 * both kinds line up wherever categories are listed.
 */
export function CategoryIcon({ category, size }: Props) {
  if (category.image) {
    return (
      <Image
        source={category.image}
        style={[styles.image, { width: size, height: size }]}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
        accessible={false}
      />
    );
  }

  // Emoji glyphs render a little larger than their font size.
  return <Text style={{ fontSize: Math.round(size * 0.75) }}>{category.emoji}</Text>;
}

const styles = StyleSheet.create({
  image: {
    borderRadius: 999,
  },
});

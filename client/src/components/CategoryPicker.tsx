import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CATEGORIES, type CategoryId } from '../expenses';
import { colors, radius, spacing } from '../theme';
import { CategoryIcon } from './CategoryIcon';

type Props = {
  value: CategoryId;
  onChange: (category: CategoryId) => void;
  disabled?: boolean;
};

/** Category chips shared by the add and edit expense forms. */
export function CategoryPicker({ value, onChange, disabled = false }: Props) {
  return (
    <View style={styles.chipRow}>
      {CATEGORIES.map((item) => {
        const active = item.id === value;

        return (
          <Pressable
            key={item.id}
            onPress={() => onChange(item.id)}
            disabled={disabled}
            style={({ pressed }) => [
              styles.chip,
              active && styles.chipActive,
              pressed && styles.chipPressed,
            ]}
            hitSlop={4}
            accessibilityRole="radio"
            accessibilityState={{ checked: active, disabled }}
            accessibilityLabel={item.label}
          >
            <CategoryIcon category={item} size={18} />
            <Text style={[styles.chipText, active && styles.chipTextActive]}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.input,
  },
  chipActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  chipPressed: {
    opacity: 0.75,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.inkMuted,
  },
  chipTextActive: {
    color: colors.primaryDark,
  },
});

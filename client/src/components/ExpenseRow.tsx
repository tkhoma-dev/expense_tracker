import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatCurrency, getCategory, type Expense } from '../expenses';
import { colors, radius, spacing } from '../theme';

type Props = {
  expense: Expense;
  onDelete: (id: string) => void;
};

export function ExpenseRow({ expense, onDelete }: Props) {
  const category = getCategory(expense.category);

  return (
    <View style={styles.row}>
      <View style={styles.icon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text style={styles.iconText}>{category.emoji}</Text>
      </View>

      <View style={styles.details}>
        <Text style={styles.title} numberOfLines={1}>
          {expense.title}
        </Text>
        <Text style={styles.category}>{category.label}</Text>
      </View>

      <Text style={styles.amount}>{formatCurrency(expense.amount)}</Text>

      <Pressable
        onPress={() => onDelete(expense.id)}
        style={({ pressed }) => [styles.delete, pressed && styles.deletePressed]}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Delete ${expense.title}`}
      >
        <Text style={styles.deleteIcon}>✕</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm + 2,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.md - 2,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  iconText: {
    fontSize: 20,
  },
  details: {
    flex: 1,
    marginRight: spacing.sm,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.ink,
  },
  category: {
    fontSize: 13,
    color: colors.inkMuted,
    marginTop: 2,
  },
  amount: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
    marginRight: spacing.sm,
  },
  delete: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deletePressed: {
    backgroundColor: '#FDECEA',
  },
  deleteIcon: {
    fontSize: 16,
    color: colors.inkMuted,
  },
});

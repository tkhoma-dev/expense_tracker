import { StyleSheet, Text, View } from 'react-native';

import {
  formatCurrency,
  formatDayLabel,
  type DayGroup,
  type ExpenseChanges,
} from '../expenses';
import { colors, radius, spacing } from '../theme';
import { ExpenseRow } from './ExpenseRow';

type Props = {
  group: DayGroup;
  onDelete: (id: string) => void;
  onUpdate: (id: string, changes: ExpenseChanges) => Promise<void>;
  deletingIds: ReadonlySet<string>;
};

/**
 * One calendar day's expenses inside a single bordered card, so everything that
 * happened on the same date reads as one block.
 */
export function ExpenseDayGroup({ group, onDelete, onUpdate, deletingIds }: Props) {
  const label = formatDayLabel(group.date);
  const subtotal = group.expenses.reduce((sum, expense) => sum + expense.amount, 0);
  const countLabel = `${group.expenses.length} ${
    group.expenses.length === 1 ? 'expense' : 'expenses'
  }`;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.dayLabel}>{label}</Text>
        <Text style={styles.daySubtotal} accessibilityLabel={`${countLabel}, ${formatCurrency(subtotal)}`}>
          {formatCurrency(subtotal)}
        </Text>
      </View>

      {group.expenses.map((expense, index) => (
        <View key={expense.id} style={index > 0 ? styles.divider : undefined}>
          <ExpenseRow
            expense={expense}
            onDelete={onDelete}
            onUpdate={onUpdate}
            busy={deletingIds.has(expense.id)}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  dayLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: 0.2,
  },
  daySubtotal: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});

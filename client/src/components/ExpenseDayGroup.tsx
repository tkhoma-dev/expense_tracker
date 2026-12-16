import { Pressable, StyleSheet, Text, View } from 'react-native';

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
  expanded: boolean;
  onToggle: (key: string) => void;
  onDelete: (id: string) => void;
  onUpdate: (id: string, changes: ExpenseChanges) => Promise<void>;
  deletingIds: ReadonlySet<string>;
};

/**
 * One calendar day's expenses inside a single bordered card, so everything that
 * happened on the same date reads as one block. Tapping the header collapses or
 * expands the day.
 */
export function ExpenseDayGroup({
  group,
  expanded,
  onToggle,
  onDelete,
  onUpdate,
  deletingIds,
}: Props) {
  const label = formatDayLabel(group.date);
  const subtotal = group.expenses.reduce((sum, expense) => sum + expense.amount, 0);
  const countLabel = `${group.expenses.length} ${
    group.expenses.length === 1 ? 'expense' : 'expenses'
  }`;

  return (
    <View style={styles.card}>
      <Pressable
        onPress={() => onToggle(group.key)}
        style={({ pressed }) => [
          styles.header,
          expanded && styles.headerExpanded,
          pressed && styles.headerPressed,
        ]}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${label}, ${countLabel}, ${formatCurrency(subtotal)}`}
        accessibilityHint={
          expanded
            ? 'Collapses the expenses for this day'
            : 'Expands the expenses for this day'
        }
      >
        <View style={styles.headerLeft}>
          <Text style={styles.chevron}>{expanded ? '▾' : '▸'}</Text>
          <Text style={styles.dayLabel}>{label}</Text>
          <View style={styles.countBadge}>
            <Text style={styles.countText}>{countLabel}</Text>
          </View>
        </View>
        <Text style={styles.daySubtotal}>{formatCurrency(subtotal)}</Text>
      </Pressable>

      {expanded
        ? group.expenses.map((expense, index) => (
            <View key={expense.id} style={index > 0 ? styles.divider : undefined}>
              <ExpenseRow
                expense={expense}
                onDelete={onDelete}
                onUpdate={onUpdate}
                busy={deletingIds.has(expense.id)}
              />
            </View>
          ))
        : null}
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
    minHeight: 44,
    paddingVertical: spacing.sm + 2,
  },
  headerExpanded: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerPressed: {
    opacity: 0.6,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 1,
  },
  chevron: {
    width: 12,
    fontSize: 11,
    color: colors.inkMuted,
  },
  dayLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: 0.2,
  },
  countBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  countText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    fontVariant: ['tabular-nums'],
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

import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { AddExpenseForm } from './src/components/AddExpenseForm';
import { ExpenseRow } from './src/components/ExpenseRow';
import {
  createExpenseId,
  formatCurrency,
  SEED_EXPENSES,
  type Expense,
  type NewExpense,
} from './src/expenses';
import { colors, radius, spacing } from './src/theme';

function EmptyState() {
  return (
    <View style={styles.emptyCard}>
      <Text style={styles.emptyEmoji}>🧾</Text>
      <Text style={styles.emptyTitle}>No expenses yet</Text>
      <Text style={styles.emptyBody}>
        Add your first expense above and it will show up here.
      </Text>
    </View>
  );
}

export default function App() {
  const [expenses, setExpenses] = useState<Expense[]>(SEED_EXPENSES);

  const total = useMemo(
    () => expenses.reduce((sum, expense) => sum + expense.amount, 0),
    [expenses],
  );

  const handleAdd = useCallback((expense: NewExpense) => {
    setExpenses((previous) => [
      { ...expense, id: createExpenseId() },
      ...previous,
    ]);
  }, []);

  const handleDelete = useCallback((id: string) => {
    setExpenses((previous) => previous.filter((expense) => expense.id !== id));
  }, []);

  const header = (
    <>
      <View style={styles.topBar}>
        <View>
          <Text style={styles.eyebrow}>HELLO WORLD</Text>
          <Text style={styles.appTitle}>Expense Tracker</Text>
        </View>
        <View
          style={styles.logoBadge}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Text style={styles.logoEmoji}>💸</Text>
        </View>
      </View>

      <View
        style={styles.totalCard}
        accessible
        accessibilityLabel={`Total spent ${formatCurrency(total)} across ${expenses.length} ${
          expenses.length === 1 ? 'expense' : 'expenses'
        }`}
      >
        <View style={styles.bubbleLarge} />
        <View style={styles.bubbleSmall} />
        <Text style={styles.totalLabel}>TOTAL SPENT</Text>
        <Text
          style={styles.totalAmount}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
        >
          {formatCurrency(total)}
        </Text>
        <View style={styles.totalMetaRow}>
          <Text style={styles.totalMeta}>
            {expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'}
          </Text>
          <Text style={styles.totalMeta}>This session</Text>
        </View>
      </View>

      <AddExpenseForm onAdd={handleAdd} />

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Recent expenses</Text>
        {expenses.length > 0 ? (
          <Text style={styles.sectionHint}>Tap ✕ to remove</Text>
        ) : null}
      </View>
    </>
  );

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SafeAreaView
        style={styles.safeArea}
        edges={['top', 'left', 'right', 'bottom']}
      >
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <FlatList
            data={expenses}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <ExpenseRow expense={item} onDelete={handleDelete} />
            )}
            ListHeaderComponent={header}
            ListEmptyComponent={<EmptyState />}
            ListFooterComponent={
              <Text style={styles.footer}>
                Demo data lives in memory and resets when the app reloads.
              </Text>
            }
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          />
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.6,
    color: colors.primary,
    marginBottom: 2,
  },
  appTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
    color: colors.ink,
  },
  logoBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoEmoji: {
    fontSize: 22,
  },
  totalCard: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    overflow: 'hidden',
  },
  bubbleLarge: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(255,255,255,0.08)',
    top: -70,
    right: -50,
  },
  bubbleSmall: {
    position: 'absolute',
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(255,255,255,0.07)',
    bottom: -40,
    right: 40,
  },
  totalLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: 'rgba(255,255,255,0.78)',
  },
  totalAmount: {
    fontSize: 44,
    fontWeight: '800',
    letterSpacing: -1,
    color: colors.white,
    marginTop: spacing.xs,
    fontVariant: ['tabular-nums'],
  },
  totalMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  totalMeta: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.82)',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.ink,
  },
  sectionHint: {
    fontSize: 12,
    color: colors.inkMuted,
  },
  emptyCard: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  emptyEmoji: {
    fontSize: 32,
    marginBottom: spacing.sm,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: spacing.xs,
  },
  emptyBody: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.inkMuted,
    textAlign: 'center',
  },
  footer: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.inkMuted,
    textAlign: 'center',
    marginTop: spacing.lg,
  },
});

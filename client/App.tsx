import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import {
  createExpense,
  deleteExpense,
  listExpenses,
  toErrorMessage,
  updateExpense,
} from './src/api';
import { AddExpenseForm } from './src/components/AddExpenseForm';
import { ExpenseDayGroup } from './src/components/ExpenseDayGroup';
import {
  formatCurrency,
  formatMonth,
  groupByDay,
  isSameMonth,
  parseTimestamp,
  type Expense,
  type ExpenseChanges,
  type NewExpense,
} from './src/expenses';
import { colors, radius, spacing } from './src/theme';

type LoadState = 'loading' | 'ready' | 'error';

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
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingIds, setDeletingIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  const load = useCallback(async (mode: 'initial' | 'refresh' = 'initial') => {
    if (mode === 'refresh') {
      setRefreshing(true);
    } else {
      setLoadState('loading');
    }

    try {
      const nextExpenses = await listExpenses();
      setExpenses(nextExpenses);
      setLoadState('ready');
      setError(null);
    } catch (caught) {
      setError(toErrorMessage(caught));
      setLoadState('error');
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const monthTotal = useMemo(() => {
    const now = new Date();
    const thisMonth = expenses.filter((expense) => {
      const happenedAt =
        parseTimestamp(expense.occurredAt) ?? parseTimestamp(expense.createdAt);
      return happenedAt ? isSameMonth(happenedAt, now) : false;
    });

    return {
      total: thisMonth.reduce((sum, expense) => sum + expense.amount, 0),
      count: thisMonth.length,
      label: formatMonth(now),
    };
  }, [expenses]);

  const days = useMemo(() => groupByDay(expenses), [expenses]);

  const handleAdd = useCallback(async (expense: NewExpense) => {
    const created = await createExpense(expense);
    setExpenses((previous) => [created, ...previous]);
    setLoadState('ready');
    setError(null);
  }, []);

  const handleUpdate = useCallback(
    async (id: string, changes: ExpenseChanges) => {
      const updated = await updateExpense(id, changes);
      setExpenses((previous) =>
        previous.map((expense) => (expense.id === id ? updated : expense)),
      );
      setLoadState('ready');
      setError(null);
    },
    [],
  );

  const handleDelete = useCallback(async (id: string) => {
    setDeletingIds((previous) => new Set(previous).add(id));
    setError(null);

    try {
      await deleteExpense(id);
      setExpenses((previous) => previous.filter((expense) => expense.id !== id));
    } catch (caught) {
      setError(toErrorMessage(caught));
    } finally {
      setDeletingIds((previous) => {
        const next = new Set(previous);
        next.delete(id);
        return next;
      });
    }
  }, []);

  const header = (
    <>
      <View style={styles.topBar}>
        <View>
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
        accessibilityLabel={`Spent ${formatCurrency(monthTotal.total)} in ${
          monthTotal.label
        } across ${monthTotal.count} ${monthTotal.count === 1 ? 'expense' : 'expenses'}`}
      >
        <View style={styles.bubbleLarge} />
        <View style={styles.bubbleSmall} />
        <Text style={styles.totalLabel}>SPENT THIS MONTH</Text>
        <Text
          style={styles.totalAmount}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
        >
          {formatCurrency(monthTotal.total)}
        </Text>
        <View style={styles.totalMetaRow}>
          <Text style={styles.totalMeta}>{monthTotal.label}</Text>
          <Text style={styles.totalMeta}>
            {monthTotal.count} {monthTotal.count === 1 ? 'expense' : 'expenses'}
          </Text>
        </View>
      </View>

      <AddExpenseForm onAdd={handleAdd} />

      {error && expenses.length > 0 ? (
        <View style={styles.banner} accessibilityLiveRegion="polite">
          <Text style={styles.bannerText}>{error}</Text>
          <Pressable
            onPress={() => setError(null)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Dismiss error"
          >
            <Text style={styles.bannerAction}>Dismiss</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Recent expenses</Text>
        {expenses.length > 0 ? (
          <Text style={styles.sectionHint}>Tap to edit · tap date to change</Text>
        ) : null}
      </View>
    </>
  );

  const emptyComponent =
    loadState === 'loading' ? (
      <View style={styles.emptyCard}>
        <ActivityIndicator color={colors.primary} />
        <Text style={styles.emptyTitle}>Loading expenses…</Text>
        <Text style={styles.emptyBody}>Fetching your saved expenses.</Text>
      </View>
    ) : loadState === 'error' ? (
      <View style={styles.emptyCard}>
        <Text style={styles.emptyEmoji}>📡</Text>
        <Text style={styles.emptyTitle}>Can’t load expenses</Text>
        <Text style={styles.emptyBody}>{error}</Text>
        <Pressable
          onPress={() => void load()}
          style={({ pressed }) => [
            styles.primaryButton,
            pressed && styles.primaryButtonPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Retry loading expenses"
        >
          <Text style={styles.primaryButtonText}>Try again</Text>
        </Pressable>
      </View>
    ) : (
      <EmptyState />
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
            data={days}
            keyExtractor={(item) => item.key}
            renderItem={({ item }) => (
              <ExpenseDayGroup
                group={item}
                onDelete={handleDelete}
                onUpdate={handleUpdate}
                deletingIds={deletingIds}
              />
            )}
            ListHeaderComponent={header}
            ListEmptyComponent={emptyComponent}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => void load('refresh')}
                tintColor={colors.primary}
                colors={[colors.primary]}
              />
            }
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
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: '#FDECEA',
    borderWidth: 1,
    borderColor: '#F5C6C0',
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  bannerText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    color: colors.danger,
  },
  bannerAction: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.danger,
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
    flexShrink: 1,
    textAlign: 'right',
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
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  emptyBody: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.inkMuted,
    textAlign: 'center',
  },
  primaryButton: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.xl,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonPressed: {
    backgroundColor: colors.primaryDark,
  },
  primaryButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.white,
  },
});

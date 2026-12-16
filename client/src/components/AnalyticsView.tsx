import { useMemo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import {
  addMonths,
  formatCurrency,
  formatMonth,
  formatMonthName,
  formatPercent,
  totalsByCategory,
  type CategoryId,
  type CategoryTotal,
  type Expense,
} from '../expenses';
import { colors, radius, spacing } from '../theme';
import { CategoryIcon } from './CategoryIcon';

/** A distinct color per category so the arcs and the legend stay readable. */
const CATEGORY_COLORS: Record<CategoryId, string> = {
  food: '#0B6B5B',
  transport: '#3A7BD5',
  shopping: '#B06AB3',
  bills: '#D98E04',
  pharmacy: '#C0392B',
  holiday: '#2AA198',
  charity: '#C2185B',
  household: '#6D4C41',
  other: '#7A8B85',
};

const DONUT_SIZE = 200;
const DONUT_STROKE = 30;
const DONUT_RADIUS = (DONUT_SIZE - DONUT_STROKE) / 2;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;
const DONUT_GAP = 3;

/** Turns category shares into stroked arc lengths for the donut. */
function buildArcs(rows: CategoryTotal[]) {
  const gap = rows.length > 1 ? DONUT_GAP : 0;
  let offset = 0;

  return rows.map((row) => {
    const arc = row.share * DONUT_CIRCUMFERENCE;
    const segment = { row, length: Math.max(arc - gap, 0.5), offset };
    offset += arc;
    return segment;
  });
}

type Props = {
  expenses: Expense[];
  month: Date;
  onChangeMonth: (next: Date) => void;
  loading: boolean;
};

type StepperProps = {
  caption: string;
  value: string;
  previousLabel: string;
  nextLabel: string;
  onPrevious: () => void;
  onNext: () => void;
};

function Stepper({
  caption,
  value,
  previousLabel,
  nextLabel,
  onPrevious,
  onNext,
}: StepperProps) {
  return (
    <View style={styles.stepperGroup}>
      <Text style={styles.stepperCaption}>{caption}</Text>
      <View style={styles.stepper}>
        <Pressable
          onPress={onPrevious}
          hitSlop={8}
          style={({ pressed }) => [styles.stepperButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={previousLabel}
        >
          <Text style={styles.stepperArrow}>‹</Text>
        </Pressable>

        <Text style={styles.stepperValue} numberOfLines={1}>
          {value}
        </Text>

        <Pressable
          onPress={onNext}
          hitSlop={8}
          style={({ pressed }) => [styles.stepperButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={nextLabel}
        >
          <Text style={styles.stepperArrow}>›</Text>
        </Pressable>
      </View>
    </View>
  );
}

/**
 * Spending for one selected month: a period stepper, the month's total, and a
 * category chart with each category's percentage and money total.
 */
export function AnalyticsView({ expenses, month, onChangeMonth, loading }: Props) {
  const summary = useMemo(() => totalsByCategory(expenses, month), [expenses, month]);
  const arcs = useMemo(() => buildArcs(summary.rows), [summary.rows]);
  const periodLabel = formatMonth(month);

  return (
    <>
      <View style={styles.periodCard}>
        <Text style={styles.periodHeading}>ANALYTICS PERIOD</Text>
        <View style={styles.periodRow}>
          <Stepper
            caption="MONTH"
            value={formatMonthName(month)}
            previousLabel="Previous month"
            nextLabel="Next month"
            onPrevious={() => onChangeMonth(addMonths(month, -1))}
            onNext={() => onChangeMonth(addMonths(month, 1))}
          />
          <Stepper
            caption="YEAR"
            value={String(month.getFullYear())}
            previousLabel="Previous year"
            nextLabel="Next year"
            onPrevious={() => onChangeMonth(addMonths(month, -12))}
            onNext={() => onChangeMonth(addMonths(month, 12))}
          />
        </View>
      </View>

      {loading ? (
        <View style={styles.emptyCard}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.emptyTitle}>Loading expenses…</Text>
        </View>
      ) : (
        <>
          <View
            style={styles.totalCard}
            accessible
            accessibilityLabel={`Spent ${formatCurrency(summary.total)} in ${periodLabel} across ${summary.count} ${
              summary.count === 1 ? 'expense' : 'expenses'
            }`}
          >
            <Text style={styles.totalLabel}>SPENT IN {periodLabel.toUpperCase()}</Text>
            <Text
              style={styles.totalAmount}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
            >
              {formatCurrency(summary.total)}
            </Text>
            <Text style={styles.totalMeta}>
              {summary.count} {summary.count === 1 ? 'expense' : 'expenses'}
            </Text>
          </View>

          {summary.rows.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyEmoji}>📊</Text>
              <Text style={styles.emptyTitle}>No expenses in {periodLabel}</Text>
              <Text style={styles.emptyBody}>
                Pick another month with the arrows above, or add an expense in
                the This Month tab.
              </Text>
            </View>
          ) : (
            <View style={styles.chartCard}>
              <Text style={styles.chartHeading}>BY CATEGORY</Text>

              <View
                style={styles.donutWrap}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                <Svg width={DONUT_SIZE} height={DONUT_SIZE}>
                  <G
                    transform={`rotate(-90 ${DONUT_SIZE / 2} ${DONUT_SIZE / 2})`}
                  >
                    {arcs.map(({ row, length, offset }) => (
                      <Circle
                        key={row.category.id}
                        cx={DONUT_SIZE / 2}
                        cy={DONUT_SIZE / 2}
                        r={DONUT_RADIUS}
                        fill="none"
                        stroke={CATEGORY_COLORS[row.category.id]}
                        strokeWidth={DONUT_STROKE}
                        strokeDasharray={`${length} ${
                          DONUT_CIRCUMFERENCE - length
                        }`}
                        strokeDashoffset={-offset}
                      />
                    ))}
                  </G>
                </Svg>

                <View style={styles.donutCenter} pointerEvents="none">
                  <Text style={styles.donutCaption}>TOTAL</Text>
                  <Text
                    style={styles.donutTotal}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.5}
                  >
                    {formatCurrency(summary.total)}
                  </Text>
                </View>
              </View>

              {arcs.map(({ row }, index) => (
                <View
                  key={row.category.id}
                  style={[
                    styles.categoryRow,
                    index > 0 && styles.categoryRowDivider,
                  ]}
                  accessible
                  accessibilityLabel={`${row.category.label}, ${formatCurrency(
                    row.amount,
                  )}, ${formatPercent(row.share)}, ${row.count} ${
                    row.count === 1 ? 'expense' : 'expenses'
                  }`}
                >
                  <View style={styles.categoryHeader}>
                    <View
                      style={[
                        styles.swatch,
                        { backgroundColor: CATEGORY_COLORS[row.category.id] },
                      ]}
                    />
                    <CategoryIcon category={row.category} size={18} />
                    <Text style={styles.categoryLabel} numberOfLines={1}>
                      {row.category.label}
                    </Text>
                    <View style={styles.categoryValues}>
                      <Text style={styles.categoryAmount}>
                        {formatCurrency(row.amount)}
                      </Text>
                      <Text style={styles.categoryPercent}>
                        {formatPercent(row.share)}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.categoryCount}>
                    {row.count} {row.count === 1 ? 'expense' : 'expenses'}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  periodCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  periodHeading: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
    color: colors.inkMuted,
    marginBottom: spacing.sm,
  },
  periodRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  stepperGroup: {
    flex: 1,
  },
  stepperCaption: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: colors.inkMuted,
    marginBottom: spacing.xs,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.input,
  },
  stepperButton: {
    width: 32,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  pressed: {
    opacity: 0.5,
  },
  stepperArrow: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.primaryDark,
    marginTop: -2,
  },
  stepperValue: {
    flex: 1,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
  },
  totalCard: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.xl,
    marginBottom: spacing.lg,
  },
  totalLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: 'rgba(255,255,255,0.78)',
  },
  totalAmount: {
    fontSize: 40,
    fontWeight: '800',
    letterSpacing: -1,
    color: colors.white,
    marginTop: spacing.xs,
    fontVariant: ['tabular-nums'],
  },
  totalMeta: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.82)',
    marginTop: spacing.sm,
  },
  chartCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  chartHeading: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
    color: colors.inkMuted,
    marginBottom: spacing.md,
  },
  donutWrap: {
    alignSelf: 'center',
    width: DONUT_SIZE,
    height: DONUT_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  donutCenter: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: DONUT_STROKE + spacing.sm,
  },
  donutCaption: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    color: colors.inkMuted,
    marginBottom: 2,
  },
  donutTotal: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  categoryRow: {
    paddingVertical: spacing.md,
  },
  categoryRowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  categoryLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
  },
  categoryValues: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  categoryAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  categoryPercent: {
    minWidth: 52,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '800',
    color: colors.primaryDark,
    fontVariant: ['tabular-nums'],
  },
  categoryCount: {
    fontSize: 12,
    color: colors.inkMuted,
    marginTop: spacing.xs,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  emptyEmoji: {
    fontSize: 28,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.ink,
    textAlign: 'center',
  },
  emptyBody: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.inkMuted,
    textAlign: 'center',
  },
});

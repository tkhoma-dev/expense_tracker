import { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { toErrorMessage } from '../api';
import {
  formatCurrency,
  formatDateTime,
  getCategory,
  parseAmountInput,
  parseTimestamp,
  sanitizeAmount,
  type CategoryId,
  type Expense,
  type ExpenseChanges,
} from '../expenses';
import { colors, radius, spacing } from '../theme';
import { CategoryPicker } from './CategoryPicker';
import { DateTimeField } from './DateTimeField';

// React Native's date picker has no web implementation.
const canPickDateTime = Platform.OS !== 'web';

type Props = {
  expense: Expense;
  onDelete: (id: string) => void;
  onUpdate: (id: string, changes: ExpenseChanges) => Promise<void>;
  busy?: boolean;
};

type EditorProps = {
  expense: Expense;
  onCancel: () => void;
  onSave: (changes: ExpenseChanges) => Promise<void>;
};

/** Inline editor for one expense: name, amount, and category. */
function ExpenseEditor({ expense, onCancel, onSave }: EditorProps) {
  const [title, setTitle] = useState(expense.title);
  const [amount, setAmount] = useState(expense.amount.toFixed(2));
  const [category, setCategory] = useState<CategoryId>(expense.category);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleAmountChange = (value: string) => {
    setAmount(sanitizeAmount(value));
    if (error) {
      setError(null);
    }
  };

  const handleSave = async () => {
    if (saving) {
      return;
    }

    const trimmedTitle = title.trim();
    const parsedAmount = parseAmountInput(amount);

    if (!trimmedTitle) {
      setError('Give this expense a name.');
      return;
    }

    if (parsedAmount === null) {
      setError('Enter an amount greater than zero.');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await onSave({ title: trimmedTitle, amount: parsedAmount, category });
    } catch (caught) {
      setError(toErrorMessage(caught));
      setSaving(false);
    }
  };

  return (
    <View style={styles.editorCard}>
      <Text style={styles.editorHeading}>Edit expense</Text>

      <Text style={styles.fieldLabel}>Name</Text>
      <TextInput
        style={styles.input}
        value={title}
        onChangeText={(value) => {
          setTitle(value);
          if (error) {
            setError(null);
          }
        }}
        editable={!saving}
        placeholder="e.g. Lunch with a friend"
        placeholderTextColor={colors.inkMuted}
        selectionColor={colors.primary}
        returnKeyType="next"
        maxLength={60}
        accessibilityLabel="Expense name"
      />

      <Text style={styles.fieldLabel}>Amount</Text>
      <View style={styles.amountField}>
        <Text style={styles.currencyPrefix}>$</Text>
        <TextInput
          style={styles.amountInput}
          value={amount}
          onChangeText={handleAmountChange}
          onSubmitEditing={() => void handleSave()}
          editable={!saving}
          placeholder="0.00"
          placeholderTextColor={colors.inkMuted}
          selectionColor={colors.primary}
          keyboardType="decimal-pad"
          inputMode="decimal"
          returnKeyType="done"
          accessibilityLabel="Expense amount in dollars"
        />
      </View>

      <Text style={styles.fieldLabel}>Category</Text>
      <CategoryPicker value={category} onChange={setCategory} disabled={saving} />

      {error ? (
        <Text style={styles.editorError} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}

      <View style={styles.editorActions}>
        <Pressable
          onPress={onCancel}
          disabled={saving}
          style={({ pressed }) => [styles.cancelButton, pressed && styles.buttonPressed]}
          accessibilityRole="button"
          accessibilityLabel="Cancel editing this expense"
          accessibilityState={{ disabled: saving }}
        >
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>

        <Pressable
          onPress={() => void handleSave()}
          disabled={saving}
          style={({ pressed }) => [
            styles.saveButton,
            pressed && styles.saveButtonPressed,
            saving && styles.buttonDisabled,
          ]}
          accessibilityRole="button"
          accessibilityLabel={saving ? 'Saving changes' : 'Save changes'}
          accessibilityState={{ disabled: saving, busy: saving }}
        >
          {saving ? (
            <ActivityIndicator size="small" color={colors.white} />
          ) : (
            <Text style={styles.saveText}>Save</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

export function ExpenseRow({
  expense,
  onDelete,
  onUpdate,
  busy = false,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [pickingDate, setPickingDate] = useState(false);
  const [savingDate, setSavingDate] = useState(false);
  const [dateError, setDateError] = useState<string | null>(null);

  const category = getCategory(expense.category);
  const created = formatDateTime(expense.createdAt);
  const happenedAt =
    parseTimestamp(expense.occurredAt) ?? parseTimestamp(expense.createdAt);
  const happened = formatDateTime(happenedAt);

  const busyEditing = busy || savingDate;

  const handleDateConfirm = async (next: Date) => {
    setPickingDate(false);

    if (next.getTime() === happenedAt?.getTime()) {
      return;
    }

    setSavingDate(true);
    setDateError(null);

    try {
      await onUpdate(expense.id, { occurredAt: next.toISOString() });
    } catch (caught) {
      setDateError(toErrorMessage(caught));
    } finally {
      setSavingDate(false);
    }
  };

  if (editing) {
    return (
      <ExpenseEditor
        expense={expense}
        onCancel={() => setEditing(false)}
        onSave={async (changes) => {
          await onUpdate(expense.id, changes);
          setEditing(false);
        }}
      />
    );
  }

  const metaLabel = [category.label, created ? `Created ${created}` : null]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <View style={[styles.card, busy && styles.rowBusy]}>
        <View style={styles.row}>
          <Pressable
            onPress={() => setEditing(true)}
            disabled={busyEditing}
            style={({ pressed }) => [
              styles.editArea,
              pressed && styles.editAreaPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${expense.title}, ${formatCurrency(expense.amount)}, ${category.label}${
              created ? `, created ${created}` : ''
            }`}
            accessibilityHint="Opens an editor for the name, amount, and category"
          >
            <View
              style={styles.icon}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <Text style={styles.iconText}>{category.emoji}</Text>
            </View>

            <View style={styles.details}>
              <Text style={styles.title} numberOfLines={1}>
                {expense.title}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {metaLabel}
              </Text>
            </View>

            <Text style={styles.amount}>{formatCurrency(expense.amount)}</Text>
          </Pressable>

          <Pressable
            onPress={() => onDelete(expense.id)}
            disabled={busy}
            style={({ pressed }) => [styles.delete, pressed && styles.deletePressed]}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${expense.title}`}
            accessibilityState={{ disabled: busy, busy }}
          >
            {busy ? (
              <ActivityIndicator size="small" color={colors.inkMuted} />
            ) : (
              <Text style={styles.deleteIcon}>✕</Text>
            )}
          </Pressable>
        </View>

        {happened ? (
          canPickDateTime ? (
            <Pressable
              onPress={() => {
                setDateError(null);
                setPickingDate(true);
              }}
              disabled={busyEditing}
              style={({ pressed }) => [
                styles.happenedRow,
                pressed && styles.happenedPressed,
              ]}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel={`Happened ${happened}. Change when this expense happened`}
              accessibilityHint="Opens a date and time picker"
              accessibilityState={{ disabled: busyEditing, busy: savingDate }}
            >
              <Text style={styles.happenedText} numberOfLines={1}>
                {savingDate ? 'Saving…' : `Happened ${happened}`}
              </Text>
              <Text style={styles.happenedAction}>Change</Text>
            </Pressable>
          ) : (
            // The native date picker has no web build, so show it read-only there.
            <View style={styles.happenedRow}>
              <Text style={styles.happenedText} numberOfLines={1}>
                {`Happened ${happened}`}
              </Text>
            </View>
          )
        ) : null}

        {dateError ? (
          <Text style={styles.dateError} accessibilityLiveRegion="polite">
            {dateError}
          </Text>
        ) : null}
      </View>

      {pickingDate && happenedAt ? (
        <DateTimeField
          value={happenedAt}
          onConfirm={(next) => void handleDateConfirm(next)}
          onCancel={() => setPickingDate(false)}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm + 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowBusy: {
    opacity: 0.6,
  },
  editArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.sm,
  },
  editAreaPressed: {
    opacity: 0.6,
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
  meta: {
    fontSize: 12,
    color: colors.inkMuted,
    marginTop: 2,
  },
  happenedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    minHeight: 32,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    borderRadius: radius.sm,
  },
  happenedPressed: {
    opacity: 0.6,
  },
  happenedText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.primaryDark,
  },
  happenedAction: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: colors.primary,
  },
  dateError: {
    fontSize: 12,
    color: colors.danger,
    marginTop: spacing.xs,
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
  editorCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm + 2,
  },
  editorHeading: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.primary,
    marginBottom: spacing.md,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.inkMuted,
    marginBottom: spacing.xs + 2,
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.input,
    paddingHorizontal: spacing.md,
    fontSize: 15,
    color: colors.ink,
    marginBottom: spacing.md,
  },
  amountField: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.input,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  currencyPrefix: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.inkMuted,
    marginRight: spacing.xs + 2,
  },
  amountInput: {
    flex: 1,
    fontSize: 15,
    color: colors.ink,
    paddingVertical: 0,
  },
  editorError: {
    fontSize: 13,
    color: colors.danger,
    marginBottom: spacing.sm,
  },
  editorActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  cancelButton: {
    flex: 1,
    height: 44,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPressed: {
    backgroundColor: colors.input,
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.inkMuted,
  },
  saveButton: {
    flex: 1,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonPressed: {
    backgroundColor: colors.primaryDark,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  saveText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.white,
  },
});

import { useRef, useState } from 'react';
import {
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  View,
} from 'react-native';

import {
  parseAmountInput,
  sanitizeAmount,
  type CategoryId,
  type NewExpense,
} from '../expenses';
import { colors, radius, spacing } from '../theme';
import { CategoryPicker } from './CategoryPicker';

type Props = {
  onAdd: (expense: NewExpense) => Promise<void>;
};

export function AddExpenseForm({ onAdd }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<CategoryId>('food');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [focusedField, setFocusedField] = useState<'title' | 'amount' | null>(null);
  const amountInput = useRef<TextInputInstance>(null);

  const handleCollapse = () => {
    Keyboard.dismiss();
    setFocusedField(null);
    setError(null);
    setExpanded(false);
  };

  const handleTitleChange = (value: string) => {
    setTitle(value);
    if (error) {
      setError(null);
    }
  };

  const handleAmountChange = (value: string) => {
    setAmount(sanitizeAmount(value));
    if (error) {
      setError(null);
    }
  };

  const handleSubmit = async () => {
    if (submitting) {
      return;
    }

    const trimmedTitle = title.trim();
    const parsedAmount = parseAmountInput(amount);

    if (!trimmedTitle) {
      setError('Give your expense a name.');
      return;
    }

    if (parsedAmount === null) {
      setError('Enter an amount greater than zero.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await onAdd({
        title: trimmedTitle,
        amount: parsedAmount,
        category,
      });

      setTitle('');
      setAmount('');
      Keyboard.dismiss();
    } catch (caught) {
      setError(
        caught instanceof Error && caught.message
          ? caught.message
          : 'Could not save the expense. Try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!expanded) {
    return (
      <Pressable
        onPress={() => setExpanded(true)}
        style={({ pressed }) => [
          styles.collapsedButton,
          pressed && styles.collapsedPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Add an expense"
        accessibilityHint="Opens the form for a new expense"
        accessibilityState={{ expanded: false }}
      >
        <Text style={styles.collapsedPlus}>＋</Text>
        <Text style={styles.collapsedText}>Add an expense</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.heading}>Add an expense</Text>
        <Pressable
          onPress={handleCollapse}
          disabled={submitting}
          hitSlop={8}
          style={({ pressed }) => [styles.closeButton, pressed && styles.closePressed]}
          accessibilityRole="button"
          accessibilityLabel="Close the add expense form"
          accessibilityState={{ disabled: submitting, expanded: true }}
        >
          <Text style={styles.closeText}>Close</Text>
        </Pressable>
      </View>

      <Text style={styles.label}>Name</Text>
      <TextInput
        style={[styles.input, styles.nameInput, focusedField === 'title' && styles.inputFocused]}
        value={title}
        onChangeText={handleTitleChange}
        onFocus={() => setFocusedField('title')}
        onBlur={() => setFocusedField(null)}
        onSubmitEditing={() => amountInput.current?.focus()}
        placeholder="e.g. Lunch with a friend"
        placeholderTextColor={colors.inkMuted}
        selectionColor={colors.primary}
        returnKeyType="next"
        maxLength={60}
        accessibilityLabel="Expense name"
      />

      <Text style={styles.label}>Amount</Text>
      <View style={[styles.amountField, focusedField === 'amount' && styles.inputFocused]}>
        <Text style={styles.currencyPrefix}>$</Text>
        <TextInput
          ref={amountInput}
          style={styles.amountInput}
          value={amount}
          onChangeText={handleAmountChange}
          onFocus={() => setFocusedField('amount')}
          onBlur={() => setFocusedField(null)}
          onSubmitEditing={() => void handleSubmit()}
          placeholder="0.00"
          placeholderTextColor={colors.inkMuted}
          selectionColor={colors.primary}
          keyboardType="decimal-pad"
          inputMode="decimal"
          returnKeyType="done"
          accessibilityLabel="Expense amount in dollars"
        />
      </View>

      <Text style={styles.label}>Category</Text>
      <CategoryPicker value={category} onChange={setCategory} disabled={submitting} />

      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}

      <Pressable
        onPress={() => void handleSubmit()}
        disabled={submitting}
        style={({ pressed }) => [
          styles.button,
          pressed && styles.buttonPressed,
          submitting && styles.buttonDisabled,
        ]}
        accessibilityRole="button"
        accessibilityLabel={submitting ? 'Saving expense' : 'Add expense'}
        accessibilityState={{ disabled: submitting, busy: submitting }}
      >
        <Text style={styles.buttonText}>
          {submitting ? 'Adding…' : 'Add expense'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  collapsedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  collapsedPressed: {
    opacity: 0.7,
  },
  collapsedPlus: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  collapsedText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  heading: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.ink,
  },
  closeButton: {
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
  },
  closePressed: {
    opacity: 0.6,
  },
  closeText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.inkMuted,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.inkMuted,
    marginBottom: spacing.xs + 2,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.input,
    paddingHorizontal: spacing.md,
    fontSize: 16,
    color: colors.ink,
    marginBottom: spacing.md,
  },
  nameInput: {
    width: '95%',
  },
  inputFocused: {
    borderColor: colors.primary,
  },
  amountField: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.input,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  currencyPrefix: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.inkMuted,
    marginRight: spacing.xs + 2,
  },
  amountInput: {
    flex: 1,
    fontSize: 16,
    color: colors.ink,
    paddingVertical: 0,
  },
  error: {
    fontSize: 13,
    color: colors.danger,
    marginBottom: spacing.sm,
  },
  button: {
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xs,
  },
  buttonPressed: {
    backgroundColor: colors.primaryDark,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.white,
  },
});

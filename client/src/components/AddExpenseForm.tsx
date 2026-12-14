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
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<CategoryId>('food');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [focusedField, setFocusedField] = useState<'title' | 'amount' | null>(null);
  const amountInput = useRef<TextInputInstance>(null);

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

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>Add an expense</Text>

      <Text style={styles.label}>Name</Text>
      <TextInput
        style={[styles.input, focusedField === 'title' && styles.inputFocused]}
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
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  heading: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.ink,
    marginBottom: spacing.md,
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

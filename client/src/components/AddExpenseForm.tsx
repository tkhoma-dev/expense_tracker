import { useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  NAME_MAX_LENGTH,
  parseAmountInput,
  sanitizeAmount,
  sanitizeName,
  type CategoryId,
  type NewExpense,
} from '../expenses';
import { colors, radius, spacing } from '../theme';
import { CategoryPicker } from './CategoryPicker';

type Props = {
  onAdd: (expense: NewExpense) => Promise<void>;
};

/**
 * The "Add an expense" trigger and the form it opens. The form floats in a
 * modal above the app, so the list behind it stays put and the window can be
 * dismissed by tapping the backdrop, the close button, or Android's back key.
 */
export function AddExpenseForm({ onAdd }: Props) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<CategoryId>('food');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [focusedField, setFocusedField] = useState<'title' | 'amount' | null>(null);
  const titleInput = useRef<TextInputInstance>(null);
  const amountInput = useRef<TextInputInstance>(null);
  const insets = useSafeAreaInsets();

  const openModal = () => {
    setError(null);
    setOpen(true);
  };

  const closeModal = () => {
    Keyboard.dismiss();
    setFocusedField(null);
    setError(null);
    setOpen(false);
  };

  const handleTitleChange = (value: string) => {
    setTitle(sanitizeName(value));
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
      setCategory('food');
      Keyboard.dismiss();
      setOpen(false);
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
    <>
      <Pressable
        onPress={openModal}
        style={({ pressed }) => [
          styles.collapsedButton,
          pressed && styles.collapsedPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Add an expense"
        accessibilityHint="Opens a window for a new expense"
      >
        <Text style={styles.collapsedPlus}>＋</Text>
        <Text style={styles.collapsedText}>Add an expense</Text>
      </Pressable>

<<<<<<< HEAD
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
=======
      <Modal
        visible={open}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeModal}
        onShow={() => titleInput.current?.focus()}
>>>>>>> d70a9a3 (Add dialog box)
      >
        <KeyboardAvoidingView
          style={[
            styles.backdrop,
            {
              paddingTop: insets.top + spacing.lg,
              paddingBottom: insets.bottom + spacing.lg,
            },
          ]}
          behavior="padding"
        >
          <Pressable
            style={styles.backdropDismiss}
            onPress={closeModal}
            disabled={submitting}
            accessibilityRole="button"
            accessibilityLabel="Close the add expense window"
            accessibilityState={{ disabled: submitting }}
          />

          <View style={styles.sheet} accessibilityViewIsModal>
            <View style={styles.headerRow}>
              <Text style={styles.heading} accessibilityRole="header">
                Add an expense
              </Text>
              <Pressable
                onPress={closeModal}
                disabled={submitting}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.closeButton,
                  pressed && styles.closePressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Close the add expense window"
                accessibilityState={{ disabled: submitting }}
              >
                <Text style={styles.closeText}>✕</Text>
              </Pressable>
            </View>

            <ScrollView
              style={styles.formScroll}
              contentContainerStyle={styles.formContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.label}>Name</Text>
              <TextInput
                ref={titleInput}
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
                submitBehavior="submit"
                multiline
                maxLength={NAME_MAX_LENGTH}
                accessibilityLabel="Expense name"
              />

              <Text style={styles.label}>Amount</Text>
              <View
                style={[styles.amountField, focusedField === 'amount' && styles.inputFocused]}
              >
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
              <CategoryPicker
                value={category}
                onChange={setCategory}
                disabled={submitting}
              />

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
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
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
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: 'rgba(16, 32, 28, 0.45)',
  },
  backdropDismiss: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sheet: {
    maxHeight: '100%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    shadowColor: colors.ink,
    shadowOpacity: 0.22,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  heading: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.ink,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.input,
  },
  closePressed: {
    opacity: 0.6,
  },
  closeText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.inkMuted,
    marginTop: -1,
  },
  formScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  formContent: {
    paddingBottom: spacing.xs,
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
    minHeight: 48,
    maxHeight: 112,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.input,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    fontSize: 16,
    lineHeight: 22,
    color: colors.ink,
    textAlignVertical: 'top',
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

import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker, {
  type DateTimePickerChangeEvent,
} from '@react-native-community/datetimepicker';

import { colors, radius, spacing } from '../theme';

type Props = {
  /** The moment the picker starts from. */
  value: Date;
  /** Called with the chosen moment once the user confirms. */
  onConfirm: (next: Date) => void;
  /** Called when the user backs out without choosing. */
  onCancel: () => void;
};

/**
 * Android shows one native dialog at a time, so it asks for the date and then
 * the time. Both dialogs are dismissed by the system, so there is no inline UI.
 */
function AndroidDateTimeField({ value, onConfirm, onCancel }: Props) {
  const [step, setStep] = useState<'date' | 'time'>('date');
  const [draft, setDraft] = useState(value);

  const handleValueChange = (_event: DateTimePickerChangeEvent, selected: Date) => {
    if (step === 'date') {
      // Keep the time from the draft and take the date from the dialog.
      const next = new Date(draft);
      next.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
      setDraft(next);
      setStep('time');
      return;
    }

    const next = new Date(draft);
    next.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
    onConfirm(next);
  };

  return (
    <DateTimePicker
      value={draft}
      mode={step}
      onValueChange={handleValueChange}
      onDismiss={onCancel}
    />
  );
}

/** iOS can show the date and time wheels together, inline, with explicit buttons. */
function IosDateTimeField({ value, onConfirm, onCancel }: Props) {
  const [draft, setDraft] = useState(value);

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>When did this happen?</Text>

      <DateTimePicker
        value={draft}
        mode="datetime"
        display="spinner"
        themeVariant="light"
        onValueChange={(_event: DateTimePickerChangeEvent, selected: Date) => {
          setDraft(selected);
        }}
      />

      <View style={styles.actions}>
        <Pressable
          onPress={onCancel}
          style={({ pressed }) => [styles.cancelButton, pressed && styles.buttonPressed]}
          accessibilityRole="button"
          accessibilityLabel="Cancel changing when this expense happened"
        >
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>

        <Pressable
          onPress={() => onConfirm(draft)}
          style={({ pressed }) => [styles.saveButton, pressed && styles.saveButtonPressed]}
          accessibilityRole="button"
          accessibilityLabel="Save when this expense happened"
        >
          <Text style={styles.saveText}>Save</Text>
        </Pressable>
      </View>
    </View>
  );
}

/**
 * Date and time editor for one expense. Renders the platform's native picker:
 * a sequence of dialogs on Android, an inline wheel with buttons on iOS.
 */
export function DateTimeField(props: Props) {
  return Platform.OS === 'ios' ? (
    <IosDateTimeField {...props} />
  ) : (
    <AndroidDateTimeField {...props} />
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm + 2,
  },
  heading: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.primary,
    marginBottom: spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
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
  saveText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.white,
  },
});

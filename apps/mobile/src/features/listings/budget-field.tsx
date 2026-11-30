import { Button, Copy, Field, space } from '@dorm/ui';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { DropdownOption } from '../dropdown';
import { ChoiceField } from '../select-field';
import { budgetLabel, parseBudget, type Budget } from './budget';

const presets: Budget[] = [{}, { max: 6000 }, { max: 8000 }];

export function BudgetField({ value, onChange }: { value: Budget; onChange: (value: Budget) => void }) {
  return (
    <ChoiceField label="Monthly budget" valueLabel={budgetLabel(value)} minMenuWidth={270}>
      {(close) => <BudgetChoices value={value} onApply={(budget) => { onChange(budget); close(); }} />}
    </ChoiceField>
  );
}

function BudgetChoices({ value, onApply }: { value: Budget; onApply: (budget: Budget) => void }) {
  const [custom, setCustom] = useState(false);
  return custom ? <BudgetRange value={value} onApply={onApply} onBack={() => setCustom(false)} /> : (
    <>
      {presets.map((preset) => {
        const label = budgetLabel(preset);
        return <DropdownOption key={label} label={label} selected={preset.min === value.min && preset.max === value.max}
          onPress={() => onApply(preset)} />;
      })}
      <DropdownOption label="Custom range" onPress={() => setCustom(true)} />
    </>
  );
}

function BudgetRange({ value, onApply, onBack }: {
  value: Budget; onApply: (budget: Budget) => void; onBack: () => void;
}) {
  const [min, setMin] = useState(value.min?.toString() ?? '');
  const [max, setMax] = useState(value.max?.toString() ?? '');
  const [error, setError] = useState('');
  function apply() {
    try {
      onApply(parseBudget(min, max));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Enter a valid budget range.');
    }
  }
  return (
    <View style={styles.custom}>
      <Copy>Leave either field blank for an open-ended range.</Copy>
      <View style={styles.row}>
        <View style={styles.field}><Field label="Minimum (₱)" keyboardType="number-pad" value={min}
          onChangeText={(text) => { setMin(text); setError(''); }} /></View>
        <View style={styles.field}><Field label="Maximum (₱)" keyboardType="number-pad" value={max} error={error}
          onChangeText={(text) => { setMax(text); setError(''); }} /></View>
      </View>
      <View style={styles.actions}>
        <Button stretch label="Back" tone="secondary" onPress={onBack} />
        <Button stretch label="Apply range" onPress={apply} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  custom: { padding: space.xs, gap: space.xs },
  row: { flexDirection: 'row', gap: space.xs },
  field: { flex: 1, minWidth: 0 },
  actions: { flexDirection: 'row', gap: space.xs },
});

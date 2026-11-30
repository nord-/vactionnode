import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import { VueDatePicker } from '@vuepic/vue-datepicker';
import MonthField from '../src/components/MonthField.vue';

function mountField(props = {}) {
  return mount(MonthField, { props: { modelValue: '2026-11', locale: 'sv-SE', ...props } });
}

describe('MonthField', () => {
  it('visar månaden på en knapp', () => {
    const w = mountField();

    expect(w.find('button').text()).toBe('november 2026');
  });

  it('visar hela intervallet när until är satt', () => {
    const w = mountField({ until: '2027-01' });

    expect(w.find('button').text()).toBe('nov. 2026–jan. 2027');
  });

  it('ger väljaren månaden med nollbaserat månadsindex', () => {
    const picker = mountField().findComponent(VueDatePicker);

    expect(picker.props('monthPicker')).toBe(true);
    expect(picker.props('modelValue')).toEqual({ month: 10, year: 2026 });
  });

  it('emittar YYYY-MM när en månad väljs', async () => {
    const w = mountField();

    w.findComponent(VueDatePicker).vm.$emit('update:model-value', { month: 0, year: 2027 });

    expect(w.emitted('update:modelValue').at(-1)[0]).toBe('2027-01');
  });
});

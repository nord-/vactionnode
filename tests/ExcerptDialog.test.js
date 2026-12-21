import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import ExcerptDialog from '../src/components/ExcerptDialog.vue';
import DateRangeField from '../src/components/DateRangeField.vue';

const groups = [{ id: '3', name: 'Utveckling' }];
const prefill = { from: '2026-12-01', to: '2026-12-31', groupId: '3' };

function mountDialog(extra = {}) {
  return mount(ExcerptDialog, { props: { modelValue: true, groups, prefill, ...extra } });
}

describe('ExcerptDialog', () => {
  it('förifylls när den öppnas', async () => {
    const w = mountDialog();
    expect(w.findComponent(DateRangeField).props('modelValue')).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
    });
    expect(w.find('[data-testid="excerpt-group"]').element.value).toBe('3');
  });

  it('Öppna utdrag är avstängd utan hel period', async () => {
    const w = mountDialog();
    await w.findComponent(DateRangeField).vm.$emit('update:modelValue', null);
    expect(w.find('[data-testid="excerpt-open"]').attributes('disabled')).toBeDefined();
  });

  it('skickar vald period och grupp och stänger', async () => {
    const w = mountDialog();
    await w.find('[data-testid="excerpt-group"]').setValue('all');
    await w.find('[data-testid="excerpt-open"]').trigger('click');
    expect(w.emitted('open')[0][0]).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
      groupId: 'all',
    });
    expect(w.emitted('update:modelValue')[0][0]).toBe(false);
  });

  it('fylls i på nytt när den öppnas igen', async () => {
    const w = mountDialog({ modelValue: false });
    await w.find('[data-testid="excerpt-group"]').setValue('all');
    await w.setProps({ modelValue: true });
    expect(w.find('[data-testid="excerpt-group"]').element.value).toBe('3');
  });
});

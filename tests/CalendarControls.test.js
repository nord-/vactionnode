import { describe, it, expect, vi, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import CalendarControls from '../src/components/CalendarControls.vue';
import MonthField from '../src/components/MonthField.vue';

const groups = [{ id: 'g1', name: 'Team A' }];

function mountControls(extra = {}) {
  return mount(CalendarControls, {
    props: { fromMonth: '2025-06', toMonth: '2025-08', groups, groupFilterId: 'all', ...extra },
  });
}

describe('CalendarControls', () => {
  afterEach(() => vi.useRealTimers());

  it('behåller spannet när månaden byts', async () => {
    const w = mountControls();
    w.findComponent(MonthField).vm.$emit('update:modelValue', '2025-11');
    expect(w.emitted('update:range').at(-1)[0]).toEqual({ from: '2025-11', to: '2026-01' });
  });

  it('visar hela intervallet på månadsknappen', () => {
    const w = mountControls();
    expect(w.findComponent(MonthField).props('until')).toBe('2025-08');
  });

  it('markerar valt spann', () => {
    const w = mountControls({ toMonth: '2025-07' });
    expect(w.find('[data-testid="span-2"]').classes()).toContain('btn-active');
    expect(w.find('[data-testid="span-3"]').classes()).not.toContain('btn-active');
  });

  it('behåller från-månaden när spannet byts', async () => {
    const w = mountControls();
    await w.find('[data-testid="span-1"]').trigger('click');
    expect(w.emitted('update:range').at(-1)[0]).toEqual({ from: '2025-06', to: '2025-06' });
  });

  it('emittar gruppfilter', async () => {
    const w = mountControls();
    await w.find('[data-testid="group-filter"]').setValue('g1');
    expect(w.emitted('update:groupFilter').at(-1)[0]).toBe('g1');
  });

  it('stegar hela intervallet en månad framåt och bakåt', async () => {
    const w = mountControls();
    await w.find('[data-testid="next-month"]').trigger('click');
    expect(w.emitted('update:range').at(-1)[0]).toEqual({ from: '2025-07', to: '2025-09' });
    await w.find('[data-testid="prev-month"]').trigger('click');
    expect(w.emitted('update:range').at(-1)[0]).toEqual({ from: '2025-05', to: '2025-07' });
  });

  it('Idag hoppar till innevarande månad och behåller spannet', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 27));
    const w = mountControls({ fromMonth: '2025-06', toMonth: '2025-06' });
    await w.find('[data-testid="today"]').trigger('click');
    expect(w.emitted('update:range').at(-1)[0]).toEqual({ from: '2026-11', to: '2026-11' });
  });

  it('emittar add-vacation', async () => {
    const w = mountControls();
    await w.find('[data-testid="add-vacation"]').trigger('click');
    expect(w.emitted('add-vacation')).toBeTruthy();
  });

  it('knappen Utdrag… skickar open-excerpt', async () => {
    const w = mountControls();
    await w.find('[data-testid="open-excerpt"]').trigger('click');
    expect(w.emitted('open-excerpt')).toHaveLength(1);
  });
});

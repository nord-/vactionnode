import { describe, it, expect, afterEach } from 'vitest';
import { mount, flushPromises, enableAutoUnmount } from '@vue/test-utils';
import { VueDatePicker } from '@vuepic/vue-datepicker';
import DateRangeField from '../src/components/DateRangeField.vue';

enableAutoUnmount(afterEach);

function mountField(props = {}) {
  return mount(DateRangeField, {
    props: { modelValue: null, locale: 'sv-SE', ...props },
    attrs: { 'data-testid': 'range' },
    attachTo: document.body,
  });
}

function input(w) {
  return w.find('[data-testid="range"] input');
}

// Skriver text och bekräftar med Enter eller lämnar fältet med Escape.
async function type(w, text, key = 'Enter') {
  const el = input(w);
  await el.trigger('focus');
  await el.setValue(text);
  await el.trigger('keydown', { key });
  await el.trigger('blur');
  await flushPromises();
}

describe('DateRangeField', () => {
  it('skickar range med maxRange 91, två kalendrar och måndag först', () => {
    const picker = mountField().findComponent(VueDatePicker);

    expect(picker.props('range')).toMatchObject({ maxRange: 91 });
    expect(picker.props('multiCalendars')).toBe(2);
    expect(picker.props('weekStart')).toBe(1);
  });

  it('väntar på slutdatumet innan intervallet tillämpas', () => {
    const picker = mountField().findComponent(VueDatePicker);

    expect(picker.props('range')).toMatchObject({ partialRange: false });
  });

  it('visar valt intervall i fältet och antal dagar under', async () => {
    const w = mountField({ modelValue: { from: '2026-12-20', to: '2027-01-06' } });
    await flushPromises();

    expect(input(w).element.value).toBe('2026-12-20 – 2027-01-06');
    expect(w.text()).toContain('18 dagar');
  });

  it('skriver en enda dag som "1 dag"', async () => {
    const w = mountField({ modelValue: { from: '2026-12-20', to: '2026-12-20' } });
    await flushPromises();

    expect(w.text()).toContain('1 dag');
    expect(w.text()).not.toContain('1 dagar');
  });

  it('visar intervallet i språkets datumformat', async () => {
    const us = mountField({
      modelValue: { from: '2026-12-20', to: '2027-01-06' },
      locale: 'en-US',
    });
    await flushPromises();

    expect(input(us).element.value).toBe('12/20/2026 – 1/6/2027');
  });

  it('behåller texten när fältet får fokus med ett valt intervall', async () => {
    const w = mountField({ modelValue: { from: '2026-12-20', to: '2027-01-06' } });
    await flushPromises();

    await input(w).trigger('focus');
    await flushPromises();

    expect(input(w).element.value).toBe('2026-12-20 – 2027-01-06');
  });

  it('skriven period i användarens format ger ISO-paret', async () => {
    const w = mountField();

    await type(w, '2026-12-20 – 2027-01-06');

    expect(w.emitted('update:modelValue').at(-1)[0]).toEqual({ from: '2026-12-20', to: '2027-01-06' });
  });

  it('godtar ett vanligt bindestreck mellan datumen', async () => {
    const w = mountField();

    await type(w, '2026-12-20 - 2027-01-06');

    expect(w.emitted('update:modelValue').at(-1)[0]).toEqual({ from: '2026-12-20', to: '2027-01-06' });
  });

  it('godtar exakt 92 dagar', async () => {
    const w = mountField();

    await type(w, '2026-01-01 – 2026-04-02');

    expect(w.emitted('update:modelValue').at(-1)[0]).toEqual({ from: '2026-01-01', to: '2026-04-02' });
  });

  it('skriven period över 92 dagar ger null och ett fel', async () => {
    const w = mountField();

    await type(w, '2026-01-01 – 2026-04-03', 'Escape');

    expect(w.emitted('update:modelValue').at(-1)[0]).toBeNull();
    expect(w.text()).toContain('Perioden får vara högst 92 dagar.');
  });

  it('visar fel och ger null när bara ett datum skrivits och fältet lämnas', async () => {
    const w = mountField();

    await type(w, '2026-12-20', 'Escape');

    expect(w.emitted('update:modelValue').at(-1)[0]).toBeNull();
    expect(w.text()).toContain('Ogiltig period.');
  });

  it('visar inget fel medan man skriver', async () => {
    const w = mountField();
    const el = input(w);

    await el.trigger('focus');
    await el.setValue('2026-12-20 – 2027-0');
    await flushPromises();

    expect(w.text()).not.toContain('Ogiltig period.');
  });

  it('visar ett nytt värde som kommer utifrån', async () => {
    const w = mountField({ modelValue: { from: '2026-12-20', to: '2027-01-06' } });

    await w.setProps({ modelValue: { from: '2027-02-01', to: '2027-02-07' } });
    await flushPromises();

    expect(input(w).element.value).toBe('2027-02-01 – 2027-02-07');
    expect(w.text()).toContain('7 dagar');
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import ExcerptView from '../src/components/ExcerptView.vue';
import CalendarGrid from '../src/components/CalendarGrid.vue';

const excerpt = { from: '2026-12-20', to: '2027-01-06', groupId: '3' };
const groups = [{ id: 3, name: 'Utveckling' }];

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(window, 'print').mockImplementation(() => {});
  document.title = '';
});

describe('ExcerptView', () => {
  it('visar ingen rubrik men sätter document.title', () => {
    const w = mount(ExcerptView, { props: { excerpt, groups, persons: [], vacations: [], locale: 'sv-SE' } });
    expect(document.title).toBe('Semester 2026-12-20 – 2027-01-06 · Utveckling');
    expect(w.find('h1').exists()).toBe(false);
  });
  it('skickar gruppens faktiska id till rutnätet', () => {
    const w = mount(ExcerptView, { props: { excerpt, groups, persons: [], vacations: [], locale: 'sv-SE' } });
    expect(w.findComponent(CalendarGrid).props('groupFilterId')).toBe(3);
  });
  it('okänd grupp blir Alla grupper', () => {
    const w = mount(ExcerptView, { props: { excerpt: { ...excerpt, groupId: '99' }, groups, persons: [], vacations: [], locale: 'sv-SE' } });
    expect(document.title).toContain('Alla grupper');
    expect(w.findComponent(CalendarGrid).props('groupFilterId')).toBe('all');
  });
  it('skickar exakt intervall till rutnätet', () => {
    const w = mount(ExcerptView, { props: { excerpt, groups, persons: [], vacations: [], locale: 'sv-SE' } });
    const grid = w.findComponent(CalendarGrid);
    expect(grid.props('fromDate')).toBe(excerpt.from);
    expect(grid.props('toDate')).toBe(excerpt.to);
  });
  it('ber rutnätet förkorta månadsrubrikerna', () => {
    const w = mount(ExcerptView, { props: { excerpt, groups, persons: [], vacations: [], locale: 'sv-SE' } });
    expect(w.findComponent(CalendarGrid).props('shortMonths')).toBe(true);
  });
  it('öppnar aldrig utskriftsdialogen själv', async () => {
    mount(ExcerptView, { props: { excerpt, groups, persons: [], vacations: [] } });
    await flushPromises();
    expect(window.print).not.toHaveBeenCalled();
  });
  it('ogiltig period: bara meddelandet', async () => {
    const w = mount(ExcerptView, { props: { excerpt: null, groups, persons: [], vacations: [] } });
    await flushPromises();
    expect(w.text()).toBe('Ogiltig period för utdrag.');
    expect(window.print).not.toHaveBeenCalled();
  });
  it('fel vid hämtning: felet visas, ingen tabell', async () => {
    const w = mount(ExcerptView, { props: { excerpt, groups, persons: [], vacations: [], error: 'Nätverksfel' } });
    await flushPromises();
    expect(w.text()).toContain('Nätverksfel');
    expect(w.find('table').exists()).toBe(false);
    expect(window.print).not.toHaveBeenCalled();
  });
});

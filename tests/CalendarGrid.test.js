import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import CalendarGrid from '../src/components/CalendarGrid.vue';

const groups = [{ id: 'g1', name: 'Team A' }];
const persons = [{ id: 'p1', name: 'Anna', groupId: 'g1' }];
const vacations = [{ id: 'v1', personId: 'p1', start: '2025-06-16', end: '2025-06-18' }];

function mountGrid(extra = {}) {
  return mount(CalendarGrid, {
    props: { groups, persons, vacations, fromMonth: '2025-06', toMonth: '2025-06', ...extra },
  });
}

describe('CalendarGrid', () => {
  it('visar gruppnamn och personnamn', () => {
    const w = mountGrid();
    expect(w.text()).toContain('Team A');
    expect(w.text()).toContain('Anna');
  });
  it('renderar en kolumn per dag i månaden, utfylld till hela veckor', () => {
    const w = mountGrid();
    // Juni 2025: 1:a är en söndag, 30:e en måndag -> 26 maj till 6 juli.
    expect(w.findAll('[data-testid="day-header"]').length).toBe(6 + 30 + 6);
  });
  it('tonar ned utfyllnadsdagar och lämnar deras månadsrubrik tom', () => {
    const w = mountGrid();
    const headers = w.findAll('[data-testid="day-header"]');
    expect(headers[0].classes()).toContain('opacity-60');
    expect(headers[6].classes()).not.toContain('opacity-60');
    const monthHeaders = w.findAll('thead tr')[0].findAll('th').slice(1).map((th) => th.text());
    expect(monthHeaders).toEqual(['', 'JUNI 2025', '']);
  });
  it('markerar semesterceller', () => {
    const w = mountGrid();
    expect(w.findAll('[data-vacation="true"]').length).toBe(3);
  });
  it('emittar edit-vacation vid klick på semestercell', async () => {
    const w = mountGrid();
    await w.find('[data-vacation="true"]').trigger('click');
    expect(w.emitted('edit-vacation')[0][0].vacation.id).toBe('v1');
  });
  it('emittar add-vacation med person och dag vid klick på en tom cell', async () => {
    const w = mountGrid({ canAddFor: (id) => id === 'p1' });
    const empty = w.findAll('[data-vacation="false"]')[0];
    expect(empty.classes()).toContain('cursor-pointer');
    await empty.trigger('click');
    expect(w.emitted('add-vacation')[0][0]).toEqual({ personId: 'p1', date: '2025-05-26' });
  });
  it('emittar inget vid klick på en tom cell som inte får läggas till', async () => {
    const w = mountGrid({ canAddFor: () => false });
    const empty = w.findAll('[data-vacation="false"]')[0];
    expect(empty.classes()).not.toContain('cursor-pointer');
    await empty.trigger('click');
    expect(w.emitted('add-vacation')).toBeUndefined();
  });
  it('håller ihop vecka 53 över årsskiftet när utfyllnaden börjar året innan', () => {
    const w = mountGrid({ fromMonth: '2027-01', toMonth: '2027-01', vacations: [] });
    const [monthRow, weekRow] = w.findAll('thead tr');
    const firstWeek = weekRow.findAll('th')[1];
    expect(firstWeek.text()).toBe('v.53');
    expect(firstWeek.attributes('colspan')).toBe('7');
    expect(monthRow.findAll('th').slice(1).map((th) => th.text())).toEqual(['', 'JANUARI 2027']);
  });
  it('visar pekarmarkör på en semestercell bara när den får öppnas', () => {
    const allowed = mountGrid({ canAddFor: () => true });
    const denied = mountGrid({ canAddFor: () => false });
    expect(allowed.find('[data-vacation="true"]').classes()).toContain('cursor-pointer');
    expect(denied.find('[data-vacation="true"]').classes()).not.toContain('cursor-pointer');
    expect(denied.find('[data-vacation="true"]').classes()).toContain('bg-success');
  });
  it('filtrerar på grupp', () => {
    const w = mountGrid({
      groups: [{ id: 'g1', name: 'Team A' }, { id: 'g2', name: 'Team B' }],
      persons: [{ id: 'p1', name: 'Anna', groupId: 'g1' }, { id: 'p2', name: 'Björn', groupId: 'g2' }],
      groupFilterId: 'g2',
    });
    expect(w.text()).toContain('Björn');
    expect(w.text()).not.toContain('Anna');
  });

  describe('helgdagar', () => {
    const holidays = [
      { id: 'h1', date: '2027-06-25', name: 'Midsommarafton' },
      { id: 'h2', date: '2027-06-06', name: 'Sveriges nationaldag' },
      { id: 'h3', date: '2027-11-06', name: 'Alla helgons dag' },
    ];
    const headers = (w) => w.findAll('[data-testid="day-header"]');
    const header = (w, iso) => headers(w).find((h) => h.attributes('data-date') === iso);
    const cellOf = (w, iso) => {
      const idx = headers(w).findIndex((h) => h.attributes('data-date') === iso);
      return w.findAll('tbody tr')[1].findAll('td')[idx + 1];
    };
    const mountJune = () => mountGrid({ fromMonth: '2027-06', toMonth: '2027-06', holidays });

    it('markerar helgdagens rubrik med bakgrund, title och röd siffra', () => {
      const h = header(mountJune(), '2027-06-25');
      expect(h.classes()).toContain('bg-base-300');
      expect(h.attributes('title')).toBe('Midsommarafton');
      expect(h.find('.text-error').exists()).toBe(true);
    });
    it('lämnar en vanlig vardag orörd', () => {
      const h = header(mountJune(), '2027-06-23');
      expect(h.classes()).not.toContain('bg-base-300');
      expect(h.attributes('title')).toBeUndefined();
      expect(h.find('.text-error').exists()).toBe(false);
    });
    it('ger cellerna i helgdagskolumnen bakgrund', () => {
      expect(cellOf(mountJune(), '2027-06-25').classes()).toContain('bg-base-300');
    });
    it('nedtonar bara rubriken för en helgdag i utfyllnaden', () => {
      const w = mountGrid({ fromMonth: '2027-05', toMonth: '2027-05', holidays });
      const h = header(w, '2027-06-06');
      expect(h.classes()).toContain('opacity-60');
      expect(h.attributes('title')).toBe('Sveriges nationaldag');
      const cell = cellOf(w, '2027-06-06');
      expect(cell.classes()).toContain('bg-base-300');
      expect(cell.classes()).not.toContain('opacity-60');
    });
    it('ger en helgdag på lördag rött och title', () => {
      const w = mountGrid({ fromMonth: '2027-11', toMonth: '2027-11', holidays });
      const h = header(w, '2027-11-06');
      expect(h.attributes('title')).toBe('Alla helgons dag');
      expect(h.find('.text-error').exists()).toBe(true);
    });

    it('färgar inte helg- och helgdagar som en semester sträcker sig över (#15)', () => {
      const w = mountGrid({
        fromMonth: '2027-06',
        toMonth: '2027-06',
        holidays,
        vacations: [{ id: 'v2', personId: 'p1', start: '2027-06-24', end: '2027-06-28' }],
      });
      // 24 juni vardag, 25 juni helgdag, 26-27 juni helg, 28 juni vardag.
      for (const iso of ['2027-06-24', '2027-06-28']) {
        expect(cellOf(w, iso).classes()).toContain('bg-success');
        expect(cellOf(w, iso).classes()).not.toContain('bg-base-300');
      }
      for (const iso of ['2027-06-25', '2027-06-26', '2027-06-27']) {
        expect(cellOf(w, iso).classes()).toContain('bg-base-300');
        expect(cellOf(w, iso).classes()).not.toContain('bg-success');
        expect(cellOf(w, iso).classes()).not.toContain('bg-success/40');
        // Dagen är fortfarande en semestercell, den färgas bara inte.
        expect(cellOf(w, iso).attributes('data-vacation')).toBe('true');
      }
    });
    it('ger en semestercell på en ledig dag pekaren men inte hovertonen för att lägga till (#15)', () => {
      const w = mountGrid({
        fromMonth: '2027-06',
        toMonth: '2027-06',
        holidays,
        canAddFor: () => true,
        vacations: [{ id: 'v2', personId: 'p1', start: '2027-06-24', end: '2027-06-28' }],
      });
      expect(cellOf(w, '2027-06-26').classes()).toContain('cursor-pointer');
      expect(cellOf(w, '2027-06-26').classes()).not.toContain('hover:bg-primary/20');
      // En tom ledig dag behåller hovertonen.
      expect(cellOf(w, '2027-06-12').classes()).toContain('hover:bg-primary/20');
    });
  });
});

describe('CalendarGrid med exakt intervall', () => {
  const exact = () => mount(CalendarGrid, {
    props: { groups, persons, vacations: [], fromDate: '2026-12-31', toDate: '2027-01-06', shortMonths: true },
  });
  it('börjar och slutar på valda datum utan nedtonade kolumner', () => {
    const headers = exact().findAll('[data-testid="day-header"]');
    expect(headers).toHaveLength(7);
    expect(headers[0].attributes('data-date')).toBe('2026-12-31');
    expect(headers.at(-1).attributes('data-date')).toBe('2027-01-06');
    expect(headers.some((h) => h.classes().includes('opacity-60'))).toBe(false);
  });
  it('förkortar alla månadsrubriker utan årtal och lägger fulla namnet som title', () => {
    const months = exact().findAll('[data-testid="month-header"]');
    expect(months.map((m) => m.text())).toEqual(['dec', 'jan']);
    expect(months[0].attributes('title')).toBe('DECEMBER 2026');
    expect(months[1].attributes('title')).toBe('JANUARI 2027');
  });
  it('förkortar även en lång månad', () => {
    const w = mount(CalendarGrid, {
      props: { groups, persons, vacations: [], fromDate: '2026-12-01', toDate: '2026-12-31', shortMonths: true },
    });
    expect(w.find('[data-testid="month-header"]').text()).toBe('dec');
  });
  it('har inga klickbara celler utan canAddFor', () => {
    expect(exact().find('td.cursor-pointer').exists()).toBe(false);
  });
});
it('huvudkalenderns månadsrubriker är oförändrade', () => {
  const months = mountGrid().findAll('[data-testid="month-header"]');
  expect(months.map((m) => m.text())).toEqual(['', 'JUNI 2025', '']);
});

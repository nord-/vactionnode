import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, flushPromises, enableAutoUnmount } from '@vue/test-utils';
import App from '../src/App.vue';
import ExcerptView from '../src/components/ExcerptView.vue';
import ExcerptDialog from '../src/components/ExcerptDialog.vue';
import { typeDate } from './helpers/dateField.js';

// Varje monterad App har en hashchange-lyssnare och en route-watch som hämtar
// och skriver ut; utan avmontering skulle läckta instanser reagera på nästa
// tests hash.
enableAutoUnmount(afterEach);

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

describe('App – sparfel på huvudflödet', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('visar felet i modalen och håller den öppen när sparande av semester misslyckas', async () => {
    const me = { id: 'p1', name: 'Anna', email: 'anna@example.com', groupId: null, isAdmin: false };

    vi.stubGlobal('fetch', vi.fn(async (url, options = {}) => {
      const method = options.method ?? 'GET';
      if (url.includes('/api/session') && method === 'GET') return jsonResponse(me);
      if (url.includes('/api/bootstrap')) {
        return jsonResponse({ me, groups: [], persons: [me], vacations: [] });
      }
      if (url.includes('/api/vacations') && method === 'POST') {
        return jsonResponse(
          { error: { code: 'validation_failed', message: 'Ogiltigt datumintervall.' } },
          422,
        );
      }
      return jsonResponse({}, 200);
    }));

    const wrapper = mount(App);
    await flushPromises();

    await wrapper.find('[data-testid="add-vacation"]').trigger('click');
    await typeDate(wrapper, 'start', '2026-06-16');
    await typeDate(wrapper, 'end', '2026-06-20');
    await wrapper.find('[data-testid="save"]').trigger('click');
    await flushPromises();

    expect(wrapper.find('[data-testid="vacation-error"]').text()).toContain('Ogiltigt datumintervall.');
    // Modalen ligger som ett eget <dialog>-lager ovanpå resten av sidan —
    // felet måste synas där, och modalen får inte stängas vid ett fel.
    expect(wrapper.find('dialog').attributes('open')).toBeDefined();
  });

  // En semester i innevarande månad, så den ligger inom standardintervallet.
  function firstOfThisMonth() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  }

  // Kalenderns första dag: måndagen på eller före månadens första dag.
  function firstCalendarDay() {
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth(), 1);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  async function mountWithColleagueVacation(me) {
    const colleague = { id: 'p2', name: 'Bo', email: 'bo@example.com', groupId: null, isAdmin: false };
    const day = firstOfThisMonth();
    const vacation = { id: 'v1', personId: 'p2', start: day, end: day };

    vi.stubGlobal('fetch', vi.fn(async (url, options = {}) => {
      const method = options.method ?? 'GET';
      if (url.includes('/api/session') && method === 'GET') return jsonResponse(me);
      if (url.includes('/api/bootstrap')) {
        return jsonResponse({ me, groups: [], persons: [me, colleague], vacations: [vacation] });
      }
      return jsonResponse({}, 200);
    }));

    const wrapper = mount(App);
    await flushPromises();
    await wrapper.find('td[data-vacation="true"]').trigger('click');
    await flushPromises();

    return wrapper;
  }

  it('visar vems semester en administratör redigerar, inte administratörens eget namn', async () => {
    const admin = { id: 'p1', name: 'Anna', email: 'anna@example.com', groupId: null, isAdmin: true };

    const wrapper = await mountWithColleagueVacation(admin);

    expect(wrapper.find('dialog').attributes('open')).toBeDefined();
    const heading = wrapper.find('dialog h3').text();
    expect(heading).toContain('Bo');
    expect(heading).not.toContain('Anna');
  });

  async function mountWithColleague(me, onPost) {
    const colleague = { id: 'p2', name: 'Bo', email: 'bo@example.com', groupId: null, isAdmin: false };

    vi.stubGlobal('fetch', vi.fn(async (url, options = {}) => {
      const method = options.method ?? 'GET';
      if (url.includes('/api/session') && method === 'GET') return jsonResponse(me);
      if (url.includes('/api/bootstrap')) {
        return jsonResponse({ me, groups: [], persons: [me, colleague], vacations: [] });
      }
      if (url.includes('/api/vacations') && method === 'POST') {
        const body = JSON.parse(options.body);
        onPost?.(body);
        return jsonResponse({ id: 'v9', ...body });
      }
      return jsonResponse({}, 200);
    }));

    const wrapper = mount(App);
    await flushPromises();
    return wrapper;
  }

  // Raderna sorteras efter namn inom gruppen: Anna (p1) först, Bo (p2) sedan.
  function emptyCell(wrapper, rowIndex) {
    return wrapper.findAll('tbody tr').filter((tr) => tr.find('td').exists())[rowIndex]
      .find('td[data-vacation="false"]');
  }

  it('öppnar Lägg till semester på den klickade dagen i den egna raden', async () => {
    const user = { id: 'p1', name: 'Anna', email: 'anna@example.com', groupId: null, isAdmin: false };
    const posted = [];
    const wrapper = await mountWithColleague(user, (body) => posted.push(body));

    await emptyCell(wrapper, 0).trigger('click');
    await flushPromises();
    expect(wrapper.find('dialog h3').text()).toContain('Lägg till semester — Anna');

    await wrapper.find('[data-testid="save"]').trigger('click');
    await flushPromises();
    expect(posted).toEqual([{ personId: 'p1', start: firstCalendarDay(), end: firstCalendarDay() }]);
  });

  it('låter en administratör lägga till semester åt någon annan genom att klicka i dennes rad', async () => {
    const admin = { id: 'p1', name: 'Anna', email: 'anna@example.com', groupId: null, isAdmin: true };
    const posted = [];
    const wrapper = await mountWithColleague(admin, (body) => posted.push(body));

    await emptyCell(wrapper, 1).trigger('click');
    await flushPromises();
    expect(wrapper.find('dialog h3').text()).toContain('Lägg till semester — Bo');

    await wrapper.find('[data-testid="save"]').trigger('click');
    await flushPromises();
    expect(posted[0].personId).toBe('p2');
  });

  it('öppnar inte förra användarens semesterdialog efter 401 och ny inloggning', async () => {
    const admin = { id: 'p1', name: 'Anna', email: 'anna@example.com', groupId: null, isAdmin: true };
    const bo = { id: 'p2', name: 'Bo', email: 'bo@example.com', groupId: null, isAdmin: false };
    const carl = { id: 'p3', name: 'Carl', email: 'carl@example.com', groupId: null, isAdmin: false };
    let me = admin;

    vi.stubGlobal('fetch', vi.fn(async (url, options = {}) => {
      const method = options.method ?? 'GET';
      if (url.includes('/api/session') && method === 'GET') return jsonResponse(me);
      if (url.includes('/api/session') && method === 'POST') {
        me = carl;
        return jsonResponse(carl);
      }
      if (url.includes('/api/bootstrap')) {
        return jsonResponse({ me, groups: [], persons: [admin, bo, carl], vacations: [] });
      }
      // Sessionen har gått ut när administratören sparar.
      if (url.includes('/api/vacations') && method === 'POST') {
        return jsonResponse({ error: { code: 'unauthenticated', message: 'Inte inloggad.' } }, 401);
      }
      return jsonResponse({}, 200);
    }));

    const wrapper = mount(App);
    await flushPromises();
    await emptyCell(wrapper, 1).trigger('click');
    await flushPromises();
    await wrapper.find('[data-testid="save"]').trigger('click');
    await flushPromises();

    await wrapper.find('[data-testid="email"]').setValue('carl@example.com');
    await wrapper.find('[data-testid="password"]').setValue('hemligt123');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(wrapper.find('[data-testid="add-vacation"]').exists()).toBe(true);
    expect(wrapper.find('dialog').attributes('open')).toBeUndefined();
  });

  it('öppnar ingenting när en vanlig användare klickar i någon annans rad', async () => {
    const user = { id: 'p1', name: 'Anna', email: 'anna@example.com', groupId: null, isAdmin: false };
    const wrapper = await mountWithColleague(user);

    await emptyCell(wrapper, 1).trigger('click');
    await flushPromises();

    expect(wrapper.find('dialog').attributes('open')).toBeUndefined();
  });

  it('öppnar inte redigeringsdialogen för en annans semester när man inte är administratör', async () => {
    const user = { id: 'p1', name: 'Anna', email: 'anna@example.com', groupId: null, isAdmin: false };

    const wrapper = await mountWithColleagueVacation(user);

    expect(wrapper.find('dialog').attributes('open')).toBeUndefined();
  });
});

describe('App – meny och sidor', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    window.location.hash = '';
  });

  async function mountAs(me) {
    vi.stubGlobal('fetch', vi.fn(async (url, options = {}) => {
      const method = options.method ?? 'GET';
      if (url.includes('/api/session') && method === 'GET') return jsonResponse(me);
      if (url.includes('/api/bootstrap')) {
        return jsonResponse({ me, groups: [], persons: [me], vacations: [] });
      }
      return jsonResponse({}, 200);
    }));

    const wrapper = mount(App);
    await flushPromises();
    return wrapper;
  }

  async function goTo(hash) {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await flushPromises();
  }

  const user = { id: 'p1', name: 'Anna', email: 'anna@example.com', groupId: null, isAdmin: false };
  const admin = { ...user, isAdmin: true };

  it('visar Kalender, Byt lösenord och Logga ut men inte adminvalet för en vanlig användare', async () => {
    const wrapper = await mountAs(user);

    expect(wrapper.find('[data-testid="menu-calendar"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="menu-change-password"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="menu-logout"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="menu-admin"]').exists()).toBe(false);
  });

  it('visar adminvalet för en administratör', async () => {
    const wrapper = await mountAs(admin);

    expect(wrapper.find('[data-testid="menu-admin"]').attributes('href')).toBe('#/admin');
  });

  it('visar varken adminpanel eller lösenordsformulär på kalendersidan', async () => {
    const wrapper = await mountAs(admin);

    expect(wrapper.find('[data-testid="new-group"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="add-vacation"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="change-password-dialog"]').attributes('open')).toBeUndefined();
    expect(wrapper.find('[data-testid="menu-calendar"]').classes()).toContain('menu-active');
  });

  it('byter till adminsidan på #/admin och tillbaka till kalendern på #/', async () => {
    const wrapper = await mountAs(admin);

    await goTo('#/admin');
    expect(wrapper.find('[data-testid="new-group"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="add-vacation"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="menu-admin"]').classes()).toContain('menu-active');
    expect(wrapper.find('[data-testid="menu-calendar"]').classes()).not.toContain('menu-active');

    await goTo('#/');
    expect(wrapper.find('[data-testid="new-group"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="add-vacation"]').exists()).toBe(true);
  });

  it('visar kalendern för en vanlig användare som går till #/admin', async () => {
    window.location.hash = '#/admin';
    const wrapper = await mountAs(user);

    expect(wrapper.find('[data-testid="new-group"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="add-vacation"]').exists()).toBe(true);
  });

  it('öppnar lösenordsmodalen från menyn', async () => {
    const wrapper = await mountAs(user);

    await wrapper.find('[data-testid="menu-change-password"]').trigger('click');

    expect(wrapper.find('[data-testid="change-password-dialog"]').attributes('open')).toBeDefined();
  });

  it('loggar ut från menyn', async () => {
    const wrapper = await mountAs(user);

    await wrapper.find('[data-testid="menu-logout"]').trigger('click');
    await flushPromises();

    expect(wrapper.find('[data-testid="menu-logout"]').exists()).toBe(false);
    expect(wrapper.find('input[type="email"]').exists()).toBe(true);
  });
});

describe('App – utdrag', () => {
  const me = { id: 'p1', name: 'Anna', email: 'anna@example.com', groupId: null, isAdmin: false };

  beforeEach(() => {
    vi.spyOn(window, 'print').mockImplementation(() => {});
    vi.spyOn(window, 'open').mockImplementation(() => null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
    // replaceState skickar inget hashchange, så ingen kvarlevande lyssnare
    // reagerar på återställningen, oavsett i vilken ordning hooks körs.
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  });

  // Inloggad (eller inte) med tomma listor; returnerar fetch-mocken så att
  // testet kan se vilka anrop som gjorts.
  function stubApi({ loggedIn = true } = {}) {
    let authenticated = loggedIn;
    const fetchMock = vi.fn(async (url, options = {}) => {
      const method = options.method ?? 'GET';
      if (url.includes('/api/session/options')) return jsonResponse({ microsoft: false });
      if (url.includes('/api/session') && method === 'POST') {
        authenticated = true;
        return jsonResponse(me);
      }
      if (url.includes('/api/session')) {
        return authenticated
          ? jsonResponse(me)
          : jsonResponse({ error: { code: 'unauthenticated', message: 'Logga in.' } }, 401);
      }
      if (url.includes('/api/bootstrap')) {
        return jsonResponse({ me, groups: [], persons: [me], vacations: [] });
      }
      return jsonResponse({}, 200);
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  async function mountApp() {
    const wrapper = mount(App);
    await flushPromises();
    return wrapper;
  }

  function bootstrapCalls(fetchMock) {
    return fetchMock.mock.calls.filter(([url]) => url.includes('/api/bootstrap'));
  }

  it('visar utdraget utan meny, hämtar exakt intervall och skriver inte ut själv', async () => {
    window.location.hash = '#/utdrag?from=2026-12-20&to=2027-01-06&group=all';
    const fetchMock = stubApi();

    const wrapper = await mountApp();

    expect(fetchMock.mock.calls.some(([url]) => url.includes('/api/bootstrap?from=2026-12-20&to=2027-01-06'))).toBe(true);
    expect(wrapper.findComponent(ExcerptView).exists()).toBe(true);
    expect(wrapper.find('[aria-label="Meny"]').exists()).toBe(false);
    expect(window.print).not.toHaveBeenCalled();
  });

  it('utloggad: inloggningsvyn först, sedan utdraget', async () => {
    window.location.hash = '#/utdrag?from=2026-12-20&to=2027-01-06&group=all';
    stubApi({ loggedIn: false });

    const wrapper = await mountApp();

    expect(wrapper.find('[data-testid="email"]').exists()).toBe(true);
    expect(wrapper.findComponent(ExcerptView).exists()).toBe(false);
    expect(window.print).not.toHaveBeenCalled();

    await wrapper.find('[data-testid="email"]').setValue('anna@example.com');
    await wrapper.find('[data-testid="password"]').setValue('hemligt123');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(wrapper.findComponent(ExcerptView).exists()).toBe(true);
    expect(window.print).not.toHaveBeenCalled();
  });

  it('ogiltig URL hämtar inget och skriver inte ut', async () => {
    window.location.hash = '#/utdrag?from=2026-02-30&to=2026-03-02';
    const fetchMock = stubApi();

    const wrapper = await mountApp();

    expect(bootstrapCalls(fetchMock)).toHaveLength(0);
    expect(wrapper.text()).toContain('Ogiltig period för utdrag.');
    expect(window.print).not.toHaveBeenCalled();
  });

  it('Öppna utdrag öppnar ny flik med rätt URL', async () => {
    window.location.hash = '#/';
    stubApi();

    const wrapper = await mountApp();
    await wrapper.find('[data-testid="open-excerpt"]').trigger('click');
    await wrapper.find('[data-testid="excerpt-open"]').trigger('click');

    expect(window.open).toHaveBeenCalledTimes(1);
    expect(window.open).toHaveBeenCalledWith(
      expect.stringMatching(/#\/utdrag\?from=\d{4}-\d{2}-01&to=\d{4}-\d{2}-\d{2}&group=all$/),
      '_blank',
      'noopener',
    );
    expect(wrapper.findComponent(ExcerptDialog).props('modelValue')).toBe(false);
  });

  it('sparar inte kalenderns intervall i utdragsfliken', async () => {
    window.location.hash = '#/utdrag?from=2026-12-20&to=2027-01-06&group=all';
    stubApi();

    await mountApp();

    expect(localStorage.getItem('calendarRange')).toBeNull();
  });

  it('tillbaka från Microsoft: sparad hash ger utdraget', async () => {
    sessionStorage.setItem('ssoReturnHash', '#/utdrag?from=2026-12-20&to=2027-01-06&group=all');
    const fetchMock = stubApi();

    const wrapper = await mountApp();

    expect(fetchMock.mock.calls.some(([url]) => url.includes('/api/bootstrap?from=2026-12-20&to=2027-01-06'))).toBe(true);
    expect(wrapper.findComponent(ExcerptView).exists()).toBe(true);
    expect(sessionStorage.getItem('ssoReturnHash')).toBeNull();
  });
});

describe('App – Microsoft-inloggning', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  // Ingen session; /session/options säger om Microsoft är påslaget.
  function stubLoggedOut(microsoft) {
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      if (url.includes('/api/session/options')) return jsonResponse({ microsoft });
      if (url.includes('/api/session')) {
        return jsonResponse({ error: { code: 'unauthenticated', message: 'Logga in.' } }, 401);
      }
      return jsonResponse({}, 200);
    }));
  }

  it('visar Microsoft-knappen när servern säger att den är påslagen', async () => {
    stubLoggedOut(true);

    const wrapper = mount(App);
    await flushPromises();

    expect(wrapper.find('[data-testid="microsoft"]').exists()).toBe(true);
  });

  it('visar felet från en misslyckad Microsoft-inloggning och tar bort det ur adressen', async () => {
    window.history.replaceState(null, '', '/?sso_error=denied#/');
    stubLoggedOut(true);

    const wrapper = mount(App);
    await flushPromises();

    expect(wrapper.text()).toContain('Inloggningen med Microsoft avbröts.');
    expect(window.location.search).toBe('');
    expect(window.location.hash).toBe('#/');
  });

  it('döljer Byt lösenord för ett konto som bara loggar in med Microsoft', async () => {
    const me = { id: 'p1', name: 'Anna', email: 'anna@example.com', groupId: null,
                 isAdmin: false, hasPassword: false };
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      if (url.includes('/api/session')) return jsonResponse(me);
      if (url.includes('/api/bootstrap')) {
        return jsonResponse({ me, groups: [], persons: [me], vacations: [] });
      }
      return jsonResponse({}, 200);
    }));

    const wrapper = mount(App);
    await flushPromises();

    expect(wrapper.find('[data-testid="menu-logout"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="menu-change-password"]').exists()).toBe(false);
  });
});

import { describe, it, expect, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import LoginView from '../src/components/LoginView.vue';

describe('LoginView', () => {
  it('emittar submit med e-post och lösenord', async () => {
    const wrapper = mount(LoginView);

    await wrapper.find('[data-testid="email"]').setValue('anna@example.com');
    await wrapper.find('[data-testid="password"]').setValue('hemligt123');
    await wrapper.find('form').trigger('submit.prevent');

    expect(wrapper.emitted('submit')[0][0]).toEqual({
      email: 'anna@example.com',
      password: 'hemligt123',
    });
  });

  it('länkar till Microsoft-inloggningen när den är påslagen', () => {
    const wrapper = mount(LoginView, { props: { microsoft: true } });

    expect(wrapper.find('[data-testid="microsoft"]').attributes('href')).toBe('/api/session/sso');
  });

  describe('Microsoft-länken och utdragets hash', () => {
    afterEach(() => {
      sessionStorage.clear();
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    });

    it('sparar utdragets hash när länken klickas', async () => {
      const hash = '#/utdrag?from=2026-12-20&to=2027-01-06&group=all';
      window.history.replaceState(null, '', window.location.pathname + hash);
      const wrapper = mount(LoginView, { props: { microsoft: true } });

      await wrapper.find('[data-testid="microsoft"]').trigger('click');

      expect(sessionStorage.getItem('ssoReturnHash')).toBe(hash);
    });

    it('sparar ingenting utanför utdraget', async () => {
      window.history.replaceState(null, '', window.location.pathname + '#/admin');
      const wrapper = mount(LoginView, { props: { microsoft: true } });

      await wrapper.find('[data-testid="microsoft"]').trigger('click');

      expect(sessionStorage.getItem('ssoReturnHash')).toBeNull();
    });
  });

  it('visar ingen Microsoft-knapp när inloggningen är avstängd', () => {
    const wrapper = mount(LoginView);

    expect(wrapper.find('[data-testid="microsoft"]').exists()).toBe(false);
  });

  it('visar serverns felmeddelande i stället för en fast text', () => {
    const wrapper = mount(LoginView, {
      props: { error: 'För många försök. Vänta en stund.' },
    });

    expect(wrapper.text()).toContain('För många försök. Vänta en stund.');
  });
});

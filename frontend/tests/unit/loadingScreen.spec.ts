import { describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import HvLoadingScreen from '@/components/ui/HvLoadingScreen.vue';

function createTestRouter(initialPath: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div>Home</div>' } },
      { path: '/admin', component: { template: '<div>Admin</div>' } },
    ],
  });
  void router.push(initialPath);
  return router;
}

describe('HvLoadingScreen smooth boot veil', () => {
  it('renders on public visitor routes and auto-dismisses cleanly', async () => {
    vi.useFakeTimers();
    try {
      const router = createTestRouter('/');
      await router.isReady();

      const wrapper = mount(HvLoadingScreen, {
        global: { plugins: [router] },
      });

      expect(wrapper.find('.hv-boot-screen').exists()).toBe(true);
      expect(wrapper.text()).toContain('HolidayVerse');

      // Advance past safety timeout and confirm loader dismisses cleanly
      vi.advanceTimersByTime(1500);
      await wrapper.vm.$nextTick();

      expect(wrapper.find('.hv-boot-screen').exists()).toBe(false);
      wrapper.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it('skips the full-screen boot curtain on /admin routes', async () => {
    const router = createTestRouter('/admin');
    await router.isReady();

    const wrapper = mount(HvLoadingScreen, {
      global: { plugins: [router] },
    });

    expect(wrapper.find('.hv-boot-screen').exists()).toBe(false);
    wrapper.unmount();
  });
});

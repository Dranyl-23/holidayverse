import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import VillageShellView from '@/components/VillageShellView.vue';

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'village-home',
    component: VillageShellView,
    meta: { title: 'HolidayVerse 2026 — Christmas Village' },
  },
  {
    // Public share route for Letters You Needed (exposes only published public letter)
    path: '/letters/:publicId',
    name: 'letter-share',
    component: () => import('@/features/letters/LetterShareView.vue'),
    meta: { title: 'A Letter For You — HolidayVerse 2026' },
  },
  {
    // Admin CMS bundle is strictly lazy-loaded so public visitors download zero admin JS
    path: '/admin/:pathMatch(.*)*',
    name: 'admin-shell',
    component: () => import('@/features/admin/AdminShellView.vue'),
    meta: { title: 'Administration — HolidayVerse 2026', requiresAdmin: true },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/components/NotFoundView.vue'),
    meta: { title: 'Page Not Found — HolidayVerse 2026' },
  },
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.afterEach((to) => {
  if (typeof to.meta.title === 'string') {
    document.title = to.meta.title;
  }
});

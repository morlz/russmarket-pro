import type { RouteRecordRaw } from 'vue-router'

export const scheduleRoute = {
  path: '/',
  name: 'schedule',
  component: () => import('./SchedulePage.vue')
} satisfies RouteRecordRaw

import type { RouteRecordRaw } from 'vue-router'

export const workspaceStatusRoute = {
  path: '/',
  name: 'workspace-status',
  component: () => import('./WorkspaceStatusPage.vue')
} satisfies RouteRecordRaw

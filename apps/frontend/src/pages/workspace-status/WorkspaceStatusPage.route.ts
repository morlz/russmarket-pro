import type { RouteRecordRaw } from 'vue-router'

export const workspaceStatusRoute = {
  path: '/status',
  name: 'workspace-status',
  component: () => import('./WorkspaceStatusPage.vue')
} satisfies RouteRecordRaw

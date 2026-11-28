import { createRouter, createWebHistory } from 'vue-router'
import { scheduleRoute } from './pages/schedule/SchedulePage.route'
import { workspaceStatusRoute } from './pages/workspace-status/WorkspaceStatusPage.route'

export const router = createRouter({
  history: createWebHistory(),
  routes: [scheduleRoute, workspaceStatusRoute, { path: '/:pathMatch(.*)*', redirect: { name: 'schedule' } }]
})

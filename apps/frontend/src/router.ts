import { createRouter, createWebHistory } from 'vue-router'
import { workspaceStatusRoute } from './pages/workspace-status/WorkspaceStatusPage.route'

export const router = createRouter({
  history: createWebHistory(),
  routes: [workspaceStatusRoute]
})

<script setup lang="ts">
import { computed, onMounted, onScopeDispose, ref, useTemplateRef } from 'vue'
import { RouterLink } from 'vue-router'
import { apolloClient } from '../../graphql/client'
import { useScheduleLocale } from '../schedule/locales/useScheduleLocale'
import { WorkspaceReadinessDocument } from './graphql/__generated__/workspaceReadiness.generated'

const { text } = useScheduleLocale()
const loading = ref(true)
const ready = ref(false)
const status = useTemplateRef<HTMLParagraphElement>('status')
const message = computed(() =>
  loading.value ? text.value.statusChecking : ready.value ? text.value.statusConnected : text.value.statusFailed
)
let request: AbortController | null = null

async function load(): Promise<void> {
  request?.abort()
  const controller = new AbortController()
  request = controller
  loading.value = true

  try {
    const { data } = await apolloClient.query({
      query: WorkspaceReadinessDocument,
      fetchPolicy: 'no-cache',
      context: { fetchOptions: { signal: controller.signal }, queryDeduplication: false }
    })
    if (request === controller) ready.value = data?.workspaceReady === true
  } catch {
    if (request === controller) ready.value = false
  } finally {
    if (request === controller) {
      request = null
      loading.value = false
    }
  }
}

function retry(): void {
  status.value?.focus()
  void load()
}

onMounted(load)
onScopeDispose(() => {
  request?.abort()
  request = null
})
</script>

<template>
  <main class="workspace-status">
    <h1>Russmarket Pro</h1>
    <p ref="status" :role="loading || ready ? 'status' : 'alert'" tabindex="-1">{{ message }}</p>
    <div class="workspace-status-actions">
      <RouterLink :to="{ name: 'schedule' }">{{ text.schedules }}</RouterLink>
      <button v-if="!loading && !ready" type="button" @click="retry">{{ text.retry }}</button>
    </div>
  </main>
</template>

<style scoped>
.workspace-status {
  box-sizing: border-box;
  width: min(480px, calc(100% - 24px));
  margin: clamp(24px, 7vw, 80px) auto;
  padding: 24px;
  border-radius: 20px;
  background: var(--schedule-surface);
}

h1 {
  margin: 0;
  font-size: 32px;
  font-weight: 500;
  letter-spacing: -0.03em;
}

.workspace-status-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
}

a,
button {
  color: var(--schedule-blue-text);
}

a {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  text-underline-offset: 3px;
}

button {
  min-height: 44px;
  padding: 0 16px;
  border: 0;
  border-radius: 8px;
  background: var(--schedule-blue-soft);
  cursor: pointer;
  font: inherit;
}
</style>

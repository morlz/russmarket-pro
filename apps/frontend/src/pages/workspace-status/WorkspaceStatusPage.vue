<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { WorkspaceReadinessDocument } from '../../graphql/__generated__/graphql'
import { apolloClient } from '../../graphql/client'
import { useScheduleLocale } from '../schedule/locales/useScheduleLocale'

const { text } = useScheduleLocale()
const loading = ref(true)
const ready = ref(false)

async function load(): Promise<void> {
  loading.value = true

  try {
    const { data } = await apolloClient.query({ query: WorkspaceReadinessDocument, fetchPolicy: 'network-only' })
    ready.value = data?.workspaceReady === true
  } catch {
    ready.value = false
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <main class="workspace-status">
    <h1>Russmarket Pro</h1>
    <p v-if="loading" role="status">{{ text.statusChecking }}</p>
    <p v-else-if="ready" role="status">{{ text.statusConnected }}</p>
    <p v-else role="alert">{{ text.statusFailed }}</p>
    <div class="workspace-status-actions">
      <RouterLink :to="{ name: 'schedule' }">{{ text.schedules }}</RouterLink>
      <button v-if="!loading && !ready" type="button" @click="load">{{ text.retry }}</button>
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

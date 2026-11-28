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
  <main>
    <h1>Russmarket Pro</h1>
    <RouterLink :to="{ name: 'schedule' }">{{ text.schedules }}</RouterLink>
    <p v-if="loading" role="status">{{ text.statusChecking }}</p>
    <p v-else-if="ready" role="status">{{ text.statusConnected }}</p>
    <template v-else>
      <p role="alert">{{ text.statusFailed }}</p>
      <button type="button" @click="load">{{ text.retry }}</button>
    </template>
  </main>
</template>

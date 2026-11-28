<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { WorkspaceReadinessDocument } from '../../graphql/__generated__/graphql'
import { apolloClient } from '../../graphql/client'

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
    <p v-if="loading" role="status">Checking database connection…</p>
    <p v-else-if="ready" role="status">Database connected.</p>
    <template v-else>
      <p role="alert">Database connection unavailable.</p>
      <button type="button" @click="load">Retry</button>
    </template>
  </main>
</template>

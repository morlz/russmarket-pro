<script setup lang="ts">
import { useQuery } from '@vue/apollo-composable'
import { computed } from 'vue'
import { WorkspaceReadinessDocument } from '../../graphql/__generated__/graphql'

const { result, loading, error, refetch } = useQuery(WorkspaceReadinessDocument)
const ready = computed(() => result.value?.workspaceReady === true && !error.value)

async function retry(): Promise<void> {
  try {
    await refetch()
  } catch {
    // The Apollo error state renders the retry feedback.
  }
}
</script>

<template>
  <main>
    <h1>Russmarket Pro</h1>
    <p v-if="loading" role="status">Checking database connection…</p>
    <p v-else-if="ready" role="status">Database connected.</p>
    <template v-else>
      <p role="alert">Database connection unavailable.</p>
      <button type="button" @click="retry">Retry</button>
    </template>
  </main>
</template>

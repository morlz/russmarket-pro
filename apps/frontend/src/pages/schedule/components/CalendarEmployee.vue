<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Employee } from '../domain/draft'
import type { CalendarMessages } from '../locales/en'

const props = defineProps<{
  employee: Employee
  text: CalendarMessages
}>()

const failed = ref(false)
const avatar = computed(() => {
  const key = props.employee.avatarKey
  return key && /^[a-z0-9-]+$/.test(key) ? '/avatars/' + key + '.webp' : null
})
const initials = computed(() =>
  props.employee.fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((name) => name.charAt(0))
    .join('')
)

watch(avatar, () => {
  failed.value = false
})
</script>

<template>
  <div class="calendar-employee">
    <img
      v-if="avatar && !failed"
      class="employee-portrait"
      :src="avatar"
      width="40"
      height="40"
      alt=""
      decoding="async"
      @error="failed = true"
    />
    <span v-else class="employee-portrait employee-initials" aria-hidden="true">{{ initials }}</span>
    <span class="employee-detail">
      <span class="employee-name" :title="employee.fullName">{{ employee.fullName }}</span>
      <span class="employee-role">{{ text.roles[employee.role] }} · {{ employee.weeklyHours }} {{ text.hour }}</span>
    </span>
  </div>
</template>

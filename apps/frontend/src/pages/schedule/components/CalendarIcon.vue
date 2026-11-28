<script setup lang="ts">
defineProps<{
  name: 'home' | 'calendar' | 'bell' | 'sidebar' | 'search' | 'previous' | 'next' | 'plus' | 'clear' | 'close' | 'grid'
}>()
</script>

<template>
  <svg
    class="calendar-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.6"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path v-if="name === 'home'" d="M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z" />
    <template v-else-if="name === 'calendar'">
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M7 3v4m10-4v4M3 10h18" />
    </template>
    <path v-else-if="name === 'bell'" d="M6 9a6 6 0 0 1 12 0v4l2 4H4l2-4zm4 11a2 2 0 0 0 4 0" />
    <template v-else-if="name === 'sidebar'">
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M10 4v16" />
    </template>
    <template v-else-if="name === 'search'">
      <circle cx="10.7" cy="10.7" r="6.7" />
      <path d="m16 16 4 4" />
    </template>
    <path v-else-if="name === 'previous'" d="m14 6-6 6 6 6" />
    <path v-else-if="name === 'next'" d="m10 6 6 6-6 6" />
    <path v-else-if="name === 'plus'" d="M12 5v14M5 12h14" />
    <path v-else-if="name === 'clear'" d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13m-7 3v7m4-7v7" />
    <path v-else-if="name === 'close'" d="m6 6 12 12M18 6 6 18" />
    <template v-else>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M4 10h16M12 4v16" />
    </template>
  </svg>
</template>

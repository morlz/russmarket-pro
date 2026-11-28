<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router'
import type { CalendarLocale } from '../domain/calendar'
import type { CalendarMessages } from '../locales/en'
import { russianLanguageName } from '../locales/ru'
import CalendarIcon from './CalendarIcon.vue'

const route = useRoute()
const props = defineProps<{
  text: CalendarMessages
  locale: CalendarLocale
  collapsed: boolean
}>()

defineEmits<{
  locale: [value: CalendarLocale]
  toggle: []
}>()
</script>

<template>
  <aside class="calendar-sidebar" :class="{ 'is-collapsed': props.collapsed }">
    <div class="sidebar-heading">
      <span class="sidebar-brand">CRM</span>
      <CalendarIcon class="sidebar-bell" name="bell" />
    </div>

    <nav class="sidebar-navigation" :aria-label="text.schedules">
      <RouterLink class="sidebar-item" :to="{ name: 'workspace-status' }" :aria-label="text.home">
        <CalendarIcon name="home" />
        <span class="sidebar-label">{{ text.home }}</span>
      </RouterLink>
      <RouterLink
        class="sidebar-item is-active"
        :to="{ name: 'schedule', query: route.query }"
        :aria-label="text.shifts"
        aria-current="page"
      >
        <CalendarIcon name="calendar" />
        <span class="sidebar-label">{{ text.shifts }}</span>
      </RouterLink>
    </nav>

    <div class="sidebar-footer">
      <div class="sidebar-languages" role="group" :aria-label="text.language">
        <button
          type="button"
          :aria-label="russianLanguageName"
          :aria-pressed="locale === 'ru'"
          lang="ru"
          @click="$emit('locale', 'ru')"
        >
          RU
        </button>
        <button
          type="button"
          aria-label="English"
          :aria-pressed="locale === 'en'"
          lang="en"
          @click="$emit('locale', 'en')"
        >
          EN
        </button>
      </div>
      <button
        class="sidebar-item sidebar-collapse"
        type="button"
        :aria-expanded="!props.collapsed"
        :aria-label="props.collapsed ? text.expandSidebar : text.collapseSidebar"
        @click="$emit('toggle')"
      >
        <CalendarIcon name="sidebar" />
        <span class="sidebar-label">{{ text.collapseSidebar }}</span>
      </button>
    </div>
  </aside>
</template>

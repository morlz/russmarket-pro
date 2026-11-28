import { computed, ref, watchEffect } from 'vue'
import type { CalendarLocale } from '../domain/calendar'
import { calendarEnglish } from './en'
import { calendarRussian } from './ru'

const storageKey = 'russmarket.schedule.locale'
const locale = ref<CalendarLocale>(storedLocale())

function storedLocale(): CalendarLocale {
  try {
    return localStorage.getItem(storageKey) === 'en' ? 'en' : 'ru'
  } catch {
    return 'ru'
  }
}

function setLocale(value: CalendarLocale): void {
  locale.value = value

  try {
    localStorage.setItem(storageKey, value)
  } catch {
    // Restricted storage still permits changing language within the current session.
  }
}

export function useScheduleLocale() {
  const text = computed(() => (locale.value === 'ru' ? calendarRussian : calendarEnglish))

  watchEffect(() => {
    document.documentElement.lang = locale.value
  })

  return { locale, text, setLocale }
}

export function formatDuration(minutes: number, text: Pick<typeof calendarEnglish, 'hour' | 'minute'>): string {
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60

  if (!hours) return `${remainder} ${text.minute}`

  const hourLabel = `${hours} ${text.hour}`
  return remainder ? `${hourLabel} ${remainder} ${text.minute}` : hourLabel
}

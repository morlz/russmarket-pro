import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { calendarRange, isCalendarDate, movePeriod, sameCalendarRange, today } from './domain/calendar'
import type { CalendarMode, CalendarRange } from './domain/calendar'

export function useSchedulePeriod(revealDate: () => void) {
  const route = useRoute()
  const router = useRouter()
  const anchor = computed(() => {
    const date = route.query['date']
    return isCalendarDate(date) ? date : today()
  })
  const mode = computed<CalendarMode>(() => (route.query['view'] === 'month' ? 'month' : 'week'))
  const range = computed<CalendarRange>((previous) => {
    const next = calendarRange(anchor.value, mode.value)
    return previous && sameCalendarRange(previous, next) ? previous : next
  })
  const previousDate = computed(() => movePeriod(anchor.value, mode.value, -1))
  const nextDate = computed(() => movePeriod(anchor.value, mode.value, 1))
  const canGoPrevious = computed(() => previousDate.value !== anchor.value)
  const canGoNext = computed(() => nextDate.value !== anchor.value)

  function showPeriod(date: string, view: CalendarMode): void {
    if (date === anchor.value && view === mode.value) return
    void router.replace({ query: { ...route.query, date, view } })
  }

  function step(direction: -1 | 1): void {
    showPeriod(direction === -1 ? previousDate.value : nextDate.value, mode.value)
  }

  function goToday(): void {
    const currentDate = today()
    if (anchor.value === currentDate) revealDate()
    else showPeriod(currentDate, mode.value)
  }

  return { anchor, mode, range, canGoPrevious, canGoNext, showPeriod, step, goToday }
}

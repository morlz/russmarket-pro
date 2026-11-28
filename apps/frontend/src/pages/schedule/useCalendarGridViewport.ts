import { nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import type { CalendarMode } from './domain/calendar'
import { cellKey } from './domain/draft'
import type { CellAddress } from './domain/draft'

export function useCalendarGridViewport(date: () => string, mode: () => CalendarMode) {
  const grid = useTemplateRef<HTMLDivElement>('grid')
  const focusKey = ref<string | null>(null)

  function revealDate(): void {
    const pane = grid.value
    const employee = pane?.querySelector('thead .sticky-employee')
    const day = pane?.querySelector(`thead [data-date="${CSS.escape(date())}"]`)
    if (!pane || !employee || !day) return

    const leftEdge = employee.getBoundingClientRect().right
    const rightEdge = pane.getBoundingClientRect().right
    const { left, right } = day.getBoundingClientRect()

    if (left < leftEdge) pane.scrollLeft += left - leftEdge
    else if (right > rightEdge) pane.scrollLeft += right - rightEdge
  }

  async function focusCell(address: CellAddress): Promise<void> {
    const key = cellKey(address)
    focusKey.value = key

    await nextTick()
    if (focusKey.value !== key) return

    const cell = grid.value?.querySelector<HTMLButtonElement>(`[data-cell-key="${CSS.escape(key)}"]`)
    cell?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    cell?.focus({ preventScroll: true })
  }

  onMounted(revealDate)
  watch([date, mode], revealDate, { flush: 'post' })

  return { focusKey, focusCell, revealDate }
}

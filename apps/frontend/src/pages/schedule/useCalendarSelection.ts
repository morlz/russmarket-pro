import { computed, shallowRef, watch } from 'vue'
import type { ComputedRef } from 'vue'
import { cellKey, rectangle } from './domain/draft.ts'
import type { CellAddress } from './domain/draft'

export function useCalendarSelection(
  employeeIds: ComputedRef<readonly string[]>,
  days: ComputedRef<readonly string[]>
) {
  const selected = shallowRef<ReadonlyMap<string, CellAddress>>(new Map())
  const anchor = shallowRef<CellAddress | null>(null)
  const employeeCount = computed(() => new Set([...selected.value.values()].map(({ employeeId }) => employeeId)).size)
  const dayCount = computed(() => new Set([...selected.value.values()].map(({ date }) => date)).size)

  function clear(): void {
    selected.value = new Map()
    anchor.value = null
  }

  function select(address: CellAddress, extend: boolean): void {
    if (extend && anchor.value) {
      selected.value = new Map(
        rectangle(anchor.value, address, employeeIds.value, days.value).map((cell) => [cellKey(cell), cell])
      )
      return
    }

    const key = cellKey(address)
    const next = new Map(selected.value)

    if (next.has(key)) next.delete(key)
    else next.set(key, address)

    selected.value = next
    anchor.value = address
  }

  function setSingle(address: CellAddress): void {
    selected.value = new Map([[cellKey(address), address]])
    anchor.value = address
  }

  function extend(from: CellAddress, to: CellAddress): void {
    anchor.value ??= from
    select(to, true)
  }

  watch(days, clear)
  watch(employeeIds, (ids) => {
    const visible = new Set(ids)
    const filtered = [...selected.value].filter(([, { employeeId }]) => visible.has(employeeId))

    if (filtered.length !== selected.value.size) selected.value = new Map(filtered)
    if (anchor.value && !visible.has(anchor.value.employeeId)) anchor.value = null
  })

  return { selected, employeeCount, dayCount, clear, select, setSingle, extend }
}

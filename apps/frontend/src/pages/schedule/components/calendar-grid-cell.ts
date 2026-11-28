import type { CellAddress } from '../domain/draft'

export interface CalendarGridCell {
  address: CellAddress
  key: string
  time: string
  duration: string
  tone: string
  assigned: boolean
  label: string
}

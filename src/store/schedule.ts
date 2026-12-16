import { create } from 'zustand'
import { Schedule, ViewMode, PlanViewMode } from '@/types'

interface ScheduleStore {
  schedules: Schedule[]
  viewMode: ViewMode
  planViewMode: PlanViewMode
  currentDate: Date
  selectedSchedule: Schedule | null
  setSchedules: (schedules: Schedule[]) => void
  addSchedule: (schedule: Schedule) => void
  updateSchedule: (schedule: Schedule) => void
  removeSchedule: (id: number) => void
  setViewMode: (mode: ViewMode) => void
  setViewModeAndDate: (mode: ViewMode, date: Date) => void
  setPlanViewMode: (mode: PlanViewMode) => void
  setCurrentDate: (date: Date) => void
  setSelectedSchedule: (schedule: Schedule | null) => void
  navigatePrev: () => void
  navigateNext: () => void
  navigateToday: () => void
}

export const useScheduleStore = create<ScheduleStore>((set, get) => ({
  schedules: [],
  viewMode: 'DAY',
  planViewMode: 'DS',
  currentDate: new Date(),
  selectedSchedule: null,
  setSchedules: (schedules) => set({ schedules }),
  addSchedule: (schedule) => set((s) => ({ schedules: [...s.schedules, schedule] })),
  updateSchedule: (schedule) =>
    set((s) => ({ schedules: s.schedules.map((sc) => (sc.id === schedule.id ? schedule : sc)) })),
  removeSchedule: (id) =>
    set((s) => ({ schedules: s.schedules.filter((sc) => sc.id !== id) })),
  setViewMode: (mode) => set({ viewMode: mode }),
  setViewModeAndDate: (mode, date) => set({ viewMode: mode, currentDate: date }),
  setPlanViewMode: (mode) => set({ planViewMode: mode }),
  setCurrentDate: (date) => set({ currentDate: date }),
  setSelectedSchedule: (schedule) => set({ selectedSchedule: schedule }),
  navigatePrev: () => {
    const { viewMode, currentDate } = get()
    const d = new Date(currentDate)
    if (viewMode === 'DAY' || viewMode === 'WEEK') d.setDate(d.getDate() - 1)
    else if (viewMode === 'MONTH') d.setMonth(d.getMonth() - 1)
    else d.setFullYear(d.getFullYear() - 1)
    set({ currentDate: d })
  },
  navigateNext: () => {
    const { viewMode, currentDate } = get()
    const d = new Date(currentDate)
    if (viewMode === 'DAY' || viewMode === 'WEEK') d.setDate(d.getDate() + 1)
    else if (viewMode === 'MONTH') d.setMonth(d.getMonth() + 1)
    else d.setFullYear(d.getFullYear() + 1)
    set({ currentDate: d })
  },
  navigateToday: () => set({ currentDate: new Date() }),
}))

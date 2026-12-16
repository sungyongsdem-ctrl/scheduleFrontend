'use client'

import { useEffect, useState, type DragEvent } from 'react'
import axios from 'axios'
import { Schedule, ScheduleTodoStatus } from '@/types'
import { useAuthStore } from '@/store/auth'
import { scheduleApi, scheduleTodoApi } from '@/lib/api'
import { useTranslation } from '@/lib/i18n'
import ScheduleCard from './ScheduleCard'
import ScheduleEditModal from './ScheduleEditModal'
import ScheduleTodoManager from './ScheduleTodoManager'
import ChatDrawer from '../chat/ChatDrawer'

interface Props {
  schedules: Schedule[]
  onSelectSchedule: (schedule: Schedule) => void
  onRefresh: () => Promise<void>
}

function getStartMinute(startTime?: string): number {
  const match = startTime?.match(/^\s*(\d{1,2}):(\d{2})(?::\d{2})?\s*$/)
  if (!match) return 0

  const hour = Number(match[1])
  const minute = Number(match[2])
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return 0

  return hour * 60 + minute
}

export default function ScheduleDailyList({ schedules, onSelectSchedule, onRefresh }: Props) {
  const t = useTranslation()
  const currentUser = useAuthStore((state) => state.user)
  const [editingSchedule, setEditingSchedule] = useState<Schedule | null>(null)
  const [todoSchedule, setTodoSchedule] = useState<Schedule | null>(null)
  const [invitingSchedule, setInvitingSchedule] = useState<Schedule | null>(null)
  const [draggedScheduleId, setDraggedScheduleId] = useState<number | null>(null)
  const [movingScheduleId, setMovingScheduleId] = useState<number | null>(null)
  const [moveError, setMoveError] = useState('')
  const [todoStatuses, setTodoStatuses] = useState<Record<number, ScheduleTodoStatus>>({})
  const [todoStatusError, setTodoStatusError] = useState('')
  const [todoStatusRefresh, setTodoStatusRefresh] = useState(0)
  const schedulesByHour = Array.from({ length: 24 }, () => [] as Schedule[])

  const scheduleIdsKey = schedules.map((schedule) => schedule.id).join(',')
  const getErrorMessage = (error: unknown, fallback: string) =>
    axios.isAxiosError<{ message?: unknown }>(error)
      && typeof error.response?.data?.message === 'string'
      ? error.response.data.message
      : fallback

  useEffect(() => {
    const scheduleIds = scheduleIdsKey
      ? scheduleIdsKey.split(',').map(Number)
      : []
    let active = true
    setTodoStatuses({})
    setTodoStatusError('')
    if (scheduleIds.length === 0) return () => { active = false }

    scheduleTodoApi.getStatuses(scheduleIds)
      .then(({ data }) => {
        if (!active) return
        const nextStatuses: Record<number, ScheduleTodoStatus> = {}
        data.forEach((status) => { nextStatuses[status.scheduleId] = status })
        setTodoStatuses(nextStatuses)
      })
      .catch((error: unknown) => {
        if (active) setTodoStatusError(getErrorMessage(error, '할일 상태를 불러오지 못했습니다'))
      })
    return () => { active = false }
  }, [scheduleIdsKey, todoStatusRefresh])

  const closeTodoManager = () => {
    setTodoSchedule(null)
    setTodoStatusRefresh((previous) => previous + 1)
  }

  const moveScheduleToHour = async (scheduleId: number, hour: number) => {
    const schedule = schedules.find((item) => item.id === scheduleId)
    if (!schedule || schedule.createdBy.id !== currentUser?.id || movingScheduleId !== null) return

    const startMinute = getStartMinute(schedule.startTime)
    const endMinute = getStartMinute(schedule.endTime ?? schedule.startTime)
    const offset = hour * 60 - Math.floor(startMinute / 60) * 60
    if (offset === 0) return

    const nextStartMinute = startMinute + offset
    const nextEndMinute = endMinute + offset

    if (
      nextStartMinute < 0
      || nextStartMinute >= 24 * 60
      || nextEndMinute < 0
      || nextEndMinute >= 24 * 60
    ) {
      setMoveError('하루 범위를 벗어나도록 이동할 수 없습니다')
      return
    }

    const formatTime = (minute: number) =>
      `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`

    setMoveError('')
    setMovingScheduleId(schedule.id)
    try {
      await scheduleApi.update(schedule.id, {
        title: schedule.title,
        description: schedule.description ?? '',
        startTime: formatTime(nextStartMinute),
        endTime: formatTime(nextEndMinute),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      })
      await onRefresh()
    } catch (error: unknown) {
      setMoveError(getErrorMessage(error, '일정 시간을 변경하지 못했습니다'))
    } finally {
      setMovingScheduleId(null)
    }
  }

  const handleDragStart = (schedule: Schedule, event: DragEvent<HTMLDivElement>) => {
    setMoveError('')
    setDraggedScheduleId(schedule.id)
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', String(schedule.id))
  }

  const handleDrop = (hour: number, event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    const scheduleId = Number(event.dataTransfer.getData('text/plain')) || draggedScheduleId
    setDraggedScheduleId(null)
    if (scheduleId !== null) void moveScheduleToHour(scheduleId, hour)
  }

  schedules
    .map((schedule, index) => ({ schedule, index, minute: getStartMinute(schedule.startTime) }))
    .sort((a, b) => a.minute - b.minute || a.index - b.index)
    .forEach(({ schedule, minute }) => {
      schedulesByHour[Math.floor(minute / 60)].push(schedule)
    })

  return (
    <div>
      {schedules.length === 0 && (
        <div className="mb-3 text-center text-sm text-gray-400">
          <p>{t('이 기간에 일정이 없습니다')}</p>
          <p className="mt-1 text-xs">{t('+ 버튼으로 일정을 추가하세요')}</p>
        </div>
      )}
      <div className="divide-y divide-gray-200">
        {schedulesByHour.map((hourSchedules, hour) => (
          <div
            key={hour}
            className={`grid min-h-16 grid-cols-[3.5rem_minmax(0,1fr)] ${
              draggedScheduleId !== null ? 'rounded-lg hover:bg-sapphire-50' : ''
            }`}
            onDragOver={(event) => {
              if (draggedScheduleId === null) return
              event.preventDefault()
              event.dataTransfer.dropEffect = 'move'
            }}
            onDrop={(event) => handleDrop(hour, event)}
          >
            <div className="border-r border-gray-200 py-3 pr-2 text-right text-xs font-medium text-gray-500">
              {String(hour).padStart(2, '0')}:00
            </div>
            <div className="min-w-0 space-y-2 py-2 pl-3">
              {hourSchedules.map((schedule) => (
                <ScheduleCard
                  key={schedule.id}
                  schedule={schedule}
                  todoStatus={todoStatuses[schedule.id] ?? null}
                  onSelect={() => onSelectSchedule(schedule)}
                  onRefresh={onRefresh}
                  onDragStart={
                    schedule.createdBy.id === currentUser?.id && movingScheduleId === null
                      ? (event) => handleDragStart(schedule, event)
                      : undefined
                  }
                  onDragEnd={() => setDraggedScheduleId(null)}
                  onEdit={
                    schedule.createdBy.id === currentUser?.id
                      ? () => setEditingSchedule(schedule)
                      : undefined
                  }
                  onInvite={
                    schedule.createdBy.id === currentUser?.id
                      ? () => setInvitingSchedule(schedule)
                      : undefined
                  }
                  onTodos={() => setTodoSchedule(schedule)}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      {moveError && (
        <p role="alert" className="mt-3 text-center text-sm text-red-500">
          {t(moveError)}
        </p>
      )}
      {todoStatusError && (
        <p role="alert" className="mt-3 text-center text-sm text-red-500">
          {t(todoStatusError)}
        </p>
      )}
      {editingSchedule && (
        <ScheduleEditModal
          schedule={editingSchedule}
          onClose={() => setEditingSchedule(null)}
          onUpdated={onRefresh}
        />
      )}
      {todoSchedule && (
        <ScheduleTodoManager
          schedule={todoSchedule}
          onClose={closeTodoManager}
        />
      )}
      {invitingSchedule && (
        <ChatDrawer
          schedule={invitingSchedule}
          initialInvite
          onInviteSuccess={() => { void onRefresh() }}
          onClose={() => setInvitingSchedule(null)}
        />
      )}
    </div>
  )
}

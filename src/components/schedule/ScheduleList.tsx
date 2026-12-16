'use client'

import { useState } from 'react'
import { Schedule } from '@/types'
import ScheduleCard from './ScheduleCard'
import { useTranslation } from '@/lib/i18n'

interface Props {
  schedules: Schedule[]
  onSelectSchedule: (schedule: Schedule) => void
  onRefresh: () => void
}

const TYPE_LABELS = {
  DAILY: '일일',
  PERIOD: '기간',
  RECURRING: '반복',
  SPECIAL: '특별',
}

interface ScheduleTreeNodeProps {
  schedule: Schedule
  childrenByParent: Map<number, Schedule[]>
  expanded: Set<number>
  onToggle: (scheduleId: number) => void
  onSelectSchedule: (schedule: Schedule) => void
  onRefresh: () => void
  depth: number
}

function ScheduleTreeNode({
  schedule,
  childrenByParent,
  expanded,
  onToggle,
  onSelectSchedule,
  onRefresh,
  depth,
}: ScheduleTreeNodeProps) {
  const t = useTranslation()
  const children = childrenByParent.get(schedule.id) ?? []
  const isExpanded = expanded.has(schedule.id)

  return (
    <div className={depth > 0 ? 'ml-6' : ''}>
      <div className="flex items-start gap-2">
        {children.length > 0 ? (
          <button
            type="button"
            onClick={() => onToggle(schedule.id)}
            aria-label={t(isExpanded ? '하위 일정 접기' : '하위 일정 펼치기')}
            aria-expanded={isExpanded}
            className="mt-4 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-lg font-semibold text-gray-500 hover:bg-gray-100"
          >
            {isExpanded ? '-' : '+'}
          </button>
        ) : depth > 0 ? (
          <span className="w-8 shrink-0" aria-hidden="true" />
        ) : null}
        <div className="min-w-0 flex-1">
          <ScheduleCard
            schedule={schedule}
            onSelect={() => onSelectSchedule(schedule)}
            onRefresh={onRefresh}
          />
        </div>
      </div>
      {children.length > 0 && isExpanded && (
        <div className="ml-8 mt-2 space-y-2 border-l-2 border-sapphire-200 pl-3">
          {children.map((child) => (
            <ScheduleTreeNode
              key={child.id}
              schedule={child}
              childrenByParent={childrenByParent}
              expanded={expanded}
              onToggle={onToggle}
              onSelectSchedule={onSelectSchedule}
              onRefresh={onRefresh}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default function ScheduleList({ schedules, onSelectSchedule, onRefresh }: Props) {
  const t = useTranslation()
  const [expanded, setExpanded] = useState<Set<number>>(new Set())

  if (schedules.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-gray-400">
        <svg className="w-16 h-16 mb-3 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1}
            d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        <p className="text-sm">{t('이 기간에 일정이 없습니다')}</p>
        <p className="text-xs mt-1">{t('+ 버튼으로 일정을 추가하세요')}</p>
      </div>
    )
  }

  const scheduleById = new Map(schedules.map((schedule) => [schedule.id, schedule]))
  const childrenByParent = new Map<number, Schedule[]>()
  schedules.forEach((schedule) => {
    if (schedule.parentId == null || !scheduleById.has(schedule.parentId)) return
    const siblings = childrenByParent.get(schedule.parentId) ?? []
    siblings.push(schedule)
    childrenByParent.set(schedule.parentId, siblings)
  })
  const roots = schedules.filter(
    (schedule) => schedule.parentId == null || !scheduleById.has(schedule.parentId)
  )
  const toggleSchedule = (scheduleId: number) => {
    setExpanded((previous) => {
      const next = new Set(previous)
      if (next.has(scheduleId)) next.delete(scheduleId)
      else next.add(scheduleId)
      return next
    })
  }

  return (
    <div className="space-y-3">
      {roots.map((schedule) => (
        <ScheduleTreeNode
          key={schedule.id}
          schedule={schedule}
          childrenByParent={childrenByParent}
          expanded={expanded}
          onToggle={toggleSchedule}
          onSelectSchedule={onSelectSchedule}
          onRefresh={onRefresh}
          depth={0}
        />
      ))}
    </div>
  )
}

export { TYPE_LABELS }

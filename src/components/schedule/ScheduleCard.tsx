'use client'

import type { DragEvent } from 'react'
import { Schedule, ScheduleTodoStatus } from '@/types'
import { format, parseISO } from 'date-fns'
import { enUS, ko } from 'date-fns/locale'
import { useLanguageStore } from '@/store/language'
import { useTranslation } from '@/lib/i18n'

interface Props {
  schedule: Schedule
  onSelect: () => void
  onRefresh: () => void
  onEdit?: () => void
  onInvite?: () => void
  onTodos?: () => void
  todoStatus?: ScheduleTodoStatus | null
  onDragStart?: (event: DragEvent<HTMLDivElement>) => void
  onDragEnd?: () => void
}

const TYPE_CONFIG = {
  DAILY:     { label: '일일', className: 'badge-daily',     color: '#3b5bf7' },
  PERIOD:    { label: '기간', className: 'badge-period',    color: '#7c3aed' },
  RECURRING: { label: '반복', className: 'badge-recurring', color: '#9333ea' },
  SPECIAL:   { label: '특별', className: 'badge-special',   color: '#ec4899' },
}

function getDaysRemainingUtc(endDate: string): number | null {
  const date = endDate.slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null

  const endDateUtc = Date.parse(`${date}T00:00:00.000Z`)
  if (!Number.isFinite(endDateUtc) || new Date(endDateUtc).toISOString().slice(0, 10) !== date) {
    return null
  }

  const now = new Date()
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  const daysRemaining = (endDateUtc - todayUtc) / 86_400_000
  return daysRemaining > 0 ? daysRemaining : null
}

export default function ScheduleCard({
  schedule,
  onSelect,
  onEdit,
  onInvite,
  onTodos,
  todoStatus,
  onDragStart,
  onDragEnd,
}: Props) {
  const language = useLanguageStore((state) => state.language)
  const t = useTranslation()
  const dateLocale = language === 'ko' ? ko : enUS
  const cfg = TYPE_CONFIG[schedule.type]
  const color = schedule.color || cfg.color
  const daysRemaining = schedule.endDate ? getDaysRemainingUtc(schedule.endDate) : null
  const todoIconColor = todoStatus === null
    ? 'text-gray-400'
    : todoStatus && todoStatus.todoCount > todoStatus.completedCount
      ? 'text-red-500'
      : 'text-sapphire-700'

  return (
    <div
      className={`card p-4 cursor-pointer hover:shadow-md transition-all active:scale-[0.99] ${
        onDragStart ? 'cursor-grab active:cursor-grabbing' : ''
      }`}
      draggable={Boolean(onDragStart)}
      title={onDragStart ? t('끌어서 시간 변경') : undefined}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onSelect}
    >
      <div className="flex items-start gap-3">
        {/* Color strip */}
        <div className="w-1 rounded-full self-stretch min-h-[40px]" style={{ backgroundColor: color }} />

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${cfg.className}`}>
              {t(cfg.label)}
            </span>
            {schedule.participants.length > 1 && (
              <span className="text-[10px] bg-green-100 text-green-700 border border-green-200 font-semibold px-2 py-0.5 rounded-full">
                {t('그룹')}
              </span>
            )}
            {schedule.type === 'PERIOD' && schedule.progress !== undefined && (
              <span className="ml-auto text-xs font-bold text-sapphire-600">{schedule.progress}%</span>
            )}
          </div>

          <h3 className="font-semibold text-gray-800 truncate">{schedule.title}</h3>

          <div className="flex items-center gap-2 mt-1 text-xs text-gray-500">
            <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span>
              {format(parseISO(schedule.startDate), language === 'ko' ? 'MM/dd' : 'MMM d', { locale: dateLocale })}
              {schedule.startTime && ` ${schedule.startTime}`}
              {schedule.endDate && schedule.endDate !== schedule.startDate && (
                <> ~ {format(parseISO(schedule.endDate), language === 'ko' ? 'MM/dd' : 'MMM d', { locale: dateLocale })}
                  {schedule.endTime && ` ${schedule.endTime}`}
                </>
              )}
              {daysRemaining !== null && ` (${t('D{days}일', { days: daysRemaining })})`}
            </span>
          </div>

          {schedule.location && (
            <div className="flex items-center gap-1 mt-0.5 text-xs text-gray-500">
              <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span className="truncate">{schedule.location}</span>
            </div>
          )}

          {schedule.type === 'PERIOD' && schedule.progress !== undefined && (
            <div className="mt-2">
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${schedule.progress}%` }} />
              </div>
            </div>
          )}

          {schedule.participants.length > 0 && (
            <div className="flex items-center gap-1 mt-2">
              <div className="flex -space-x-1">
                {schedule.participants.slice(0, 4).map((p) => (
                  <div
                    key={p.id}
                    className="w-5 h-5 rounded-full bg-sapphire-200 border-2 border-white flex items-center justify-center text-[8px] text-sapphire-700 font-bold"
                    title={p.name}
                  >
                    {p.name[0]}
                  </div>
                ))}
                {schedule.participants.length > 4 && (
                  <div className="w-5 h-5 rounded-full bg-gray-200 border-2 border-white flex items-center justify-center text-[8px] text-gray-600">
                    +{schedule.participants.length - 4}
                  </div>
                )}
              </div>
              {schedule.chatRoomId && (
                <svg className="w-3.5 h-3.5 text-green-500 ml-1" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z" />
                </svg>
              )}
            </div>
          )}
        </div>

        <div className="mt-1 flex shrink-0 items-center gap-2">
          {onInvite && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                onInvite()
              }}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-sapphire-700 hover:bg-sapphire-50"
              aria-label={t('친구 추가')}
              title={t('친구 추가')}
            >
              <i className="fa fa-user-plus text-lg" aria-hidden="true" />
            </button>
          )}
          {onEdit && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                onEdit()
              }}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-sapphire-700 hover:bg-sapphire-50"
              aria-label={t('일정 수정')}
              title={t('일정 수정')}
            >
              <i className="fa fa-pencil text-lg" aria-hidden="true" />
            </button>
          )}
          {onTodos && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                onTodos()
              }}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-sapphire-700 hover:bg-sapphire-50"
              aria-label={t('할일 관리')}
              title={t('할일 관리')}
            >
              <i className={`fa fa-list-alt text-lg ${todoIconColor}`} aria-hidden="true" />
            </button>
          )}
          <svg className="w-5 h-5 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </div>
      </div>
    </div>
  )
}

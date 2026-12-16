'use client'

import { Schedule } from '@/types'
import { format, parseISO } from 'date-fns'
import { enUS, ko } from 'date-fns/locale'
import { useLanguageStore } from '@/store/language'
import { useTranslation } from '@/lib/i18n'

interface Props {
  schedules: Schedule[]
  onSelectDate: (date: string) => void
}

interface ScheduleDateGroup {
  title: string
  dates: string[]
}

function groupByTitle(schedules: Schedule[]): ScheduleDateGroup[] {
  const datesByTitle = new Map<string, Set<string>>()
  schedules.forEach((schedule) => {
    const dates = datesByTitle.get(schedule.title) ?? new Set<string>()
    dates.add(schedule.startDate)
    datesByTitle.set(schedule.title, dates)
  })

  return Array.from(datesByTitle, ([title, dates]) => ({
    title,
    dates: Array.from(dates).sort(),
  })).sort((a, b) => a.dates[0].localeCompare(b.dates[0]) || a.title.localeCompare(b.title))
}

export default function ScheduleLifeList({ schedules, onSelectDate }: Props) {
  const language = useLanguageStore((state) => state.language)
  const dateLocale = language === 'ko' ? ko : enUS
  const t = useTranslation()
  const groups = groupByTitle(schedules)

  if (groups.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-gray-400">
        <p className="text-sm">{t('이 기간에 일정이 없습니다')}</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {groups.map(({ title, dates }) => (
        <section key={title} className="card p-4">
          <h2 className="font-semibold text-gray-800">{title}</h2>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
            {dates.map((date) => (
              <li key={date}>
                <button
                  type="button"
                  onClick={() => onSelectDate(date)}
                  className="text-sm font-medium text-sapphire-700 underline decoration-sapphire-300 underline-offset-2 hover:text-sapphire-900"
                >
                  {format(parseISO(date), language === 'ko' ? 'M월 d일' : 'MMM d', { locale: dateLocale })}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

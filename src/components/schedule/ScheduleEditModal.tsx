'use client'

import { type FormEvent, useState } from 'react'
import axios from 'axios'
import { Schedule } from '@/types'
import { scheduleApi } from '@/lib/api'
import { useTranslation } from '@/lib/i18n'

interface Props {
  schedule: Schedule
  onClose: () => void
  onUpdated: () => Promise<void>
}

export default function ScheduleEditModal({ schedule, onClose, onUpdated }: Props) {
  const t = useTranslation()
  const [title, setTitle] = useState(schedule.title)
  const [description, setDescription] = useState(schedule.description ?? '')
  const [startTime, setStartTime] = useState(schedule.startTime?.slice(0, 5) || '00:00')
  const [endTime, setEndTime] = useState(schedule.endTime?.slice(0, 5) || '00:00')
  const [loading, setLoading] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!title.trim()) {
      setError('제목을 입력하세요')
      return
    }

    setLoading(true)
    setError('')
    try {
      await scheduleApi.update(schedule.id, {
        title: title.trim(),
        description,
        startTime,
        endTime,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      })
      await onUpdated()
      onClose()
    } catch (e: unknown) {
      const message = axios.isAxiosError(e)
        ? e.response?.data?.message || e.response?.statusText
        : undefined
      setError(message || '일정 수정 실패')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!window.confirm(t('“{title}” 일정을 삭제할까요?', { title: schedule.title }))) return

    setDeleting(true)
    setError('')
    try {
      await scheduleApi.delete(schedule.id)
      await onUpdated()
      onClose()
    } catch (e: unknown) {
      const message = axios.isAxiosError(e)
        ? e.response?.data?.message || e.response?.statusText
        : undefined
      setError(message || '일정 삭제 실패')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end">
      <button
        type="button"
        aria-label={t('일정 수정 창 닫기')}
        className="absolute inset-0 bg-black/40"
        onClick={onClose}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="schedule-edit-title"
        className="relative max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-white px-5 pb-6 pt-4"
      >
        <div className="mb-4 flex items-center justify-between border-b border-gray-100 pb-3">
          <h2 id="schedule-edit-title" className="text-lg font-bold text-gray-800">
            {t('일정 수정')}
          </h2>
          <button
            type="button"
            aria-label={t('일정 수정 창 닫기')}
            className="text-gray-400 hover:text-gray-600"
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="schedule-edit-title-input" className="mb-1 block text-xs font-semibold text-gray-500">
              {t('제목 *')}
            </label>
            <input
              id="schedule-edit-title-input"
              className="input-field"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={200}
              required
            />
          </div>

          <div>
            <label htmlFor="schedule-edit-description" className="mb-1 block text-xs font-semibold text-gray-500">
              {t('설명')}
            </label>
            <textarea
              id="schedule-edit-description"
              className="input-field h-24 resize-none"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={1000}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="schedule-edit-start-time" className="mb-1 block text-xs font-semibold text-gray-500">
                {t('시작시간')}
              </label>
              <input
                id="schedule-edit-start-time"
                type="time"
                className="input-field"
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
                required
              />
            </div>
            <div>
              <label htmlFor="schedule-edit-end-time" className="mb-1 block text-xs font-semibold text-gray-500">
                {t('종료시간')}
              </label>
              <input
                id="schedule-edit-end-time"
                type="time"
                className="input-field"
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
                required
              />
            </div>
          </div>

          {error && <p role="alert" className="text-sm text-red-500">{t(error)}</p>}

          <div className="flex flex-col gap-3 pt-1">
            <button
              type="button"
              className="self-start text-sm font-medium text-red-600 hover:text-red-700 disabled:opacity-50"
              onClick={() => void handleDelete()}
              disabled={loading || deleting}
            >
              <i className="fa fa-trash mr-2" aria-hidden="true" />
              {t(deleting ? '삭제 중...' : '일정 삭제')}
            </button>
            <div className="flex gap-3">
              <button type="button" className="btn-secondary flex-1" onClick={onClose} disabled={loading || deleting}>
                {t('취소')}
              </button>
              <button type="submit" className="btn-primary flex-1" disabled={loading || deleting}>
                {t(loading ? '저장 중...' : '수정 저장')}
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  )
}

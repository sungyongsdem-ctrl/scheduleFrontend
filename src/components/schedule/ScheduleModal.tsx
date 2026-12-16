'use client'

import { useState } from 'react'
import { scheduleApi, friendApi, planApi } from '@/lib/api'
import { ScheduleType, RecurringType, FriendCandidate, JobTemplate } from '@/types'
import { useAuthStore } from '@/store/auth'
import { format } from 'date-fns'
import axios from 'axios'
import { useTranslation } from '@/lib/i18n'

interface Props {
  onClose: () => void
  onCreated: () => void
}

const COLORS = ['#3b5bf7', '#7c3aed', '#9333ea', '#ec4899', '#10b981', '#f59e0b', '#ef4444', '#06b6d4']

const TYPE_OPTIONS = [
  { value: 'DAILY', label: '일일 일정', desc: '특정 날짜의 일정' },
  { value: 'PERIOD', label: '기간 일정(프로젝트)', desc: '시작~종료 기간의 프로젝트' },
  { value: 'RECURRING', label: '반복 일정', desc: '주간/월간/연간 반복' },
  { value: 'SPECIAL', label: '특별 일정', desc: '생일, 기념일 등' },
]

export default function ScheduleModal({ onClose, onCreated }: Props) {
  const { isLoggedIn, _hydrated } = useAuthStore()
  const t = useTranslation()
  const [step, setStep] = useState<'form' | 'invite'>('form')
  const [keyword, setKeyword] = useState('')
  const [candidates, setCandidates] = useState<FriendCandidate[]>([])
  const [selectedUsers, setSelectedUsers] = useState<FriendCandidate[]>([])
  const [hasSearched, setHasSearched] = useState(false)
  const [searching, setSearching] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showPlanPicker, setShowPlanPicker] = useState(false)
  const [topLevelPlans, setTopLevelPlans] = useState<JobTemplate[]>([])
  const [selectedPlan, setSelectedPlan] = useState<JobTemplate | null>(null)
  const [candidatePlanSeq, setCandidatePlanSeq] = useState('')
  const [planLoading, setPlanLoading] = useState(false)
  const [planError, setPlanError] = useState('')

  const today = format(new Date(), 'yyyy-MM-dd')
  const [form, setForm] = useState({
    title: '',
    description: '',
    type: 'DAILY' as ScheduleType,
    startDate: today,
    endDate: today,
    startTime: '09:00',
    endTime: '18:00',
    recurringType: 'WR' as RecurringType,
    recurringEndDate: '',
    recurringWeekdays: ['MON'] as string[],
    repSpecialApplyDt1: '',
    repSpecialApplyDt2: '',
    repSpecialApplyDt3: '',
    location: '',
    color: COLORS[0],
  })

  const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }))

  const openPlanPicker = async () => {
    setShowPlanPicker(true)
    setPlanLoading(true)
    setPlanError('')
    try {
      const { data } = await planApi.getAll()
      setTopLevelPlans(data.filter((plan) => String(plan.UP_JOB_TMPLT_SEQ) === '0'))
      setCandidatePlanSeq(selectedPlan ? String(selectedPlan.JOB_TMPLT_SEQ) : '')
    } catch (e: unknown) {
      const message = axios.isAxiosError(e) ? e.response?.data?.message : undefined
      setPlanError(message || '최상위 계획 목록을 불러오지 못했습니다')
    } finally {
      setPlanLoading(false)
    }
  }

  const addSelectedPlan = () => {
    const plan = topLevelPlans.find((item) => String(item.JOB_TMPLT_SEQ) === candidatePlanSeq)
    if (!plan) {
      setPlanError('추가할 최상위 계획을 선택하세요')
      return
    }
    setSelectedPlan(plan)
    setShowPlanPicker(false)
  }

  const handleSubmit = async () => {
    if (_hydrated && !isLoggedIn) { setError('로그인 후 일정을 만들 수 있습니다'); return }
    if (!form.title.trim()) { setError('제목을 입력하세요'); return }
    if (form.type === 'RECURRING' && form.recurringType === 'WR' && form.recurringWeekdays.length === 0) {
      setError('반복 요일을 하나 이상 선택하세요')
      return
    }
    if (form.type === 'RECURRING' && ['MR', 'YR'].includes(form.recurringType)) {
      const selectedDates = [
        form.repSpecialApplyDt1,
        form.repSpecialApplyDt2,
        form.repSpecialApplyDt3,
      ].filter((date) => date !== '')
      if (selectedDates.length === 0) {
        setError('반복 날짜를 하나 이상 선택하세요')
        return
      }
      if (new Set(selectedDates).size !== selectedDates.length) {
        setError('반복 날짜는 서로 다른 날짜로 선택하세요')
        return
      }
    }
    setLoading(true)
    setError('')
    try {
      const payload = {
        ...form,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        invitedUserIds: selectedUsers.map((selectedUser) => selectedUser.id),
        jobTmpltSeq: selectedPlan ? String(selectedPlan.JOB_TMPLT_SEQ) : null,
        endDate: form.type === 'DAILY' ? form.startDate : form.endDate,
        recurringType: form.type === 'RECURRING' ? form.recurringType : undefined,
        recurringEndDate: form.type === 'RECURRING' ? form.recurringEndDate : undefined,
        recurringWeekdays: form.type === 'RECURRING' && form.recurringType === 'WR'
          ? form.recurringWeekdays
          : [],
        repSpecialApplyDt1: form.type === 'RECURRING' && ['MR', 'YR'].includes(form.recurringType)
          ? form.repSpecialApplyDt1.replaceAll('-', '')
          : null,
        repSpecialApplyDt2: form.type === 'RECURRING' && ['MR', 'YR'].includes(form.recurringType)
          ? form.repSpecialApplyDt2.replaceAll('-', '')
          : null,
        repSpecialApplyDt3: form.type === 'RECURRING' && ['MR', 'YR'].includes(form.recurringType)
          ? form.repSpecialApplyDt3.replaceAll('-', '')
          : null,
      }
      await scheduleApi.create(payload)
      onCreated()
      onClose()
    } catch (e: unknown) {
      if (axios.isAxiosError(e)) {
        const msg = e.response?.data?.message || e.response?.statusText || '일정 생성 실패'
        setError(msg)
      } else {
        setError('일정 생성 실패')
      }
    } finally {
      setLoading(false)
    }
  }

  const goToInvite = () => {
    if (_hydrated && !isLoggedIn) { setError('로그인 후 이용할 수 있습니다'); return }
    if (!form.title.trim()) { setError('제목을 입력하세요'); return }
    setError('')
    setStep('invite')
  }

  const searchUsers = async () => {
    const query = keyword.trim()
    if (!query) {
      setError('이름 또는 아이디를 입력하세요')
      return
    }

    setSearching(true)
    setError('')
    setHasSearched(false)
    setCandidates([])
    try {
      const res = await friendApi.search(query)
      setCandidates(res.data)
      setHasSearched(true)
    } catch (e: unknown) {
      if (axios.isAxiosError(e)) {
        setError(e.response?.data?.message || '사용자 검색에 실패했습니다')
      } else {
        setError('사용자 검색에 실패했습니다')
      }
    } finally {
      setSearching(false)
    }
  }

  const toggleUser = (candidate: FriendCandidate) =>
    setSelectedUsers((previous) =>
      previous.some((user) => user.id === candidate.id)
        ? previous.filter((user) => user.id !== candidate.id)
        : [...previous, candidate]
    )

  return (
    <div className="fixed inset-0 z-50 flex items-end">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full bg-white rounded-t-3xl max-h-[90vh] flex flex-col">
        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full bg-gray-300" />
        </div>

        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-800">
            {t(step === 'form' ? '일정 만들기' : '친구 초대')}
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="overflow-y-auto flex-1 px-5 py-4">
          {_hydrated && !isLoggedIn && (
            <div className="mb-4 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center gap-2">
              <svg className="w-5 h-5 text-amber-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              </svg>
              <p className="text-sm text-amber-700 font-medium">
                {t('일정을 저장하려면 관리 탭에서 로그인이 필요합니다')}
              </p>
            </div>
          )}
          {step === 'form' ? (
            <div className="space-y-4">

              {/* Title */}
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1 block">{t('제목 *')}</label>
                <input className="input-field" placeholder={t('일정 제목')} value={form.title} onChange={(e) => set('title', e.target.value)} />
              </div>

              {/* Description */}
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1 block">{t('설명')}</label>
                <textarea
                  className="input-field h-20 resize-none"
                  placeholder={t('상세 내용')}
                  value={form.description}
                  onChange={(e) => set('description', e.target.value)}
                />
              </div>

              {/* Plan template */}
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1 block">{t('연결 계획')}</label>
                <div className="flex items-center gap-2">
                  <p className="flex-1 truncate text-sm text-gray-600">
                    {selectedPlan?.JOB_NM || t('선택된 계획이 없습니다')}
                  </p>
                  {selectedPlan && (
                    <button
                      type="button"
                      className="text-xs text-gray-500"
                      onClick={() => setSelectedPlan(null)}
                    >
                      {t('해제')}
                    </button>
                  )}
                  <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={openPlanPicker}>
                    {t(selectedPlan ? '계획 변경' : '계획 추가')}
                  </button>
                </div>
              </div>

              {/* Dates */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-500 mb-1 block">{t('시작일')}</label>
                  <input type="date" className="input-field" value={form.startDate} onChange={(e) => set('startDate', e.target.value)} />
                </div>
                {form.type !== 'DAILY' && (
                  <div>
                    <label className="text-xs font-semibold text-gray-500 mb-1 block">{t('종료일')}</label>
                    <input type="date" className="input-field" value={form.endDate} onChange={(e) => set('endDate', e.target.value)} />
                  </div>
                )}
              </div>

              {/* Times */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-500 mb-1 block">{t('시작시간')}</label>
                  <input type="time" className="input-field" value={form.startTime} onChange={(e) => set('startTime', e.target.value)} />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 mb-1 block">{t('종료시간')}</label>
                  <input type="time" className="input-field" value={form.endTime} onChange={(e) => set('endTime', e.target.value)} />
                </div>
              </div>

              {/* Recurring options */}
              {form.type === 'RECURRING' && (
                <div className="space-y-3">
                  <div>
                    <label htmlFor="recurring-type" className="text-xs font-semibold text-gray-500 mb-1 block">{t('반복 구분')}</label>
                    <select
                      id="recurring-type"
                      className="input-field"
                      value={form.recurringType}
                      onChange={(e) => set('recurringType', e.target.value)}
                    >
                      <option value="DR">{t('매일 반복')}</option>
                      <option value="WR">{t('주간 반복')}</option>
                      <option value="MR">{t('월간 반복')}</option>
                      <option value="YR">{t('년간 반복')}</option>
                    </select>
                  </div>

                  {form.recurringType === 'WR' && (
                    <div>
                      <p className="text-xs font-semibold text-gray-500 mb-2">{t('반복 요일')}</p>
                      <div className="grid grid-cols-7 gap-1">
                        {[
                          ['MON', '월'],
                          ['TUE', '화'],
                          ['WED', '수'],
                          ['THU', '목'],
                          ['FRI', '금'],
                          ['SAT', '토'],
                          ['SUN', '일'],
                        ].map(([code, label]) => (
                          <label key={code} className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-gray-200 py-2 text-xs">
                            <input
                              type="checkbox"
                              checked={form.recurringWeekdays.includes(code)}
                              onChange={(e) => setForm((previous) => ({
                                ...previous,
                                recurringWeekdays: e.target.checked
                                  ? [...previous.recurringWeekdays, code]
                                  : previous.recurringWeekdays.filter((weekday) => weekday !== code),
                              }))}
                            />
                            {label}
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  {['MR', 'YR'].includes(form.recurringType) && (
                    <div>
                      <p className="text-xs font-semibold text-gray-500 mb-2">
                        {t(form.recurringType === 'MR' ? '월간 반복 날짜 (최대 3개)' : '년간 반복 날짜 (최대 3개)')}
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        {(['repSpecialApplyDt1', 'repSpecialApplyDt2', 'repSpecialApplyDt3'] as const).map((field, index) => (
                          <input
                            key={field}
                            type="date"
                            aria-label={t('반복 날짜 {number}', { number: String(index + 1) })}
                            className="input-field px-2 text-sm"
                            value={form[field]}
                            onChange={(e) => setForm((previous) => ({ ...previous, [field]: e.target.value }))}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                  <div>
                    <label className="text-xs font-semibold text-gray-500 mb-1 block">{t('반복 종료일')}</label>
                    <input type="date" className="input-field" value={form.recurringEndDate} onChange={(e) => set('recurringEndDate', e.target.value)} />
                  </div>
                </div>
              )}

              {/* Location */}
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1 block">{t('장소')}</label>
                <input className="input-field" placeholder={t('장소 입력')} value={form.location} onChange={(e) => set('location', e.target.value)} />
              </div>

              {/* Color */}
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-2 block">{t('색상')}</label>
                <div className="flex gap-2 flex-wrap">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      onClick={() => set('color', c)}
                      className="w-8 h-8 rounded-full transition-transform hover:scale-110"
                      style={{ backgroundColor: c, outline: form.color === c ? `3px solid ${c}` : 'none', outlineOffset: '2px' }}
                    />
                  ))}
                </div>
              </div>

              {error && <p className="text-red-500 text-sm">{t(error)}</p>}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-gray-500">{t('JTS 사용자 이름 또는 아이디로 검색해 초대할 사용자를 선택하세요')}</p>
              <div>
                <label htmlFor="schedule-user-search" className="text-xs font-semibold text-gray-500 mb-1 block">
                  {t('이름 또는 아이디')}
                </label>
                <div className="flex gap-2">
                  <input
                    id="schedule-user-search"
                    className="input-field flex-1"
                    placeholder={t('사용자 이름 또는 아이디')}
                    value={keyword}
                    onChange={(e) => {
                      setKeyword(e.target.value)
                      setCandidates([])
                      setHasSearched(false)
                      setError('')
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && searchUsers()}
                  />
                  <button className="btn-secondary px-4" onClick={searchUsers} disabled={searching}>
                    {searching ? t('검색 중...') : t('검색')}
                  </button>
                </div>
              </div>
              {selectedUsers.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selectedUsers.map((user) => (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => toggleUser(user)}
                      className="rounded-full bg-sapphire-50 px-3 py-1 text-sm text-sapphire-700"
                      aria-label={t('{name} 선택 해제', { name: user.name })}
                    >
                      {user.name} (@{user.userId}) ×
                    </button>
                  ))}
                </div>
              )}
              {candidates.map((candidate) => {
                const selected = selectedUsers.some((user) => user.id === candidate.id)
                return (
                  <button
                    key={candidate.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleUser(candidate)}
                    className={`flex w-full items-center gap-3 p-3 rounded-xl border-2 text-left transition-all ${
                      selected ? 'border-sapphire-500 bg-sapphire-50' : 'border-gray-200'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-full bg-sapphire-100 flex items-center justify-center text-sapphire-700 font-bold">
                      {candidate.name[0]}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-gray-800">{candidate.name}</p>
                      <p className="text-xs text-gray-500">@{candidate.userId}</p>
                    </div>
                    {selected && (
                      <svg className="w-5 h-5 text-sapphire-600" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                      </svg>
                    )}
                  </button>
                )
              })}
              {hasSearched && candidates.length === 0 && (
                <p className="text-center text-gray-400 py-4 text-sm">{t('검색 결과가 없습니다')}</p>
              )}
              {error && <p className="text-red-500 text-sm">{t(error)}</p>}
            </div>
          )}
        </div>

        {showPlanPicker && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <button
              type="button"
              aria-label={t('계획 선택 창 닫기')}
              className="absolute inset-0 bg-black/50"
              onClick={() => setShowPlanPicker(false)}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="schedule-plan-picker-title"
              className="relative flex max-h-[75vh] w-full max-w-md flex-col rounded-2xl bg-white shadow-xl"
            >
              <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
                <h3 id="schedule-plan-picker-title" className="font-bold text-gray-800">{t('최상위 계획 선택')}</h3>
                <button
                  type="button"
                  aria-label={t('계획 선택 창 닫기')}
                  className="text-gray-400 hover:text-gray-600"
                  onClick={() => setShowPlanPicker(false)}
                >
                  ×
                </button>
              </div>
              <div className="overflow-y-auto p-4">
                {planLoading ? (
                  <p className="py-8 text-center text-sm text-gray-500">{t('계획 목록을 불러오는 중입니다')}</p>
                ) : topLevelPlans.length === 0 ? (
                  <p className="py-8 text-center text-sm text-gray-500">{t('등록된 최상위 계획이 없습니다')}</p>
                ) : (
                  <div className="space-y-2">
                    {topLevelPlans.map((plan) => {
                      const planSeq = String(plan.JOB_TMPLT_SEQ)
                      return (
                        <label
                          key={planSeq}
                          className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 ${
                            candidatePlanSeq === planSeq
                              ? 'border-sapphire-500 bg-sapphire-50'
                              : 'border-gray-200'
                          }`}
                        >
                          <input
                            type="radio"
                            name="schedule-template-plan"
                            value={planSeq}
                            checked={candidatePlanSeq === planSeq}
                            onChange={() => setCandidatePlanSeq(planSeq)}
                            className="accent-sapphire-600"
                          />
                          <span className="text-sm font-medium text-gray-700">{plan.JOB_NM}</span>
                        </label>
                      )
                    })}
                  </div>
                )}
                {planError && <p role="alert" className="mt-3 text-sm text-red-500">{t(planError)}</p>}
              </div>
              <div className="flex gap-3 border-t border-gray-100 p-4">
                <button
                  type="button"
                  className="btn-secondary flex-1"
                  onClick={() => setShowPlanPicker(false)}
                >
                  {t('취소')}
                </button>
                <button
                  type="button"
                  className="btn-primary flex-1"
                  onClick={addSelectedPlan}
                  disabled={planLoading || !candidatePlanSeq}
                >
                  {t('계획 추가')}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="px-5 py-4 border-t border-gray-100 flex gap-3">
          {step === 'form' ? (
            <>
              <button className="btn-secondary flex-1" onClick={goToInvite}>{t('친구 초대')}</button>
              <button className="btn-primary flex-1" onClick={handleSubmit} disabled={loading}>
                {loading ? t('저장 중...') : t('일정 저장')}
              </button>
            </>
          ) : (
            <>
              <button className="btn-secondary flex-1" onClick={() => setStep('form')}>{t('이전')}</button>
              <button className="btn-primary flex-1" onClick={handleSubmit} disabled={loading}>
                {loading ? t('저장 중...') : t('저장 ({count}명 초대)', { count: selectedUsers.length })}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

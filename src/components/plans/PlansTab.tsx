'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import { JobTemplate, JobTemplateType, PlanViewMode, TodoTemplate } from '@/types'
import { jobTemplateTodoApi, planApi, todoTemplateApi } from '@/lib/api'
import { useTranslation } from '@/lib/i18n'
import {useScheduleStore} from "@/store/schedule";
import TodoPlansTab from './TodoPlansTab'

interface Props {
  onUnauthenticated: () => void
}

interface PlanForm {
  // title: string
  // description: string
  // type: PlanViewMode | ''
  // startDate: string
  // endDate: string
  // startTime: string
  // endTime: string
  // location: string
  jobNm: string
  jobDesc: string
  jobSeCd: JobTemplateType | ''
  jobStDt: string
  jobEndDt: string
  jobStHms: string
  jobEndHms: string
  jobPlac: string
  repSeCd: 'DR' | 'WR' | 'MR' | 'YR'
  recurringWeekdays: string[]
  repSpclAplyDt1: string
  repSpclAplyDt2: string
  repSpclAplyDt3: string
  jobAplyYn: boolean
  dailyInYn: boolean
}

type Editor =
  | { mode: 'create-root' }
  | { mode: 'create-child'; parent: JobTemplate }
  | { mode: 'edit'; plan: JobTemplate }

type PlanId = string | number

const today = () => {
  const date = new Date()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

const toInputDate = (value: string | null | undefined) => {
  if (!value) return today()
  if (/^\d{8}$/.test(value)) return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`
  return /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : today()
}
const toOptionalInputDate = (value: string | null | undefined) =>
  value ? toInputDate(value) : ''

const toSqlDate = (value: string) => value.replaceAll('-', '')
const toInputTime = (value: string | null | undefined) => {
  if (!value) return '09:00'
  const digits = value.replace(/[^0-9]/g, '')
  if (digits.length >= 12) return `${digits.slice(8, 10)}:${digits.slice(10, 12)}`
  if (/^\d{2}:\d{2}/.test(value)) return value.slice(0, 5)
  return '09:00'
}
const idString = (value: PlanId | null | undefined) => value == null ? '' : String(value)
const compareIds = (left: PlanId, right: PlanId) =>
  idString(left).localeCompare(idString(right), undefined, { numeric: true })
const planTypeLabel = (type: JobTemplateType | PlanViewMode) =>
  type === 'DS' ? '일일계획'
    : type === 'PS' ? '기간계획'
      : type === 'RS' ? '반복계획'
        : type === 'TODO' ? '할일계획' : '특별계획'
const isAuthenticationError = (error: unknown) =>
  axios.isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0)

const errorMessage = (error: unknown, fallback: string) => {
  if (!axios.isAxiosError(error)) return fallback
  const message = error.response?.data?.message
  return typeof message === 'string' ? message : fallback
}

export default function PlansTab({ onUnauthenticated }: Props) {
  const t = useTranslation()
  const [plans, setPlans] = useState<JobTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingTemplates, setLoadingTemplates] = useState(false)
  const [todoTemplates, setTodoTemplates] = useState<TodoTemplate[]>([])
  const [selectedTodoPlanSeqs, setSelectedTodoPlanSeqs] = useState<string[]>([])
  const [loadingTodoPlans, setLoadingTodoPlans] = useState(false)
  const [todoPlanError, setTodoPlanError] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [needsLogin, setNeedsLogin] = useState(false)
  const [editor, setEditor] = useState<Editor | null>(null)
  const [form, setForm] = useState<PlanForm>({
    jobNm: '',
    jobDesc: '',
    jobSeCd: '',
    jobStDt: today(),
    jobEndDt: today(),
    jobStHms: '09:00',
    jobEndHms: '18:00',
    jobPlac: '',
    repSeCd: 'DR',
    recurringWeekdays: [],
    repSpclAplyDt1: '',
    repSpclAplyDt2: '',
    repSpclAplyDt3: '',
    jobAplyYn: false,
    dailyInYn: false,
  })
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const todoPlanRequestId = useRef(0)
  const { planViewMode, setPlanViewMode } = useScheduleStore()

  const fetchPlans = useCallback(async () => {
    setLoading(true)
    setError('')
    setNeedsLogin(false)
    try {
      const response = await planApi.getAll()
      setPlans(response.data)
    } catch (requestError: unknown) {
      setError(errorMessage(requestError, '계획 목록을 불러오지 못했습니다'))
      setNeedsLogin(isAuthenticationError(requestError))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchPlans()
  }, [fetchPlans])

  const planById = useMemo(() => new Map(plans.map((plan) => [idString(plan.JOB_TMPLT_SEQ), plan])), [plans])
  const roots = useMemo(
    () => plans
      .filter((plan) => idString(plan.UP_JOB_TMPLT_SEQ) === '0')
      .filter((plan) => plan.JOB_SE_CD === planViewMode)
      .sort((a, b) => compareIds(a.JOB_TMPLT_SEQ, b.JOB_TMPLT_SEQ)),
    [planViewMode, plans]
  )
  const todoPlanRoots = useMemo(
    () => todoTemplates
      .filter((todo) => idString(todo.UP_TODO_JOB_SEQ) === '0')
      .sort((a, b) => Number(a.TODO_ORD) - Number(b.TODO_ORD) || compareIds(a.TODO_JOB_SEQ, b.TODO_JOB_SEQ)),
    [todoTemplates]
  )

  const loadTodoPlanOptions = async (jobTemplateSeq?: string) => {
    const requestId = ++todoPlanRequestId.current
    setLoadingTodoPlans(true)
    setTodoPlanError('')
    try {
      const todoResponse = await todoTemplateApi.getAll()
      const selectedResponse = jobTemplateSeq
        ? await jobTemplateTodoApi.getSelectedRoots(jobTemplateSeq)
        : null
      if (requestId !== todoPlanRequestId.current) return
      setTodoTemplates(todoResponse.data.filter((todo) => idString(todo.JOB_SEQ) === '0'))
      setSelectedTodoPlanSeqs(selectedResponse?.data || [])
    } catch (requestError: unknown) {
      if (requestId !== todoPlanRequestId.current) return
      setTodoPlanError(errorMessage(requestError, '할일 계획 목록을 불러오지 못했습니다'))
    } finally {
      if (requestId === todoPlanRequestId.current) setLoadingTodoPlans(false)
    }
  }

  const openCreateRoot = () => {
    const date = today()
    setForm({
      jobNm: '',
      jobDesc: '',
      jobSeCd: planViewMode === 'TODO' ? 'DS' : planViewMode,
      jobStDt: date,
      jobEndDt: date,
      jobStHms: '09:00',
      jobEndHms: '18:00',
      jobPlac: '',
      repSeCd: 'DR',
      recurringWeekdays: [],
      repSpclAplyDt1: '',
      repSpclAplyDt2: '',
      repSpclAplyDt3: '',
      jobAplyYn: false,
      dailyInYn: false,
    })
    setError('')
    setEditor({ mode: 'create-root' })
    void loadTodoPlanOptions()
    if ( form.jobStHms === 'DR') {
      setLoadingTemplates(false)
    } else {
      setLoadingTemplates(true)
    }
  }

  const openCreateChild = (parent: JobTemplate) => {
    setForm({
      jobNm: parent.JOB_NM,
      jobDesc: parent.JOB_DTL || '',
      jobSeCd: parent.JOB_SE_CD,
      jobStDt: toInputDate(parent.JOB_ST_DT),
      jobEndDt: toInputDate(parent.JOB_END_DT),
      jobStHms: toInputTime(parent.JOB_ST_DTTM),
      jobEndHms: toInputTime(parent.JOB_END_DTTM),
      jobPlac: parent.JOB_LOC || '',
      repSeCd: parent.REP_SE_CD || 'DR',
      recurringWeekdays: [
        parent.MON_IN_YN === 'Y' ? 'MON' : '',
        parent.TUE_IN_YN === 'Y' ? 'TUE' : '',
        parent.WED_IN_YN === 'Y' ? 'WED' : '',
        parent.THU_IN_YN === 'Y' ? 'THU' : '',
        parent.FRI_IN_YN === 'Y' ? 'FRI' : '',
        parent.SAT_IN_YN === 'Y' ? 'SAT' : '',
        parent.SUN_IN_YN === 'Y' ? 'SUN' : '',
      ].filter(Boolean),
      repSpclAplyDt1: toOptionalInputDate(parent.REP_SPCL_APLY_DT1),
      repSpclAplyDt2: toOptionalInputDate(parent.REP_SPCL_APLY_DT2),
      repSpclAplyDt3: toOptionalInputDate(parent.REP_SPCL_APLY_DT3),
      jobAplyYn: (parent.JOB_APLY_YN !== null && parent.JOB_APLY_YN !== 'N'),
      dailyInYn: (parent.DAILY_IN_YN !== null && parent.DAILY_IN_YN !== 'N'),
    })
    setError('')
    setEditor({ mode: 'create-child', parent })
    void loadTodoPlanOptions()
  }

  const openEdit = (plan: JobTemplate) => {
    const parent = planById.get(idString(plan.UP_JOB_TMPLT_SEQ))
    const planType = parent?.JOB_SE_CD || plan.JOB_SE_CD
    //console.log('plan.DAILY_IN_YN:'+plan.DAILY_IN_YN + ', 2:'+(plan.DAILY_IN_YN === null))
    setForm({
      jobNm: plan.JOB_NM,
      jobDesc: plan.JOB_DTL || '',
      jobSeCd: parent?.JOB_SE_CD || plan.JOB_SE_CD,
      jobStDt: toInputDate(plan.JOB_ST_DT),
      jobEndDt: toInputDate(plan.JOB_END_DT),
      jobStHms: toInputTime(plan.JOB_ST_DTTM),
      jobEndHms: toInputTime(plan.JOB_END_DTTM),
      jobPlac: plan.JOB_LOC || '',
      repSeCd: plan.REP_SE_CD || 'DR',
      recurringWeekdays: [
        plan.MON_IN_YN === 'Y' ? 'MON' : '',
        plan.TUE_IN_YN === 'Y' ? 'TUE' : '',
        plan.WED_IN_YN === 'Y' ? 'WED' : '',
        plan.THU_IN_YN === 'Y' ? 'THU' : '',
        plan.FRI_IN_YN === 'Y' ? 'FRI' : '',
        plan.SAT_IN_YN === 'Y' ? 'SAT' : '',
        plan.SUN_IN_YN === 'Y' ? 'SUN' : '',
      ].filter(Boolean),
      repSpclAplyDt1: toOptionalInputDate(plan.REP_SPCL_APLY_DT1),
      repSpclAplyDt2: toOptionalInputDate(plan.REP_SPCL_APLY_DT2),
      repSpclAplyDt3: toOptionalInputDate(plan.REP_SPCL_APLY_DT3),
      jobAplyYn: (plan.JOB_APLY_YN !== null && plan.JOB_APLY_YN !== 'N'),
      dailyInYn: (plan.DAILY_IN_YN !== null && plan.DAILY_IN_YN !== 'N'),// (plan.DAILY_IN_YN === null || plan.DAILY_IN_YN !== 'N'),
    })
    setError('')
    setEditor({ mode: 'edit', plan })
    void loadTodoPlanOptions(
      planType === 'PS' ? idString(plan.JOB_TMPLT_SEQ) : undefined
    )
  }

  const savePlan = async () => {
    const activeEditor = editor
    if (!activeEditor) return

    const jobNm = form.jobNm.trim()
    if (!jobNm) {
      setError('계획명을 입력하세요')
      return
    }
    if (activeEditor.mode !== 'create-child' && !form.jobSeCd) {
      setError('계획 구분을 선택하세요')
      return
    }
    const parent = activeEditor.mode === 'create-child'
      ? activeEditor.parent
      : activeEditor.mode === 'edit' && idString(activeEditor.plan.UP_JOB_TMPLT_SEQ) !== '0'
        ? planById.get(idString(activeEditor.plan.UP_JOB_TMPLT_SEQ)) || null
        : null
    const selectedPlanType = parent?.JOB_SE_CD || form.jobSeCd
    if (selectedPlanType === 'RS' && form.repSeCd === 'WR' && form.recurringWeekdays.length === 0) {
      setError('반복 요일을 하나 이상 선택하세요')
      return
    }
    if (selectedPlanType === 'RS' && ['MR', 'YR'].includes(form.repSeCd)) {
      const dates = [form.repSpclAplyDt1, form.repSpclAplyDt2, form.repSpclAplyDt3].filter((date) => date !== '')
      if (dates.length === 0) {
        setError('반복 날짜를 하나 이상 선택하세요')
        return
      }
      if (new Set(dates).size !== dates.length) {
        setError('반복 날짜는 서로 다른 날짜로 선택하세요')
        return
      }
    }
    if (form.jobStDt > form.jobEndDt) {
      setError('시작일은 종료일보다 늦을 수 없습니다')
      return
    }
    if (`${form.jobStDt}${form.jobStHms.replace(':', '')}` > `${form.jobEndDt}${form.jobEndHms.replace(':', '')}`) {
      setError('시작시간은 종료시간보다 늦을 수 없습니다')
      return
    }

    const jobStDt = toSqlDate(form.jobStDt)
    const jobEndDt = toSqlDate(form.jobEndDt)
    const sharedValues: Partial<JobTemplate> = {
      COWORK_SEQ: parent?.COWORK_SEQ || '0',
      JOB_NM: jobNm,
      JOB_DTL: form.jobDesc.trim(),
      JOB_LOC: form.jobPlac.trim(),
      JOB_SE_CD: parent?.JOB_SE_CD || (form.jobSeCd as JobTemplateType),
      JOB_ST_DT: jobStDt,
      JOB_END_DT: jobEndDt,
      JOB_ST_DTTM: `${jobStDt}${form.jobStHms.replace(':', '')}00`,
      JOB_END_DTTM: `${jobEndDt}${form.jobEndHms.replace(':', '')}00`,
      PUBLIC_YN: activeEditor.mode === 'edit' ? activeEditor.plan.PUBLIC_YN : 'N',
      DAY_SE_APLY_DT: `${jobStDt}000000`,
      REP_SE_CD: selectedPlanType === 'RS' ? form.repSeCd : '',
      REP_SPCL_APLY_DT1: selectedPlanType === 'RS' && ['MR', 'YR'].includes(form.repSeCd) ? toSqlDate(form.repSpclAplyDt1) : '',
      REP_SPCL_APLY_DT2: selectedPlanType === 'RS' && ['MR', 'YR'].includes(form.repSeCd) ? toSqlDate(form.repSpclAplyDt2) : '',
      REP_SPCL_APLY_DT3: selectedPlanType === 'RS' && ['MR', 'YR'].includes(form.repSeCd) ? toSqlDate(form.repSpclAplyDt3) : '',
      JOB_APLY_YN: form.jobAplyYn ? 'Y' : 'N',
      DAILY_IN_YN: form.dailyInYn ? 'Y' : 'N',
      MON_IN_YN: selectedPlanType === 'RS' && form.repSeCd === 'WR' && form.recurringWeekdays.includes('MON') ? 'Y' : 'N',
      TUE_IN_YN: selectedPlanType === 'RS' && form.repSeCd === 'WR' && form.recurringWeekdays.includes('TUE') ? 'Y' : 'N',
      WED_IN_YN: selectedPlanType === 'RS' && form.repSeCd === 'WR' && form.recurringWeekdays.includes('WED') ? 'Y' : 'N',
      THU_IN_YN: selectedPlanType === 'RS' && form.repSeCd === 'WR' && form.recurringWeekdays.includes('THU') ? 'Y' : 'N',
      FRI_IN_YN: selectedPlanType === 'RS' && form.repSeCd === 'WR' && form.recurringWeekdays.includes('FRI') ? 'Y' : 'N',
      SAT_IN_YN: selectedPlanType === 'RS' && form.repSeCd === 'WR' && form.recurringWeekdays.includes('SAT') ? 'Y' : 'N',
      SUN_IN_YN: selectedPlanType === 'RS' && form.repSeCd === 'WR' && form.recurringWeekdays.includes('SUN') ? 'Y' : 'N',
      MAIN_JOB_YN: activeEditor.mode === 'edit' ? activeEditor.plan.MAIN_JOB_YN : parent ? 'N' : 'Y',
    }

    setSaving(true)
    setError('')
    try {
      let savedPlan: JobTemplate
      let savedPlanSeq: string
      if (activeEditor.mode === 'edit') {
        const response = await planApi.update(idString(activeEditor.plan.JOB_TMPLT_SEQ), sharedValues)
        savedPlan = response.data
        savedPlanSeq = idString(activeEditor.plan.JOB_TMPLT_SEQ)
      } else {
        const response = await planApi.create({
          ...sharedValues,
          UP_JOB_TMPLT_SEQ: parent?.JOB_TMPLT_SEQ || '0',
        })
        savedPlan = response.data
        savedPlanSeq = idString(response.data.JOB_TMPLT_SEQ)
      }
      if (!savedPlanSeq) {
        throw new Error('저장된 계획 번호를 확인할 수 없습니다')
      }
      const hadTodoPlans = activeEditor.mode === 'edit' &&
        (planById.get(idString(activeEditor.plan.UP_JOB_TMPLT_SEQ))?.JOB_SE_CD || activeEditor.plan.JOB_SE_CD) === 'PS'
      if (selectedPlanType === 'PS' || hadTodoPlans) {
        try {
          await jobTemplateTodoApi.replaceSelectedRoots(
            savedPlanSeq,
            selectedPlanType === 'PS' ? selectedTodoPlanSeqs : []
          )
        } catch (requestError: unknown) {
          if (activeEditor.mode !== 'edit') setEditor({ mode: 'edit', plan: savedPlan })
          setTodoPlanError(errorMessage(requestError, '할일 계획 연결을 저장하지 못했습니다'))
          return
        }
      }
      if (activeEditor.mode === 'create-root' || activeEditor.mode === 'edit' && idString(activeEditor.plan.UP_JOB_TMPLT_SEQ) === '0') {
        setPlanViewMode(form.jobSeCd as PlanViewMode)
      }
      setEditor(null)
      await fetchPlans()
    } catch (requestError: unknown) {
      setError(errorMessage(requestError, '계획을 저장하지 못했습니다'))
      setNeedsLogin(isAuthenticationError(requestError))
    } finally {
      setSaving(false)
    }
  }

  const deletePlan = async (plan: JobTemplate) => {
    const jobSeq = idString(plan.JOB_TMPLT_SEQ)
    const childCount = plans.filter((item) => idString(item.UP_JOB_TMPLT_SEQ) === jobSeq).length
    const confirmation = childCount > 0
      ? t('“{jobNm}”과 하위 계획 {count}개를 함께 삭제할까요?', { jobNm: plan.JOB_NM, count: childCount })
      : t('“{jobNm}” 계획을 삭제할까요?', { jobNm: plan.JOB_NM })
    if (!window.confirm(confirmation)) return

    setError('')
    try {
      await planApi.delete(jobSeq)
      await fetchPlans()
    } catch (requestError: unknown) {
      setError(errorMessage(requestError, '계획을 삭제하지 못했습니다'))
      setNeedsLogin(isAuthenticationError(requestError))
    }
  }

  const toggleExpanded = (jobSeq: PlanId) => {
    const key = idString(jobSeq)
    setCollapsed((previous) => {
      const next = new Set(previous)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const renderActions = (plan: JobTemplate, isRoot: boolean) => (
    <div className="flex items-center gap-1">
      {isRoot && (planViewMode === 'PS' || ['TEST_PS', 'TEST_RS', 'TEST_TODO'].includes(planViewMode)) && (
        <button
          type="button"
          onClick={() => openCreateChild(plan)}
          aria-label={t('{jobNm} 하위 계획 추가', { jobNm: plan.JOB_NM })}
          className="rounded-lg px-2 py-1.5 text-xs font-medium text-sapphire-700 hover:bg-sapphire-50"
        >
          {t('+ 하위')}
        </button>
      )}
      <button
        type="button"
        onClick={() => openEdit(plan)}
        aria-label={t('{jobNm} 수정', { jobNm: plan.JOB_NM })}
        className="rounded-lg px-2 py-1.5 text-xs font-medium text-gray-500 hover:bg-gray-100"
      >
        {t('수정')}
      </button>
      <button
        type="button"
        onClick={() => void deletePlan(plan)}
        aria-label={t('{jobNm} 삭제', { jobNm: plan.JOB_NM })}
        className="rounded-lg px-2 py-1.5 text-xs font-medium text-red-500 hover:bg-red-50"
      >
        {t('삭제')}
      </button>
    </div>
  )

  if (planViewMode === 'TODO') {
    return <TodoPlansTab onUnauthenticated={onUnauthenticated} />
  }

  return (
    <div className="flex h-full flex-col bg-gray-50">
      <header className="gradient-sapphire flex items-center justify-between px-4 pb-4 pt-12 text-white">
        <div>
          <h1 className="text-xl font-bold">{t('나의 계획')}</h1>
          <p className="mt-1 text-xs text-white/75">{t('계획과 하위 계획을 트리로 관리하세요')}</p>
        </div>
        <button
          type="button"
          onClick={openCreateRoot}
          aria-label={t('계획 추가')}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 transition-colors hover:bg-white/30"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        </button>
      </header>

      <div role="tablist" aria-label={t('계획 구분')} className="grid grid-cols-4 gap-1 border-b bg-white px-2">
        {(['DS', 'PS', 'RS', 'TODO'] as PlanViewMode[]).map((mode) => (
            <button
                type="button"
                key={mode}
                onClick={() => setPlanViewMode(mode)}
                role="tab"
                aria-selected={planViewMode === mode}
                className={`border-b-2 px-1 py-3 text-xs font-semibold transition-colors ${
                    planViewMode === mode ? 'border-sapphire-600 text-sapphire-700' : 'border-transparent text-gray-500 hover:text-gray-800'
                }`}
            >
              {t(planTypeLabel(mode))}
            </button>
        ))}
      </div>

      <main className="flex-1 overflow-y-auto px-4 py-4">
        {error && (
          <div className="mb-3 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
            <p>{t(error)}</p>
            {needsLogin && (
              <button type="button" onClick={onUnauthenticated} className="mt-2 font-semibold underline">
                {t('로그인하러 가기')}
              </button>
            )}
          </div>
        )}

        {loading ? (
          <p className="py-12 text-center text-sm text-gray-400">{t('계획을 불러오는 중입니다...')}</p>
        ) : error && plans.length === 0 ? null : roots.length === 0 ? (
          <div className="card flex flex-col items-center px-6 py-12 text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-sapphire-50 text-sapphire-600">
              <svg className="h-7 w-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M4 6.5A1.5 1.5 0 015.5 5h4L12 7.5h6.5A1.5 1.5 0 0120 9v9.5a1.5 1.5 0 01-1.5 1.5h-13A1.5 1.5 0 014 18.5v-12z" />
              </svg>
            </div>
            <p className="font-semibold text-gray-700">{t(plans.length ? '이 분류에 등록된 계획이 없습니다' : '등록된 계획이 없습니다')}</p>
            <p className="mt-1 text-sm text-gray-400">{t(plans.length ? '상단 + 버튼으로 계획을 추가하세요' : '+ 버튼을 눌러 첫 계획을 만들어 보세요')}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {roots.map((root) => {
              const rootSeq = idString(root.JOB_TMPLT_SEQ)
              const children = plans
                .filter((plan) => idString(plan.UP_JOB_TMPLT_SEQ) === rootSeq)
                .sort((a, b) => compareIds(a.JOB_TMPLT_SEQ, b.JOB_TMPLT_SEQ))
              const isExpanded = !collapsed.has(rootSeq)
              return (
                <section key={rootSeq} className="card overflow-hidden">
                  <div className="flex items-center gap-2 px-3 py-3">
                    <button
                      type="button"
                      onClick={() => toggleExpanded(root.JOB_TMPLT_SEQ)}
                      aria-label={t(isExpanded ? '하위 계획 접기' : '하위 계획 펼치기')}
                      aria-expanded={isExpanded}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100"
                    >
                      <svg className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m9 18 6-6-6-6" />
                      </svg>
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-gray-800">{root.JOB_NM}</p>

                      {['PS', 'RS', 'TODO'].includes(planViewMode) && (
                          <p className="mt-0.5 text-xs text-gray-400">
                            {toInputDate(root.JOB_ST_DT)} {toInputTime(root.JOB_ST_DTTM)} ~ {toInputDate(root.JOB_END_DT)} {toInputTime(root.JOB_END_DTTM)}
                          </p>
                      )}
                      {root.JOB_DTL && <p className="mt-1 line-clamp-2 text-xs text-gray-500">{root.JOB_DTL}</p>}
                      {root.JOB_LOC && <p className="mt-1 truncate text-xs text-gray-400">{t('장소')}: {root.JOB_LOC}</p>}
                    </div>
                    {renderActions(root, true)}
                  </div>

                  {isExpanded &&
                    (planViewMode === 'PS' ? children.length > 0 : ['RS', 'TODO'].includes(planViewMode)) && (
                    <div className="border-t border-gray-100 bg-gray-50/70 px-3 py-2">
                      {children.length > 0 ? (
                        <ul className="space-y-1">
                          {children.map((child) => (
                            <li key={idString(child.JOB_TMPLT_SEQ)} className="flex items-center gap-2 rounded-lg px-2 py-2">
                              <span className="ml-5 h-5 w-5 shrink-0 border-b-2 border-l-2 border-sapphire-200" aria-hidden="true" />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium text-gray-700">{child.JOB_NM}</p>
                                <p className="mt-0.5 text-[11px] text-gray-400">
                                  {toInputDate(child.JOB_ST_DT)} {toInputTime(child.JOB_ST_DTTM)} ~ {toInputDate(child.JOB_END_DT)} {toInputTime(child.JOB_END_DTTM)}
                                </p>
                                {child.JOB_DTL && <p className="mt-1 line-clamp-2 text-xs text-gray-500">{child.JOB_DTL}</p>}
                                {child.JOB_LOC && <p className="mt-0.5 truncate text-[11px] text-gray-400">{t('장소')}: {child.JOB_LOC}</p>}
                              </div>
                              {renderActions(child, false)}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openCreateChild(root)}
                          className="ml-10 flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium text-sapphire-700 hover:bg-sapphire-50"
                        >
                          <span className="text-lg leading-none">+</span>
                          {t('하위 계획 추가')}
                        </button>
                      )}
                    </div>
                  )}
                </section>
              )
            })}
          </div>
        )}
      </main>

      {editor && (
        <div className="fixed inset-0 z-50 flex items-end">
          <button type="button" aria-label={t('창 닫기')} className="absolute inset-0 bg-black/40" onClick={() => setEditor(null)} />
          <section role="dialog" aria-modal="true" aria-labelledby="plan-editor-title" className="relative max-h-[85vh] w-full overflow-y-auto rounded-t-3xl bg-white px-5 pb-6 pt-4">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-gray-300" />
            <div className="mb-5 flex items-center justify-between">
              <h2 id="plan-editor-title" className="text-lg font-bold text-gray-800">
                {t(editor.mode === 'edit' ? '계획 수정' : editor.mode === 'create-child' ? '하위 계획 추가' : '새 계획')}
              </h2>
              <button type="button" onClick={() => setEditor(null)} aria-label={t('닫기')} className="text-gray-400 hover:text-gray-600">
                <span className="text-2xl leading-none">×</span>
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label htmlFor="plan-type" className="mb-1 block text-xs font-semibold text-gray-500">{t('계획 구분 *')}</label>
                {editor.mode === 'create-child' || (editor.mode === 'edit' && idString(editor.plan.UP_JOB_TMPLT_SEQ) !== '0') ? (
                  <p className="rounded-xl bg-gray-50 px-3 py-2.5 text-sm text-gray-600">
                    {t('상위 계획과 같은 구분')}: {t(editor.mode === 'create-child'
                      ? planTypeLabel(editor.parent.JOB_SE_CD)
                      : planTypeLabel(planById.get(idString(editor.plan.UP_JOB_TMPLT_SEQ))?.JOB_SE_CD || editor.plan.JOB_SE_CD))}
                  </p>
                ) : (
                  <select
                    id="plan-type"
                    className="input-field"
                    value={form.jobSeCd}
                    onChange={(event) => setForm((previous) => ({
                      ...previous,
                      jobSeCd: event.target.value as JobTemplateType,
                    }))}
                    disabled={loadingTemplates}
                  >
                    {(['DS', 'PS', 'RS'] as JobTemplateType[]).map((type) => (
                      <option key={type} value={type}>
                        {t(planTypeLabel(type))}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              {((editor.mode === 'create-child' && editor.parent.JOB_SE_CD === 'RS') ||
                (editor.mode === 'edit' &&
                  (planById.get(idString(editor.plan.UP_JOB_TMPLT_SEQ))?.JOB_SE_CD || editor.plan.JOB_SE_CD) === 'RS') ||
                (editor.mode === 'create-root' && form.jobSeCd === 'RS')) && (
                <div className="space-y-3 rounded-xl border border-gray-200 p-3">
                  <div>
                    <label htmlFor="plan-repeat-type" className="mb-1 block text-xs font-semibold text-gray-500">
                      {t('반복 구분')}
                    </label>
                    <select
                      id="plan-repeat-type"
                      className="input-field"
                      value={form.repSeCd}
                      onChange={(event) => setForm((previous) => ({
                        ...previous,
                        repSeCd: event.target.value as 'DR' | 'WR' | 'MR' | 'YR',
                      }))}
                    >
                      <option value="DR">{t('매일 반복')}</option>
                      <option value="WR">{t('주간 반복')}</option>
                      <option value="MR">{t('월간 반복')}</option>
                      <option value="YR">{t('년간 반복')}</option>
                    </select>
                  </div>

                  {form.repSeCd === 'WR' && (
                    <div>
                      <p className="mb-2 text-xs font-semibold text-gray-500">{t('반복 요일')}</p>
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
                              onChange={(event) => setForm((previous) => ({
                                ...previous,
                                recurringWeekdays: event.target.checked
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

                  {['MR', 'YR'].includes(form.repSeCd) && (
                    <div>
                      <p className="mb-2 text-xs font-semibold text-gray-500">
                        {t(form.repSeCd === 'MR' ? '월간 반복 날짜 (최대 3개)' : '년간 반복 날짜 (최대 3개)')}
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        {(['repSpclAplyDt1', 'repSpclAplyDt2', 'repSpclAplyDt3'] as const).map((field, index) => (
                          <input
                            key={field}
                            type="date"
                            aria-label={t('반복 날짜 {number}', { number: String(index + 1) })}
                            className="input-field px-2 text-sm"
                            value={form[field]}
                            onChange={(event) => setForm((previous) => ({ ...previous, [field]: event.target.value }))}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
              <div>
                <label htmlFor="plan-title" className="mb-1 block text-xs font-semibold text-gray-500">{t('계획명 *')}</label>
                <input
                  id="plan-title"
                  autoFocus
                  maxLength={200}
                  className="input-field"
                  placeholder={t('계획명을 입력하세요')}
                  value={form.jobNm}
                  onChange={(event) => setForm((previous) => ({ ...previous, jobNm: event.target.value }))}
                />
              </div>
              <div>
                <label htmlFor="plan-description" className="mb-1 block text-xs font-semibold text-gray-500">{t('계획 설명')}</label>
                <textarea
                  id="plan-description"
                  maxLength={1000}
                  className="input-field h-20 resize-none"
                  placeholder={t('계획 설명을 입력하세요')}
                  value={form.jobDesc}
                  onChange={(event) => setForm((previous) => ({ ...previous, jobDesc: event.target.value }))}
                />
              </div>

              {['TEST_PS', 'TEST_RS', 'TEST_TODO'].includes(planViewMode) && (
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-gray-200 px-3 py-3 text-sm text-gray-700">
                  <input
                      type="checkbox"
                      checked={form.dailyInYn}
                      onChange={(event) => setForm((previous) => ({ ...previous, dailyInYn: event.target.checked }))}
                  />
                  {t('매일 적용')}
                </label>
              )}
              {['PS', 'RS', 'TODO'].includes(planViewMode) && (
                  <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="plan-start-date" className="mb-1 block text-xs font-semibold text-gray-500">{t('시작일')}</label>
                    <input
                      id="plan-start-date"
                      type="date"
                      className="input-field px-3"
                      value={form.jobStDt}
                      onChange={(event) => setForm((previous) => ({ ...previous, jobStDt: event.target.value }))}
                    />
                  </div>
                  <div>
                    <label htmlFor="plan-end-date" className="mb-1 block text-xs font-semibold text-gray-500">{t('종료일')}</label>
                    <input
                      id="plan-end-date"
                      type="date"
                      className="input-field px-3"
                      value={form.jobEndDt}
                      onChange={(event) => setForm((previous) => ({ ...previous, jobEndDt: event.target.value }))}
                    />
                  </div>
                </div>
              )}
              {['DS', 'PS', 'RS', 'TODO'].includes(planViewMode) && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="plan-start-time" className="mb-1 block text-xs font-semibold text-gray-500">{t('시작시간')}</label>
                  <input
                    id="plan-start-time"
                    type="time"
                    className="input-field px-3"
                    value={form.jobStHms}
                    onChange={(event) => setForm((previous) => ({ ...previous, jobStHms: event.target.value }))}
                  />
                </div>
                <div>
                  <label htmlFor="plan-end-time" className="mb-1 block text-xs font-semibold text-gray-500">{t('종료시간')}</label>
                  <input
                    id="plan-end-time"
                    type="time"
                    className="input-field px-3"
                    value={form.jobEndHms}
                    onChange={(event) => setForm((previous) => ({ ...previous, jobEndHms: event.target.value }))}
                  />
                </div>
              </div>
              )}
              {form.jobSeCd === 'PS' && (
                <fieldset className="space-y-2 rounded-xl border border-gray-200 p-3">
                  <legend className="px-1 text-xs font-semibold text-gray-500">{t('연결할 할일 계획')}</legend>
                  {loadingTodoPlans && (
                    <p className="text-xs text-gray-400">{t('할일 계획을 불러오는 중입니다...')}</p>
                  )}
                  {todoPlanError && <p role="alert" className="text-xs text-red-500">{t(todoPlanError)}</p>}
                  {!loadingTodoPlans && !todoPlanError && todoPlanRoots.length === 0 && (
                    <p className="text-xs text-gray-400">{t('등록된 할일 계획이 없습니다')}</p>
                  )}
                  <div className="max-h-40 space-y-1 overflow-y-auto">
                    {todoPlanRoots.map((todo) => {
                      const todoSeq = idString(todo.TODO_JOB_SEQ)
                      return (
                        <label key={todoSeq} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm text-gray-700 hover:bg-gray-50">
                          <input
                            type="checkbox"
                            checked={selectedTodoPlanSeqs.includes(todoSeq)}
                            disabled={loadingTodoPlans || Boolean(todoPlanError)}
                            onChange={(event) => setSelectedTodoPlanSeqs((previous) =>
                              event.target.checked
                                ? [...previous, todoSeq]
                                : previous.filter((selected) => selected !== todoSeq)
                            )}
                          />
                          <span className="min-w-0 flex-1 truncate">{todo.TODO_JOB_TITLE}</span>
                          {todo.TODO_JOB_SE_CD === 'G' && (
                            <span className="text-[10px] text-gray-400">{t('그룹')}</span>
                          )}
                        </label>
                      )
                    })}
                  </div>
                </fieldset>
              )}
              <div>
                <label htmlFor="plan-location" className="mb-1 block text-xs font-semibold text-gray-500">{t('장소')}</label>
                <input
                  id="plan-location"
                  maxLength={500}
                  className="input-field"
                  placeholder={t('장소를 입력하세요')}
                  value={form.jobPlac}
                  onChange={(event) => setForm((previous) => ({ ...previous, jobPlac: event.target.value }))}
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-gray-200 px-3 py-3 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={form.jobAplyYn}
                  onChange={(event) => setForm((previous) => ({ ...previous, jobAplyYn: event.target.checked }))}
                />
                {t('업무 적용')}
              </label>
              {error && <p className="text-sm text-red-500">{t(error)}</p>}
            </div>
            <div className="mt-6 flex gap-3">
              <button type="button" className="btn-secondary flex-1" onClick={() => setEditor(null)} disabled={saving}>{t('취소')}</button>
              <button
                type="button"
                className="btn-primary flex-1"
                onClick={() => void savePlan()}
                disabled={saving || (form.jobSeCd === 'PS' && (loadingTodoPlans || Boolean(todoPlanError)))}
              >
                {saving ? t('저장 중...') : t(editor.mode === 'edit' ? '수정 저장' : '계획 만들기')}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

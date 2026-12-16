'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import axios from 'axios'
import { Schedule, ScheduleTodo, TodoTemplate } from '@/types'
import { scheduleTodoApi, todoTemplateApi } from '@/lib/api'
import { useTranslation } from '@/lib/i18n'
import { useAuthStore } from '@/store/auth'

interface Props {
  schedule: Schedule
  onClose: () => void
}

const idString = (value: string | number | null | undefined) =>
  value == null ? '' : String(value)

const templateKey = (todo: TodoTemplate) =>
  `${idString(todo.JOB_SEQ)}:${idString(todo.TODO_JOB_SEQ)}`

const parentKey = (todo: TodoTemplate) =>
  idString(todo.UP_TODO_JOB_SEQ) === '0'
    ? '0'
    : `${idString(todo.JOB_SEQ)}:${idString(todo.UP_TODO_JOB_SEQ)}`

const scheduleTodoKey = (todo: ScheduleTodo) => `${todo.userSeq}:${todo.todoJobSeq}`

const scheduleTodoParentKey = (todo: ScheduleTodo) =>
  `${todo.userSeq}:${todo.upTodoJobSeq}`

const sourceTodoKey = (todo: ScheduleTodo) =>
  todo.todoTmpltJobSeq && todo.tmpltTodoJobSeq
    ? `${todo.todoTmpltJobSeq}:${todo.tmpltTodoJobSeq}`
    : null

const numericValue = (value: number | string) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

const errorMessage = (error: unknown, fallback: string) => {
  if (!axios.isAxiosError<{ message?: unknown }>(error)) return fallback
  const message = error.response?.data?.message
  return typeof message === 'string' ? message : fallback
}

function getGroupItems(
  group: TodoTemplate,
  childrenByParent: Map<string, TodoTemplate[]>
): TodoTemplate[] {
  const pending = [templateKey(group)]
  const visited = new Set(pending)
  const items = [group]
  let index = 0

  while (index < pending.length) {
    const parentId = pending[index]
    ;(childrenByParent.get(parentId) ?? []).forEach((child) => {
      const childId = templateKey(child)
      if (visited.has(childId)) return
      visited.add(childId)
      items.push(child)
      if (child.TODO_JOB_SE_CD === 'G') pending.push(childId)
    })
    index++
  }

  return items
}

export default function ScheduleTodoManager({ schedule, onClose }: Props) {
  const t = useTranslation()
  const currentUser = useAuthStore((state) => state.user)
  const [todos, setTodos] = useState<ScheduleTodo[]>([])
  const [templates, setTemplates] = useState<TodoTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingTemplates, setLoadingTemplates] = useState(false)
  const [savingAdd, setSavingAdd] = useState(false)
  const [activeTodoKey, setActiveTodoKey] = useState('')
  const [error, setError] = useState('')
  const [selectionOpen, setSelectionOpen] = useState(false)
  const [selectedTemplateKey, setSelectedTemplateKey] = useState('')

  const loadTodos = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await scheduleTodoApi.getAll(schedule.id)
      setTodos(response.data)
    } catch (requestError: unknown) {
      setError(errorMessage(requestError, '할일 목록을 불러오지 못했습니다'))
    } finally {
      setLoading(false)
    }
  }, [schedule.id])

  useEffect(() => {
    void loadTodos()
  }, [loadTodos])

  const templatesByKey = useMemo(
    () => new Map(templates.map((todo) => [templateKey(todo), todo])),
    [templates]
  )
  const childrenByParent = useMemo(() => {
    const result = new Map<string, TodoTemplate[]>()
    templates.forEach((todo) => {
      const key = parentKey(todo)
      const children = result.get(key) ?? []
      children.push(todo)
      result.set(key, children)
    })
    result.forEach((children) => children.sort((a, b) =>
      numericValue(a.TODO_ORD) - numericValue(b.TODO_ORD)
      || idString(a.TODO_JOB_SEQ).localeCompare(idString(b.TODO_JOB_SEQ), undefined, { numeric: true })
    ))
    return result
  }, [templates])
  const templateRoots = useMemo(
    () => templates
      .filter((todo) => {
        const key = parentKey(todo)
        return key === '0' || !templatesByKey.has(key)
      })
      .sort((a, b) =>
        numericValue(a.TODO_ORD) - numericValue(b.TODO_ORD)
        || idString(a.TODO_JOB_SEQ).localeCompare(idString(b.TODO_JOB_SEQ), undefined, { numeric: true })
      ),
    [templates, templatesByKey]
  )
  const selectedTemplate = templatesByKey.get(selectedTemplateKey)
  const selectedItems = selectedTemplate
    ? selectedTemplate.TODO_JOB_SE_CD === 'G'
      ? getGroupItems(selectedTemplate, childrenByParent)
      : [selectedTemplate]
    : []
  const existingTodoKeys = useMemo(
    () => new Set(todos.map(sourceTodoKey).filter((key): key is string => key !== null)),
    [todos]
  )
  const canAddSelected = selectedItems.some((todo) => !existingTodoKeys.has(templateKey(todo)))
  const childrenByTodoParent = useMemo(() => {
    const result = new Map<string, ScheduleTodo[]>()
    todos.forEach((todo) => {
      const parent = scheduleTodoParentKey(todo)
      const children = result.get(parent) ?? []
      children.push(todo)
      result.set(parent, children)
    })
    result.forEach((children) => children.sort((a, b) =>
      a.todoOrd - b.todoOrd
      || idString(a.todoJobSeq).localeCompare(idString(b.todoJobSeq), undefined, { numeric: true })
    ))
    return result
  }, [todos])
  const todoById = useMemo(
    () => new Map(todos.map((todo) => [scheduleTodoKey(todo), todo])),
    [todos]
  )
  const todoRoots = useMemo(
    () => todos
      .filter((todo) =>
        todo.upTodoJobSeq === '0' || !todoById.has(scheduleTodoParentKey(todo))
      )
      .sort((a, b) =>
        a.userSeq.localeCompare(b.userSeq, undefined, { numeric: true })
        || a.todoOrd - b.todoOrd
        || idString(a.todoJobSeq).localeCompare(idString(b.todoJobSeq), undefined, { numeric: true })
      ),
    [todoById, todos]
  )
  const assignees = useMemo(() => {
    const participants = [schedule.createdBy, ...schedule.participants]
    return Array.from(new Map(participants.map((participant) => [
      String(participant.id),
      participant,
    ])).values())
  }, [schedule.createdBy, schedule.participants])
  const getAssigneeName = (userSeq: string) =>
    assignees.find((participant) => String(participant.id) === userSeq)?.name
      ?? t('사용자 {id}', { id: userSeq })

  const openAddSelection = async () => {
    setError('')
    setSelectionOpen(true)
    if (templates.length > 0) return

    setLoadingTemplates(true)
    try {
      const response = await todoTemplateApi.getAll()
      setTemplates(response.data)
    } catch (requestError: unknown) {
      setError(errorMessage(requestError, '할일 계획을 불러오지 못했습니다'))
    } finally {
      setLoadingTemplates(false)
    }
  }

  const addSelected = async () => {
    if (!selectedTemplate || !canAddSelected || savingAdd) return

    setSavingAdd(true)
    setError('')
    try {
      await scheduleTodoApi.add(schedule.id, {
        todoTmpltJobSeq: idString(selectedTemplate.JOB_SEQ),
        todoJobSeq: idString(selectedTemplate.TODO_JOB_SEQ),
      })
      setSelectionOpen(false)
      setSelectedTemplateKey('')
      await loadTodos()
    } catch (requestError: unknown) {
      setError(errorMessage(requestError, '할일을 추가하지 못했습니다'))
    } finally {
      setSavingAdd(false)
    }
  }

  const updateCompletion = async (todo: ScheduleTodo, isComplete: boolean) => {
    const key = scheduleTodoKey(todo)
    setActiveTodoKey(key)
    setError('')
    try {
      await scheduleTodoApi.updateCompletion(
        schedule.id,
        todo.userSeq,
        todo.todoJobSeq,
        isComplete ? 'Y' : 'N'
      )
      await loadTodos()
    } catch (requestError: unknown) {
      setError(errorMessage(requestError, '할일 완료 상태를 변경하지 못했습니다'))
    } finally {
      setActiveTodoKey('')
    }
  }

  const updateAssignee = async (todo: ScheduleTodo, todoUserSeq: string) => {
    if (todoUserSeq === todo.todoUserSeq) return

    const key = scheduleTodoKey(todo)
    setActiveTodoKey(key)
    setError('')
    try {
      await scheduleTodoApi.updateAssignee(
        schedule.id,
        todo.userSeq,
        todo.todoJobSeq,
        todoUserSeq
      )
      await loadTodos()
    } catch (requestError: unknown) {
      setError(errorMessage(requestError, '할일 담당자를 변경하지 못했습니다'))
    } finally {
      setActiveTodoKey('')
    }
  }

  const deleteTodo = async (todo: ScheduleTodo) => {
    const descendantCount = (item: ScheduleTodo): number => {
      const children = childrenByTodoParent.get(scheduleTodoKey(item)) ?? []
      return children.length + children.reduce(
        (count, child) => count + descendantCount(child),
        0
      )
    }
    const childCount = descendantCount(todo)
    const confirmation = childCount > 0
      ? t('“{title}”과 하위 할일 {count}개를 함께 삭제할까요?', {
          title: todo.todoTitle,
          count: childCount,
        })
      : t('선택한 할일을 삭제할까요?')
    if (!window.confirm(confirmation)) return

    const key = scheduleTodoKey(todo)
    setActiveTodoKey(key)
    setError('')
    try {
      await scheduleTodoApi.delete(schedule.id, todo.userSeq, todo.todoJobSeq)
      await loadTodos()
    } catch (requestError: unknown) {
      setError(errorMessage(requestError, '할일을 삭제하지 못했습니다'))
    } finally {
      setActiveTodoKey('')
    }
  }

  function renderTemplateOptions(todo: TodoTemplate, depth: number): ReactNode[] {
    const selectedItems = todo.TODO_JOB_SE_CD === 'G'
      ? getGroupItems(todo, childrenByParent)
      : [todo]
    const hasAvailableItem = selectedItems.some((item) =>
      !existingTodoKeys.has(templateKey(item))
    )
    const disabled = !hasAvailableItem
    const children = childrenByParent.get(templateKey(todo)) ?? []

    return [
      <option key={templateKey(todo)} value={templateKey(todo)} disabled={disabled}>
        {`${'\u00a0\u00a0'.repeat(Math.min(depth, 8))}${t(todo.TODO_JOB_SE_CD === 'G' ? '그룹' : '일반 할일')} · ${todo.TODO_JOB_TITLE}`}
      </option>,
      ...children.flatMap((child) => renderTemplateOptions(child, depth + 1)),
    ]
  }

  function renderTodo(todo: ScheduleTodo, depth: number): ReactNode {
    const children = childrenByTodoParent.get(scheduleTodoKey(todo)) ?? []
    const todoId = scheduleTodoKey(todo)
    const busy = activeTodoKey === todoId
    const isGroup = todo.todoJobSeCd === 'G'
    const canComplete = schedule.createdBy.id === currentUser?.id
      || todo.todoUserSeq === String(currentUser?.id)
    const canDelete = schedule.createdBy.id === currentUser?.id
      || todo.userSeq === String(currentUser?.id)
    const assigneeIsParticipant = assignees.some(
      (participant) => String(participant.id) === todo.todoUserSeq
    )

    return (
      <li key={todoId} className="list-none">
        <div
          className="flex items-center gap-3 rounded-xl border border-gray-100 bg-white px-3 py-3"
          style={{ marginLeft: `${Math.min(depth, 6) * 16}px` }}
        >
          {isGroup ? (
            <span className="w-4 shrink-0 text-center text-xs font-bold text-sapphire-600" aria-hidden="true">
              G
            </span>
          ) : (
            <input
              type="checkbox"
              checked={todo.cmpltYn === 'Y'}
              onChange={(event) => void updateCompletion(todo, event.target.checked)}
              disabled={busy || !canComplete}
              aria-label={t('{title} 완료', { title: todo.todoTitle })}
              className="h-4 w-4 shrink-0 accent-sapphire-600"
            />
          )}
          <div className="min-w-0 flex-1">
            {todo.todoGroupTitle && (
              <p className="truncate text-xs text-gray-400">{todo.todoGroupTitle}</p>
            )}
            <p className={`truncate text-sm font-medium ${
              todo.cmpltYn === 'Y' ? 'text-gray-400 line-through' : 'text-gray-800'
            }`}>
              {todo.todoTitle}
            </p>
            {todo.todoJobCntn && (
              <p className="mt-0.5 whitespace-pre-wrap text-xs text-gray-500">
                {todo.todoJobCntn}
              </p>
            )}
            {isGroup ? (
              <p className="mt-1 text-xs text-gray-500">
                {t('담당자')}: {getAssigneeName(todo.todoUserSeq)}
              </p>
            ) : (
              <label className="mt-1 flex items-center gap-2 text-xs text-gray-500">
                <span>{t('담당자')}</span>
                <select
                  value={todo.todoUserSeq}
                  onChange={(event) => void updateAssignee(todo, event.target.value)}
                  disabled={busy}
                  aria-label={t('{title} 담당자', { title: todo.todoTitle })}
                  className="max-w-[12rem] rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs text-gray-700 disabled:opacity-50"
                >
                  {!assigneeIsParticipant && (
                    <option value={todo.todoUserSeq}>
                      {getAssigneeName(todo.todoUserSeq)} · {t('참여자 아님')}
                    </option>
                  )}
                  {assignees.map((participant) => (
                    <option key={participant.id} value={String(participant.id)}>
                      {participant.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {canDelete && (
            <button
              type="button"
              onClick={() => void deleteTodo(todo)}
              disabled={busy}
              aria-label={t('{title} 할일 삭제', { title: todo.todoTitle })}
              className="shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-red-500 hover:bg-red-50 disabled:opacity-50"
            >
              {t('삭제')}
            </button>
          )}
        </div>
        {children.length > 0 && (
          <ul className="mt-2 space-y-2 border-l-2 border-sapphire-100 pl-2">
            {children.map((child) => renderTodo(child, depth + 1))}
          </ul>
        )}
      </li>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end">
      <button
        type="button"
        aria-label={t('창 닫기')}
        className="absolute inset-0 bg-black/40"
        onClick={onClose}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="schedule-todos-title"
        className="relative max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-white px-5 pb-6 pt-4"
      >
        <div className="mb-4 flex items-center justify-between border-b border-gray-100 pb-3">
          <div className="min-w-0">
            <h2 id="schedule-todos-title" className="text-lg font-bold text-gray-800">
              {t('할일 관리')}
            </h2>
            <p className="truncate text-sm text-gray-500">{schedule.title}</p>
          </div>
          <button
            type="button"
            aria-label={t('닫기')}
            className="ml-3 text-gray-400 hover:text-gray-600"
            onClick={onClose}
          >
            <span className="text-2xl leading-none">×</span>
          </button>
        </div>

        {error && (
          <p role="alert" className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600">
            {t(error)}
          </p>
        )}

        <div className="mb-4 flex justify-end">
          <button type="button" className="btn-primary" onClick={() => void openAddSelection()}>
            {t('할일 추가')}
          </button>
        </div>

        {selectionOpen && (
          <div className="mb-4 space-y-3 rounded-xl border border-sapphire-100 bg-sapphire-50 p-3">
            <label htmlFor="schedule-todo-template" className="block text-xs font-semibold text-gray-600">
              {t('계획 할일 선택')}
            </label>
            <select
              id="schedule-todo-template"
              className="input-field"
              value={selectedTemplateKey}
              onChange={(event) => setSelectedTemplateKey(event.target.value)}
              disabled={loadingTemplates}
            >
              <option value="">{t('할일 선택')}</option>
              {templateRoots.flatMap((root) => renderTemplateOptions(root, 0))}
            </select>
            {loadingTemplates && (
              <p className="text-xs text-gray-500">{t('계획 할일을 불러오는 중입니다...')}</p>
            )}
            {!loadingTemplates && templates.length === 0 && (
              <p className="text-xs text-gray-500">{t('추가할 할일이 없습니다')}</p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                className="btn-secondary flex-1"
                onClick={() => setSelectionOpen(false)}
                disabled={savingAdd}
              >
                {t('취소')}
              </button>
              <button
                type="button"
                className="btn-primary flex-1"
                onClick={() => void addSelected()}
                disabled={!canAddSelected || loadingTemplates || savingAdd}
              >
                {t(savingAdd ? '저장 중...' : '선택 추가')}
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <p className="py-8 text-center text-sm text-gray-400">{t('할일을 불러오는 중입니다...')}</p>
        ) : todos.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-400">{t('등록된 할일이 없습니다')}</p>
        ) : (
          <ul className="space-y-2">{todoRoots.map((root) => renderTodo(root, 0))}</ul>
        )}
      </section>
    </div>
  )
}

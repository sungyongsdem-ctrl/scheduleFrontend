'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import axios from 'axios'
import { PlanViewMode, TodoTemplate } from '@/types'
import { todoTemplateApi } from '@/lib/api'
import { useTranslation } from '@/lib/i18n'
import { useScheduleStore } from '@/store/schedule'

interface Props {
  onUnauthenticated: () => void
}

type TodoEditor =
  | { mode: 'create'; parent: TodoTemplate | null }
  | { mode: 'edit'; todo: TodoTemplate }

const idString = (value: string | number | null | undefined) =>
  value == null ? '' : String(value)

const todoKey = (todo: TodoTemplate) =>
  `${idString(todo.JOB_SEQ)}:${idString(todo.TODO_JOB_SEQ)}`

const parentKey = (todo: TodoTemplate) =>
  idString(todo.UP_TODO_JOB_SEQ) === '0'
    ? '0'
    : `${idString(todo.JOB_SEQ)}:${idString(todo.UP_TODO_JOB_SEQ)}`

const numericValue = (value: number | string) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

const isAuthenticationError = (error: unknown) =>
  axios.isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0)

const errorMessage = (error: unknown, fallback: string) => {
  if (!axios.isAxiosError<{ message?: unknown }>(error)) return fallback
  const message = error.response?.data?.message
  return typeof message === 'string' ? message : fallback
}

export default function TodoPlansTab({ onUnauthenticated }: Props) {
  const t = useTranslation()
  const { setPlanViewMode } = useScheduleStore()
  const [todos, setTodos] = useState<TodoTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [needsLogin, setNeedsLogin] = useState(false)
  const [editor, setEditor] = useState<TodoEditor | null>(null)
  const [title, setTitle] = useState('')
  const [todoType, setTodoType] = useState<'G' | 'T'>('T')
  const [ratio, setRatio] = useState('0')
  const [order, setOrder] = useState('1')
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())

  const fetchTodos = useCallback(async () => {
    setLoading(true)
    setError('')
    setNeedsLogin(false)
    try {
      const response = await todoTemplateApi.getAll()
      setTodos(response.data)
    } catch (requestError: unknown) {
      setError(errorMessage(requestError, '할일 목록을 불러오지 못했습니다'))
      setNeedsLogin(isAuthenticationError(requestError))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchTodos()
  }, [fetchTodos])

  const todoByKey = useMemo(
    () => new Map(todos.map((todo) => [todoKey(todo), todo])),
    [todos]
  )
  const childrenByParent = useMemo(() => {
    const result = new Map<string, TodoTemplate[]>()
    todos.forEach((todo) => {
      const key = parentKey(todo)
      const siblings = result.get(key) ?? []
      siblings.push(todo)
      result.set(key, siblings)
    })
    result.forEach((siblings) => siblings.sort((a, b) =>
      numericValue(a.TODO_ORD) - numericValue(b.TODO_ORD)
      || idString(a.TODO_JOB_SEQ).localeCompare(idString(b.TODO_JOB_SEQ), undefined, { numeric: true })
    ))
    return result
  }, [todos])
  const roots = useMemo(
    () => todos
      .filter((todo) => {
        const key = parentKey(todo)
        return key === '0' || !todoByKey.has(key)
      })
      .sort((a, b) =>
        numericValue(a.TODO_ORD) - numericValue(b.TODO_ORD)
        || idString(a.TODO_JOB_SEQ).localeCompare(idString(b.TODO_JOB_SEQ), undefined, { numeric: true })
      ),
    [todoByKey, todos]
  )

  const openCreate = (parent: TodoTemplate | null) => {
    const siblingTodos = childrenByParent.get(parent ? todoKey(parent) : '0') ?? []
    setTitle('')
    setTodoType('T')
    setRatio('0')
    setOrder(String(Math.max(0, ...siblingTodos.map((todo) => numericValue(todo.TODO_ORD))) + 1))
    setError('')
    setEditor({ mode: 'create', parent })
  }

  const openEdit = (todo: TodoTemplate) => {
    setTitle(todo.TODO_JOB_TITLE)
    setRatio(String(todo.TODO_RATIO))
    setOrder(String(todo.TODO_ORD))
    setError('')
    setEditor({ mode: 'edit', todo })
  }

  const saveTodo = async () => {
    const activeEditor = editor
    if (!activeEditor) return

    const trimmedTitle = title.trim()
    const parsedRatio = Number(ratio)
    const parsedOrder = Number(order)
    if (!trimmedTitle) {
      setError('할일 제목을 입력하세요')
      return
    }
    if (!Number.isFinite(parsedRatio) || parsedRatio < 0 || parsedRatio > 100) {
      setError('업무비중은 0에서 100 사이의 숫자여야 합니다')
      return
    }
    if (!Number.isInteger(parsedOrder) || parsedOrder < 1) {
      setError('할일순서는 1 이상의 정수여야 합니다')
      return
    }

    setSaving(true)
    setError('')
    try {
      const values: Partial<TodoTemplate> = {
        TODO_JOB_TITLE: trimmedTitle,
        TODO_RATIO: parsedRatio,
        TODO_ORD: parsedOrder,
      }
      if (activeEditor.mode === 'edit') {
        await todoTemplateApi.update(
          idString(activeEditor.todo.JOB_SEQ),
          idString(activeEditor.todo.TODO_JOB_SEQ),
          values
        )
      } else {
        await todoTemplateApi.create({
          ...values,
          TODO_JOB_SE_CD: todoType,
          JOB_SEQ: activeEditor.parent?.JOB_SEQ ?? '0',
          UP_TODO_JOB_SEQ: activeEditor.parent?.TODO_JOB_SEQ ?? '0',
        })
      }
      setEditor(null)
      await fetchTodos()
    } catch (requestError: unknown) {
      setError(errorMessage(requestError, '할일을 저장하지 못했습니다'))
      setNeedsLogin(isAuthenticationError(requestError))
    } finally {
      setSaving(false)
    }
  }

  const countDescendants = (todo: TodoTemplate): number => {
    const children = childrenByParent.get(todoKey(todo)) ?? []
    return children.length + children.reduce((count, child) => count + countDescendants(child), 0)
  }

  const deleteTodo = async (todo: TodoTemplate) => {
    const childCount = countDescendants(todo)
    const confirmation = childCount > 0
      ? t('“{title}”과 하위 할일 {count}개를 함께 삭제할까요?', {
          title: todo.TODO_JOB_TITLE,
          count: childCount,
        })
      : t('“{title}” 할일을 삭제할까요?', { title: todo.TODO_JOB_TITLE })
    if (!window.confirm(confirmation)) return

    setError('')
    try {
      await todoTemplateApi.delete(idString(todo.JOB_SEQ), idString(todo.TODO_JOB_SEQ))
      await fetchTodos()
    } catch (requestError: unknown) {
      setError(errorMessage(requestError, '할일을 삭제하지 못했습니다'))
      setNeedsLogin(isAuthenticationError(requestError))
    }
  }

  const toggleExpanded = (todoId: string) => {
    setCollapsed((previous) => {
      const next = new Set(previous)
      if (next.has(todoId)) next.delete(todoId)
      else next.add(todoId)
      return next
    })
  }

  function renderTodo(todo: TodoTemplate, depth: number): ReactNode {
    const todoId = todoKey(todo)
    const children = childrenByParent.get(todoId) ?? []
    const isExpanded = !collapsed.has(todoId)

    return (
      <li key={todoId} className="list-none">
        <div
          className="flex items-center gap-2 rounded-xl border border-gray-100 bg-white px-3 py-3"
          style={{ marginLeft: `${Math.min(depth, 6) * 16}px` }}
        >
          {children.length > 0 ? (
            <button
              type="button"
              onClick={() => toggleExpanded(todoId)}
              aria-label={t(isExpanded ? '하위 할일 접기' : '하위 할일 펼치기')}
              aria-expanded={isExpanded}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100"
            >
              <span className={`transition-transform ${isExpanded ? 'rotate-90' : ''}`}>›</span>
            </button>
          ) : (
            <span className="w-8 shrink-0" aria-hidden="true" />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-gray-800">{todo.TODO_JOB_TITLE}</p>
            <p className="mt-1 text-xs text-gray-400">
              {t(todo.TODO_JOB_SE_CD === 'G' ? '그룹 (G)' : '할일 (T)')}
              {' · '}{t('업무비중')}: {numericValue(todo.TODO_RATIO)}% · {t('할일순서')}: {todo.TODO_ORD}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {todo.TODO_JOB_SE_CD === 'G' && (
              <button
                type="button"
                onClick={() => openCreate(todo)}
                aria-label={t('{title} 하위 할일 추가', { title: todo.TODO_JOB_TITLE })}
                className="rounded-lg px-2 py-1.5 text-xs font-medium text-sapphire-700 hover:bg-sapphire-50"
              >
                {t('+ 하위 할일')}
              </button>
            )}
            <button
              type="button"
              onClick={() => openEdit(todo)}
              aria-label={t('{title} 할일 수정', { title: todo.TODO_JOB_TITLE })}
              className="rounded-lg px-2 py-1.5 text-xs font-medium text-gray-500 hover:bg-gray-100"
            >
              {t('수정')}
            </button>
            <button
              type="button"
              onClick={() => void deleteTodo(todo)}
              aria-label={t('{title} 할일 삭제', { title: todo.TODO_JOB_TITLE })}
              className="rounded-lg px-2 py-1.5 text-xs font-medium text-red-500 hover:bg-red-50"
            >
              {t('삭제')}
            </button>
          </div>
        </div>
        {children.length > 0 && isExpanded && (
          <ul className="mt-2 space-y-2 border-l-2 border-sapphire-100 pl-2">
            {children.map((child) => renderTodo(child, depth + 1))}
          </ul>
        )}
      </li>
    )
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
          onClick={() => openCreate(null)}
          aria-label={t('할일 추가')}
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
            aria-selected={mode === 'TODO'}
            className={`border-b-2 px-1 py-3 text-xs font-semibold transition-colors ${
              mode === 'TODO'
                ? 'border-sapphire-600 text-sapphire-700'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            {t(mode === 'DS' ? '일일계획' : mode === 'PS' ? '기간계획' : mode === 'RS' ? '반복계획' : '할일계획')}
          </button>
        ))}
      </div>

      <main className="flex-1 overflow-y-auto px-4 py-4">
        {error && (
          <div role="alert" className="mb-3 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
            <p>{t(error)}</p>
            {needsLogin && (
              <button type="button" onClick={onUnauthenticated} className="mt-2 font-semibold underline">
                {t('로그인하러 가기')}
              </button>
            )}
          </div>
        )}

        {loading ? (
          <p className="py-12 text-center text-sm text-gray-400">{t('할일을 불러오는 중입니다...')}</p>
        ) : todos.length === 0 ? (
          <div className="card flex flex-col items-center px-6 py-12 text-center">
            <p className="font-semibold text-gray-700">{t('등록된 할일이 없습니다')}</p>
            <p className="mt-1 text-sm text-gray-400">{t('+ 버튼으로 첫 할일을 만들어 보세요')}</p>
          </div>
        ) : roots.length === 0 ? (
          <p className="py-12 text-center text-sm text-gray-400">{t('상위 할일을 찾을 수 없습니다')}</p>
        ) : (
          <ul className="space-y-3">{roots.map((root) => renderTodo(root, 0))}</ul>
        )}
      </main>

      {editor && (
        <div className="fixed inset-0 z-50 flex items-end">
          <button
            type="button"
            aria-label={t('창 닫기')}
            className="absolute inset-0 bg-black/40"
            onClick={() => setEditor(null)}
          />
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="todo-editor-title"
            className="relative max-h-[85vh] w-full overflow-y-auto rounded-t-3xl bg-white px-5 pb-6 pt-4"
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-gray-300" />
            <div className="mb-5 flex items-center justify-between">
              <h2 id="todo-editor-title" className="text-lg font-bold text-gray-800">
                {t(editor.mode === 'edit' ? '할일 수정' : editor.parent ? '하위 할일 추가' : '새 할일')}
              </h2>
              <button
                type="button"
                onClick={() => setEditor(null)}
                aria-label={t('닫기')}
                className="text-gray-400 hover:text-gray-600"
              >
                <span className="text-2xl leading-none">×</span>
              </button>
            </div>
            <div className="space-y-4">
              {editor.mode === 'create' && (
                <div>
                  <label htmlFor="todo-type" className="mb-1 block text-xs font-semibold text-gray-500">
                    {t('할일 구분 *')}
                  </label>
                  <select
                    id="todo-type"
                    className="input-field"
                    value={todoType}
                    onChange={(event) => setTodoType(event.target.value as 'G' | 'T')}
                  >
                    <option value="G">{t('그룹 (G)')}</option>
                    <option value="T">{t('할일 (T)')}</option>
                  </select>
                </div>
              )}
              <div>
                <label htmlFor="todo-title" className="mb-1 block text-xs font-semibold text-gray-500">
                  {t('할일제목 *')}
                </label>
                <input
                  id="todo-title"
                  autoFocus
                  maxLength={1000}
                  className="input-field"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="todo-ratio" className="mb-1 block text-xs font-semibold text-gray-500">
                    {t('업무비중 *')}
                  </label>
                  <input
                    id="todo-ratio"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    className="input-field"
                    value={ratio}
                    onChange={(event) => setRatio(event.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="todo-order" className="mb-1 block text-xs font-semibold text-gray-500">
                    {t('할일순서 *')}
                  </label>
                  <input
                    id="todo-order"
                    type="number"
                    min="1"
                    step="1"
                    className="input-field"
                    value={order}
                    onChange={(event) => setOrder(event.target.value)}
                  />
                </div>
              </div>
              {error && <p role="alert" className="text-sm text-red-500">{t(error)}</p>}
            </div>
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                className="btn-secondary flex-1"
                onClick={() => setEditor(null)}
                disabled={saving}
              >
                {t('취소')}
              </button>
              <button type="button" className="btn-primary flex-1" onClick={() => void saveTodo()} disabled={saving}>
                {saving ? t('저장 중...') : t('할일 저장')}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

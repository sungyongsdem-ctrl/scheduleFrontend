import axios from 'axios'
import { Friend, FriendCandidate, JobTemplate, Schedule, ScheduleTodo, ScheduleTodoStatus, TodoTemplate } from '@/types'

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api'

const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
})

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token')
    if (token) config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => Promise.reject(err)
)

export default api

export const authApi = {
  checkUserId: (userId: string) =>
    api.get<{ available: boolean }>('/auth/check-user-id', { params: { userId } }),
  sendEmailCode: (email: string) =>
    api.post<{ message: string }>('/auth/email/send-code', { email }),
  verifyEmailCode: (email: string, code: string) =>
    api.post<{ verificationToken: string }>('/auth/email/verify-code', { email, code }),
  register: (data: {
    userId: string
    userSeCd: string
    password: string
    userNm: string
    email: string
    emailVerificationToken: string
  }) =>
    api.post('/auth/register', data),
  login: (data: { userId: string; password: string }) =>
    api.post('/auth/login', data),
  checkSession: () => api.get<{ authenticated: boolean }>('/auth/session'),
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.put('/auth/password', data),
  getProfile: () => api.get('/auth/me'),
  updateProfile: (data: unknown) => api.put('/auth/me', data),
}

export const scheduleApi = {
  getAll: (params?: { startDate?: string; endDate?: string }) =>
    api.get('/schedules', { params }),
  getById: (id: number) => api.get(`/schedules/${id}`),
  create: (data: unknown) => api.post('/schedules', data),
  update: (id: number, data: {
    title: string
    description: string
    startTime: string
    endTime: string
    timeZone: string
  }) => api.put<Schedule>(`/schedules/${id}`, data),
  delete: (id: number) => api.delete(`/schedules/${id}`),
  resetDay: (date: string) => api.delete('/schedules/reset', { params: { date } }),
  invite: (id: number, userIds: number[]) =>
    api.post<Schedule>(`/schedules/${id}/invite`, { userIds }),
  updateProgress: (id: number, progress: number) =>
    api.put(`/schedules/${id}/progress`, { progress }),
}

export const chatApi = {
  getRooms: () => api.get('/chat/rooms'),
  getOrCreateRoom: (jobSeq: number) =>
    api.post<{ id: number; jobSeq: number }>('/chat/rooms', { jobSeq }),
  getMessages: (roomId: number, page = 0) =>
    api.get(`/chat/rooms/${roomId}/messages`, { params: { page, size: 50 } }),
  sendMessage: (roomId: number, data: {
    content: string
    messageType?: 'TEXT' | 'FILE' | 'IMAGE' | 'PROGRESS'
    fileUrl?: string
    fileName?: string
    progress?: number
  }) => api.post(`/chat/rooms/${roomId}/messages`, data),
  uploadFile: (roomId: number, file: File) => {
    const form = new FormData()
    form.append('file', file)
    return api.post(`/chat/rooms/${roomId}/files`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
}

export const friendApi = {
  getAll: () => api.get<Friend[]>('/friends'),
  add: (data: { friendUserSeq: number }) => api.post('/friends', data),
  remove: (friendId: number) => api.delete(`/friends/${friendId}`),
  search: (keyword: string) =>
    api.get<FriendCandidate[]>('/friends/search', { params: { keyword } }),
}

export const planApi = {
  getAll: () => api.get<JobTemplate[]>('/jts/job-templates'),
  create: (data: Partial<JobTemplate>) => api.post<JobTemplate>('/jts/job-templates', data),
  update: (jobTmpltSeq: string, data: Partial<JobTemplate>) =>
    api.patch<JobTemplate>('/jts/job-templates/item', data, { params: { JOB_TMPLT_SEQ: jobTmpltSeq } }),
  delete: (jobTmpltSeq: string) =>
    api.delete(`/jts/job-templates/item`, { params: { JOB_TMPLT_SEQ: jobTmpltSeq } }),
}

export const jobTemplateTodoApi = {
  getSelectedRoots: (jobTemplateSeq: string) =>
    api.get<string[]>(`/jts/job-templates/${jobTemplateSeq}/todo-plans`),
  replaceSelectedRoots: (jobTemplateSeq: string, todoJobSeqs: string[]) =>
    api.put<void>(`/jts/job-templates/${jobTemplateSeq}/todo-plans`, { todoJobSeqs }),
}

export const todoTemplateApi = {
  getAll: () => api.get<TodoTemplate[]>('/jts/todo-templates'),
  create: (data: Partial<TodoTemplate>) => api.post<TodoTemplate>('/jts/todo-templates', data),
  update: (jobSeq: string, todoJobSeq: string, data: Partial<TodoTemplate>) =>
    api.patch<TodoTemplate>('/jts/todo-templates/item', data, {
      params: { JOB_SEQ: jobSeq, TODO_JOB_SEQ: todoJobSeq },
    }),
  delete: (jobSeq: string, todoJobSeq: string) =>
    api.delete('/jts/todo-templates/item', {
      params: { JOB_SEQ: jobSeq, TODO_JOB_SEQ: todoJobSeq },
    }),
}

export const scheduleTodoApi = {
  getStatuses: (scheduleIds: number[]) =>
    api.post<ScheduleTodoStatus[]>('/schedules/todo-status', { scheduleIds }),
  getAll: (scheduleId: number) =>
    api.get<ScheduleTodo[]>(`/schedules/${scheduleId}/todos`),
  add: (scheduleId: number, data: { todoTmpltJobSeq: string; todoJobSeq: string }) =>
    api.post<ScheduleTodo[]>(`/schedules/${scheduleId}/todos`, data),
  updateCompletion: (
    scheduleId: number,
    todoOwnerUserSeq: string,
    todoJobSeq: string,
    cmpltYn: ScheduleTodo['cmpltYn']
  ) =>
    api.patch<void>(
      `/schedules/${scheduleId}/todos/${todoJobSeq}`,
      { cmpltYn, todoOwnerUserSeq }
    ),
  updateAssignee: (
    scheduleId: number,
    todoOwnerUserSeq: string,
    todoJobSeq: string,
    todoUserSeq: string
  ) =>
    api.patch<void>(
      `/schedules/${scheduleId}/todos/${todoJobSeq}/assignee`,
      { todoOwnerUserSeq, todoUserSeq }
    ),
  delete: (scheduleId: number, todoOwnerUserSeq: string, todoJobSeq: string) =>
    api.delete(`/schedules/${scheduleId}/todos/${todoJobSeq}`, {
      params: { todoOwnerUserSeq },
    }),
}

export const paymentApi = {
  get: () => api.get('/payment'),
  save: (data: unknown) => api.post('/payment', data),
  update: (data: unknown) => api.put('/payment', data),
}

export type ScheduleType = 'DAILY' | 'PERIOD' | 'RECURRING' | 'SPECIAL'
export type RecurringType = 'DR' | 'WR' | 'MR' | 'YR'
export type ViewMode = 'DAY' | 'WEEK' | 'MONTH' | 'YEAR'
export type JobTemplateType = 'DS' | 'PS' | 'RS' | 'SS'
export type PlanViewMode = 'DS' | 'PS' | 'RS' | 'TODO'
export type TodoJobType = 'G' | 'T'

export interface User {
  id: number
  name: string
  phone: string
  email?: string | null
  birthDate?: string | null
  address?: string | null
  addressDetail?: string | null
  zip?: string | null
  userId?: string | null
  userSeCd?: string | null
  profileImage?: string | null
  createdAt?: string
  updatedAt?: string
}

export interface Schedule {
  id: number
  parentId?: number | null
  title: string
  description?: string
  type: ScheduleType
  startDate: string
  endDate?: string
  startTime?: string
  endTime?: string
  recurringType?: RecurringType
  recurringEndDate?: string
  recurringWeekdays?: string[]
  repSpecialApplyDt1?: string | null
  repSpecialApplyDt2?: string | null
  repSpecialApplyDt3?: string | null
  location?: string
  color?: string
  createdBy: User
  participants: User[]
  chatRoomId?: number
  progress?: number
  createdAt: string
  updatedAt: string
}

export interface ChatRoom {
  id: number
  scheduleId: number
  scheduleName: string
  participants: User[]
  lastMessage?: ChatMessage
  unreadCount: number
}

export interface ChatMessage {
  id: number
  chatRoomId: number
  sender: User
  content: string
  messageType: 'TEXT' | 'FILE' | 'IMAGE' | 'PROGRESS'
  fileUrl?: string
  fileName?: string
  progress?: number
  createdAt: string
}

export interface Friend {
  id: number
  user: User
  nickname?: string
  addedAt: string
}

export interface FriendCandidate {
  id: number
  name: string
  userId: string
}

export interface PaymentInfo {
  id: number
  cardCompany: string
  cardNumber: string
  cardHolder: string
}

export interface AuthState {
  user: User | null
  token: string | null
  isLoggedIn: boolean
}

export interface ScheduleFormData {
  title: string
  description: string
  type: ScheduleType
  startDate: string
  endDate: string
  startTime: string
  endTime: string
  recurringType?: RecurringType
  recurringEndDate?: string
  location: string
  color: string
  invitedUserIds: number[]
}

export interface JobTemplate {
  JOB_TMPLT_SEQ: string | number
  USER_SEQ: string | number
  UP_JOB_TMPLT_SEQ: string | number
  COWORK_SEQ: string | number
  JOB_NM: string
  JOB_DTL?: string
  JOB_LOC?: string
  JOB_SE_CD: JobTemplateType
  JOB_ST_DT: string
  JOB_END_DT: string
  JOB_ST_DTTM: string
  JOB_END_DTTM: string
  PUBLIC_YN: string
  WEEK_SE_CD: string
  DAY_SE_APLY_DT: string
  SAT_IN_YN: string
  SUN_IN_YN: string
  DAILY_IN_YN: string
  REP_SE_CD?: 'DR' | 'WR' | 'MR' | 'YR' | ''
  REP_SPCL_APLY_DT1?: string
  REP_SPCL_APLY_DT2?: string
  REP_SPCL_APLY_DT3?: string
  JOB_APLY_YN?: 'Y' | 'N'
  MON_IN_YN?: string
  TUE_IN_YN?: string
  WED_IN_YN?: string
  THU_IN_YN?: string
  FRI_IN_YN?: string
  MAIN_JOB_YN: string
}

export interface TodoTemplate {
  JOB_SEQ: string | number
  USER_SEQ: string | number
  TODO_JOB_SEQ: string | number
  UP_TODO_JOB_SEQ: string | number
  TODO_JOB_SE_CD: TodoJobType
  TODO_JOB_TITLE: string
  TODO_RATIO: number | string
  TODO_ORD: number | string
}

export interface ScheduleTodo {
  jobSeq: string
  userSeq: string
  todoJobSeq: string
  upTodoJobSeq: string
  todoJobSeCd: TodoJobType
  todoTitle: string
  todoJobCntn: string | null
  todoUserSeq: string
  todoTmpltJobSeq: string | null
  tmpltTodoJobSeq: string | null
  todoGroupTitle: string | null
  todoOrd: number
  cmpltYn: 'Y' | 'N'
}

export interface ScheduleTodoStatus {
  scheduleId: number
  todoCount: number
  completedCount: number
}

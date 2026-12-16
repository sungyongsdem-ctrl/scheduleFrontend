import { User } from '@/types'

// In-memory store (resets on server restart)
export const db = {
  users: [
    { id: 1, name: '홍길동', userId: 'honggd', phone: '010-1234-5678', password: '$2a$10$hash1', email: 'hong@test.com', birthDate: '1990-05-15', address: '서울시 강남구', profileImage: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
    { id: 2, name: '김철수', userId: 'kimcs', phone: '010-2222-3333', password: '$2a$10$hash2', email: 'kim@test.com', birthDate: '1988-03-22', address: '서울시 마포구', profileImage: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
    { id: 3, name: '이영희', userId: 'leeyh', phone: '010-4444-5555', password: '$2a$10$hash3', email: 'lee@test.com', birthDate: '1992-11-08', address: '서울시 서초구', profileImage: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  ] as (User & { password: string })[],

  schedules: [
    {
      id: 1, title: '팀 주간 회의', description: '팀원 전체 참석 필수', type: 'RECURRING' as const,
      startDate: new Date().toISOString().slice(0,10), endDate: null, startTime: '10:00', endTime: '11:00',
      recurringType: 'WR' as const, recurringEndDate: '2026-12-31', recurringWeekdays: ['MON', 'WED', 'FRI'], location: '3층 회의실', color: '#3b5bf7',
      progress: null, createdById: 1,
      participantIds: [1, 2, 3], chatRoomId: 1,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
    },
    {
      id: 2, title: '앱 개발 프로젝트', description: '일정공유 앱 개발', type: 'PERIOD' as const,
      startDate: '2026-06-01', endDate: '2026-09-30', startTime: null, endTime: null,
      recurringType: null, recurringEndDate: null, location: null, color: '#7c3aed',
      progress: 35, createdById: 1,
      participantIds: [1, 2], chatRoomId: 2,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
    },
    {
      id: 3, title: '김철수 생일', description: null, type: 'SPECIAL' as const,
      startDate: '2026-06-28', endDate: null, startTime: null, endTime: null,
      recurringType: null, recurringEndDate: null, location: '강남 레스토랑', color: '#ec4899',
      progress: null, createdById: 1,
      participantIds: [1], chatRoomId: null,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
    },
    {
      id: 4, title: '기획서 작성', description: '2분기 기획서', type: 'DAILY' as const,
      startDate: new Date().toISOString().slice(0,10), endDate: null, startTime: '14:00', endTime: '17:00',
      recurringType: null, recurringEndDate: null, location: null, color: '#10b981',
      progress: null, createdById: 1,
      participantIds: [1], chatRoomId: null,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
    },
  ] as any[],

  chatRooms: [
    { id: 1, scheduleId: 1 },
    { id: 2, scheduleId: 2 },
  ],

  chatMessages: [
    { id: 1, chatRoomId: 1, senderId: 2, content: '안녕하세요! 오늘 회의 준비 되셨나요?', messageType: 'TEXT' as const, fileUrl: null, fileName: null, progress: null, createdAt: new Date(Date.now() - 3600000).toISOString() },
    { id: 2, chatRoomId: 1, senderId: 1, content: '네, 준비했습니다! 발표 자료도 완성했어요 😊', messageType: 'TEXT' as const, fileUrl: null, fileName: null, progress: null, createdAt: new Date(Date.now() - 3000000).toISOString() },
    { id: 3, chatRoomId: 1, senderId: 3, content: '저도 참석할게요!', messageType: 'TEXT' as const, fileUrl: null, fileName: null, progress: null, createdAt: new Date(Date.now() - 1800000).toISOString() },
    { id: 4, chatRoomId: 2, senderId: 2, content: '프로젝트 진행률이 35%로 업데이트 되었습니다', messageType: 'PROGRESS' as const, fileUrl: null, fileName: null, progress: 35, createdAt: new Date(Date.now() - 7200000).toISOString() },
    { id: 5, chatRoomId: 2, senderId: 1, content: '좋아요! 이번 주 UI 작업 완료 목표입니다', messageType: 'TEXT' as const, fileUrl: null, fileName: null, progress: null, createdAt: new Date(Date.now() - 3600000).toISOString() },
  ] as any[],

  friends: [
    { id: 1, userId: 1, friendUserId: 2, nickname: null, addedAt: new Date().toISOString() },
    { id: 2, userId: 1, friendUserId: 3, nickname: null, addedAt: new Date().toISOString() },
  ] as any[],

  payment: null as any,

  nextId: { user: 4, schedule: 5, message: 6, friend: 3 },
}

export function getUserById(id: number) {
  return db.users.find(u => u.id === id) || null
}

export function toUserDto(u: typeof db.users[0]) {
  return {
    id: u.id, name: u.name, phone: u.phone, email: u.email, birthDate: u.birthDate,
    address: u.address, addressDetail: u.addressDetail, zip: u.zip,
    userId: u.userId, userSeCd: u.userSeCd, profileImage: u.profileImage,
  }
}

export function toScheduleDto(s: typeof db.schedules[0]) {
  const createdBy = getUserById(s.createdById)!
  const participants = s.participantIds.map((id: number) => getUserById(id)).filter(Boolean)
  return {
    id: s.id, title: s.title, description: s.description, type: s.type,
    startDate: s.startDate, endDate: s.endDate, startTime: s.startTime, endTime: s.endTime,
    recurringType: s.recurringType, recurringEndDate: s.recurringEndDate,
    location: s.location, color: s.color, progress: s.progress,
    createdBy: toUserDto(createdBy), participants: participants.map(toUserDto),
    chatRoomId: s.chatRoomId, createdAt: s.createdAt, updatedAt: s.updatedAt
  }
}

// 토큰에 userId를 인코딩 — HMR로 모듈이 재로드되어도 유효
export function createToken(userId: number): string {
  return Buffer.from(`uid:${userId}:${Date.now()}`).toString('base64url')
}

export function getUserFromToken(token: string): typeof db.users[0] | null {
  try {
    const decoded = Buffer.from(token, 'base64url').toString('utf8')
    if (!decoded.startsWith('uid:')) return null
    const userId = parseInt(decoded.split(':')[1], 10)
    if (isNaN(userId)) return null
    return db.users.find(u => u.id === userId) || null
  } catch {
    return null
  }
}

export function simpleHash(pwd: string) {
  return 'hashed_' + Buffer.from(pwd).toString('base64')
}

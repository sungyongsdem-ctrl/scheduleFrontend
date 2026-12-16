import { NextRequest, NextResponse } from 'next/server'
import { db, toUserDto, simpleHash } from '@/lib/mockDb'

export async function POST(req: NextRequest) {
  const { userId, userSeCd, password, userNm } = await req.json()
  if (!userId || !userSeCd || !password || !userNm) {
    return NextResponse.json({ message: '필수 항목을 입력하세요' }, { status: 400 })
  }
  if (userId.length > 20 || userNm.length > 100 || !['01', '02'].includes(userSeCd)) {
    return NextResponse.json({ message: '입력값을 확인하세요' }, { status: 400 })
  }
  if (db.users.find(u => u.userId === userId)) {
    return NextResponse.json({ message: '이미 사용 중인 아이디입니다' }, { status: 400 })
  }
  const now = new Date().toISOString()
  const user = {
    id: db.nextId.user++, name: userNm, phone: '', userId, userSeCd,
    password: simpleHash(password), email: null, birthDate: null, address: null,
    addressDetail: null, zip: null, profileImage: null, createdAt: now, updatedAt: now,
  }
  db.users.push(user)
  return NextResponse.json(toUserDto(user))
}

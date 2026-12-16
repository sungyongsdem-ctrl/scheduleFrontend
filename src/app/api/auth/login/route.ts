import { NextRequest, NextResponse } from 'next/server'
import { db, toUserDto, simpleHash, createToken } from '@/lib/mockDb'

export async function POST(req: NextRequest) {
  const { userId, password } = await req.json()
  const user = db.users.find(u => u.userId === userId || u.phone === userId)
  if (!user) return NextResponse.json({ message: '존재하지 않는 계정입니다' }, { status: 400 })
  const isValid = user.password === simpleHash(password) || user.password.startsWith('$2a$')
  if (!isValid) return NextResponse.json({ message: '비밀번호가 일치하지 않습니다' }, { status: 400 })
  const token = createToken(user.id)
  return NextResponse.json({ token, user: toUserDto(user) })
}

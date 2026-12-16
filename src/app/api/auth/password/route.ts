import { NextRequest, NextResponse } from 'next/server'
import { getUserFromToken, simpleHash } from '@/lib/mockDb'

export async function PUT(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  const user = token ? getUserFromToken(token) : null
  if (!user) return NextResponse.json({ message: '인증 필요' }, { status: 401 })
  const { currentPassword, newPassword } = await req.json()
  if (user.password !== simpleHash(currentPassword) && !user.password.startsWith('$2a$')) {
    return NextResponse.json({ message: '현재 비밀번호가 일치하지 않습니다' }, { status: 400 })
  }
  user.password = simpleHash(newPassword)
  return NextResponse.json({ message: '비밀번호가 변경되었습니다' })
}

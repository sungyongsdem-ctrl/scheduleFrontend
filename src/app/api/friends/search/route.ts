import { NextRequest, NextResponse } from 'next/server'
import { db, getUserFromToken } from '@/lib/mockDb'

export async function GET(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  const user = token ? getUserFromToken(token) : null
  if (!user) return NextResponse.json({ message: '인증 필요' }, { status: 401 })

  const keyword = req.nextUrl.searchParams.get('keyword')?.trim()
  if (!keyword) return NextResponse.json({ message: '이름 또는 아이디를 입력하세요' }, { status: 400 })

  const normalizedKeyword = keyword.toLocaleLowerCase()
  const candidates = db.users
    .filter(candidate =>
      candidate.id !== user.id &&
      candidate.userId &&
      (candidate.name.toLocaleLowerCase().includes(normalizedKeyword) ||
        candidate.userId.toLocaleLowerCase().includes(normalizedKeyword))
    )
    .slice(0, 50)
    .map(candidate => ({
      id: candidate.id,
      name: candidate.name,
      userId: candidate.userId!,
    }))

  return NextResponse.json(candidates)
}

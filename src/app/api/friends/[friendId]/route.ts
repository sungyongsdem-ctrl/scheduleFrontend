import { NextRequest, NextResponse } from 'next/server'
import { db, getUserFromToken } from '@/lib/mockDb'

export async function DELETE(req: NextRequest, { params }: { params: { friendId: string } }) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  const user = token ? getUserFromToken(token) : null
  if (!user) return NextResponse.json({ message: '인증 필요' }, { status: 401 })
  const idx = db.friends.findIndex(f => f.id === Number(params.friendId) && f.userId === user.id)
  if (idx === -1) return NextResponse.json({ message: '친구를 찾을 수 없습니다' }, { status: 404 })
  db.friends.splice(idx, 1)
  return new NextResponse(null, { status: 204 })
}

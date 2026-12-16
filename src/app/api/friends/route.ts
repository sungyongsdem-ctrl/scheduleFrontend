import { NextRequest, NextResponse } from 'next/server'
import { db, getUserFromToken, getUserById, toUserDto } from '@/lib/mockDb'

function getUser(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  return token ? getUserFromToken(token) : null
}

export async function GET(req: NextRequest) {
  const user = getUser(req)
  if (!user) return NextResponse.json({ message: '인증 필요' }, { status: 401 })
  const friends = db.friends
    .filter(f => f.userId === user.id)
    .map(f => ({ id: f.id, user: toUserDto(getUserById(f.friendUserId)!), nickname: f.nickname, addedAt: f.addedAt }))
  return NextResponse.json(friends)
}

export async function POST(req: NextRequest) {
  const user = getUser(req)
  if (!user) return NextResponse.json({ message: '인증 필요' }, { status: 401 })
  const { friendUserSeq } = await req.json()
  const friendUser = db.users.find(u => u.id === Number(friendUserSeq) && u.userId)
  if (!friendUser) return NextResponse.json({ message: '사용자를 찾을 수 없습니다' }, { status: 400 })
  if (friendUser.id === user.id) return NextResponse.json({ message: '자기 자신을 추가할 수 없습니다' }, { status: 400 })
  if (db.friends.find(f => f.userId === user.id && f.friendUserId === friendUser.id))
    return NextResponse.json({ message: '이미 친구입니다' }, { status: 400 })
  const friend = { id: db.nextId.friend++, userId: user.id, friendUserId: friendUser.id, nickname: null, addedAt: new Date().toISOString() }
  db.friends.push(friend)
  return NextResponse.json({ id: friend.id, user: toUserDto(friendUser), nickname: null, addedAt: friend.addedAt })
}

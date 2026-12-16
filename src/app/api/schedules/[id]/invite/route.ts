import { NextRequest, NextResponse } from 'next/server'
import { db, getUserFromToken, toScheduleDto } from '@/lib/mockDb'

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  const user = token ? getUserFromToken(token) : null
  if (!user) return NextResponse.json({ message: '인증 필요' }, { status: 401 })
  const { userIds } = await req.json()
  const schedule = db.schedules.find(s => s.id === Number(params.id))
  if (!schedule) return NextResponse.json({ message: '일정 없음' }, { status: 404 })
  if (schedule.createdById !== user.id) {
    return NextResponse.json({ message: '일정 소유자만 친구를 초대할 수 있습니다' }, { status: 403 })
  }
  if (!Array.isArray(userIds) || userIds.length === 0) {
    return NextResponse.json({ message: '초대할 친구를 선택하세요' }, { status: 400 })
  }
  const friends = db.friends
    .filter(friend => friend.userId === user.id)
    .map(friend => friend.friendUserId)
  if (userIds.some((uid: number) => !friends.includes(uid))) {
    return NextResponse.json({ message: '친구만 일정에 초대할 수 있습니다' }, { status: 400 })
  }
  userIds.forEach((uid: number) => {
    if (!schedule.participantIds.includes(uid)) schedule.participantIds.push(uid)
  })
  if (schedule.participantIds.length >= 2 && !schedule.chatRoomId) {
    const room = { id: db.chatRooms.length + 1, scheduleId: schedule.id }
    db.chatRooms.push(room)
    schedule.chatRoomId = room.id
  }
  schedule.updatedAt = new Date().toISOString()
  return NextResponse.json(toScheduleDto(schedule))
}

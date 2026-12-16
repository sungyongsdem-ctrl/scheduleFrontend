import { NextRequest, NextResponse } from 'next/server'
import { db, getUserFromToken, toScheduleDto } from '@/lib/mockDb'

function getUser(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  return token ? getUserFromToken(token) : null
}

export async function GET(req: NextRequest) {
  const user = getUser(req)
  if (!user) return NextResponse.json({ message: '인증 필요' }, { status: 401 })
  const { searchParams } = new URL(req.url)
  const startDate = searchParams.get('startDate') || '2000-01-01'
  const endDate = searchParams.get('endDate') || '2099-12-31'

  const mySchedules = db.schedules.filter(s =>
    (s.createdById === user.id || s.participantIds.includes(user.id)) &&
    s.startDate >= startDate && s.startDate <= endDate
  )
  return NextResponse.json(mySchedules.map(toScheduleDto))
}

export async function POST(req: NextRequest) {
  const user = getUser(req)
  if (!user) return NextResponse.json({ message: '인증 필요' }, { status: 401 })
  const body = await req.json()
  const participantIds = [user.id, ...(body.invitedUserIds || [])]
  let chatRoomId: number | null = null
  if (participantIds.length >= 2) {
    const room = { id: db.chatRooms.length + 1, scheduleId: db.nextId.schedule }
    db.chatRooms.push(room)
    chatRoomId = room.id
  }
  const schedule = {
    id: db.nextId.schedule++,
    title: body.title, description: body.description || null,
    type: body.type, startDate: body.startDate,
    endDate: body.endDate || null, startTime: body.startTime || null, endTime: body.endTime || null,
    recurringType: body.recurringType || null, recurringEndDate: body.recurringEndDate || null,
    recurringWeekdays: body.recurringWeekdays || [],
    repSpecialApplyDt1: body.repSpecialApplyDt1 || null,
    repSpecialApplyDt2: body.repSpecialApplyDt2 || null,
    repSpecialApplyDt3: body.repSpecialApplyDt3 || null,
    location: body.location || null, color: body.color || '#3b5bf7',
    progress: body.type === 'PERIOD' ? 0 : null,
    createdById: user.id, participantIds, chatRoomId,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
  }
  db.schedules.push(schedule)
  return NextResponse.json(toScheduleDto(schedule))
}

import { NextRequest, NextResponse } from 'next/server'
import { db, getUserFromToken, toScheduleDto } from '@/lib/mockDb'

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  const user = token ? getUserFromToken(token) : null
  if (!user) return NextResponse.json({ message: '인증 필요' }, { status: 401 })
  const schedule = db.schedules.find(s => s.id === Number(params.id))
  if (!schedule) return NextResponse.json({ message: '일정 없음' }, { status: 404 })
  return NextResponse.json(toScheduleDto(schedule))
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  const user = token ? getUserFromToken(token) : null
  if (!user) return NextResponse.json({ message: '인증 필요' }, { status: 401 })
  const schedule = db.schedules.find(s => s.id === Number(params.id))
  if (!schedule) return NextResponse.json({ message: '일정 없음' }, { status: 404 })
  if (schedule.createdById !== user.id) {
    return NextResponse.json({ message: '소유자만 일정을 수정할 수 있습니다' }, { status: 403 })
  }

  const body = await req.json()
  const title = typeof body.title === 'string' ? body.title.trim() : ''
  if (!title) return NextResponse.json({ message: '제목을 입력하세요' }, { status: 400 })
  if (title.length > 200 || (typeof body.description === 'string' && body.description.length > 1000)) {
    return NextResponse.json({ message: '입력한 내용이 너무 깁니다' }, { status: 400 })
  }
  const validTime = (value: unknown) =>
    typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)
  if (!validTime(body.startTime) || !validTime(body.endTime)) {
    return NextResponse.json({ message: '올바른 시간을 입력하세요' }, { status: 400 })
  }

  schedule.title = title
  schedule.description = typeof body.description === 'string' && body.description.length > 0
    ? body.description
    : null
  schedule.startTime = body.startTime
  schedule.endTime = body.endTime
  schedule.updatedAt = new Date().toISOString()
  return NextResponse.json(toScheduleDto(schedule))
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  const user = token ? getUserFromToken(token) : null
  if (!user) return NextResponse.json({ message: '인증 필요' }, { status: 401 })
  const idx = db.schedules.findIndex(s => s.id === Number(params.id))
  if (idx === -1) return NextResponse.json({ message: '일정 없음' }, { status: 404 })
  db.schedules.splice(idx, 1)
  return new NextResponse(null, { status: 204 })
}

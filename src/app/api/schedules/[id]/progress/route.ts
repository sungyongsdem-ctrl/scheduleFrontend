import { NextRequest, NextResponse } from 'next/server'
import { db, getUserFromToken, toScheduleDto } from '@/lib/mockDb'

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  const user = token ? getUserFromToken(token) : null
  if (!user) return NextResponse.json({ message: '인증 필요' }, { status: 401 })
  const { progress } = await req.json()
  const schedule = db.schedules.find(s => s.id === Number(params.id))
  if (!schedule) return NextResponse.json({ message: '일정 없음' }, { status: 404 })
  schedule.progress = Math.min(100, Math.max(0, progress))
  schedule.updatedAt = new Date().toISOString()
  return NextResponse.json(toScheduleDto(schedule))
}

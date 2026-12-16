import { NextRequest, NextResponse } from 'next/server'
import { db, getUserFromToken } from '@/lib/mockDb'

function getUser(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  return token ? getUserFromToken(token) : null
}

export async function GET(req: NextRequest) {
  const user = getUser(req)
  if (!user) return NextResponse.json({ message: '인증 필요' }, { status: 401 })
  return NextResponse.json(db.payment)
}

export async function POST(req: NextRequest) {
  const user = getUser(req)
  if (!user) return NextResponse.json({ message: '인증 필요' }, { status: 401 })
  const body = await req.json()
  db.payment = { id: 1, ...body }
  return NextResponse.json(db.payment)
}

export async function PUT(req: NextRequest) {
  const user = getUser(req)
  if (!user) return NextResponse.json({ message: '인증 필요' }, { status: 401 })
  const body = await req.json()
  db.payment = { id: 1, ...body }
  return NextResponse.json(db.payment)
}

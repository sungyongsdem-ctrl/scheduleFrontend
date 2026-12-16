import { NextRequest, NextResponse } from 'next/server'
import { db, toUserDto, getUserFromToken, simpleHash } from '@/lib/mockDb'

function getUser(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  return token ? getUserFromToken(token) : null
}

export async function GET(req: NextRequest) {
  const user = getUser(req)
  if (!user) return NextResponse.json({ message: '인증 필요' }, { status: 401 })
  return NextResponse.json(toUserDto(user))
}

export async function PUT(req: NextRequest) {
  const user = getUser(req)
  if (!user) return NextResponse.json({ message: '인증 필요' }, { status: 401 })
  const body = await req.json()
  if (body.name) user.name = body.name
  if (body.phone !== undefined) user.phone = body.phone
  if (body.email !== undefined) user.email = body.email
  if (body.birthDate !== undefined) user.birthDate = body.birthDate
  if (body.address !== undefined) user.address = body.address
  if (body.addressDetail !== undefined) user.addressDetail = body.addressDetail
  if (body.zip !== undefined) user.zip = body.zip
  user.updatedAt = new Date().toISOString()
  return NextResponse.json(toUserDto(user))
}

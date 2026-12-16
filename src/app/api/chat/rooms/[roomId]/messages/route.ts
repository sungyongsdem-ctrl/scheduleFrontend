import { NextRequest, NextResponse } from 'next/server'
import { db, getUserFromToken, getUserById, toUserDto } from '@/lib/mockDb'

export async function GET(req: NextRequest, { params }: { params: { roomId: string } }) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  const user = token ? getUserFromToken(token) : null
  if (!user) return NextResponse.json({ message: '인증 필요' }, { status: 401 })
  const roomId = Number(params.roomId)
  const messages = db.chatMessages
    .filter(m => m.chatRoomId === roomId)
    .map(m => ({
      id: m.id, chatRoomId: m.chatRoomId,
      sender: toUserDto(getUserById(m.senderId)!),
      content: m.content, messageType: m.messageType,
      fileUrl: m.fileUrl, fileName: m.fileName, progress: m.progress,
      createdAt: m.createdAt
    }))
  return NextResponse.json(messages)
}

export async function POST(req: NextRequest, { params }: { params: { roomId: string } }) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  const user = token ? getUserFromToken(token) : null
  if (!user) return NextResponse.json({ message: '인증 필요' }, { status: 401 })
  const body = await req.json()
  const msg = {
    id: db.nextId.message++, chatRoomId: Number(params.roomId),
    senderId: user.id, content: body.content,
    messageType: body.messageType || 'TEXT',
    fileUrl: body.fileUrl || null, fileName: body.fileName || null, progress: body.progress || null,
    createdAt: new Date().toISOString()
  }
  db.chatMessages.push(msg)
  return NextResponse.json({ ...msg, sender: toUserDto(user) })
}

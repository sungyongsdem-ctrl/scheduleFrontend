import { Client, IMessage } from '@stomp/stompjs'
import SockJS from 'sockjs-client'
import { ChatMessage } from '@/types'

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:8080/ws'

let stompClient: Client | null = null

export function connectWebSocket(
  token: string,
  onMessage: (msg: ChatMessage) => void,
  roomIds: number[]
): Client {
  const client = new Client({
    webSocketFactory: () => new SockJS(WS_URL),
    connectHeaders: { Authorization: `Bearer ${token}` },
    reconnectDelay: 5000,
    onConnect: () => {
      roomIds.forEach((roomId) => {
        client.subscribe(`/topic/chat/${roomId}`, (frame: IMessage) => {
          const msg: ChatMessage = JSON.parse(frame.body)
          onMessage(msg)
        })
      })
    },
  })
  client.activate()
  stompClient = client
  return client
}

export function subscribeRoom(
  client: Client,
  roomId: number,
  onMessage: (msg: ChatMessage) => void
) {
  client.subscribe(`/topic/chat/${roomId}`, (frame: IMessage) => {
    const msg: ChatMessage = JSON.parse(frame.body)
    onMessage(msg)
  })
}

export function sendMessage(
  client: Client,
  roomId: number,
  content: string,
  messageType: 'TEXT' | 'FILE' | 'IMAGE' | 'PROGRESS' = 'TEXT',
  extra?: { fileUrl?: string; fileName?: string; progress?: number }
) {
  client.publish({
    destination: `/app/chat/${roomId}`,
    body: JSON.stringify({ content, messageType, ...extra }),
  })
}

export function disconnectWebSocket() {
  stompClient?.deactivate()
  stompClient = null
}

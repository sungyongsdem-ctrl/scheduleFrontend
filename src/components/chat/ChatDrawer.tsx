'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { Schedule, ChatMessage, Friend } from '@/types'
import { chatApi, friendApi, scheduleApi } from '@/lib/api'
import { useAuthStore } from '@/store/auth'
import { format, parseISO } from 'date-fns'
import { enUS, ko } from 'date-fns/locale'
import axios from 'axios'
import { useLanguageStore } from '@/store/language'
import { useTranslation } from '@/lib/i18n'

interface Props {
  schedule: Schedule
  onClose: () => void
  initialInvite?: boolean
  onInviteSuccess?: () => void
}

export default function ChatDrawer({
  schedule,
  onClose,
  initialInvite = false,
  onInviteSuccess,
}: Props) {
  const { user } = useAuthStore()
  const language = useLanguageStore((state) => state.language)
  const t = useTranslation()
  const dateLocale = language === 'ko' ? ko : enUS
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [chatError, setChatError] = useState('')
  const [showProgressModal, setShowProgressModal] = useState(false)
  const [progressValue, setProgressValue] = useState(schedule.progress || 0)
  const [sending, setSending] = useState(false)
  const [currentProgress, setCurrentProgress] = useState(schedule.progress || 0)
  const [participants, setParticipants] = useState(schedule.participants)
  const [showInviteModal, setShowInviteModal] = useState(initialInvite)
  const [friends, setFriends] = useState<Friend[]>([])
  const [friendListLoading, setFriendListLoading] = useState(false)
  const [selectedFriendIds, setSelectedFriendIds] = useState<number[]>([])
  const [inviteLoading, setInviteLoading] = useState(false)
  const [inviteError, setInviteError] = useState('')
  const [roomId, setRoomId] = useState<number | null>(schedule.chatRoomId ?? null)
  const [roomLoading, setRoomLoading] = useState(!schedule.chatRoomId)
  const bottomRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const roomRequestRef = useRef<{ scheduleId: number; promise: Promise<number> } | null>(null)

  const fetchMessages = useCallback(async () => {
    if (!roomId) return
    try {
      const res = await chatApi.getMessages(roomId)
      setMessages(res.data)
      setChatError('')
    } catch {
      setChatError('메시지를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.')
    }
  }, [roomId])

  useEffect(() => {
    if (roomId) return
    let active = true
    setRoomLoading(true)
    let roomRequest = roomRequestRef.current
    if (!roomRequest || roomRequest.scheduleId !== schedule.id) {
      roomRequest = {
        scheduleId: schedule.id,
        promise: chatApi.getOrCreateRoom(schedule.id).then(({ data }) => data.id),
      }
      roomRequestRef.current = roomRequest
    }
    roomRequest.promise
      .then((id) => {
        if (active) setRoomId(id)
      })
      .catch((error: unknown) => {
        if (roomRequestRef.current?.promise === roomRequest?.promise) {
          roomRequestRef.current = null
        }
        let errorMessage = '채팅방을 준비하지 못했습니다. 일정 참여 여부를 확인해 주세요.'
        if (axios.isAxiosError<{ message?: string }>(error)) {
          const serverMessage = error.response?.data?.message
          if (serverMessage) errorMessage = serverMessage
          else if (error.response) errorMessage = t('채팅방을 준비하지 못했습니다. (HTTP {status})', { status: error.response.status })
          else if (error.code === 'ERR_NETWORK') errorMessage = '채팅 서버에 연결하지 못했습니다.'
        }
        if (active) {
          setChatError(errorMessage)
        }
      })
      .finally(() => {
        if (active) setRoomLoading(false)
      })
    return () => { active = false }
  }, [roomId, schedule.id])

  useEffect(() => {
    if (!roomId) return
    fetchMessages()
    const interval = setInterval(fetchMessages, 3000)
    return () => clearInterval(interval)
  }, [roomId, fetchMessages])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = async () => {
    if (!input.trim() || !roomId || roomLoading || sending) return
    setSending(true)
    try {
      await chatApi.sendMessage(roomId, { content: input.trim(), messageType: 'TEXT' })
      setInput('')
      await fetchMessages()
    } catch {
      setChatError('메시지를 전송하지 못했습니다. 다시 시도해 주세요.')
    } finally {
      setSending(false)
    }
  }

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || !roomId) return
    const file = files[0]
    const messageType = file.type.startsWith('image/') ? 'IMAGE' : 'FILE'
    try {
      const uploadRes = await chatApi.uploadFile(roomId, file)
      await chatApi.sendMessage(roomId, {
        content: file.name, messageType,
        fileUrl: uploadRes.data.url, fileName: file.name
      })
      await fetchMessages()
    } catch {
      setChatError('파일을 전송하지 못했습니다. 다시 시도해 주세요.')
    }
  }

  const handleProgressUpdate = async () => {
    if (!roomId) return
    try {
      await scheduleApi.updateProgress(schedule.id, progressValue)
      await chatApi.sendMessage(roomId, {
        content: t('프로젝트 진행률이 {progress}%로 업데이트 되었습니다', { progress: progressValue }),
        messageType: 'PROGRESS', progress: progressValue
      })
      setCurrentProgress(progressValue)
      setShowProgressModal(false)
      await fetchMessages()
    } catch {
      setChatError('진행률을 업데이트하지 못했습니다. 다시 시도해 주세요.')
    }
  }

  const openInviteModal = useCallback(async () => {
    setShowInviteModal(true)
    setInviteError('')
    setSelectedFriendIds([])
    setFriendListLoading(true)
    setFriends([])
    try {
      const { data } = await friendApi.getAll()
      setFriends(data)
    } catch (e: unknown) {
      const message = (e as { response?: { data?: { message?: string } } })?.response?.data?.message
      setInviteError(message || '친구 목록을 불러오지 못했습니다')
    } finally {
      setFriendListLoading(false)
    }
  }, [])

  useEffect(() => {
    if (initialInvite) void openInviteModal()
  }, [initialInvite, openInviteModal])

  const handleInviteFriends = async () => {
    if (selectedFriendIds.length === 0) {
      setInviteError('초대할 친구를 선택하세요')
      return
    }
    setInviteLoading(true)
    setInviteError('')
    try {
      const { data } = await scheduleApi.invite(schedule.id, selectedFriendIds)
      setParticipants(data.participants)
      setShowInviteModal(false)
      setSelectedFriendIds([])
      onInviteSuccess?.()
    } catch (e: unknown) {
      const message = (e as { response?: { data?: { message?: string } } })?.response?.data?.message
      setInviteError(message || '친구를 일정에 초대하지 못했습니다')
    } finally {
      setInviteLoading(false)
    }
  }

  const availableFriends = friends.filter(
    (friend) => !participants.some((participant) => participant.id === friend.user.id)
  )

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white">
      {/* Header */}
      <div className="gradient-sapphire text-white px-4 pt-12 pb-4">
        <div className="flex items-center gap-3 mb-2">
          <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-lg">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div className="flex-1 min-w-0">
            <h2 className="font-bold truncate">{schedule.title}</h2>
            <p className="text-xs text-white/70">{t('{count}명 참여', { count: participants.length })}</p>
          </div>
          {schedule.type === 'PERIOD' && (
            <button
              onClick={() => setShowProgressModal(true)}
              className="text-xs bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-lg font-medium"
            >
              {t('진행률 {progress}%', { progress: currentProgress })}
            </button>
          )}
        </div>

        {schedule.type === 'PERIOD' && (
          <div className="progress-bar mt-1">
            <div className="progress-fill" style={{ width: `${currentProgress}%` }} />
          </div>
        )}
      </div>

      {/* Participants */}
      <div className="px-4 py-2 bg-sapphire-50 border-b border-sapphire-100 flex items-center gap-2">
        <div className="flex-1 min-w-0 flex items-center gap-2 overflow-x-auto">
          <span className="text-xs text-gray-500 flex-shrink-0">{t('참여자:')}</span>
          {participants.map((p) => (
            <div key={p.id} className="flex items-center gap-1 flex-shrink-0">
              <div className="w-5 h-5 rounded-full bg-sapphire-200 flex items-center justify-center text-[8px] text-sapphire-700 font-bold">
                {p.name[0]}
              </div>
              <span className="text-xs text-gray-600">{p.name}</span>
            </div>
          ))}
        </div>
        {user?.id === schedule.createdBy.id && (
          <button
            type="button"
            onClick={openInviteModal}
            className="flex-shrink-0 text-xs font-medium text-sapphire-700 bg-white border border-sapphire-200 hover:bg-sapphire-100 px-2.5 py-1.5 rounded-lg"
          >
            {t('친구 추가')}
          </button>
        )}
      </div>

      <>
          {chatError && (
            <p role="alert" className="px-4 py-2 text-sm text-red-600 bg-red-50">
              {t(chatError)}
            </p>
          )}
          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
            {roomLoading && (
              <div className="text-center text-gray-400 text-sm py-8">{t('채팅방을 준비하고 있습니다')}</div>
            )}
            {!roomLoading && messages.length === 0 && (
              <div className="text-center text-gray-400 text-sm py-8">{t('대화를 시작하세요')}</div>
            )}
            {messages.map((msg) => {
              const isMe = msg.sender.id === user?.id
              return (
                <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'} gap-2`}>
                  {!isMe && (
                    <div className="w-8 h-8 rounded-full bg-sapphire-100 flex items-center justify-center text-sapphire-700 text-xs font-bold flex-shrink-0 mt-1">
                      {msg.sender.name[0]}
                    </div>
                  )}
                  <div className={`max-w-[75%] ${isMe ? 'items-end' : 'items-start'} flex flex-col gap-0.5`}>
                    {!isMe && <span className="text-xs text-gray-500 ml-1">{msg.sender.name}</span>}

                    {msg.messageType === 'PROGRESS' ? (
                      <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-sm text-amber-800 font-medium">
                        📊 {msg.content}
                      </div>
                    ) : msg.messageType === 'FILE' || msg.messageType === 'IMAGE' ? (
                      <div className={isMe ? 'chat-bubble-mine' : 'chat-bubble-other'}>
                        {msg.messageType === 'IMAGE' && msg.fileUrl ? (
                          <img src={msg.fileUrl} alt={msg.fileName || ''} className="rounded-lg max-w-full mb-1" />
                        ) : (
                          <a href={msg.fileUrl || '#'} target="_blank" rel="noreferrer"
                            className="flex items-center gap-2 text-sm underline">
                            <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                            </svg>
                            {msg.fileName}
                          </a>
                        )}
                      </div>
                    ) : (
                      <div className={isMe ? 'chat-bubble-mine' : 'chat-bubble-other'}>
                        <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                      </div>
                    )}

                    <span className="text-[10px] text-gray-400 px-1">
                      {format(parseISO(msg.createdAt), 'a h:mm', { locale: dateLocale })}
                    </span>
                  </div>
                </div>
              )
            })}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="px-4 py-3 border-t border-gray-100 bg-white">
            <div className="flex items-end gap-2">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="p-2 text-gray-400 hover:text-sapphire-600 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                </svg>
              </button>
              <input type="file" ref={fileInputRef} className="hidden"
                onChange={(e) => handleFileUpload(e.target.files)} />

              <div className="flex-1 bg-gray-100 rounded-2xl px-4 py-2.5">
                <textarea
                  className="w-full bg-transparent resize-none text-sm text-gray-800 placeholder-gray-400 focus:outline-none max-h-24"
                  placeholder={t('메시지를 입력하세요')}
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={!roomId || roomLoading}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      handleSend()
                    }
                  }}
                />
              </div>

              <button
                onClick={handleSend}
                disabled={!input.trim() || !roomId || roomLoading || sending}
                className="w-10 h-10 rounded-full bg-sapphire-600 disabled:bg-gray-200 flex items-center justify-center transition-colors"
              >
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </button>
            </div>
          </div>
      </>

      {/* Progress Update Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-[60] flex items-end">
          <button
            type="button"
            aria-label={t('친구 추가 창 닫기')}
            className="absolute inset-0 bg-black/40"
            onClick={() => setShowInviteModal(false)}
          />
          <div className="relative w-full bg-white rounded-t-3xl p-6 max-h-[80vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-gray-800 mb-1">{t('일정에 친구 추가')}</h3>
            <p className="text-sm text-gray-500 mb-4">{t('일정에 추가할 친구를 선택하세요.')}</p>
            {friendListLoading ? (
              <p className="text-sm text-gray-500 py-6 text-center">{t('친구 목록을 불러오고 있습니다')}</p>
            ) : availableFriends.length === 0 ? (
              <p className="text-sm text-gray-500 py-6 text-center">
                {t(friends.length === 0 ? '추가할 수 있는 친구가 없습니다' : '친구가 모두 일정에 참여 중입니다')}
              </p>
            ) : (
              <ul className="divide-y divide-gray-100 border rounded-xl max-h-64 overflow-y-auto">
                {availableFriends.map((friend) => (
                  <li key={friend.user.id}>
                    <label className="flex items-center gap-3 px-3 py-3 cursor-pointer hover:bg-gray-50">
                      <input
                        type="checkbox"
                        checked={selectedFriendIds.includes(friend.user.id)}
                        onChange={(event) => {
                          setSelectedFriendIds((previous) =>
                            event.target.checked
                              ? [...previous, friend.user.id]
                              : previous.filter((id) => id !== friend.user.id)
                          )
                        }}
                        className="h-4 w-4 accent-sapphire-600"
                      />
                      <span className="w-9 h-9 rounded-full bg-sapphire-100 flex items-center justify-center text-sapphire-700 font-bold">
                        {friend.user.name[0]}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-medium text-gray-800">{friend.user.name}</span>
                        <span className="block text-xs text-gray-500">@{friend.user.userId || friend.user.id}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            {inviteError && <p role="alert" className="text-sm text-red-500 mt-3">{t(inviteError)}</p>}
            <div className="flex gap-3 mt-5">
              <button
                type="button"
                className="btn-secondary flex-1"
                onClick={() => setShowInviteModal(false)}
                disabled={inviteLoading}
              >
                {t('취소')}
              </button>
              <button
                type="button"
                className="btn-primary flex-1"
                onClick={handleInviteFriends}
                disabled={inviteLoading || selectedFriendIds.length === 0}
              >
                {inviteLoading ? t('추가 중...') : t('선택한 친구 추가')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Progress Update Modal */}
      {showProgressModal && (
        <div className="fixed inset-0 z-[60] flex items-end">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowProgressModal(false)} />
          <div className="relative w-full bg-white rounded-t-3xl p-6">
            <h3 className="text-lg font-bold text-gray-800 mb-2">{t('프로젝트 진행률 업데이트')}</h3>
            <p className="text-3xl font-bold text-sapphire-600 text-center my-4">{progressValue}%</p>
            <input
              type="range" min={0} max={100} step={10}
              value={progressValue}
              onChange={(e) => setProgressValue(Number(e.target.value))}
              className="w-full accent-sapphire-600"
            />
            <div className="flex justify-between text-xs text-gray-400 mb-4">
              <span>0%</span><span>50%</span><span>100%</span>
            </div>
            <div className="grid grid-cols-5 gap-2 mb-5">
              {[10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((v) => (
                <button
                  key={v}
                  onClick={() => setProgressValue(v)}
                  className={`py-2 rounded-lg text-sm font-medium border-2 transition-all ${
                    progressValue === v ? 'border-sapphire-500 bg-sapphire-50 text-sapphire-700' : 'border-gray-200 text-gray-600'
                  }`}
                >
                  {v}%
                </button>
              ))}
            </div>
            <div className="flex gap-3">
              <button className="btn-secondary flex-1" onClick={() => setShowProgressModal(false)}>{t('취소')}</button>
              <button className="btn-primary flex-1" onClick={handleProgressUpdate}>{t('업데이트')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

'use client'

import { useState, useEffect, useCallback } from 'react'
import { Friend, FriendCandidate } from '@/types'
import { friendApi } from '@/lib/api'
import { useTranslation } from '@/lib/i18n'

export default function FriendsTab() {
  const t = useTranslation()
  const [friends, setFriends] = useState<Friend[]>([])
  const [showAdd, setShowAdd] = useState(false)
  const [friendSearch, setFriendSearch] = useState('')
  const [keyword, setKeyword] = useState('')
  const [candidates, setCandidates] = useState<FriendCandidate[]>([])
  const [selectedCandidate, setSelectedCandidate] = useState<FriendCandidate | null>(null)
  const [hasSearched, setHasSearched] = useState(false)
  const [loading, setLoading] = useState(false)
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState('')

  const fetchFriends = useCallback(async () => {
    try {
      const res = await friendApi.getAll()
      setFriends(res.data)
    } catch (e: unknown) {
      const message = (e as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(message || '친구 목록을 불러오지 못했습니다')
    }
  }, [])

  useEffect(() => { fetchFriends() }, [fetchFriends])

  const filtered = friends.filter((f) =>
    f.user.name.includes(friendSearch) || (f.user.userId || '').includes(friendSearch)
  )

  const openAdd = () => {
    setShowAdd(true)
    setError('')
    setKeyword('')
    setCandidates([])
    setSelectedCandidate(null)
    setHasSearched(false)
  }

  const handleSearch = async () => {
    if (!keyword.trim()) {
      setError('이름 또는 아이디를 입력하세요')
      return
    }
    setSearching(true)
    setError('')
    setHasSearched(false)
    setCandidates([])
    setSelectedCandidate(null)
    try {
      const res = await friendApi.search(keyword.trim())
      setCandidates(res.data)
      setHasSearched(true)
    } catch (e: unknown) {
      const message = (e as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(message || '사용자 검색에 실패했습니다')
    } finally {
      setSearching(false)
    }
  }

  const handleAdd = async () => {
    if (!selectedCandidate) {
      setError('추가할 사용자를 선택하세요')
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await friendApi.add({ friendUserSeq: selectedCandidate.id })
      setFriends((previous) => [res.data, ...previous])
      setShowAdd(false)
      setKeyword('')
      setCandidates([])
      setSelectedCandidate(null)
      setHasSearched(false)
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message || '친구 추가 실패'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  const handleRemove = async (friendId: number) => {
    if (!confirm(t('친구를 삭제하시겠습니까?'))) return
    try {
      await friendApi.remove(friendId)
      setFriends((p) => p.filter((f) => f.id !== friendId))
    } catch (e: unknown) {
      const message = (e as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(message || '친구 삭제에 실패했습니다')
    }
  }

  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* Header */}
      <div className="gradient-sapphire text-white px-4 pt-12 pb-4">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold">{t('친구 목록')}</h1>
          <button
            onClick={openAdd}
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
            </svg>
          </button>
        </div>

        {/* Search */}
        <div className="relative">
          <svg className="w-4 h-4 text-white/50 absolute left-3 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            className="w-full bg-white/15 text-white placeholder-white/50 rounded-xl pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:bg-white/25"
            placeholder={t('이름 또는 아이디 검색')}
            value={friendSearch}
            onChange={(e) => setFriendSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Friends list */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {!showAdd && error && <p className="text-red-500 text-sm mb-3">{t(error)}</p>}
        <p className="text-xs text-gray-400 font-medium mb-2">{t('총 {count}명', { count: friends.length })}</p>
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400">
            <svg className="w-16 h-16 mb-3 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1}
                d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <p className="text-sm">{t(friends.length === 0 ? '친구가 없습니다' : '검색 결과가 없습니다')}</p>
            {friends.length === 0 && <p className="text-xs mt-1">{t('+ 버튼으로 친구를 추가하세요')}</p>}
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((friend) => (
              <div key={friend.id} className="card px-4 py-3 flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-sapphire-400 to-sapphire-600 flex items-center justify-center text-white text-lg font-bold flex-shrink-0">
                  {friend.user.name[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-800">{friend.user.name}</p>
                  <p className="text-sm text-gray-500">@{friend.user.userId || friend.user.phone}</p>
                </div>
                <button
                  onClick={() => handleRemove(friend.id)}
                  className="text-gray-300 hover:text-red-400 transition-colors p-1"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add friend modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-end">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowAdd(false)} />
          <div className="relative w-full bg-white rounded-t-3xl p-6 max-h-[85vh] overflow-y-auto">
            <div className="flex justify-center mb-4">
              <div className="w-10 h-1 rounded-full bg-gray-300" />
            </div>
            <h3 className="text-lg font-bold text-gray-800 mb-4">{t('친구 검색 및 추가')}</h3>

            <div className="space-y-3">
              <div>
                <label htmlFor="friend-search-keyword" className="text-xs font-semibold text-gray-500 mb-1 block">{t('이름 또는 아이디')}</label>
                <div className="flex gap-2">
                  <input
                    id="friend-search-keyword"
                    className="input-field flex-1"
                    placeholder={t('사용자 이름 또는 아이디')}
                    value={keyword}
                    onChange={(e) => {
                      setKeyword(e.target.value)
                      setCandidates([])
                      setSelectedCandidate(null)
                      setHasSearched(false)
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  />
                  <button className="btn-secondary px-4" onClick={handleSearch} disabled={searching}>
                    {searching ? t('검색 중...') : t('검색')}
                  </button>
                </div>
              </div>
              {candidates.length > 0 && (
                <ul className="max-h-52 overflow-y-auto divide-y divide-gray-100 border rounded-xl">
                  {candidates.map((candidate) => (
                    <li key={candidate.id}>
                      <button
                        type="button"
                        aria-pressed={selectedCandidate?.id === candidate.id}
                        onClick={() => setSelectedCandidate(candidate)}
                        className={`w-full px-3 py-3 text-left transition-colors ${
                          selectedCandidate?.id === candidate.id ? 'bg-sapphire-50' : 'hover:bg-gray-50'
                        }`}
                      >
                        <span className="block font-semibold text-gray-800">{candidate.name}</span>
                        <span className="text-sm text-gray-500">@{candidate.userId}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {hasSearched && candidates.length === 0 && !searching && (
                <p className="text-sm text-gray-500">{t('검색 결과가 없습니다')}</p>
              )}
              {error && <p className="text-red-500 text-sm">{t(error)}</p>}
            </div>

            <div className="flex gap-3 mt-5">
              <button className="btn-secondary flex-1" onClick={() => setShowAdd(false)}>{t('취소')}</button>
              <button className="btn-primary flex-1" onClick={handleAdd} disabled={loading || !selectedCandidate}>
                {loading ? t('추가 중...') : t('친구 추가')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

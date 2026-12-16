'use client'

import { useState } from 'react'
import { useAuthStore } from '@/store/auth'
import { authApi } from '@/lib/api'
import { User } from '@/types'
import { useTranslation } from '@/lib/i18n'

type ProfileForm = {
  name: string
  phone: string
  birthDate: string
  address: string
  addressDetail: string
  zip: string
  email: string
}

const toProfileForm = (user: User | null): ProfileForm => ({
  name: user?.name || '',
  phone: user?.phone || '',
  birthDate: user?.birthDate?.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3') || '',
  address: user?.address || '',
  addressDetail: user?.addressDetail || '',
  zip: user?.zip || '',
  email: user?.email || '',
})

export default function ProfileSection() {
  const { user, updateUser } = useAuthStore()
  const t = useTranslation()
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState<ProfileForm>(() => toProfileForm(user))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSave = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await authApi.updateProfile({
        ...form,
        birthDate: form.birthDate.replace(/-/g, ''),
      })
      updateUser(res.data)
      setEditing(false)
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message || '회원정보 저장에 실패했습니다'
      setError(msg)
    } finally { setLoading(false) }
  }

  const set = (key: keyof ProfileForm, value: string) =>
    setForm((previous) => ({ ...previous, [key]: value }))
  const jtsFields = [
    { label: '생년월일', key: 'birthDate', type: 'date', maxLength: 10 },
    { label: '핸드폰번호', key: 'phone', type: 'tel', maxLength: 50 },
    { label: '주소', key: 'address', type: 'text', maxLength: 500 },
    { label: '상세주소', key: 'addressDetail', type: 'text', maxLength: 100 },
    { label: '우편번호', key: 'zip', type: 'text', maxLength: 6 },
    { label: '이메일', key: 'email', type: 'email', maxLength: 100 },
  ] as const
  const fields = [
    { label: '이름', key: 'name', type: 'text', maxLength: 100 },
    ...(user?.userId ? jtsFields : [
      { label: '전화번호', key: 'phone', type: 'tel', maxLength: 50 },
      { label: '이메일', key: 'email', type: 'email', maxLength: 100 },
      { label: '생년월일', key: 'birthDate', type: 'date', maxLength: 10 },
      { label: '주소', key: 'address', type: 'text', maxLength: 500 },
    ]),
  ] as const

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-gray-800">{t('나의 정보')}</h3>
        {!editing ? (
          <button onClick={() => setEditing(true)} className="text-sapphire-600 text-sm font-medium">{t('수정')}</button>
        ) : (
          <div className="flex gap-2">
            <button onClick={() => { setForm(toProfileForm(user)); setError(''); setEditing(false) }} className="text-gray-400 text-sm">{t('취소')}</button>
            <button onClick={handleSave} disabled={loading} className="text-sapphire-600 text-sm font-medium">
              {loading ? t('저장 중...') : t('저장')}
            </button>
          </div>
        )}
      </div>

      {/* Avatar */}
      <div className="flex items-center gap-4 mb-4">
        <div className="w-16 h-16 rounded-full bg-gradient-to-br from-sapphire-400 to-sapphire-600 flex items-center justify-center text-white text-2xl font-bold">
          {user?.name?.[0] || '?'}
        </div>
        <div>
          <p className="font-bold text-gray-800">{user?.name}</p>
          <p className="text-sm text-gray-500">{user?.userId || user?.phone}</p>
        </div>
      </div>

      {user?.userId && (
        <div className="mb-4 space-y-2 border-b border-gray-100 pb-4">
          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-400 w-16 flex-shrink-0">{t('사용자 ID')}</span>
            <span className="text-sm text-gray-700">{user.userId}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-400 w-16 flex-shrink-0">{t('사용자 구분')}</span>
            <span className="text-sm text-gray-700">{t(user.userSeCd === '02' ? '관리자' : '사용자')}</span>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {fields.map((f) => (
          <div key={f.key} className="flex items-center gap-3">
            <span className="text-xs text-gray-400 w-16 flex-shrink-0">{t(f.label)}</span>
            {editing ? (
              <input
                className="flex-1 text-sm text-gray-800 border-b border-gray-200 focus:outline-none focus:border-sapphire-500 py-1"
                type={f.type}
                maxLength={f.maxLength}
                value={form[f.key as keyof typeof form]}
                onChange={(e) => set(f.key as keyof ProfileForm, e.target.value)}
              />
            ) : (
              <span className="text-sm text-gray-700 flex-1">
                {f.key === 'birthDate'
                  ? form.birthDate || '-'
                  : user?.[f.key as keyof User] || '-'}
              </span>
            )}
          </div>
        ))}
      </div>
      {error && <p className="mt-3 text-sm text-red-500">{t(error)}</p>}
    </div>
  )
}

'use client'

import { useState } from 'react'
import { authApi } from '@/lib/api'
import { useTranslation } from '@/lib/i18n'

interface Props { onBack: () => void }

export default function ChangePasswordForm({ onBack }: Props) {
  const t = useTranslation()
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }))

  const handleChange = async () => {
    if (!form.currentPassword || !form.newPassword) { setError(t('모든 항목을 입력하세요')); return }
    if (form.newPassword !== form.confirmPassword) { setError(t('새 비밀번호가 일치하지 않습니다')); return }
    if (form.newPassword.length < 6) { setError(t('비밀번호는 6자 이상이어야 합니다')); return }
    setLoading(true); setError('')
    try {
      await authApi.changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword })
      setSuccess(true)
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message || '변경 실패'
      setError(t(msg))
    } finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-gray-50">
      <div className="gradient-sapphire text-white px-4 pt-12 pb-6 flex items-center gap-3">
        <button onClick={onBack} className="p-1.5 hover:bg-white/10 rounded-lg">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-xl font-bold">{t('비밀번호 변경')}</h1>
      </div>

      <div className="flex-1 px-6 py-6 space-y-4">
        {success ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <p className="font-semibold text-gray-800">{t('비밀번호가 변경되었습니다')}</p>
            <button className="btn-primary mt-6" onClick={onBack}>{t('확인')}</button>
          </div>
        ) : (
          <>
            {[
              { label: '현재 비밀번호', key: 'currentPassword', placeholder: '현재 비밀번호' },
              { label: '새 비밀번호', key: 'newPassword', placeholder: '6자 이상' },
              { label: '새 비밀번호 확인', key: 'confirmPassword', placeholder: '새 비밀번호 재입력' },
            ].map((f) => (
              <div key={f.key}>
                <label className="text-xs font-semibold text-gray-500 mb-1 block">{t(f.label)}</label>
                <input className="input-field" type="password" placeholder={t(f.placeholder)}
                  value={form[f.key as keyof typeof form]}
                  onChange={(e) => set(f.key, e.target.value)} />
              </div>
            ))}
            {error && <p className="text-red-500 text-sm">{error}</p>}
            <button className="btn-primary w-full" onClick={handleChange} disabled={loading}>
              {loading ? t('변경 중...') : t('비밀번호 변경')}
            </button>
          </>
        )}
      </div>
    </div>
  )
}

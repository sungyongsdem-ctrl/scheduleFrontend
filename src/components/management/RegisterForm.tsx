'use client'

import { useState } from 'react'
import { authApi } from '@/lib/api'
import { useTranslation } from '@/lib/i18n'

interface Props {
  onBack: () => void
  onSuccess: () => void
}

export default function RegisterForm({ onBack, onSuccess }: Props) {
  const t = useTranslation()
  const [form, setForm] = useState({
    userId: '',
    userSeCd: '',
    userNm: '',
    password: '',
    confirmPassword: '',
    email: '',
    emailCode: '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [checkingId, setCheckingId] = useState(false)
  const [idAvailable, setIdAvailable] = useState<boolean | null>(null)
  const [sendingCode, setSendingCode] = useState(false)
  const [codeSent, setCodeSent] = useState(false)
  const [emailVerified, setEmailVerified] = useState(false)
  const [verificationToken, setVerificationToken] = useState('')
  const [idMessage, setIdMessage] = useState('')

  const set = (key: keyof typeof form, value: string) =>
    setForm((previous) => ({ ...previous, [key]: value }))

  const checkUserId = async () => {
    setIdMessage('')
    if (!form.userId.trim()) { setIdMessage(t('사용자 아이디를 입력하세요')); return }
    setCheckingId(true)
    setError('')
    try {
      const { data } = await authApi.checkUserId(form.userId.trim())
      setIdAvailable(data.available)
      if (!data.available) {
        set('userId', '')
        setIdMessage(t('중복된 아이디가 있습니다'))
      } else {
        setIdMessage(t('아이디는 사용가능합니다.'))
      }
    } catch (e: unknown) {
      setIdAvailable(null)
      const requestError = e as { response?: { data?: { message?: string } } }
      setIdMessage(requestError.response?.data?.message || t('아이디 중복 확인에 실패했습니다'))
    } finally {
      setCheckingId(false)
    }
  }

  const sendEmailCode = async () => {
    if (!form.email.trim()) { setError(t('이메일을 입력하세요')); return }
    setSendingCode(true)
    setError('')
    try {
      await authApi.sendEmailCode(form.email.trim())
      setCodeSent(true)
      setEmailVerified(false)
      setVerificationToken('')
    } catch (e: unknown) {
      const requestError = e as { response?: { data?: { message?: string } } }
      setError(requestError.response?.data?.message || t('인증번호 전송에 실패했습니다'))
    } finally {
      setSendingCode(false)
    }
  }

  const verifyEmailCode = async () => {
    if (!form.emailCode.trim()) { setError(t('인증번호를 입력하세요')); return }
    setLoading(true)
    setError('')
    try {
      const { data } = await authApi.verifyEmailCode(form.email.trim(), form.emailCode.trim())
      setVerificationToken(data.verificationToken)
      setEmailVerified(true)
    } catch (e: unknown) {
      const requestError = e as { response?: { data?: { message?: string } } }
      setError(requestError.response?.data?.message || t('이메일 인증에 실패했습니다'))
    } finally {
      setLoading(false)
    }
  }

  const handleRegister = async () => {
    if (!form.userId || !form.userSeCd || !form.userNm || !form.password || !form.email) {
      setError(t('필수 항목을 입력하세요'))
      return
    }
    if (idAvailable !== true) { setError(t('사용자 아이디 중복 확인을 해주세요')); return }
    if (!emailVerified) { setError(t('이메일 인증을 완료해주세요')); return }
    if (form.userId.length > 50) { setError(t('아이디는 50자 이하여야 합니다')); return }
    if (form.userNm.length > 100) { setError(t('이름은 100자 이하여야 합니다')); return }
    if (form.password !== form.confirmPassword) { setError(t('비밀번호가 일치하지 않습니다')); return }
    if (form.password.length < 6) { setError(t('비밀번호는 6자 이상이어야 합니다')); return }

    setLoading(true)
    setError('')
    try {
      await authApi.register({
        userId: form.userId,
        userSeCd: form.userSeCd,
        userNm: form.userNm,
        password: form.password,
        email: form.email,
        emailVerificationToken: verificationToken,
      })
      onSuccess()
    } catch (e: unknown) {
      const requestError = e as {
        response?: { data?: { message?: string } }
        request?: unknown
      }
      const msg = requestError.response?.data?.message
        || (requestError.request
          ? t('서버에 연결할 수 없습니다. 백엔드 실행 상태와 API 주소를 확인하세요.')
          : t('회원가입 요청을 처리하지 못했습니다.'))
      setError(t(msg))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col h-full bg-gray-50">
      <div className="gradient-sapphire text-white px-4 pt-12 pb-6 flex items-center gap-3">
        <button onClick={onBack} className="p-1.5 hover:bg-white/10 rounded-lg">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-xl font-bold">{t('회원가입')}</h1>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
        <div>
          <label htmlFor="register-user-id" className="text-xs font-semibold text-gray-500 mb-1 block">{t('사용자 ID *')}</label>
          <div className="flex gap-2">
            <input
              id="register-user-id"
              className="input-field flex-1"
              placeholder={t('50자 이내')}
              maxLength={50}
              autoComplete="username"
              value={form.userId}
              onChange={(e) => {
                set('userId', e.target.value)
                setIdAvailable(null)
                setIdMessage('')
              }}
            />
            <button type="button" className="btn-secondary whitespace-nowrap px-3" onClick={() => void checkUserId()} disabled={checkingId}>
              {checkingId ? t('확인 중') : t('중복 확인')}
            </button>
          </div>
          {idMessage && (
            <p className={`mt-1 text-xs ${idAvailable === true ? 'text-emerald-600' : 'text-red-500'}`}>
              {idMessage}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="register-user-type" className="text-xs font-semibold text-gray-500 mb-1 block">{t('사용자 구분 *')}</label>
          <select
            id="register-user-type"
            className="input-field"
            value={form.userSeCd}
            onChange={(e) => set('userSeCd', e.target.value)}
          >
            <option value="">{t('사용자 구분을 선택하세요')}</option>
            <option value="01">{t('사용자')}</option>
            <option value="02">{t('관리자')}</option>
          </select>
        </div>
        <div>
          <label htmlFor="register-user-name" className="text-xs font-semibold text-gray-500 mb-1 block">{t('이름 *')}</label>
          <input
            id="register-user-name"
            className="input-field"
            placeholder={t('이름')}
            maxLength={100}
            autoComplete="name"
            value={form.userNm}
            onChange={(e) => set('userNm', e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="register-email" className="text-xs font-semibold text-gray-500 mb-1 block">{t('이메일 *')}</label>
          <div className="flex gap-2">
            <input
              id="register-email"
              className="input-field flex-1"
              placeholder={t('example@email.com')}
              type="email"
              maxLength={100}
              autoComplete="email"
              value={form.email}
              onChange={(e) => {
                set('email', e.target.value)
                setCodeSent(false)
                setEmailVerified(false)
                setVerificationToken('')
              }}
            />
            <button type="button" className="btn-secondary whitespace-nowrap px-3" onClick={() => void sendEmailCode()} disabled={sendingCode}>
              {sendingCode ? t('전송 중') : t('인증번호 받기')}
            </button>
          </div>
        </div>
        {codeSent && (
          <div>
            <label htmlFor="register-email-code" className="text-xs font-semibold text-gray-500 mb-1 block">{t('인증번호 6자리 *')}</label>
            <div className="flex gap-2">
              <input
                id="register-email-code"
                className="input-field flex-1"
                placeholder="000000"
                inputMode="numeric"
                maxLength={6}
                value={form.emailCode}
                onChange={(e) => set('emailCode', e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
              />
              <button type="button" className="btn-secondary whitespace-nowrap px-3" onClick={() => void verifyEmailCode()} disabled={loading}>
                {t('인증 확인')}
              </button>
            </div>
            {emailVerified && <p className="mt-1 text-xs text-emerald-600">{t('이메일 인증이 완료되었습니다')}</p>}
          </div>
        )}
        <div>
          <label htmlFor="register-password" className="text-xs font-semibold text-gray-500 mb-1 block">{t('비밀번호 *')}</label>
          <input
            id="register-password"
            className="input-field"
            placeholder={t('6자 이상')}
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={(e) => set('password', e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="register-confirm-password" className="text-xs font-semibold text-gray-500 mb-1 block">{t('비밀번호 확인 *')}</label>
          <input
            id="register-confirm-password"
            className="input-field"
            placeholder={t('비밀번호 재입력')}
            type="password"
            autoComplete="new-password"
            value={form.confirmPassword}
            onChange={(e) => set('confirmPassword', e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleRegister()}
          />
        </div>
        {error && <p className="text-red-500 text-sm">{error}</p>}
        <button className="btn-primary w-full" onClick={handleRegister} disabled={loading}>
          {loading ? t('가입 중...') : t('회원가입')}
        </button>
      </div>
    </div>
  )
}

'use client'

import { useState } from 'react'
import { useAuthStore } from '@/store/auth'
import LoginForm from './LoginForm'
import RegisterForm from './RegisterForm'
import ChangePasswordForm from './ChangePasswordForm'
import ProfileSection from './ProfileSection'
import PaymentSection from './PaymentSection'
import LanguageSelector from './LanguageSelector'
import { useTranslation } from '@/lib/i18n'

type View = 'main' | 'login' | 'register' | 'changePassword'

interface Props {
  loginRequested: boolean
  onLoginPromptHandled: () => void
}

export default function ManagementTab({ loginRequested, onLoginPromptHandled }: Props) {
  const { isLoggedIn, logout } = useAuthStore()
  const t = useTranslation()
  const [view, setView] = useState<View>(loginRequested ? 'login' : 'main')

  if (!isLoggedIn) {
    if (view === 'login') return (
      <LoginForm
        onBack={() => { setView('main'); onLoginPromptHandled() }}
        onSuccess={() => { setView('main'); onLoginPromptHandled() }}
      />
    )
    if (view === 'register') return <RegisterForm onBack={() => setView('main')} onSuccess={() => setView('login')} />
    if (view === 'changePassword') return <ChangePasswordForm onBack={() => setView('main')} />

    return (
      <div className="flex flex-col h-full bg-gray-50">
        <div className="gradient-sapphire text-white px-4 pt-12 pb-8 text-center">
          <div className="w-20 h-20 rounded-full bg-white/20 flex items-center justify-center mx-auto mb-4">
            <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </div>
          <h1 className="text-xl font-bold">{t('일정공유 앱')}</h1>
          <p className="text-white/70 text-sm mt-1">{t('로그인하여 일정을 공유하세요')}</p>
        </div>

        <div className="flex-1 px-6 py-8 space-y-3">
          <button className="btn-primary w-full text-center" onClick={() => setView('login')}>
            {t('로그인')}
          </button>
          <button className="btn-secondary w-full text-center" onClick={() => setView('register')}>
            {t('회원가입')}
          </button>
          <button className="btn-ghost w-full text-center" onClick={() => setView('changePassword')}>
            {t('비밀번호 변경')}
          </button>
        </div>
        <div className="px-4 pb-6">
          <LanguageSelector />
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full bg-gray-50">
      <div className="gradient-sapphire text-white px-4 pt-12 pb-6">
        <h1 className="text-xl font-bold">{t('관리')}</h1>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        <LanguageSelector />
        <ProfileSection />
        <PaymentSection />

        <div className="card p-4">
          <h3 className="font-semibold text-gray-800 mb-3">{t('계정')}</h3>
          <button
            onClick={() => { setView('changePassword') }}
            className="w-full text-left py-2 text-sm text-gray-600 flex items-center justify-between hover:text-sapphire-600"
          >
            <span>{t('비밀번호 변경')}</span>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
          <hr className="my-2 border-gray-100" />
          <button
            onClick={() => { logout(); setView('main') }}
            className="w-full text-left py-2 text-sm text-red-500 flex items-center justify-between hover:text-red-600"
          >
            <span>{t('로그아웃')}</span>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      </div>

      {view === 'changePassword' && <ChangePasswordForm onBack={() => setView('main')} />}
    </div>
  )
}

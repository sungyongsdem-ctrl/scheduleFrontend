'use client'

import { useCallback, useEffect, useState } from 'react'
import ScheduleTab from '@/components/schedule/ScheduleTab'
import PlansTab from '@/components/plans/PlansTab'
import FriendsTab from '@/components/friends/FriendsTab'
import ManagementTab from '@/components/management/ManagementTab'
import { useTranslation } from '@/lib/i18n'
import { useLanguageStore } from '@/store/language'

type Tab = 'schedule' | 'plans' | 'friends' | 'management'

const tabs = [
  {
    id: 'schedule' as Tab,
    label: '일정',
    icon: (active: boolean) => (
      <svg className="w-6 h-6" fill={active ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={active ? 0 : 1.8}
          d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    ),
  },
  {
    id: 'plans' as Tab,
    label: '계획',
    icon: (active: boolean) => (
      <svg className="w-6 h-6" fill={active ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8}
          d="M4 5.5A1.5 1.5 0 015.5 4h5L13 6.5h5.5A1.5 1.5 0 0120 8v10.5a1.5 1.5 0 01-1.5 1.5h-13A1.5 1.5 0 014 18.5v-13zM8 11h8m-8 4h5" />
      </svg>
    ),
  },
  {
    id: 'friends' as Tab,
    label: '친구',
    icon: (active: boolean) => (
      <svg className="w-6 h-6" fill={active ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={active ? 0 : 1.8}
          d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
  {
    id: 'management' as Tab,
    label: '관리',
    icon: (active: boolean) => (
      <svg className="w-6 h-6" fill={active ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={active ? 0 : 1.8}
          d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
]

export default function Home() {
  const language = useLanguageStore((state) => state.language)
  const t = useTranslation()
  const [activeTab, setActiveTab] = useState<Tab>('schedule')
  const [managementLoginRequested, setManagementLoginRequested] = useState(false)
  const redirectToLogin = useCallback(() => {
    setManagementLoginRequested(true)
    setActiveTab('management')
  }, [])

  useEffect(() => {
    void useLanguageStore.persist.rehydrate()
  }, [])

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-hidden">
        {activeTab === 'schedule' && <ScheduleTab onUnauthenticated={redirectToLogin} />}
        {activeTab === 'plans' && <PlansTab onUnauthenticated={redirectToLogin} />}
        {activeTab === 'friends' && <FriendsTab />}
        {activeTab === 'management' && (
          <ManagementTab
            loginRequested={managementLoginRequested}
            onLoginPromptHandled={() => setManagementLoginRequested(false)}
          />
        )}
      </div>

      <nav className="tab-bar">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              className={`tab-item ${isActive ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.icon(isActive)}
              <span className="text-[10px] font-medium">{t(tab.label)}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}

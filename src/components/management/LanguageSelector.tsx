'use client'

import { useLanguageStore } from '@/store/language'
import { useTranslation } from '@/lib/i18n'

export default function LanguageSelector() {
  const language = useLanguageStore((state) => state.language)
  const setLanguage = useLanguageStore((state) => state.setLanguage)
  const t = useTranslation()

  return (
    <div className="card flex items-center justify-between gap-4 p-4">
      <label htmlFor="language-select" className="font-semibold text-gray-800">
        {t('언어')}
      </label>
      <select
        id="language-select"
        className="input-field max-w-40"
        value={language}
        onChange={(event) => {
          const nextLanguage = event.target.value
          if (nextLanguage === 'ko' || nextLanguage === 'en') setLanguage(nextLanguage)
        }}
      >
        <option value="ko">한국어</option>
        <option value="en">English</option>
      </select>
    </div>
  )
}

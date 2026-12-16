import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Language = 'ko' | 'en'

interface LanguageStore {
  language: Language
  setLanguage: (language: Language) => void
}

export const useLanguageStore = create<LanguageStore>()(
  persist(
    (set) => ({
      language: 'ko',
      setLanguage: (language) => set({ language }),
    }),
    { name: 'language-storage', skipHydration: true }
  )
)

'use client'

import { useState, useEffect } from 'react'
import { paymentApi } from '@/lib/api'
import { PaymentInfo } from '@/types'
import { useTranslation } from '@/lib/i18n'

export default function PaymentSection() {
  const t = useTranslation()
  const [payment, setPayment] = useState<PaymentInfo | null>(null)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ cardCompany: '', cardNumber: '', cardHolder: '' })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    paymentApi.get().then((res) => {
      setPayment(res.data)
      if (res.data) setForm({ cardCompany: res.data.cardCompany, cardNumber: res.data.cardNumber, cardHolder: res.data.cardHolder })
    }).catch(() => {})
  }, [])

  const handleSave = async () => {
    setLoading(true)
    try {
      if (payment) {
        const res = await paymentApi.update(form)
        setPayment(res.data)
      } else {
        const res = await paymentApi.save(form)
        setPayment(res.data)
      }
      setEditing(false)
    } finally { setLoading(false) }
  }

  const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }))

  const maskedCard = payment ? payment.cardNumber.replace(/(\d{4})(\d{4})(\d{4})(\d{4})/, '$1-****-****-$4') : ''

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-gray-800">{t('결재 정보')}</h3>
        {!editing ? (
          <button onClick={() => setEditing(true)} className="text-sapphire-600 text-sm font-medium">
            {payment ? t('수정') : t('등록')}
          </button>
        ) : (
          <div className="flex gap-2">
            <button onClick={() => setEditing(false)} className="text-gray-400 text-sm">{t('취소')}</button>
            <button onClick={handleSave} disabled={loading} className="text-sapphire-600 text-sm font-medium">
              {loading ? t('저장 중...') : t('저장')}
            </button>
          </div>
        )}
      </div>

      {!editing && !payment ? (
        <div className="text-center py-4 text-gray-400 text-sm">
          <p>{t('등록된 결재 정보가 없습니다')}</p>
          <p className="text-xs mt-1">{t('카드 정보를 등록해주세요')}</p>
        </div>
      ) : !editing ? (
        <div className="bg-gradient-to-br from-sapphire-600 to-sapphire-800 rounded-2xl p-5 text-white">
          <p className="text-xs opacity-70 mb-1">{payment?.cardCompany}</p>
          <p className="text-lg font-mono font-semibold tracking-wider">{maskedCard}</p>
          <p className="text-sm opacity-80 mt-2">{payment?.cardHolder}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {[
            { label: '카드사', key: 'cardCompany', placeholder: 'KB국민카드, 신한카드 등', type: 'text' },
            { label: '카드번호', key: 'cardNumber', placeholder: '1234567890123456 (숫자만)', type: 'text' },
            { label: '가입자명', key: 'cardHolder', placeholder: '카드 명의자', type: 'text' },
          ].map((f) => (
            <div key={f.key}>
              <label className="text-xs font-semibold text-gray-500 mb-1 block">{t(f.label)}</label>
              <input
                className="input-field text-sm"
                placeholder={t(f.placeholder)}
                type={f.type}
                maxLength={f.key === 'cardNumber' ? 16 : undefined}
                value={form[f.key as keyof typeof form]}
                onChange={(e) => set(f.key, e.target.value)}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

import type { Metadata } from 'next'
import 'font-awesome/css/font-awesome.min.css'
import './globals.css'

export const metadata: Metadata = {
  title: '일정공유 - Schedule Share',
  description: '업무 일정을 공유하고 함께 협업하는 앱',
  viewport: 'width=device-width, initial-scale=1, maximum-scale=1',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <div className="app-container">
          {children}
        </div>
      </body>
    </html>
  )
}

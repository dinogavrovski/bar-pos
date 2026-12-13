import type { Metadata } from 'next'
import { Geist } from 'next/font/google'
import { cn } from 'cn'
import { Providers } from './providers'
import './globals.css'

const geist = Geist({ subsets: ['latin'], variable: '--font-sans' })

export const metadata: Metadata = {
  title: 'Bar POS',
  description: 'Point-of-sale for bars and restaurants',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={cn('font-sans', geist.variable)}>
      <body className="min-h-dvh bg-neutral-100 antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}

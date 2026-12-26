'use client'

import useSWR from 'swr'

import { createContext, useContext } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { fetcher } from '@/lib/api'
import DashboardSidebar from '@/components/dashboard-sidebar'
import ChatWidget from '@/components/dashboard/chat-widget'

export interface DashboardUser {
  id: number
  username: string
  email: string
  github_connected: boolean
  wakatime_connected: boolean
  google_calendar_connected: boolean
}

const UserContext = createContext<DashboardUser | null>(null)

/** The signed-in user, fetched once by the dashboard layout. */
export function useDashboardUser() {
  return useContext(UserContext)
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // SWR keeps this in a module-level cache, so navigating away and back
  // re-renders instantly instead of dropping to a loading screen.
  const { data: user, error, isLoading } = useSWR<DashboardUser>('/auth/me/', fetcher)
  const fullBleed = usePathname().startsWith('/dashboard/notes')

  if (isLoading) {
    return (
      <main className="min-h-screen bg-page flex items-center justify-center">
        <p className="text-ink-3">Loading...</p>
      </main>
    )
  }

  // A dead session is already redirected to /login by the axios interceptor.
  // This covers whatever it doesn't, so the user never sees a blank screen.
  if (error || !user) {
    return (
      <main className="min-h-screen bg-page flex flex-col items-center justify-center gap-4 px-4">
        <p className="text-ink-3 text-sm">Your session has expired.</p>
        <Link
          href="/login"
          className="bg-invert hover:bg-invert/90 text-invert-ink text-sm font-semibold py-2 px-4 rounded-md transition-colors"
        >
          Log in again
        </Link>
      </main>
    )
  }

  return (
    <UserContext.Provider value={user}>
      <div
        className="min-h-screen bg-page flex md:pl-76"
        style={{ fontFamily: 'var(--font-inter), var(--font-sans)' }}
      >
        <DashboardSidebar user={user} />
        {fullBleed ? (
          <main className="flex min-w-0 flex-1 flex-col">{children}</main>
        ) : (
          <main className="flex min-w-0 flex-1 flex-col items-center px-6 py-12 md:px-8">
            <div className="w-full max-w-384">{children}</div>
          </main>
        )}
        <ChatWidget />
      </div>
    </UserContext.Provider>
  )
}

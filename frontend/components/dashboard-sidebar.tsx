'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Blocks,
  ChartNoAxesColumn,
  ChevronDown,
  ChevronRight,
  FileText,
  Layers,
  LayoutDashboard,
  LogOut,
  SquareCheck,
} from 'lucide-react'
import {
  CalendarIcon,
  GithubIcon,
  JiraIcon,
  MeetIcon,
  WakaTimeIcon,
  ZoomIcon,
} from '@/components/brand-icons'
import { api, API_BASE_URL, startOAuthConnect } from '@/lib/api'

interface SidebarUser {
  username: string
  email: string
  github_connected: boolean
  wakatime_connected: boolean
  google_calendar_connected: boolean
}

const NAV = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Tasks', href: '/dashboard/tasks', icon: SquareCheck },
  { label: 'Notes', href: '/dashboard/notes', icon: FileText },
  { label: 'Projects', href: '/dashboard/projects', icon: Layers },
  { label: 'Analytics', href: '/dashboard/analytics', icon: ChartNoAxesColumn },
]

/**
 * `connection` maps the plugin onto the flag the backend already returns.
 * Plugins without one have no backend yet, so they render as "Soon".
 */
const PLUGINS = [
  {
    label: 'GitHub',
    icon: GithubIcon,
    connection: 'github_connected',
    connectHref: `${API_BASE_URL}/api/auth/github/connect/`,
    detailHref: '/dashboard/plugins/github',
  },
  {
    label: 'WakaTime',
    icon: WakaTimeIcon,
    connection: 'wakatime_connected',
    connectHref: `${API_BASE_URL}/api/wakatime/connect/`,
    detailHref: '/dashboard/plugins/wakatime',
  },
  {
    label: 'Google Calendar',
    icon: CalendarIcon,
    connection: 'google_calendar_connected',
    connectHref: `${API_BASE_URL}/api/calendar/connect/`,
    detailHref: '/dashboard/plugins/google-calendar',
  },
  { label: 'Google Meet', icon: MeetIcon },
  { label: 'Jira', icon: JiraIcon },
  { label: 'Zoom', icon: ZoomIcon },
] as const

const ROW =
  'relative flex h-9 w-full shrink-0 items-center rounded-md text-left text-[15px] font-medium leading-5 transition-colors'
const IDLE = 'text-ink-3 hover:bg-ink/4 hover:text-ink'
const ACTIVE =
  'bg-ink/6 text-ink before:absolute before:left-0 before:inset-y-2 before:w-0.5 before:rounded-full before:bg-ink'

function PluginRow({
  label,
  icon: Icon,
  connected,
  connectHref,
  detailHref,
}: {
  label: string
  icon: React.ComponentType
  connected?: boolean
  connectHref?: string
  detailHref?: string
}) {
  const active = usePathname() === detailHref
  const className = `${ROW} gap-2 pr-2 pl-4`

  const body = (
    <>
      <span className="h-5 w-5 shrink-0 p-0.5">
        <Icon />
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </>
  )

  if (connected && detailHref) {
    return (
      <Link
        href={detailHref}
        aria-current={active ? 'page' : undefined}
        className={`${className} ${active ? ACTIVE : IDLE}`}
      >
        {body}
      </Link>
    )
  }

  if (connectHref) {
    return (
      <button
        type="button"
        onClick={() => startOAuthConnect(connectHref)}
        className={`${className} ${IDLE}`}
      >
        {body}
        <span className="shrink-0 rounded border border-line-strong px-1.5 text-[12px] leading-5 text-ink-2">
          Connect
        </span>
      </button>
    )
  }

  return (
    <div className={`${className} text-ink-4`}>
      {body}
      <span className="shrink-0 text-[12px] font-normal">Soon</span>
    </div>
  )
}

export default function DashboardSidebar({ user }: { user: SidebarUser | null }) {
  const router = useRouter()
  const pathname = usePathname()
  const [loggingOut, setLoggingOut] = useState(false)
  const [pluginsOpen, setPluginsOpen] = useState(true)

  const plugins = PLUGINS.map((plugin) => ({
    label: plugin.label,
    icon: plugin.icon,
    connected: 'connection' in plugin && (user?.[plugin.connection] ?? false),
    connectHref: 'connectHref' in plugin ? plugin.connectHref : undefined,
    detailHref: 'detailHref' in plugin ? plugin.detailHref : undefined,
  }))
  const pluginGroups = [
    { title: 'Connected', items: plugins.filter((plugin) => plugin.connected) },
    { title: 'Available', items: plugins.filter((plugin) => !plugin.connected) },
  ].filter((group) => group.items.length > 0)

  async function handleLogout() {
    setLoggingOut(true)
    try {
      await api.post('/auth/logout/')
    } finally {
      router.push('/login')
    }
  }

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-76 flex-col border-r border-line bg-page md:flex">
      <div className="flex h-14 shrink-0 items-center px-5">
        <Link
          href="/"
          className="flex items-center gap-2 text-[17px] font-semibold text-ink"
        >
          <Image
            src="/momentum_logo.jpg"
            alt=""
            width={24}
            height={24}
            className="h-6 w-6 shrink-0 rounded object-cover"
          />
          Momentum
        </Link>
      </div>

      <nav
        data-lenis-prevent
        className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-x-hidden overflow-y-auto px-3 py-2"
      >
        {NAV.map(({ label, href, icon: Icon }) => {
          const active = pathname === href
          return (
            <Link
              key={label}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`${ROW} gap-2.5 px-2 ${active ? ACTIVE : IDLE}`}
            >
              <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
              {label}
            </Link>
          )
        })}

        <button
          type="button"
          onClick={() => setPluginsOpen((open) => !open)}
          aria-expanded={pluginsOpen}
          className={`${ROW} gap-2.5 px-2 ${IDLE}`}
        >
          <Blocks className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
          <span className="flex-1">Plugins</span>
          {pluginsOpen ? (
            <ChevronDown className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
          )}
        </button>

        {pluginsOpen &&
          pluginGroups.map((group) => (
            <div key={group.title} className="flex shrink-0 flex-col gap-1.5">
              <p className="flex h-8 items-center pl-4 text-[12px] font-semibold text-ink-3">
                {group.title}
              </p>
              {group.items.map((plugin) => (
                <PluginRow key={plugin.label} {...plugin} />
              ))}
            </div>
          ))}
      </nav>

      <div className="flex shrink-0 items-center gap-2 border-t border-line px-5 py-3">
        <span
          aria-hidden="true"
          className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line-strong text-[11px] font-semibold uppercase text-ink-2"
        >
          {user?.username?.charAt(0) ?? '?'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-medium leading-5 text-ink">{user?.username}</p>
          <p className="truncate text-[12px] leading-5 text-ink-3">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          title="Log out"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-ink-3 transition-colors hover:bg-ink/6 hover:text-ink disabled:opacity-50"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only">Log out</span>
        </button>
      </div>
    </aside>
  )
}

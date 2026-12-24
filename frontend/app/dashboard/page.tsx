'use client'

import { Suspense, useMemo } from 'react'
import useSWR from 'swr'
import { useSearchParams } from 'next/navigation'
import { CircleCheck, Code, Flame } from 'lucide-react'
import { API_BASE_URL, fetcher, startOAuthConnect } from '@/lib/api'
import { useDashboardUser } from './layout'
import {
  countByDay,
  contributionsByDay,
  type Contributions,
  dayKey,
  startOfDay,
  streaks,
  periodComparison,
  activeRepoCount,
} from '@/lib/dashboard-metrics'
import { GithubIcon } from '@/components/brand-icons'
import ContributionHeatmap from '@/components/dashboard/contribution-heatmap'
import CodingActivity from '@/components/dashboard/coding-activity'
import TodayFocus, { useTodayTasks } from '@/components/dashboard/today-focus'
import CalendarCard from '@/components/dashboard/calendar-card'
import {
  KpiCard,
  Delta,
  Sparkline,
  MiniBars,
  ProgressBar,
  StreakDots,
} from '@/components/dashboard/kpi-card'
import { type WakatimeSummaries } from '@/components/dashboard/wakatime-panel'
import {
  StatTileSkeleton,
  HeatmapSkeleton,
  PanelSkeleton,
  RepoGridSkeleton,
} from '@/components/dashboard/skeleton'

interface Repo {
  id: number
  name: string
  full_name: string
  html_url: string
  language: string | null
  updated_at: string
  private: boolean
}

interface Commit {
  sha: string
  html_url: string
  message: string
  author_name: string
  author_date: string
}

const REPO_PREVIEW = 6

function formatDuration(seconds: number): string {
  const totalMinutes = Math.round(seconds / 60)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours === 0) return `${minutes}m`
  return `${hours}h ${String(minutes).padStart(2, '0')}m`
}

function lastDays(count: number): Date[] {
  const today = startOfDay(new Date())
  return Array.from(
    { length: count },
    (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - (count - 1 - i)),
  )
}

export default function Dashboard() {
  const user = useDashboardUser()
  const wakatimeConnected = user?.wakatime_connected ?? false

  const {
    data: reposData,
    error: reposError,
    isLoading: reposLoading,
    mutate: retryRepos,
  } = useSWR<Repo[]>(user?.github_connected ? '/github/repos/' : null, fetcher)
  const { data: commitsData, isLoading: commitsLoading } = useSWR<Commit[]>(
    user?.github_connected ? '/github/commits/' : null,
    fetcher,
  )
  const { data: contributions, isLoading: contributionsLoading } = useSWR<Contributions>(
    user?.github_connected ? '/github/contributions/' : null,
    fetcher,
  )
  const {
    data: summaries,
    error: summariesError,
    isLoading: summariesLoading,
  } = useSWR<WakatimeSummaries>(wakatimeConnected ? '/wakatime/summaries/' : null, fetcher)

  const { dueToday } = useTodayTasks()
  const doneToday = dueToday.filter((t) => t.done).length

  const githubConnected = user?.github_connected ?? false
  const repos = useMemo(() => (Array.isArray(reposData) ? reposData : []), [reposData])
  const commits = useMemo(() => (Array.isArray(commitsData) ? commitsData : []), [commitsData])

  const metrics = useMemo(() => {
    const byDay = contributions?.days
      ? contributionsByDay(contributions.days)
      : countByDay(commits)
    return {
      byDay,
      total: contributions?.total,
      ...streaks(byDay),
      week: periodComparison(byDay, 7),
      active: activeRepoCount(repos, 30),
    }
  }, [commits, contributions, repos])

  const coding = useMemo(() => {
    const days = summaries?.days ?? []
    const thisWeek = days.slice(-7)
    const lastWeek = days.slice(-14, -7)
    const sum = (list: typeof days) => list.reduce((total, day) => total + day.total_seconds, 0)
    return {
      thisWeek,
      seconds: sum(thisWeek),
      delta: lastWeek.length > 0 ? sum(thisWeek) - sum(lastWeek) : null,
    }
  }, [summaries])

  const week = lastDays(7)
  const weekContributions = week.map((date) => metrics.byDay.get(dayKey(date)) ?? 0)

  const recentRepos = useMemo(
    () =>
      [...repos]
        .sort(
          (a, b) =>
            new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
        )
        .slice(0, REPO_PREVIEW),
    [repos],
  )

  const loading = reposLoading || commitsLoading || contributionsLoading

  if (!githubConnected) {
    return (
      <>
        <Greeting username={user?.username} email={user?.email} />
        <Suspense fallback={null}>
          <ConnectAlert />
        </Suspense>
        <div className="rounded-lg border border-line bg-surface p-10 text-center">
          <p className="text-[18px] text-ink">Connect GitHub to get started</p>
          <p className="mx-auto mt-2 max-w-sm text-[16px] text-ink-3">
            Momentum reads your repositories and commit history to build your
            activity timeline. Nothing is written back.
          </p>
          <button
            type="button"
            onClick={() =>
              startOAuthConnect(`${API_BASE_URL}/api/auth/github/connect/`)
            }
            className="mt-6 inline-block rounded-md bg-invert px-4 py-2 text-sm font-semibold text-invert-ink transition-colors hover:bg-invert/90"
          >
            Connect GitHub
          </button>
        </div>
      </>
    )
  }

  if (reposError) {
    return (
      <>
        <Greeting username={user?.username} email={user?.email} />
        <div className="rounded-lg border border-line bg-surface p-10 text-center">
          <p className="text-[18px] text-ink">GitHub isn&apos;t responding</p>
          <p className="mx-auto mt-2 max-w-sm text-[16px] text-ink-3">
            Your account is still connected — GitHub just didn&apos;t answer in
            time. This usually clears up on its own.
          </p>
          <button
            type="button"
            onClick={() => retryRepos()}
            className="mt-6 inline-block rounded-md bg-invert px-4 py-2 text-sm font-semibold text-invert-ink transition-colors hover:bg-invert/90"
          >
            Try again
          </button>
        </div>
      </>
    )
  }

  const connectWakatime = () => startOAuthConnect(`${API_BASE_URL}/api/wakatime/connect/`)

  return (
    <div className="@container">
      <Greeting
        username={user?.username}
        email={user?.email}
        streak={loading ? 0 : metrics.current}
      />

      <Suspense fallback={null}>
        <ConnectAlert />
      </Suspense>

      <div className="grid gap-3 @xl:grid-cols-2 @min-[54rem]:grid-cols-4">
        {!wakatimeConnected ? (
          <KpiCard
            icon={<Code className="h-4 w-4" aria-hidden="true" />}
            label="Coding time"
            value="—"
            footer={
              <button type="button" onClick={connectWakatime} className="underline-offset-2 hover:text-ink hover:underline">
                Connect WakaTime
              </button>
            }
          />
        ) : summariesLoading ? (
          <StatTileSkeleton />
        ) : (
          <KpiCard
            icon={<Code className="h-4 w-4" aria-hidden="true" />}
            label="Coding time"
            value={summariesError ? '—' : formatDuration(coding.seconds)}
            footer={
              summariesError ? (
                'Reconnect WakaTime to load this'
              ) : coding.delta !== null ? (
                <Delta value={coding.delta} text={formatDuration(Math.abs(coding.delta))} period="last week" />
              ) : (
                'Last 7 days'
              )
            }
            visual={<Sparkline values={coding.thisWeek.map((day) => day.total_seconds)} />}
          />
        )}

        <KpiCard
          icon={<CircleCheck className="h-4 w-4" aria-hidden="true" />}
          label="Tasks completed"
          value={
            <>
              {doneToday}
              <span className="text-[18px] font-normal text-ink-3"> / {dueToday.length}</span>
            </>
          }
          footer={
            dueToday.length === 0 ? (
              'Nothing due today'
            ) : (
              <>
                {Math.round((doneToday / dueToday.length) * 100)}% of today&apos;s tasks
                <ProgressBar ratio={doneToday / dueToday.length} label="Today's tasks completed" />
              </>
            )
          }
        />

        {loading ? (
          <>
            <StatTileSkeleton />
            <StatTileSkeleton />
          </>
        ) : (
          <>
            <KpiCard
              icon={
                <span className="h-4 w-4">
                  <GithubIcon />
                </span>
              }
              label="Contributions"
              value={metrics.week.current}
              footer={<Delta value={metrics.week.delta} period="last week" />}
              visual={<MiniBars values={weekContributions} />}
            />
            <KpiCard
              icon={<Flame className="h-4 w-4" aria-hidden="true" />}
              label="Current streak"
              value={
                <>
                  {metrics.current}
                  <span className="text-[18px] font-normal text-ink-3">
                    {' '}
                    {metrics.current === 1 ? 'day' : 'days'}
                  </span>
                </>
              }
              footer={`Longest: ${metrics.longest} ${metrics.longest === 1 ? 'day' : 'days'}`}
              visual={
                <StreakDots
                  days={week.map((date, i) => ({
                    label: date.toLocaleDateString([], { weekday: 'narrow' }),
                    active: weekContributions[i] > 0,
                  }))}
                />
              }
            />
          </>
        )}
      </div>

      <div className="mt-4 grid gap-4 @3xl:grid-cols-12">
        <section className="rounded-lg border border-line bg-surface p-5 @3xl:col-span-7 @min-[67.5rem]:col-span-5">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="flex items-center gap-2 text-[18px] font-semibold text-ink">
              <Code className="h-4 w-4 text-ink-3" aria-hidden="true" />
              Coding activity
            </h2>
            <p className="text-[14px] text-ink-3">Last 7 days · WakaTime</p>
          </div>

          {!wakatimeConnected ? (
            <div className="py-6">
              <p className="max-w-sm text-[16px] text-ink-3">
                Connect WakaTime to see how long you code each day.
              </p>
              <button
                type="button"
                onClick={connectWakatime}
                className="mt-4 rounded-md border border-line-strong px-4 py-2 text-[16px] font-medium text-ink transition-colors hover:bg-ink/4"
              >
                Connect WakaTime
              </button>
            </div>
          ) : summariesLoading ? (
            <PanelSkeleton rows={5} />
          ) : summariesError ? (
            <p className="py-6 text-[16px] text-ink-3">
              Daily coding time needs one more WakaTime permission. Disconnect
              WakaTime and connect it again to allow it.
            </p>
          ) : (
            <CodingActivity days={coding.thisWeek} />
          )}
        </section>

        <div className="@3xl:col-span-5 @min-[67.5rem]:col-span-4">
          <TodayFocus />
        </div>

        <div className="@3xl:col-span-12 @min-[67.5rem]:col-span-3 @min-[67.5rem]:row-span-2">
          <CalendarCard connected={user?.google_calendar_connected ?? false} />
        </div>

        <div className="min-w-0 @3xl:col-span-12 @min-[67.5rem]:col-span-9">
          {loading ? <HeatmapSkeleton /> : <ContributionHeatmap byDay={metrics.byDay} total={metrics.total} />}
        </div>
      </div>

      <section className="mt-4 rounded-lg border border-line bg-surface p-5">
        <h2 className="text-[18px] font-semibold text-ink">Active repositories</h2>
        <p className="mt-1 text-[14px] text-ink-3">Most recently updated</p>

        {loading ? (
          <div className="mt-4">
            <RepoGridSkeleton count={REPO_PREVIEW} />
          </div>
        ) : recentRepos.length === 0 ? (
          <p className="mt-5 text-[16px] text-ink-3">No repos found.</p>
        ) : (
          <div className="mt-4 grid gap-2 @xl:grid-cols-2 @4xl:grid-cols-3">
            {recentRepos.map((repo) => (
              <a
                key={repo.id}
                href={repo.html_url}
                target="_blank"
                rel="noreferrer"
                className="rounded-md border border-line p-3 transition-colors hover:bg-ink/4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[16px] font-medium text-ink">
                    {repo.name}
                  </span>
                  {repo.private && (
                    <span className="shrink-0 rounded border border-line-strong px-1.5 py-0.5 text-[12px] text-ink-3">
                      Private
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-[14px] text-ink-3">
                  {repo.language ?? 'Unknown'} ·{' '}
                  {new Date(repo.updated_at).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  })}
                </p>
              </a>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

const CONNECT_ERRORS: Record<string, string> = {
  invalid_state:
    'That connection attempt expired before it finished. Please try again.',
  github_already_linked:
    'That GitHub account is already linked to another Momentum account. Disconnect it there first.',
  github_failed: 'Could not reach GitHub. Please try again in a moment.',
  wakatime_failed: 'Could not reach WakaTime. Please try again in a moment.',
  google_calendar_failed:
    'Could not connect Google Calendar. Please try again in a moment.',
}

function ConnectAlert() {
  const error = useSearchParams().get('error')
  const message = error ? CONNECT_ERRORS[error] : null

  if (!message) return null

  return (
    <div className="mb-4 rounded-lg border border-danger-line bg-danger-bg px-4 py-3">
      <p className="text-[16px] text-danger">{message}</p>
    </div>
  )
}

function Greeting({
  username,
  email,
  streak = 0,
}: {
  username?: string
  email?: string
  streak?: number
}) {
  return (
    <div className="mb-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold text-ink">
          Hey, {username} 👋
        </h1>
        {streak > 0 && (
          <span className="rounded-full border border-line-strong px-2.5 py-1 text-[14px] text-ink-2">
            🔥 {streak} day{streak === 1 ? '' : 's'} in a row
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-ink-3">{email}</p>
    </div>
  )
}

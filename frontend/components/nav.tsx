'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'

import Image from 'next/image'
import Link from 'next/link'
import TransitionLink from '@/components/transition-link'
import { api } from '@/lib/api'

type NavLink = { label: string; href: string }
type NavEntry = NavLink | { label: string; items: NavLink[] }

const entries: NavEntry[] = [
  {
    label: 'Features',
    items: [
      { label: 'Overview', href: '/#features' },
      { label: 'Product tour', href: '/#tour' },
      { label: 'Changelog', href: '/changelog' },
    ],
  },
  {
    label: 'Company',
    items: [
      { label: 'About', href: '/about' },
      { label: 'Blog', href: '#' },
    ],
  },
  { label: 'Pricing', href: '/pricing' },
]

const triggerClass =
  'items-center gap-1.5 rounded-lg px-3.5 py-2 text-[15px] font-medium text-white transition-opacity hover:opacity-80'

const itemClass =
  'block rounded-xl border border-transparent px-4 py-2 text-[15px] font-medium text-white transition-[border-color,box-shadow] duration-200 hover:border-white/25 hover:bg-[linear-gradient(145deg,rgba(255,255,255,0.28),rgba(255,255,255,0.08)_55%,rgba(255,255,255,0.18))] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.5),inset_0_0_10px_rgba(255,255,255,0.1),0_4px_14px_rgba(0,0,0,0.2)] focus-visible:border-white/25 focus-visible:bg-[linear-gradient(145deg,rgba(255,255,255,0.28),rgba(255,255,255,0.08)_55%,rgba(255,255,255,0.18))] focus-visible:shadow-[inset_0_1px_0_rgba(255,255,255,0.5),inset_0_0_10px_rgba(255,255,255,0.1),0_4px_14px_rgba(0,0,0,0.2)] focus-visible:outline-none'

const menuClass =
  'relative min-w-48 overflow-hidden rounded-2xl border border-white/30 bg-[radial-gradient(120%_80%_at_0%_0%,rgba(255,255,255,0.28),transparent_60%),radial-gradient(100%_70%_at_100%_100%,rgba(255,255,255,0.16),transparent_60%),linear-gradient(rgba(16,18,28,0.18),rgba(16,18,28,0.18))] p-1.5 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.6),inset_1.5px_0_0_rgba(255,255,255,0.25),inset_0_-1px_0_rgba(255,255,255,0.3),inset_-1px_0_0_rgba(255,255,255,0.15),inset_0_0_28px_rgba(255,255,255,0.14),0_20px_50px_rgba(0,0,0,0.45)] backdrop-blur-[14px] backdrop-brightness-125 backdrop-saturate-200'

function NavDropdown({ label, items }: { label: string; items: NavLink[] }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (rootRef.current?.contains(document.activeElement)) triggerRef.current?.focus()
      setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div
      ref={rootRef}
      className="relative"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setOpen(false)}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={(e) => {
          const fromMouse = (e.nativeEvent as PointerEvent).pointerType === 'mouse'
          setOpen((prev) => fromMouse || !prev)
        }}
        className={`flex ${triggerClass}`}
      >
        {label}
        <ChevronDown
          aria-hidden="true"
          strokeWidth={2}
          className={`h-4 w-4 transition-transform duration-200 ${open ? 'rotate-180' : 'opacity-70'}`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <div key="menu" id={menuId} className="absolute left-0 top-full pt-2">
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.97 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              style={{ transformOrigin: 'top left' }}
              className={menuClass}
            >
              <ul>
                {items.map((item) => (
                  <li key={item.label} onClick={() => setOpen(false)}>
                    {item.href === '/about' ? (
                      <TransitionLink href={item.href} className={itemClass}>
                        {item.label}
                      </TransitionLink>
                    ) : (
                      <Link href={item.href} className={itemClass}>
                        {item.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default function Nav() {
  // null = still checking, false = signed out, string = username.
  // Undecided renders nothing, so the CTA never flips after paint.
  const [username, setUsername] = useState<string | null | false>(null)

  useEffect(() => {
    // skipAuthRefresh: a 401 here means "not signed in", which is a normal
    // answer on a public page — it must not bounce visitors to /login.
    api.get('/auth/me/', { skipAuthRefresh: true })
      .then((res) => setUsername(res.data.username))
      .catch(() => setUsername(false))
  }, [])

  return (
    <div
      className="fixed inset-x-0 top-0 z-50"
      style={{ fontFamily: 'var(--font-bricolage), var(--font-sans)' }}
    >
      <motion.nav
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: 'easeOut', delay: 0.05 }}
        className="mx-auto grid h-20 w-full max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-4 px-4 md:px-8"
      >
        <Link href="/" aria-label="Momentum home" className="flex shrink-0 items-center gap-2.5 justify-self-start">
          <Image
            src="/momentum_logo.jpg"
            alt=""
            width={36}
            height={36}
            priority
            className="h-9 w-9 rounded-lg object-cover"
          />
          <span className="text-[17px] font-semibold tracking-tight text-white">Momentum</span>
        </Link>

        <div className="hidden items-center gap-3 md:flex">
          {entries.map((entry) =>
            'items' in entry ? (
              <NavDropdown key={entry.label} label={entry.label} items={entry.items} />
            ) : (
              <Link key={entry.label} href={entry.href} className={`flex ${triggerClass}`}>
                {entry.label}
              </Link>
            ),
          )}
        </div>

        <div
          className={`flex shrink-0 items-center gap-2 justify-self-end transition-opacity ${
            username === null ? 'invisible opacity-0' : ''
          }`}
        >
          {!username && (
            <Link href="/login" className={`${triggerClass} hidden sm:flex`}>
              Sign in
            </Link>
          )}
          <Link
            href={username ? '/dashboard' : '/signup'}
            title={username ? `Signed in as ${username}` : undefined}
            className="shrink-0 rounded-full bg-white px-5 py-2.5 text-[15px] font-semibold text-black transition-colors hover:bg-white/90"
          >
            {username ? 'Dashboard' : 'Get started'}
          </Link>
        </div>
      </motion.nav>
    </div>
  )
}

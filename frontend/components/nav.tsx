'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import TransitionLink from '@/components/transition-link'
import { api } from '@/lib/api'

const links = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/about' },
  { label: 'Blog', href: '#' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Changelog', href: '/changelog' },
]

export default function Nav() {
  const pathname = usePathname()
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

        <div className="hidden items-center gap-2 md:flex">
          {links.map(({ label, href }) => {
            const active = href === '/' ? pathname === '/' : pathname.startsWith(href) && href !== '#'
            const cls = `rounded-xl border px-5 py-2.5 text-[15px] text-white transition-colors ${
              active
                ? 'border-white/25 bg-white/10 font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_8px_24px_rgba(0,0,0,0.25)] backdrop-blur-md'
                : 'border-transparent hover:bg-white/5'
            }`
            if (label === 'Home' || label === 'About') {
              return (
                <TransitionLink key={label} href={href} className={cls}>
                  {label}
                </TransitionLink>
              )
            }
            return (
              <Link key={label} href={href} className={cls}>
                {label}
              </Link>
            )
          })}
        </div>

        <div className="flex shrink-0 items-center gap-2 justify-self-end">

          <Link
            href={username ? '/dashboard' : '/login'}
            title={username ? `Signed in as ${username}` : undefined}
            className="shrink-0 rounded-xl bg-white px-6 py-2.5 text-[15px] font-semibold text-black transition-colors hover:bg-white/90"
          >
            Get in
          </Link>
        </div>
      </motion.nav>
    </div>
  )
}

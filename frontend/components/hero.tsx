'use client'

import Image from 'next/image'
import Link from 'next/link'
import { MotionConfig, motion } from 'framer-motion'

/** Shared entrance: same curve as the rest of the page, staggered by index. */
const rise = (i: number) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] as const, delay: 0.08 * i },
})

export default function Hero() {
  return (
    <MotionConfig reducedMotion="user">
      <section className="dark relative min-h-screen overflow-hidden bg-page">
        <Image
          src="/Monochrome%20Laptop%20Typing%20Overhead.png"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-black/65" />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-40 bg-linear-to-b from-black/60 to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_50%_45%,rgba(0,0,0,0.45),transparent_80%)]"
        />

        <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-7xl flex-col items-center justify-center px-4 pt-24 pb-16 md:px-8">
          <div className="flex max-w-2xl flex-col items-center text-center">
            <motion.p
              {...rise(0)}
              className="text-[12px] font-medium uppercase tracking-[0.18em] text-ink-2"
            >
              Developer productivity, measured
            </motion.p>

            <motion.h1
              {...rise(1)}
              className="mt-5 text-[clamp(2.75rem,6vw,5rem)] font-normal leading-[0.92] tracking-normal text-ink"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              track your code
              <br />
              own your code
            </motion.h1>

            <motion.p
              {...rise(2)}
              className="mt-6 max-w-lg text-[17px] leading-relaxed text-ink-2"
            >
              Your commits, coding hours, tasks and meetings in one place. Stop
              guessing how productive you are and keep your momentum going.
            </motion.p>

            <motion.div {...rise(3)} className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/signup"
                className="rounded-full bg-invert px-6 py-3.5 text-sm font-semibold text-invert-ink transition-colors hover:bg-invert/90"
              >
                Start tracking free
              </Link>
              <Link
                href="#features"
                className="rounded-full border border-ink/25 px-6 py-3.5 text-sm font-medium text-ink backdrop-blur-sm transition-colors hover:bg-ink/10"
              >
                See how it works
              </Link>
            </motion.div>

            <motion.p {...rise(4)} className="mt-10 text-[13px] text-ink-2">
              Connects with the dev tools you already use
            </motion.p>
          </div>
        </div>
      </section>
    </MotionConfig>
  )
}

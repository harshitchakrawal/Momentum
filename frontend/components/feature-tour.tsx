'use client'

import { useRef, useState } from 'react'
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useMotionValueEvent,
  useScroll,
  useTransform,
  type MotionValue,
} from 'framer-motion'

const EASE = [0.22, 1, 0.36, 1] as const

const STEPS = [
  {
    key: 'integrate',
    name: 'Integrate your dev apps',
    title: 'Everything you use, in one place',
    body: 'Connect the tools you already work with in a single click. No setup scripts, no copying data around.',
  },
  {
    key: 'track',
    name: 'Track your day',
    title: 'See where your hours really went',
    body: 'Coding time, commits and meetings land on one timeline, so your day is a clear picture instead of a guess.',
  },
  {
    key: 'insights',
    name: 'AI insights',
    title: 'Your day, analysed for you',
    body: 'AI reads your activity and tells you when you focus best, what pulled you away, and one thing to try tomorrow.',
  },
  {
    key: 'plan',
    name: 'Plan and focus',
    title: 'Know what matters today',
    body: 'Set today’s focus, see what is due and what slipped, and tick tasks off without leaving your dashboard.',
  },
  {
    key: 'progress',
    name: 'Streaks and progress',
    title: 'Stay consistent, see yourself grow',
    body: 'Daily streaks and week over week comparisons turn progress into a number you can actually watch move.',
  },
  {
    key: 'notes',
    name: 'Notes',
    title: 'Keep what you learn',
    body: 'Write down decisions, snippets and lessons right next to the work, so nothing you figure out gets lost.',
  },
]

const RADIUS = 420
const STEP_ANGLE = 26
const NUMBER_SIZE = 120
const NUMBER_GAP = 36
const DIAL_EDGE = '32%'

function DialMark({ index, position }: { index: number; position: MotionValue<number> }) {
  const distance = useTransform(position, (p) => Math.min(Math.abs(p - index), 2))
  const scale = useTransform(distance, [0, 1], [1, 0.4])
  const numberOpacity = useTransform(distance, [0, 1, 2], [1, 0.3, 0.1])
  const dotOpacity = useTransform(distance, [0, 0.5], [1, 0.35])

  return (
    <div className="absolute top-0 left-0" style={{ transform: `rotate(${index * STEP_ANGLE}deg)` }}>
      <motion.span
        className="absolute top-0 left-0 block h-2.5 w-2.5 rounded-full bg-ink"
        style={{ x: RADIUS - 5, y: -5, opacity: dotOpacity }}
      />
      <motion.span
        aria-hidden="true"
        className="absolute top-0 left-0 block font-mono leading-none font-light text-ink tabular-nums"
        style={{
          fontSize: NUMBER_SIZE,
          x: RADIUS + NUMBER_GAP,
          y: '-50%',
          originX: 0,
          scale,
          opacity: numberOpacity,
        }}
      >
        {String(index + 1).padStart(2, '0')}
      </motion.span>
    </div>
  )
}

function MobileStep({ step, index }: { step: (typeof STEPS)[number]; index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.4 }}
      transition={{ duration: 0.7, ease: EASE }}
      className="flex items-start gap-5 border-b border-line py-8 last:border-b-0"
    >
      <span className="font-mono text-[56px] leading-none font-light text-ink">
        {String(index + 1).padStart(2, '0')}
      </span>
      <div className="pt-1">
        <p className="text-[16px] font-semibold text-ink">{step.name}</p>
        <p className="mt-1 text-[15px] text-ink-2">{step.title}</p>
        <p className="mt-2 text-[14px] leading-relaxed text-ink-3">{step.body}</p>
      </div>
    </motion.div>
  )
}

export default function FeatureTour() {
  const pinRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const last = STEPS.length - 1

  const { scrollYProgress } = useScroll({ target: pinRef, offset: ['start start', 'end end'] })
  const position = useTransform(scrollYProgress, [0.05, 0.95], [0, last], { clamp: true })
  const rotate = useTransform(position, (p) => -p * STEP_ANGLE)

  useMotionValueEvent(position, 'change', (p) => {
    const next = Math.round(p)
    setActive((current) => (current === next ? current : next))
  })

  const step = STEPS[active]

  return (
    <MotionConfig reducedMotion="user">
      <section id="tour" className="relative border-t border-line">
        <div className="mx-auto max-w-3xl px-6 pt-24 text-center md:px-12">
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className="font-mono text-[11px] uppercase tracking-[0.22em] text-ink-3"
          >
            What Momentum does
          </motion.p>
          <motion.h2
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 0.7, ease: EASE, delay: 0.08 }}
            className="mt-5 text-[clamp(2.4rem,5.5vw,4.25rem)] leading-[0.98] text-ink"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Your whole dev day,
            <br />
            one dashboard
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 0.7, ease: 'easeOut', delay: 0.16 }}
            className="mx-auto mt-6 max-w-xl text-[17px] leading-relaxed text-ink-3"
          >
            Momentum is a productivity dashboard for developers. It connects the
            tools you already use and turns them into one clear picture of your week.
          </motion.p>
        </div>

        <div className="px-6 pt-10 pb-16 md:px-12 lg:hidden">
          {STEPS.map((item, i) => (
            <MobileStep key={item.key} step={item} index={i} />
          ))}
        </div>

        <div ref={pinRef} className="relative hidden lg:block" style={{ height: `${STEPS.length * 80 + 40}vh` }}>
          <div className="sticky top-0 h-screen overflow-hidden">
            <div className="absolute top-1/2" style={{ left: `calc(${DIAL_EDGE} - ${RADIUS}px)` }}>
              <motion.div className="absolute top-0 left-0" style={{ rotate }}>
                <div
                  className="absolute rounded-full border border-line-strong"
                  style={{ width: RADIUS * 2, height: RADIUS * 2, left: -RADIUS, top: -RADIUS }}
                />
                {STEPS.map((item, i) => (
                  <DialMark key={item.key} index={i} position={position} />
                ))}
              </motion.div>

              <div
                className="absolute top-0 w-[22rem] -translate-y-1/2 xl:w-[26rem]"
                style={{ left: RADIUS + NUMBER_GAP + NUMBER_SIZE * 1.3 }}
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={step.key}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: 0.35, ease: EASE }}
                  >
                    <p className="text-[22px] font-semibold text-ink">{step.name}</p>
                    <p className="mt-2 text-[17px] text-ink-2">{step.title}</p>
                    <p className="mt-3 text-[15px] leading-relaxed text-ink-3">{step.body}</p>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            <p className="sr-only" aria-live="polite">
              Feature {active + 1} of {STEPS.length}: {step.name}. {step.title}. {step.body}
            </p>
          </div>
        </div>
      </section>
    </MotionConfig>
  )
}

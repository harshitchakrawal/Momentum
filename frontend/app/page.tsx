import Nav from '@/components/nav'
import Hero from '@/components/hero'
import Features from '@/components/features'
import FeatureTour from '@/components/feature-tour'
import CtaSection from '@/components/cta-section'
import Footer from '@/components/footer'

export default function Home() {
  return (
    <main className="hide-page-scrollbar min-h-screen bg-page text-ink-2 flex flex-col">
      <Nav />
      <Hero />
      <Features />
      <FeatureTour />
      <CtaSection />
      <Footer />
    </main>
  )
}

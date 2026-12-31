import { Suspense, lazy, useRef } from 'react';
import { motion, type Variants } from 'framer-motion';
import { SocialIcon } from '@/components/ui/SocialIcons';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { SITE, SOCIALS, LEGAL, APP_DOWNLOAD } from '@/lib/constants';
import { gsap, useGSAP } from '@/lib/gsap';

// Three.js WebGL field — deferred so landing HTML/CSS paints first.
const RoadField = lazy(() => import('@/components/landing/RoadField'));

const fade: Variants = {
  hidden: { opacity: 0, y: 22 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.85, ease: [0.22, 1, 0.36, 1] },
  },
};

const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.08 } },
};

export default function CinematicHero() {
  const reduced = useReducedMotion();
  const brandRef = useRef<HTMLHeadingElement>(null);

  useGSAP(() => {
    if (reduced || !brandRef.current) return;
    gsap.fromTo(
      brandRef.current,
      { letterSpacing: '0.12em', opacity: 0.35 },
      { letterSpacing: '-0.04em', opacity: 1, duration: 1.4, ease: 'power3.out' },
    );
  }, [reduced]);

  return (
    <section className="landing-hero relative flex min-h-viewport flex-col overflow-hidden bg-[#07090f] text-[#f8fafc]">
      {!reduced ? (
        <Suspense fallback={<div className="absolute inset-0 bg-[#07090f]" aria-hidden />}>
          <RoadField />
        </Suspense>
      ) : (
        <div className="absolute inset-0 bg-[#07090f]" aria-hidden />
      )}
      <div aria-hidden className="landing-hero__vignette pointer-events-none absolute inset-0" />
      <div aria-hidden className="landing-hero__grain pointer-events-none absolute inset-0" />

      <motion.div
        className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 pb-8 pt-6 sm:px-10 sm:pb-10 sm:pt-8"
        variants={stagger}
        initial={reduced ? false : 'hidden'}
        animate="show"
      >
        <motion.header
          variants={fade}
          className="flex items-center gap-4 border-b border-white/[0.08] pb-4 sm:pb-5"
        >
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-[#f8fafc] shrink-0"
          >
            {SITE.wordmark}
            <span className="text-[#e0611c]">.</span>
          </a>

          <nav className="ml-auto hidden items-center gap-6 text-[13px] font-medium text-[#94a3b8] sm:flex">
            <a href="#story" className="transition-colors hover:text-[#f8fafc]">
              Story
            </a>
            <a href="/map" className="transition-colors hover:text-[#f8fafc]">
              Map
            </a>
            <a href="/discover" className="transition-colors hover:text-[#f8fafc]">
              Discover
            </a>
          </nav>

          <div className="flex items-center gap-3 sm:ml-4 sm:border-l sm:border-white/[0.08] sm:pl-5">
            {SOCIALS.map((s) => (
              <a
                key={s.label}
                href={s.href}
                aria-label={s.label}
                target="_blank"
                rel="noreferrer"
                className="text-[#64748b] transition-colors hover:text-[#f8fafc]"
              >
                <SocialIcon label={s.label} className="h-[1.1rem] w-[1.1rem]" />
              </a>
            ))}
          </div>
        </motion.header>

        <div className="flex flex-1 flex-col items-start justify-center py-10 sm:py-14">
          <motion.p
            variants={fade}
            className="font-hindi mb-4 text-[clamp(0.95rem,2vw,1.25rem)] font-medium tracking-tight text-[#94a3b8]"
          >
            {SITE.taglineHindi}
          </motion.p>

          <motion.p
            variants={fade}
            className="font-mono text-[11px] uppercase tracking-[0.28em] text-[#e0611c]"
          >
            Citizen movement · India
          </motion.p>

          <h1
            ref={brandRef}
            className="mt-3 max-w-[14ch] font-display font-extrabold leading-[0.92] tracking-[-0.04em] text-[#f8fafc]"
            style={{ fontSize: 'clamp(2.5rem, 7.2vw, 5.75rem)' }}
          >
            {SITE.wordmark}
            <span className="text-[#e0611c]">.</span>
          </h1>

          <motion.p
            variants={fade}
            className="mt-5 max-w-xl font-display text-[clamp(1.1rem,2.1vw,1.65rem)] font-semibold leading-snug tracking-[-0.02em] text-[#e2e8f0]"
          >
            Victory over <span className="text-[#e0611c]">potholes</span>.
            <span className="mt-2 block font-normal text-[#94a3b8]">
              We keep the receipts. They fix the roads.
            </span>
          </motion.p>

          <motion.div variants={fade} className="mt-8 flex flex-col items-start gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-5">
            <a
              href={APP_DOWNLOAD.playStoreUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="landing-cta inline-flex items-center justify-center gap-2.5 rounded-full bg-[#e0611c] px-8 py-3.5 font-display text-base font-semibold text-[#0a0d14] shadow-[0_18px_40px_-16px_rgba(224,97,28,0.75)] transition-transform hover:scale-[1.02] active:scale-[0.98] sm:px-10 sm:py-4 sm:text-lg"
            >
              <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M3.609 1.814 13.792 12 3.61 22.186a.996.996 0 0 1-.61-.92V2.734a1 1 0 0 1 .609-.92Zm10.89 10.893 2.302 2.302-10.937 6.333 8.635-8.635Zm3.199-3.198 2.807 1.626a1 1 0 0 1 0 1.73l-2.808 1.626L15.206 12l2.492-2.491ZM5.864 2.658 16.8 8.99l-2.302 2.302-8.634-8.634Z" />
              </svg>
              Get it on Google Play
            </a>
            <a
              href="/app"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-6 py-3.5 font-display text-sm font-semibold text-[#f8fafc] transition-colors hover:border-white/50 hover:bg-white/5"
            >
              Direct APK · v{APP_DOWNLOAD.version}
            </a>
            <a
              href="#story"
              className="group inline-flex items-center gap-2 font-display text-sm font-semibold text-[#94a3b8] transition-colors hover:text-[#f8fafc]"
            >
              Scroll the story
              <span aria-hidden className="landing-scroll-chevron inline-block">
                ↓
              </span>
            </a>
          </motion.div>

          <motion.p variants={fade} className="mt-8 max-w-md text-[13px] leading-relaxed text-[#64748b]">
            {SITE.mission}{' '}
            <a href="/map" className="text-[#e0611c] underline-offset-2 hover:underline">
              Explore the public map
            </a>
            .
          </motion.p>
        </div>

        <motion.footer
          variants={fade}
          className="mt-auto flex flex-col gap-3 border-t border-white/[0.08] pt-5 sm:flex-row sm:items-end sm:justify-between"
        >
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#64748b]">
            Proof → pressure → better roads
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-[12px] text-[#64748b]">
            <a href="/mission" className="hover:text-[#f8fafc]">
              Mission
            </a>
            <a href="/privacy" className="hover:text-[#f8fafc]">
              Privacy
            </a>
            <a href="/terms" className="hover:text-[#f8fafc]">
              Terms
            </a>
            <span>© {SITE.name}</span>
          </div>
        </motion.footer>
        <p className="pt-2 text-[11px] text-[#475569]">
          Civic initiative operated by {LEGAL.companyName}.
        </p>
      </motion.div>
    </section>
  );
}

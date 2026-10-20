import { useState, useEffect } from "react";
import { motion, type Variants } from "framer-motion";
import MagneticButton from "@/components/ui/MagneticButton";
import { SocialIcon } from "@/components/ui/SocialIcons";
import Countdown from "@/components/countdown/Countdown";
import VideoModal from "@/components/ui/VideoModal";
import { useWaitlist } from "@/components/providers/WaitlistProvider";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { SITE, SOCIALS, LEGAL, LAUNCH_DATE_ISO } from "@/lib/constants";
import Confetti from "@/components/ui/Confetti";


const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.1, delayChildren: 0.05 } },
};

const line: Variants = {
  hidden: { y: "110%" },
  show: { y: "0%", transition: { duration: 0.95, ease: [0.22, 1, 0.36, 1] } },
};

const fade: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.75, ease: [0.22, 1, 0.36, 1] } },
};

/** Mask-reveal wrapper — the line rises up from behind an overflow-clip. */
function Line({ children }: { children: React.ReactNode }) {
  return (
    <span className="block overflow-hidden pb-[0.06em]">
      <motion.span variants={line} className="block">
        {children}
      </motion.span>
    </span>
  );
}

export default function Hero() {
  const { open } = useWaitlist();
  const reduced = useReducedMotion();
  const [videoOpen, setVideoOpen] = useState(false);

  return (
    <section className="relative flex min-h-viewport flex-col overflow-hidden bg-[#fffaf3] px-6 pb-8 pt-7 sm:px-10">
      <div aria-hidden className="dussehra-glow pointer-events-none absolute inset-0" />
      <motion.div
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col"
        variants={container}
        initial={reduced ? false : "hidden"}
        animate="show"
      >
        {/* ── Masthead: wordmark · launch eyebrow · socials ─────────────── */}
        <motion.header
          variants={fade}
          className="flex items-center gap-4 border-b border-line pb-5"
        >
          <a href="#top" className="font-display text-lg font-bold tracking-tight text-ink">
            {SITE.wordmark}
            <span className="text-saffron">.</span>
          </a>

          <span className="eyebrow ml-auto hidden sm:inline">
            {SITE.launchLabel}
          </span>

          <div className="flex items-center gap-3 sm:ml-6 sm:pl-6 sm:border-l sm:border-line">
            {SOCIALS.map((s) => (
              <a
                key={s.label}
                href={s.href}
                aria-label={s.label}
                target="_blank"
                rel="noreferrer"
                className="text-ink-3 transition-colors hover:text-ink"
              >
                <SocialIcon label={s.label} className="h-[1.15rem] w-[1.15rem]" />
              </a>
            ))}
          </div>
        </motion.header>

        {/* ── The anticipation core, centered in the fold ──────────────── */}
        <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
          {/* quiet intrigue — the mother tongue whisper */}
          <motion.p
            variants={fade}
            className="font-hindi mb-6 text-[clamp(1rem,2.2vw,1.4rem)] font-medium tracking-tight text-ink-2"
          >
            {SITE.taglineHindi}
          </motion.p>

          {/* the statement — one monumental line. Breaks OUT of the max-w-6xl
              column to span nearly the full viewport, so the words stretch wide
              across the screen. Sized in container units (cqi) against that
              viewport-wide box, so it always fills the width on one line at any
              laptop size / aspect ratio and can never run off-screen. Wraps to
              two lines only on phones. Uses the macOS-native display stack
              (San Francisco) per the requested look. */}
          <div
            className="w-screen px-4 text-center sm:px-8"
            style={{ containerType: 'inline-size' }}
          >
            <h1
              className="text-center font-extrabold leading-[0.92] tracking-[-0.04em] text-ink whitespace-normal sm:whitespace-nowrap"
              style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(2.6rem, 7.6cqi, 10.5rem)' }}
            >
              <Line>
                Victory over <span className="text-saffron">Potholes.</span>
              </Line>
            </h1>
          </div>

          {/* the promise — small, so the headline breathes */}
          <motion.p
            variants={fade}
            className="mt-7 max-w-md font-display text-[clamp(1rem,1.6vw,1.2rem)] font-semibold leading-snug tracking-[-0.01em] text-ink-2"
          >
            To fix the roads, let&apos;s fix the system.
          </motion.p>

          {/* ── Dynamic Launch Content ────────────────── */}
          <LaunchContent openWaitlist={open} setVideoOpen={setVideoOpen} />
        </div>

        {/* ── Footer hairline — the single recurring tricolor motif ────── */}
        <motion.footer variants={fade} className="mt-auto">
          <div className="festival-rule h-px w-full opacity-80" />
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
            <span className="eyebrow">A citizen movement for India&apos;s roads</span>
            <div className="flex items-center gap-5">
              <a href="/privacy" className="eyebrow transition-colors hover:text-ink">
                Privacy
              </a>
              <a href="/terms" className="eyebrow transition-colors hover:text-ink">
                Terms
              </a>
              <span className="eyebrow hidden sm:inline">© {SITE.name}</span>
            </div>
          </div>
          <p className="pt-3 text-xs leading-relaxed text-ink-3">
            Better Roads is a civic initiative operated by {LEGAL.companyName}.
          </p>
        </motion.footer>
      </motion.div>

      <VideoModal open={videoOpen} onClose={() => setVideoOpen(false)} />
    </section>
  );
}

function Diya() {
  return (
    <svg viewBox="0 0 36 40" className="h-10 w-9" aria-hidden>
      <path d="M18 3c1.2 3.2.4 5.4-1.2 7.2 2.8-.2 5.2 1.2 5.2 4.1 0 2.2-1.6 3.6-4 3.6s-4-1.4-4-3.6c0-2.9 2.4-4.3 5.2-4.1C16.4 8.4 15.6 6.2 18 3z" fill="#e8b923" />
      <path d="M7 24c0-4.2 4.8-7 11-7s11 2.8 11 7c0 1.2-2.2 2-5.2 2.4 1.6 1.6 2.2 3.2 2.2 4.4 0 2.6-3.4 4.2-8 4.2s-8-1.6-8-4.2c0-1.2.6-2.8 2.2-4.4C9.2 26 7 25.2 7 24z" fill="#c83b2a" />
      <path d="M12 31.2c1.6 1.2 3.6 1.8 6 1.8s4.4-.6 6-1.8c-1.2 2.4-3.4 3.6-6 3.6s-4.8-1.2-6-3.6z" fill="#e8b923" />
    </svg>
  );
}

function LaunchContent({ openWaitlist, setVideoOpen }: { openWaitlist: () => void; setVideoOpen: (v: boolean) => void }) {
  const [isLaunched, setIsLaunched] = useState(() => Date.now() >= new Date(LAUNCH_DATE_ISO).getTime());

  useEffect(() => {
    if (isLaunched) return;
    const interval = setInterval(() => {
      if (Date.now() >= new Date(LAUNCH_DATE_ISO).getTime()) setIsLaunched(true);
    }, 1000);
    return () => clearInterval(interval);
  }, [isLaunched]);

  if (isLaunched) {
    return (
      <motion.div variants={fade} className="mt-12 flex w-full flex-col items-center">
        <Confetti trigger={1} />
        <div className="mb-4 flex items-center gap-2" aria-hidden>
          {Array.from({ length: 9 }).map((_, i) => (
            <span
              key={i}
              className="h-2.5 w-2.5 rounded-full"
              style={{ background: i % 2 === 0 ? '#e8b923' : '#c83b2a' }}
            />
          ))}
        </div>
        <div className="flex items-center gap-4">
          <Diya />
          <p className="font-display text-[clamp(1.5rem,4vw,2.5rem)] font-bold text-ink">
            Happy Dussehra
          </p>
          <Diya />
        </div>
        <p className="mt-4 max-w-lg text-center font-medium text-ink-2">
          The citizen map is live. Mount your phone, take a journey, and leave a public record of the road.
        </p>
        <div className="mt-8 flex flex-col items-center gap-6 sm:flex-row sm:gap-8">
          <a
            href="/app"
            className="rounded-full bg-saffron px-11 py-4.5 font-display text-lg font-semibold text-paper shadow-[0_18px_44px_-14px_rgba(224,97,28,0.7)] transition-colors hover:bg-ink"
          >
            Download the App
          </a>
          <a
            href="/map"
            className="font-medium text-ink-2 transition-colors hover:text-ink"
          >
            Explore the public map →
          </a>
        </div>
      </motion.div>
    );
  }

  return (
    <>
      <motion.div variants={fade} className="mt-12 w-full max-w-3xl">
        <p className="eyebrow mb-4">Launching 15 August 2026</p>
        <Countdown />
      </motion.div>

      <motion.div
        variants={fade}
        className="mt-12 flex flex-col items-center gap-6 sm:flex-row sm:gap-8"
      >
        <span className="relative">
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 rounded-full bg-saffron/30 blur-2xl"
          />
          <MagneticButton
            onClick={openWaitlist}
            aria-label="Join the movement"
            className="rounded-full bg-saffron px-11 py-4.5 font-display text-lg font-semibold text-paper shadow-[0_18px_44px_-14px_rgba(224,97,28,0.7)] transition-colors hover:bg-ink"
          >
            Join the movement
          </MagneticButton>
        </span>

        <button
          onClick={() => setVideoOpen(true)}
          className="group inline-flex items-center gap-3 font-display text-base font-semibold text-ink transition-colors hover:text-saffron"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-line-strong text-ink transition-colors group-hover:border-saffron group-hover:text-saffron">
            <svg viewBox="0 0 24 24" fill="currentColor" className="ml-0.5 h-4 w-4">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
          What is BetterRoads?
        </button>
      </motion.div>

      <motion.div
        variants={fade}
        className="mt-9 flex flex-wrap items-center justify-center gap-x-8 gap-y-3"
      >
        <a href="/app" className="link-underline text-sm font-semibold text-saffron">
          Download the Android app →
        </a>
        <a
          href="/map"
          className="link-underline text-sm font-medium text-ink-2 transition-colors hover:text-ink"
        >
          Explore the public panel →
        </a>
      </motion.div>
    </>
  );
}

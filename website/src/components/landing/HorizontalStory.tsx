import { useRef } from 'react';
import { gsap, useGSAP, ScrollTrigger } from '@/lib/gsap';

const PANELS = [
  {
    kicker: '01 — The silence',
    title: 'They counted on you getting tired.',
    body: 'Bad roads survive on forgotten complaints. No public record. No receipts. Just another monsoon, another patch, another shrug.',
  },
  {
    kicker: '02 — The sensor',
    title: 'Your phone already knows the truth.',
    body: 'Mount it. Drive. Ride. BetterRoads reads motion and GPS on-device — roughness, jolts, swerves — without special hardware or a survey detour.',
  },
  {
    kicker: '03 — The proof',
    title: 'Journeys become an open map.',
    body: 'Accepted trips update India’s public road-quality panel. Repeat coverage separates damage from speed breakers. Evidence compounds.',
  },
  {
    kicker: '04 — The stance',
    title: 'We keep the civic ledger.',
    body: 'Not a closed fleet dashboard. A citizen movement. Freedom from Potholes — published, comparable, hard to bury.',
  },
  {
    kicker: '05 — The move',
    title: 'Take the streets back.',
    body: 'Download the Android app. Record your corridor. Watch the map fill. Pressure needs proof — we build the proof.',
    cta: true,
  },
] as const;

/**
 * Pinned horizontal scroll story — vertical wheel drives left→right panels.
 * Stacks vertically under reduced-motion / narrow viewports.
 */
export default function HorizontalStory() {
  const pinRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const pin = pinRef.current;
      const track = trackRef.current;
      if (!pin || !track) return;

      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: reduce), (max-width: 768px)', () => {
        gsap.set(track, { clearProps: 'transform' });
      });

      mm.add('(prefers-reduced-motion: no-preference) and (min-width: 769px)', () => {
        const getScroll = () => Math.max(0, track.scrollWidth - window.innerWidth);

        const tween = gsap.to(track, {
          x: () => -getScroll(),
          ease: 'none',
          scrollTrigger: {
            trigger: pin,
            start: 'top top',
            end: () => `+=${getScroll()}`,
            pin: true,
            scrub: 0.65,
            anticipatePin: 1,
            invalidateOnRefresh: true,
          },
        });

        return () => {
          tween.scrollTrigger?.kill();
          tween.kill();
        };
      });

      return () => {
        mm.revert();
        ScrollTrigger.getAll().forEach((st) => {
          if (st.trigger === pin) st.kill();
        });
      };
    },
    { scope: pinRef },
  );

  return (
    <section
      ref={pinRef}
      id="story"
      className="landing-story relative bg-[#07090f] text-[#f8fafc]"
      aria-label="The BetterRoads story"
    >
      <div className="landing-story__progress" aria-hidden />
      <div
        ref={trackRef}
        className="landing-story__track flex w-max flex-col md:flex-row md:h-screen"
      >
        {PANELS.map((panel, i) => (
          <article
            key={panel.kicker}
            className="landing-story__panel flex w-screen max-w-[100vw] flex-col justify-center px-8 py-20 sm:px-14 md:h-screen md:py-0 lg:px-24"
          >
            <div className="mx-auto w-full max-w-2xl">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-[#e0611c]">
                {panel.kicker}
              </p>
              <h2 className="mt-5 font-display text-[clamp(2rem,4.5vw,3.75rem)] font-extrabold leading-[1.02] tracking-[-0.035em]">
                {panel.title}
              </h2>
              <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-[#94a3b8] sm:text-base">
                {panel.body}
              </p>
              {'cta' in panel && panel.cta && (
                <div className="mt-10 flex flex-wrap items-center gap-5">
                  <a
                    href="/app"
                    className="inline-flex items-center rounded-full bg-[#e0611c] px-8 py-3.5 font-display text-base font-semibold text-[#0a0d14] transition-transform hover:scale-[1.02] active:scale-[0.98]"
                  >
                    Download the App
                  </a>
                  <a
                    href="/map"
                    className="font-display text-sm font-semibold text-[#f8fafc]/60 transition-colors hover:text-[#f8fafc]"
                  >
                    Open the public map →
                  </a>
                </div>
              )}
              <p className="mt-12 font-mono text-[11px] tracking-widest text-[#64748b]">
                {String(i + 1).padStart(2, '0')} / {String(PANELS.length).padStart(2, '0')}
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

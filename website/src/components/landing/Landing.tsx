import { Suspense, lazy, useEffect } from 'react';
import CinematicHero from '@/components/landing/CinematicHero';
import MethodStrip from '@/components/landing/MethodStrip';
import '@/components/landing/landing.css';

// GSAP-heavy horizontal story is code-split so first paint stays light.
const HorizontalStory = lazy(() => import('@/components/landing/HorizontalStory'));

/**
 * Cinematic BetterRoads landing — WebGL field, boss-energy hero,
 * method strip, pinned horizontal story. Lenis ↔ ScrollTrigger synced.
 * GSAP/Lenis load only when motion is allowed.
 */
export default function Landing({ seoSlot }: { seoSlot?: React.ReactNode }) {
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    let cancelled = false;
    let cleanup: (() => void) | undefined;

    void (async () => {
      const [{ default: LenisCtor }, { gsap, ScrollTrigger }] = await Promise.all([
        import('lenis'),
        import('@/lib/gsap'),
      ]);
      if (cancelled) return;

      const lenis = new LenisCtor({
        duration: 1.15,
        smoothWheel: true,
        touchMultiplier: 1.4,
      });

      lenis.on('scroll', ScrollTrigger.update);

      const ticker = (time: number) => {
        lenis.raf(time * 1000);
      };
      gsap.ticker.add(ticker);
      gsap.ticker.lagSmoothing(0);

      cleanup = () => {
        gsap.ticker.remove(ticker);
        lenis.destroy();
      };
    })();

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, []);

  return (
    <div className="landing-root bg-[#07090f]">
      <CinematicHero />
      <MethodStrip />
      <Suspense fallback={null}>
        <HorizontalStory />
      </Suspense>
      {seoSlot}
    </div>
  );
}

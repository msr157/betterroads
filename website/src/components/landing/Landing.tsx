import { useEffect } from 'react';
import Lenis from 'lenis';
import CinematicHero from '@/components/landing/CinematicHero';
import HorizontalStory from '@/components/landing/HorizontalStory';
import MethodStrip from '@/components/landing/MethodStrip';
import { gsap, ScrollTrigger } from '@/lib/gsap';
import '@/components/landing/landing.css';

/**
 * Cinematic BetterRoads landing — WebGL field, boss-energy hero,
 * method strip, pinned horizontal story. Lenis ↔ ScrollTrigger synced.
 */
export default function Landing({ seoSlot }: { seoSlot?: React.ReactNode }) {
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const lenis = new Lenis({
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

    return () => {
      gsap.ticker.remove(ticker);
      lenis.destroy();
    };
  }, []);

  return (
    <div className="landing-root bg-[#07090f]">
      <CinematicHero />
      <MethodStrip />
      <HorizontalStory />
      {seoSlot}
    </div>
  );
}

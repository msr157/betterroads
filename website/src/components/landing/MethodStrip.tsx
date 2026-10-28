import { useRef } from 'react';
import { STEPS } from '@/lib/constants';
import { gsap, useGSAP } from '@/lib/gsap';

export default function MethodStrip() {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const cards = gsap.utils.toArray<HTMLElement>('.landing-method__card');
      if (!cards.length) return;

      if (reduced) {
        gsap.set(cards, { opacity: 1, y: 0 });
        return;
      }

      gsap.from(cards, {
        opacity: 0,
        y: 48,
        stagger: 0.12,
        duration: 0.9,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: ref.current,
          start: 'top 72%',
          toggleActions: 'play none none reverse',
        },
      });
    },
    { scope: ref },
  );

  return (
    <section
      ref={ref}
      className="landing-method relative border-y border-white/[0.06] bg-[#0a0d14] px-6 py-24 text-[#f8fafc] sm:px-10 sm:py-32"
      aria-label="How BetterRoads works"
    >
      <div className="mx-auto max-w-6xl">
        <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#e0611c]">
          Method
        </p>
        <h2 className="mt-4 max-w-2xl font-display text-[clamp(1.75rem,3.5vw,2.75rem)] font-extrabold tracking-[-0.03em]">
          Sense. Detect. Report.
          <span className="mt-2 block font-normal text-[#94a3b8]">
            Redesigning the civic environment with tech &amp; behavioural science.
          </span>
        </h2>

        <ol className="mt-14 grid gap-6 md:grid-cols-3 md:gap-8">
          {STEPS.map((step) => (
            <li
              key={step.id}
              className="landing-method__card relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#10141e] p-6 sm:p-7"
            >
              <span className="font-mono text-[11px] tracking-[0.2em] text-[#e0611c]">
                {step.index}
              </span>
              <h3 className="mt-3 font-display text-xl font-bold tracking-tight sm:text-2xl">
                {step.title}
              </h3>
              <p className="mt-1 text-[13px] font-medium text-[#64748b]">{step.kicker}</p>
              <p className="mt-4 text-[14px] leading-relaxed text-[#94a3b8]">{step.body}</p>
              <div
                aria-hidden
                className="pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full bg-[#e0611c]/10 blur-2xl"
              />
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

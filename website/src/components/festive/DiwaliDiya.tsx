import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';

interface DiwaliDiyaProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  interactive?: boolean;
  onLight?: () => void;
}

export default function DiwaliDiya({
  className = '',
  size = 'md',
  interactive = true,
  onLight,
}: DiwaliDiyaProps) {
  const sizeMap = {
    sm: 'w-8 h-9',
    md: 'w-11 h-12',
    lg: 'w-16 h-18',
  };

  const handleClick = (e: React.MouseEvent) => {
    if (!interactive) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = (rect.left + rect.width / 2) / window.innerWidth;
    const y = (rect.top + rect.height / 2) / window.innerHeight;

    confetti({
      particleCount: 35,
      spread: 60,
      startVelocity: 25,
      origin: { x, y },
      colors: ['#ff9933', '#ffd166', '#e0611c', '#ffbe0b', '#ffffff'],
      ticks: 120,
      shapes: ['circle'],
      disableForReducedMotion: true,
    });

    onLight?.();
  };

  return (
    <motion.div
      whileHover={interactive ? { scale: 1.12, y: -2 } : undefined}
      whileTap={interactive ? { scale: 0.94 } : undefined}
      onClick={handleClick}
      className={`relative inline-flex items-center justify-center ${interactive ? 'cursor-pointer' : ''} ${className}`}
      title={interactive ? 'Tap to celebrate Diwali! ✨' : undefined}
    >
      {/* Radiant Golden Diya Halo */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-2 rounded-full bg-radial from-amber-400/35 via-saffron/15 to-transparent blur-md animate-pulse"
      />

      <svg
        viewBox="0 0 44 48"
        className={`${sizeMap[size]} shrink-0 drop-shadow-[0_4px_16px_rgba(255,165,0,0.5)]`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Animated Flickering Wick Flame */}
        <g className="diwali-flame-flicker origin-bottom">
          {/* Outer orange/saffron heat flame */}
          <path
            d="M22 2C24.5 7.5 28 11.5 28 16C28 20 25.3 23 22 23C18.7 23 16 20 16 16C16 11.5 19.5 7.5 22 2Z"
            fill="url(#outerFlameGrad)"
          />
          {/* Inner golden radiant core */}
          <path
            d="M22 7C23.5 10.5 25.5 13 25.5 16C25.5 18.5 23.9 20.5 22 20.5C20.1 20.5 18.5 18.5 18.5 16C18.5 13 20.5 10.5 22 7Z"
            fill="url(#innerFlameGrad)"
          />
          {/* Pure incandescent white tip */}
          <circle cx="22" cy="16" r="2.2" fill="#FFFFFF" />
        </g>

        {/* Terracotta Diya Clay Lamp Body */}
        <path
          d="M7 25C7 21 11.5 19 22 19C32.5 19 37 21 37 25C37 31 31 37 22 37C13 37 7 31 7 25Z"
          fill="url(#terracottaGrad)"
        />

        {/* Diya Oil Well Rim Highlight */}
        <path
          d="M10 24.5C13 22 17.5 21 22 21C26.5 21 31 22 34 24.5C31.5 26 27 27 22 27C17 27 12.5 26 10 24.5Z"
          fill="#FF9E00"
          opacity="0.8"
        />

        {/* Traditional Engraved Base / Floral Stand */}
        <path
          d="M14 36C16.5 38 19 39 22 39C25 39 27.5 38 30 36C28 41 24.5 42 22 42C19.5 42 16 41 14 36Z"
          fill="url(#goldBaseGrad)"
        />

        {/* Gradients */}
        <defs>
          <linearGradient id="outerFlameGrad" x1="22" y1="2" x2="22" y2="23" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF176" />
            <stop offset="35%" stopColor="#FFA000" />
            <stop offset="80%" stopColor="#E64A19" />
            <stop offset="100%" stopColor="#BF360C" />
          </linearGradient>

          <linearGradient id="innerFlameGrad" x1="22" y1="7" x2="22" y2="20.5" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="40%" stopColor="#FFF59D" />
            <stop offset="100%" stopColor="#FFB300" />
          </linearGradient>

          <linearGradient id="terracottaGrad" x1="22" y1="19" x2="22" y2="37" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#C84B31" />
            <stop offset="50%" stopColor="#9C341E" />
            <stop offset="100%" stopColor="#5E1B0E" />
          </linearGradient>

          <linearGradient id="goldBaseGrad" x1="14" y1="36" x2="30" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFD54F" />
            <stop offset="50%" stopColor="#FFA000" />
            <stop offset="100%" stopColor="#FF6F00" />
          </linearGradient>
        </defs>
      </svg>
    </motion.div>
  );
}

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import DiwaliDiya from './DiwaliDiya';

const STORAGE_KEY = 'betterroads_diwali_diyas_lit';
const BASE_COUNT = 15840;

export default function DiwaliLightingWidget() {
  const [diyasLit, setDiyasLit] = useState(0);
  const [userContribution, setUserContribution] = useState(0);
  const [blessingVisible, setBlessingVisible] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      const userCount = stored ? parseInt(stored, 10) : 0;
      setUserContribution(userCount);
      setDiyasLit(BASE_COUNT + userCount);
    } catch {
      setDiyasLit(BASE_COUNT);
    }
  }, []);

  const handleLightDiya = (e: React.MouseEvent) => {
    const nextUserCount = userContribution + 1;
    setUserContribution(nextUserCount);
    setDiyasLit(BASE_COUNT + nextUserCount);
    setBlessingVisible(true);

    try {
      localStorage.setItem(STORAGE_KEY, nextUserCount.toString());
    } catch {
      // storage unavailable
    }

    // Festive confetti spark burst
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = (rect.left + rect.width / 2) / window.innerWidth;
    const y = (rect.top + rect.height / 2) / window.innerHeight;

    confetti({
      particleCount: 50,
      spread: 75,
      startVelocity: 30,
      origin: { x, y },
      colors: ['#ff9933', '#ffd166', '#e0611c', '#ffbe0b', '#ffffff'],
      ticks: 160,
      disableForReducedMotion: true,
    });

    setTimeout(() => {
      setBlessingVisible(false);
    }, 4500);
  };

  return (
    <div className="relative mx-auto mt-10 flex w-full max-w-2xl flex-col items-center">
      {/* Symmetrical Festive Dock */}
      <div className="group relative flex w-full items-center justify-between gap-4 sm:gap-6 rounded-2xl sm:rounded-full border border-amber-300/40 bg-white/85 px-6 py-4 shadow-[0_10px_35px_-10px_rgba(245,158,11,0.22)] backdrop-blur-md transition-all hover:border-amber-400/60 hover:shadow-[0_14px_45px_-10px_rgba(245,158,11,0.3)]">
        {/* Left Diya */}
        <div className="flex shrink-0 items-center">
          <DiwaliDiya size="md" interactive onLight={() => setDiyasLit((c) => c + 1)} />
        </div>

        {/* Center Content & Community Counter */}
        <div className="flex-1 text-center">
          <div className="mb-1 flex items-center justify-center gap-2">
            <span className="font-hindi text-xs sm:text-sm font-bold tracking-widest text-amber-800 uppercase">
              शुभ दीपावली
            </span>
            <span className="text-[10px] text-amber-500 font-semibold">•</span>
            <span className="font-display text-xs sm:text-sm font-semibold tracking-wide text-ink-2">
              Festival of Lights
            </span>
          </div>

          <p className="font-display text-sm sm:text-base font-bold tracking-tight text-ink">
            <span className="text-diwali-gold font-extrabold text-base sm:text-lg">
              {diyasLit.toLocaleString()}
            </span>{' '}
            Diyas Lit for India&apos;s Roads
          </p>

          <p className="mt-0.5 text-[0.75rem] text-ink-3">
            {userContribution > 0 ? (
              <span className="text-saffron font-semibold">
                You lit {userContribution} {userContribution === 1 ? 'diya' : 'diyas'}! Tap again to add more ✨
              </span>
            ) : (
              'Tap to light a digital lamp for safer, pothole-free streets'
            )}
          </p>
        </div>

        {/* Action Button */}
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={handleLightDiya}
          type="button"
          className="shrink-0 rounded-full bg-linear-to-r from-amber-500 via-saffron to-amber-600 px-5 py-2.5 font-display text-xs sm:text-sm font-bold text-paper shadow-md transition-shadow hover:shadow-[0_4px_22px_rgba(245,158,11,0.55)] cursor-pointer"
        >
          Light a Diya 🪔
        </motion.button>

        {/* Right Diya */}
        <div className="flex shrink-0 items-center">
          <DiwaliDiya size="md" interactive onLight={() => setDiyasLit((c) => c + 1)} />
        </div>
      </div>

      {/* Floating blessing notification */}
      <AnimatePresence>
        {blessingVisible && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.95 }}
            transition={{ duration: 0.25 }}
            className="mt-3 rounded-full border border-amber-400/50 bg-[#fffef9] px-6 py-2 text-xs font-semibold text-amber-900 shadow-xl"
          >
            ✨ May the light of Diwali guide every journey on safe, smooth roads! Shubh Deepawali!
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

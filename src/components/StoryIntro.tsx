import { useEffect, useState } from 'react';

interface StoryIntroProps {
  onFinish: () => void;
}

const SLIDES = [
  {
    chapter: 'Chapter 1 · The Shattered Sunstone',
    title: 'Night Fell Over Pixeldale',
    text: 'Seven nights ago, the Night Warden shattered the Sunstone Shrine that kept the valley safe. Now, every sunset wakes hungry monsters from the deep dark.',
    accent: '#ff8a5c',
    glow: 'rgba(255, 138, 92, 0.35)',
    emblem: 'shattered',
  },
  {
    chapter: 'Chapter 2 · Three Lost Shards',
    title: 'Scattered Across the Realm',
    text: 'Three Relic Shards still burn in the wilds: one in the Amber Dunes oasis (SW), one atop the Frostpeak Beacon (NE), and one held by the Night Warden in Obsidian Marsh (SE).',
    accent: '#61e6e6',
    glow: 'rgba(97, 230, 230, 0.35)',
    emblem: 'shards',
  },
  {
    chapter: 'Chapter 3 · Your Quest',
    title: 'Forge the Dawn Blade',
    text: 'Survive each night with campfires and torches. Recover all 3 Relic Shards, mine Frostpeak iron and crystals, and forge the Dawn Blade at a Workbench to banish the endless night.',
    accent: '#ffe066',
    glow: 'rgba(255, 224, 102, 0.4)',
    emblem: 'blade',
  },
] as const;

export function StoryIntro({ onFinish }: StoryIntroProps) {
  const [idx, setIdx] = useState(0);
  const slide = SLIDES[idx];
  const [shown, setShown] = useState(0);

  useEffect(() => {
    setShown(0);
    const id = window.setInterval(() => {
      setShown((prev) => {
        if (prev >= slide.text.length) {
          window.clearInterval(id);
          return prev;
        }
        return prev + 3;
      });
    }, 18);
    return () => window.clearInterval(id);
  }, [idx, slide.text]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        onFinish();
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        if (shown < slide.text.length) {
          setShown(slide.text.length);
        } else if (idx < SLIDES.length - 1) {
          setIdx(idx + 1);
        } else {
          onFinish();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [idx, onFinish, shown, slide.text.length]);

  const isLast = idx === SLIDES.length - 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0a0814]/92">
      <div
        className="pixel-panel w-full max-w-xl p-6 sm:p-7 flex flex-col items-center text-center gap-5"
        style={{
          borderColor: slide.accent,
          boxShadow: `inset 0 0 0 2px #3b3352, 0 0 38px ${slide.glow}, 0 8px 0 rgba(6,5,12,0.9)`,
        }}
      >
        {/* Pixel emblem */}
        <div
          className="w-20 h-20 flex items-center justify-center bg-[#151224] border-2 border-[#f4f1e6]/70"
          style={{ boxShadow: `0 0 24px ${slide.glow}` }}
        >
          {slide.emblem === 'shattered' && (
            <svg viewBox="0 0 16 16" className="w-12 h-12 pixelated">
              <rect x="6" y="1" width="4" height="5" fill="#ffb84d" />
              <rect x="5" y="2" width="2" height="3" fill="#fff5b8" />
              <rect x="2" y="7" width="4" height="4" fill="#ff7357" />
              <rect x="10" y="7" width="4" height="5" fill="#9c4dff" />
              <rect x="6" y="10" width="4" height="4" fill="#5ce1d6" />
              <rect x="7" y="6" width="2" height="3" fill="#151224" />
            </svg>
          )}
          {slide.emblem === 'shards' && (
            <svg viewBox="0 0 16 16" className="w-12 h-12 pixelated">
              <rect x="2" y="6" width="3" height="6" fill="#ffcf4d" />
              <rect x="3" y="4" width="1" height="4" fill="#fff8bd" />
              <rect x="6" y="3" width="4" height="8" fill="#4de8e8" />
              <rect x="7" y="2" width="2" height="5" fill="#d9ffff" />
              <rect x="11" y="6" width="3" height="6" fill="#b866ff" />
              <rect x="12" y="4" width="1" height="4" fill="#f3dbff" />
            </svg>
          )}
          {slide.emblem === 'blade' && (
            <svg viewBox="0 0 16 16" className="w-12 h-12 pixelated">
              <rect x="11" y="1" width="3" height="3" fill="#fff9c4" />
              <rect x="9" y="3" width="3" height="3" fill="#ffcf4d" />
              <rect x="7" y="5" width="3" height="3" fill="#ffcf4d" />
              <rect x="5" y="7" width="3" height="3" fill="#f2a629" />
              <rect x="3" y="8" width="5" height="2" fill="#ffe680" />
              <rect x="2" y="11" width="3" height="3" fill="#8a5226" />
            </svg>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-[11px] text-[#c7bfd6]">{slide.chapter}</p>
          <h2
            className="font-pixel-display text-base sm:text-lg leading-snug"
            style={{ color: slide.accent, textShadow: `0 0 14px ${slide.glow}` }}
          >
            {slide.title}
          </h2>
        </div>

        <p className="text-xs sm:text-sm text-[#faf6e8] leading-relaxed min-h-[76px] max-w-md">
          {slide.text.slice(0, shown)}
        </p>

        {/* Progress dots */}
        <div className="flex items-center gap-2">
          {SLIDES.map((s, i) => (
            <span
              key={s.chapter}
              className="w-3 h-1.5"
              style={{
                backgroundColor: i === idx ? slide.accent : '#3e3754',
                boxShadow: i === idx ? `0 0 8px ${slide.glow}` : 'none',
              }}
            />
          ))}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between w-full pt-2 gap-3">
          <button
            onClick={onFinish}
            className="pixel-btn px-3.5 py-2 text-[11px] bg-[#2a2538] text-[#c7bfd6] cursor-pointer"
          >
            Skip
          </button>
          <button
            onClick={() => {
              if (shown < slide.text.length) {
                setShown(slide.text.length);
              } else if (!isLast) {
                setIdx(idx + 1);
              } else {
                onFinish();
              }
            }}
            className="pixel-btn px-5 py-2 text-xs font-bold cursor-pointer text-[#141012]"
            style={{ backgroundColor: slide.accent }}
          >
            {isLast ? 'Begin Quest' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}

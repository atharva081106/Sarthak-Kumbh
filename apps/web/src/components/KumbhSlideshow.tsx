'use client';

import { useEffect, useState } from 'react';

interface Slide {
  src: string;
  title: string;
  location: string;
}

const SLIDES: Slide[] = [
  {
    src: '/images/goda-ghat-nashik.jpg',
    title: 'Godavari Ghat & Ramkund',
    location: 'Panchavati, Nashik',
  },
  {
    src: '/images/godavari-aarti-dusk.jpg',
    title: 'Godavari Maha Aarti at Dusk',
    location: 'Ramkund Ghat, Panchavati',
  },
  {
    src: '/images/trimbakeshwar-hd.jpg',
    title: 'Shree Trimbakeshwar Jyotirlinga',
    location: 'Trimbakeshwar, Brahmagiri',
  },
  {
    src: '/images/kalaram-temple-hd.jpg',
    title: 'Shree Kalaram Mandir',
    location: 'Panchavati, Nashik',
  },
];

export function KumbhSlideshow({ children }: { children?: React.ReactNode }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % SLIDES.length);
    }, 5500);
    return () => clearInterval(timer);
  }, []);

  const current = SLIDES[index];

  return (
    <section
      aria-label="Nashik Kumbh Hero Background Slideshow"
      className="relative w-full min-h-screen bg-[#141210] overflow-hidden flex flex-col justify-between"
    >
      {/* Full-bleed automatic archival photography */}
      {SLIDES.map((slide, i) => (
        <img
          key={slide.src}
          src={slide.src}
          alt={`${slide.title}, ${slide.location}`}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${
            i === index ? 'opacity-100 ken-burns' : 'opacity-0 pointer-events-none'
          }`}
        />
      ))}

      {/* Architectural scrim: keeps right side luminous, left & bottom crisp for text */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#141210]/92 via-[#141210]/45 to-[#141210]/40" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#141210]/85 via-[#141210]/45 to-transparent" />

      {/* Top header clearance */}
      <div className="h-16 shrink-0" aria-hidden="true" />

      {/* Optically centered foreground hero content */}
      <div className="relative z-10 w-full max-w-[1320px] mx-auto px-6 lg:px-10 my-auto py-12">
        {children}
      </div>

      {/* Pinned bottom caption bar */}
      <div className="relative z-10 w-full max-w-[1320px] mx-auto px-6 lg:px-10 pb-8">
        <div className="pt-5 border-t border-white/15 flex flex-wrap items-center justify-between gap-4 text-xs text-[#E5DFD3]">
          <div>
            <span className="text-[#FAF8F3] font-medium">{current.title}</span>
            <span className="mx-2 text-white/35">·</span>
            <span>{current.location}</span>
          </div>
          <div className="flex items-center gap-2" role="tablist" aria-label="Slideshow controls">
            {SLIDES.map((s, i) => (
              <button
                key={s.src}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`Show ${s.title}`}
                onClick={() => setIndex(i)}
                className={`h-1.5 rounded-full transition-all duration-500 cursor-pointer ${
                  i === index ? 'w-7 bg-[#D94F21]' : 'w-2 bg-white/35 hover:bg-white/60'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

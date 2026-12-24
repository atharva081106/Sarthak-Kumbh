export function BrandLogo({
  tone = 'dark',
  size = 'md',
}: {
  tone?: 'light' | 'dark';
  size?: 'sm' | 'md';
}) {
  const isLight = tone === 'light';
  const dim = size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';

  return (
    <span className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <svg
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className={`${dim} shrink-0`}
      >
        <rect
          width="64"
          height="64"
          rx="14"
          fill={isLight ? 'rgba(250,248,243,0.12)' : '#141210'}
          stroke={isLight ? 'rgba(250,248,243,0.22)' : 'rgba(20,18,16,0.12)'}
          strokeWidth="1.5"
        />
        <circle cx="32" cy="14.5" r="3.5" fill="#FF9F43" />
        <path
          d="M24 22.5H40M26 22.5C26 25.5 20.5 28.5 20.5 36.5C20.5 43.2 25.6 47.5 32 47.5C38.4 47.5 43.5 43.2 43.5 36.5C43.5 28.5 38 25.5 38 22.5"
          stroke="#FAF8F3"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M15 52C20.5 48.8 26.2 48.8 32 52C37.8 55.2 43.5 55.2 49 52"
          stroke="#D94F21"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      <span
        className={`font-editorial tracking-tight whitespace-nowrap ${
          size === 'sm' ? 'text-base' : 'text-xl'
        } ${isLight ? 'text-[#FAF8F3]' : 'text-[#141210]'}`}
      >
        Sarthak <span className="font-devanagari text-[#D94F21]">कुंभ</span>
      </span>
    </span>
  );
}

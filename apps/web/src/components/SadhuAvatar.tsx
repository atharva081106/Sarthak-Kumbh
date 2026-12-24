export function SadhuAvatar({
  size = 44,
  speaking = false,
}: {
  size?: number;
  speaking?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="sadhu-float select-none"
    >
      {/* Background aura */}
      <circle cx="32" cy="32" r="30" fill="#141210" />
      <circle cx="32" cy="32" r="28" fill="#1F1B18" stroke="#FF9F43" strokeWidth="1.2" strokeOpacity="0.45" />

      {/* Saffron shawl / shoulders */}
      <path
        d="M12 58C14 48 22 44 32 44C42 44 50 48 52 58"
        fill="#D94F21"
      />

      {/* Jata / Hair bun */}
      <circle cx="32" cy="13" r="6" fill="#2A2420" />
      <path d="M26 14C28 11 36 11 38 14" stroke="#FF9F43" strokeWidth="1.5" strokeLinecap="round" />

      {/* Saffron Pagdi / Hair wrap */}
      <path
        d="M18 27C18 18 24 14 32 14C40 14 46 18 46 27C42 23 22 23 18 27Z"
        fill="#D94F21"
      />

      {/* Face */}
      <ellipse cx="32" cy="31" rx="12" ry="13" fill="#E8B896" />

      {/* Forehead Tripundra + Bindu */}
      <path d="M26 22.5H38" stroke="#FAF8F3" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M27 24.8H37" stroke="#FAF8F3" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="32" cy="24" r="1.4" fill="#D94F21" />

      {/* Animated Blinking Eyes */}
      <g className="sadhu-eyes" style={{ transformOrigin: '32px 29.5px' }}>
        <circle cx="27.2" cy="29.5" r="1.6" fill="#141210" />
        <circle cx="36.8" cy="29.5" r="1.6" fill="#141210" />
        <circle cx="27.7" cy="29" r="0.5" fill="#FFFFFF" />
        <circle cx="37.3" cy="29" r="0.5" fill="#FFFFFF" />
      </g>

      {/* Flowing White Beard & Mustache */}
      <path
        d="M20 33C20 43 25 52 32 53C39 52 44 43 44 33C42 36 38 37 32 37C26 37 22 36 20 33Z"
        fill="#FAF8F3"
      />
      <path
        d="M24 35C27 33.5 30 34.5 32 36C34 34.5 37 33.5 40 35"
        stroke="#E5DFD3"
        strokeWidth="1.8"
        strokeLinecap="round"
      />

      {/* Warm Smile / Speaking Mouth */}
      {speaking ? (
        <ellipse cx="32" cy="39" rx="2.6" ry="1.8" fill="#D94F21" className="sadhu-talk" />
      ) : (
        <path
          d="M29 38.5C30.5 40 33.5 40 35 38.5"
          stroke="#8C3B20"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

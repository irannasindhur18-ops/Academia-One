import React from 'react';

export function SapthagiriCrest({
  className = 'h-10 w-auto',
  idPrefix = 'snu',
}: {
  className?: string;
  idPrefix?: string;
}) {
  const innerId = `${idPrefix}-inner-shield`;
  const tlId = `${idPrefix}-q-tl`;
  const trId = `${idPrefix}-q-tr`;
  const blId = `${idPrefix}-q-bl`;
  const brId = `${idPrefix}-q-br`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 116"
      fill="none"
      className={className}
      role="img"
      aria-label="Sapthagiri NPS University Crest"
    >
      <defs>
        <clipPath id={innerId}>
          <path d="M 13 17 Q 50 7 87 17 L 87 60 C 87 83 70 98 50 106 C 30 98 13 83 13 60 Z" />
        </clipPath>
        <clipPath id={tlId}>
          <rect x="12" y="8" width="36.5" height="39" />
        </clipPath>
        <clipPath id={trId}>
          <rect x="51.5" y="8" width="36.5" height="39" />
        </clipPath>
        <clipPath id={blId}>
          <rect x="12" y="50" width="36.5" height="57" />
        </clipPath>
        <clipPath id={brId}>
          <rect x="51.5" y="50" width="36.5" height="57" />
        </clipPath>
      </defs>

      {/* Outer Shield Navy Rim + Gold Outer Frame */}
      <path
        d="M 6 13 Q 50 1 94 13 L 94 61 C 94 88 73 105 50 114 C 27 105 6 88 6 61 Z"
        fill="#243A57"
        stroke="#D4BE78"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      {/* Inner Shield Gold Field */}
      <path
        d="M 13 17 Q 50 7 87 17 L 87 60 C 87 83 70 98 50 106 C 30 98 13 83 13 60 Z"
        fill="#D4BE78"
        stroke="#243A57"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {/* Engraved Deep Navy Artwork Inside Gold Shield */}
      <g clipPath={`url(#${innerId})`}>
        {/* TOP-LEFT: Sun with Radiating Rays */}
        <g clipPath={`url(#${tlId})`}>
          <g stroke="#243A57" strokeWidth="2.2" strokeLinecap="round">
            <line x1="31" y1="28.5" x2="31" y2="9" />
            <line x1="31" y1="28.5" x2="31" y2="47.5" />
            <line x1="31" y1="28.5" x2="12" y2="28.5" />
            <line x1="31" y1="28.5" x2="49" y2="28.5" />
            <line x1="31" y1="28.5" x2="17" y2="14.5" />
            <line x1="31" y1="28.5" x2="45" y2="42.5" />
            <line x1="31" y1="28.5" x2="45" y2="14.5" />
            <line x1="31" y1="28.5" x2="17" y2="42.5" />
            <line x1="31" y1="28.5" x2="21.5" y2="11" />
            <line x1="31" y1="28.5" x2="40.5" y2="46" />
            <line x1="31" y1="28.5" x2="40.5" y2="11" />
            <line x1="31" y1="28.5" x2="21.5" y2="46" />
          </g>
          <circle cx="31" cy="28.5" r="7.4" fill="#243A57" />
          <circle cx="31" cy="28.5" r="4.2" fill="#D4BE78" />
        </g>

        {/* TOP-RIGHT: Open Book */}
        <g clipPath={`url(#${trId})`}>
          <rect
            x="57.5"
            y="18.5"
            width="23.5"
            height="20.5"
            rx="1.5"
            fill="#D4BE78"
            stroke="#243A57"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <line x1="69.25" y1="18.5" x2="69.25" y2="39" stroke="#243A57" strokeWidth="2.6" />
          <line x1="61.5" y1="24.5" x2="65.8" y2="24.5" stroke="#243A57" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="61.5" y1="29" x2="65.8" y2="29" stroke="#243A57" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="72.8" y1="24.5" x2="77.1" y2="24.5" stroke="#243A57" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="72.8" y1="29" x2="77.1" y2="29" stroke="#243A57" strokeWidth="1.6" strokeLinecap="round" />
        </g>

        {/* BOTTOM-LEFT: Sapthagiri Seven Hills & Interlocking Ridges */}
        <g clipPath={`url(#${blId})`}>
          <path d="M 10 64 L 22 51 L 31 60 L 41 50 L 50 59" stroke="#243A57" strokeWidth="3" fill="none" strokeLinejoin="miter" />
          <path d="M 10 77 L 23 64 L 32 73 L 43 62 L 50 69" stroke="#243A57" strokeWidth="3" fill="none" strokeLinejoin="miter" />
          <path d="M 13 89 L 25 77 L 35 87 L 48 74" stroke="#243A57" strokeWidth="3" fill="none" strokeLinejoin="miter" />
          <path d="M 22 98 L 35 85 L 48 98" stroke="#243A57" strokeWidth="3" fill="none" strokeLinejoin="miter" />
          <line x1="22" y1="64" x2="31" y2="73" stroke="#243A57" strokeWidth="2.4" />
          <line x1="35" y1="73" x2="43" y2="81" stroke="#243A57" strokeWidth="2.4" />
        </g>

        {/* BOTTOM-RIGHT: Classical Ionic Column with Volute Scroll */}
        <g clipPath={`url(#${brId})`}>
          <line x1="51" y1="54.5" x2="88" y2="54.5" stroke="#243A57" strokeWidth="2.8" />
          <line x1="65" y1="61" x2="88" y2="61" stroke="#243A57" strokeWidth="2.4" />
          <circle cx="59.5" cy="61.5" r="7.2" fill="#D4BE78" stroke="#243A57" strokeWidth="2.6" />
          <path
            d="M 59.5 57.3 A 4.2 4.2 0 1 1 56 63.4 A 2.2 2.2 0 1 1 60.2 62.2"
            stroke="#243A57"
            strokeWidth="2"
            strokeLinecap="round"
            fill="none"
          />
          <line x1="58.5" y1="69" x2="58.5" y2="108" stroke="#243A57" strokeWidth="2.8" />
          <line x1="66.5" y1="61" x2="66.5" y2="108" stroke="#243A57" strokeWidth="2.8" />
          <line x1="74.5" y1="61" x2="74.5" y2="108" stroke="#243A57" strokeWidth="2.8" />
          <line x1="82.5" y1="61" x2="82.5" y2="108" stroke="#243A57" strokeWidth="2.8" />
        </g>

        {/* Center Quartering Cross */}
        <rect x="48.5" y="10" width="3" height="98" fill="#243A57" />
        <rect x="11" y="47" width="78" height="3" fill="#243A57" />
      </g>
    </svg>
  );
}

export function SapthagiriLogo({
  size = 'md',
  variant = 'navy-badge',
  idPrefix = 'snu',
}: {
  size?: 'sm' | 'md' | 'lg';
  variant?: 'navy-badge' | 'light';
  idPrefix?: string;
}) {
  const crestClass =
    size === 'sm' ? 'h-8 w-auto' : size === 'lg' ? 'h-12 w-auto' : 'h-9 w-auto';
  const topTextClass =
    size === 'sm'
      ? 'text-[12px] tracking-[0.06em]'
      : size === 'lg'
        ? 'text-[17px] tracking-[0.07em]'
        : 'text-[14px] tracking-[0.06em]';
  const bottomTextClass =
    size === 'sm'
      ? 'text-[9.5px] tracking-[0.22em]'
      : size === 'lg'
        ? 'text-[13px] tracking-[0.24em]'
        : 'text-[11px] tracking-[0.22em]';

  if (variant === 'navy-badge') {
    const padClass =
      size === 'sm'
        ? 'px-2.5 py-1.5 gap-2'
        : size === 'lg'
          ? 'px-4 py-2.5 gap-3'
          : 'px-3 py-1.5 gap-2.5';
    return (
      <div
        className={`inline-flex items-center rounded-lg bg-[#243A57] border border-[#344E70] select-none shrink-0 ${padClass}`}
      >
        <SapthagiriCrest className={`${crestClass} shrink-0`} idPrefix={idPrefix} />
        <div className="flex flex-col leading-none">
          <div className={`font-display font-bold whitespace-nowrap ${topTextClass}`}>
            <span className="text-white">SAPTHAGIRI </span>
            <span className="text-[#D4BE78]">NPS</span>
          </div>
          <div className={`mt-0.5 font-sans font-normal text-white/90 whitespace-nowrap ${bottomTextClass}`}>
            UNIVERSITY
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-2.5 select-none shrink-0">
      <SapthagiriCrest className={`${crestClass} shrink-0`} idPrefix={idPrefix} />
      <div className="flex flex-col leading-none">
        <div className={`font-display font-bold whitespace-nowrap ${topTextClass}`}>
          <span className="text-[#1F3554]">SAPTHAGIRI </span>
          <span className="text-[#AE8D38]">NPS</span>
        </div>
        <div className={`mt-0.5 font-sans font-medium text-[#3B506B] whitespace-nowrap ${bottomTextClass}`}>
          UNIVERSITY
        </div>
      </div>
    </div>
  );
}

export function PlatformBrandLockup({
  idPrefix = 'brand',
  subtitle,
}: {
  idPrefix?: string;
  subtitle?: string;
}) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none min-w-0">
      <SapthagiriCrest className="h-9 w-auto shrink-0" idPrefix={idPrefix} />
      <div className="flex flex-col leading-tight min-w-0">
        <span className="text-base sm:text-lg font-bold tracking-tight text-zinc-950 font-display whitespace-nowrap">
          Academia One
        </span>
        <span className="text-[10px] font-semibold tracking-[0.11em] uppercase whitespace-nowrap truncate">
          <span className="text-[#243A57]">Sapthagiri </span>
          <span className="text-[#A88630]">NPS</span>
          <span className="text-[#243A57]"> University</span>
          {subtitle ? <span className="text-zinc-400 font-normal normal-case tracking-normal"> · {subtitle}</span> : null}
        </span>
      </div>
    </div>
  );
}

import React from 'react';

export const ACADEMIA_LOGO_SRC =
  `${import.meta.env.BASE_URL}assets/aistudio/file_0000000043208211ba26ac2545693e86_2_108aa8b7.jpg`;

export function AcademiaLogoBadge({
  size = 'md',
  className = '',
}: {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const sizeClasses =
    size === 'xs'
      ? 'h-7 w-8 rounded-md p-0.5'
      : size === 'sm'
        ? 'h-10 w-11 rounded-lg p-1'
        : size === 'md'
          ? 'h-16 w-[72px] rounded-xl p-1.5'
          : 'h-24 w-28 sm:h-28 sm:w-32 rounded-2xl p-2';

  return (
    <div
      className={`inline-flex items-center justify-center bg-[#040B1D] border border-[#162442] shadow-xs overflow-hidden shrink-0 select-none ${sizeClasses} ${className}`}
    >
      <img
        src={ACADEMIA_LOGO_SRC}
        alt="Academia One"
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain"
      />
    </div>
  );
}

export function PlatformBrandLockup({
  subtitle,
}: {
  idPrefix?: string;
  subtitle?: string;
}) {
  return (
    <div className="inline-flex items-center gap-3 select-none min-w-0">
      <AcademiaLogoBadge size="sm" />
      <div className="flex flex-col leading-tight min-w-0">
        <span className="text-base sm:text-lg font-bold tracking-tight text-zinc-950 font-display whitespace-nowrap">
          Academia One
        </span>
        <span className="text-[10px] font-semibold tracking-[0.11em] uppercase whitespace-nowrap truncate">
          <span className="text-[#1E2E4A]">Sapthagiri </span>
          <span className="text-[#B48A22]">NPS</span>
          <span className="text-[#1E2E4A]"> University</span>
          {subtitle ? (
            <span className="text-zinc-400 font-normal normal-case tracking-normal">
              {' '}
              · {subtitle}
            </span>
          ) : null}
        </span>
      </div>
    </div>
  );
}

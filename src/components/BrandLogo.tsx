import { useId } from 'react';

interface BrandMonogramProps {
  className?: string;
}

export function BrandMonogram({ className = 'w-10 h-8' }: BrandMonogramProps) {
  const gradId = useId();

  return (
    <svg
      viewBox="0 0 80 60"
      fill="none"
      aria-hidden="true"
      className={`${className} shrink-0`}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E6C88A" />
          <stop offset="50%" stopColor="#C49A59" />
          <stop offset="100%" stopColor="#9C7538" />
        </linearGradient>
      </defs>
      {/* Left stem of intertwined H */}
      <path
        d="M17 12V46M12 12H22M12 46H22"
        stroke={`url(#${gradId})`}
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      {/* Flowing signature crossbar linking H into R */}
      <path
        d="M11 35C8.5 31.5 11.5 27.5 18 27.5C26 27.5 33 26.5 38 21.5"
        stroke={`url(#${gradId})`}
        strokeWidth="3.3"
        strokeLinecap="round"
      />
      {/* Shared center/R vertical stem */}
      <path
        d="M38 11V46M33 11H43M33 46H43"
        stroke={`url(#${gradId})`}
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      {/* Upper bowl and sweeping tail of R */}
      <path
        d="M38 11.5H49.5C56.5 11.5 60 15.2 60 20.5C60 25.8 55.8 29 48.5 29H38.5M47 29C52.5 34.5 58 43 67.5 44.5"
        stroke={`url(#${gradId})`}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  stacked?: boolean;
  subtitle?: string;
  titleClassName?: string;
}

export function BrandLogo({
  size = 'sm',
  stacked = false,
  subtitle,
  titleClassName = 'font-serif',
}: BrandLogoProps) {
  const markSize =
    size === 'lg' ? 'w-20 h-16' : size === 'md' ? 'w-12 h-10' : 'w-10 h-8';
  const titleSize =
    size === 'lg'
      ? 'text-xl sm:text-2xl tracking-[0.24em]'
      : size === 'md'
      ? 'text-base tracking-[0.2em]'
      : 'text-sm sm:text-base tracking-[0.18em]';

  return (
    <span
      className={
        stacked
          ? 'inline-flex flex-col items-center text-center gap-2'
          : 'inline-flex items-center gap-2.5 text-left whitespace-nowrap shrink-0'
      }
    >
      <BrandMonogram className={markSize} />

      <span className="inline-flex flex-col">
        <span className={`${titleClassName} font-semibold text-[#F7F0E6] leading-none ${titleSize}`}>
          HOUSE OF RASHID
        </span>
        {subtitle && (
          <span className="text-[10px] uppercase tracking-[0.2em] text-[#C49A59] mt-1">
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}

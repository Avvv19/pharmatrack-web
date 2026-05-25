type LogoProps = {
  size?: number;
  withWordmark?: boolean;
  className?: string;
};

/**
 * PharmaTrack mark: a hexagon (pharmacy/molecular reference) with a rising
 * sparkline cut through the middle — pricing intelligence + healthcare in one
 * sigil. Pure SVG so it scales crisply at any size and inherits currentColor.
 */
export function Logo({ size = 32, withWordmark = true, className }: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className ?? ""}`}>
      <span
        className="relative inline-flex items-center justify-center"
        style={{ width: size, height: size }}
        aria-hidden
      >
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="ptg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="hsl(var(--foreground))" />
              <stop offset="100%" stopColor="hsl(var(--accent))" />
            </linearGradient>
            <linearGradient id="ptl" x1="6" y1="28" x2="34" y2="12" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="hsl(var(--accent))" />
              <stop offset="100%" stopColor="hsl(var(--success))" />
            </linearGradient>
          </defs>
          {/* Hex outer */}
          <path
            d="M20 2.5 L34.5 10.75 V29.25 L20 37.5 L5.5 29.25 V10.75 Z"
            fill="url(#ptg)"
          />
          {/* Inner hex highlight (creates depth) */}
          <path
            d="M20 7 L30 12.6 V23.8 L20 29.4 L10 23.8 V12.6 Z"
            fill="hsl(var(--background))"
            fillOpacity="0.92"
          />
          {/* Rising sparkline */}
          <path
            d="M10.5 24 L15.5 19.5 L19 22 L24.5 14.5 L29.5 17.5"
            stroke="url(#ptl)"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          {/* Endpoint dot */}
          <circle cx="29.5" cy="17.5" r="1.8" fill="hsl(var(--success))" />
        </svg>
      </span>
      {withWordmark && (
        <span
          className="text-lg font-medium tracking-tight text-foreground"
          style={{ fontFamily: "var(--font-display)" }}
        >
          PharmaTrack<span className="text-muted-foreground">.ai</span>
        </span>
      )}
    </span>
  );
}

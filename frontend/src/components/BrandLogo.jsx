import { useId } from "react";

const SIZE_MAP = {
  sm: { icon: 28, title: "1.15rem", tagline: "0.72rem", gap: "0.55rem" },
  md: { icon: 36, title: "1.45rem", tagline: "0.78rem", gap: "0.7rem" },
  lg: { icon: 52, title: "2.15rem", tagline: "0.92rem", gap: "0.9rem" },
  xl: { icon: 68, title: "2.75rem", tagline: "1rem", gap: "1rem" },
};

/**
 * Reusable Neural N BrandLogo component.
 * Variants:
 * - "symbol": Neural N SVG mark only
 * - "compact": Neural N SVG mark + Nexcript wordmark
 * - "full": Neural N SVG mark + Nexcript wordmark + tagline
 */
export function BrandLogo({
  variant = "compact",
  size = "md",
  animated = true,
  scanning = false,
  badge = false,
  darkSurface = false,
  className = "",
  iconSize,
  wordmarkStyle,
  taglineStyle,
}) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const metrics = SIZE_MAP[size] || SIZE_MAP.md;
  const resolvedIconSize = iconSize || metrics.icon;

  const leftGradId = `nx-left-${uid}`;
  const rightGradId = `nx-right-${uid}`;
  const foldGradId = `nx-fold-${uid}`;
  const neuralGradId = `nx-neural-${uid}`;
  const scanGradId = `nx-scan-${uid}`;
  const clipId = `nx-clip-${uid}`;

  const showWordmark = variant === "compact" || variant === "full";
  const showTagline = variant === "full";

  return (
    <span
      className={`nx-brand-logo ${animated ? "nx-brand-logo--interactive" : ""} ${className}`.trim()}
      style={{ gap: metrics.gap }}
    >
      <span
        className={`nx-brand-symbol-wrap ${badge ? "nx-brand-symbol-wrap--badge" : ""} ${
          animated ? "nx-logo-float" : ""
        }`.trim()}
      >
        <svg
          width={resolvedIconSize}
          height={resolvedIconSize}
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="nx-logo-svg"
          role="img"
          aria-label="Nexcript Neural N logo"
        >
          <defs>
            <linearGradient id={leftGradId} x1="12" y1="10" x2="24" y2="54" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#2563EB" />
            </linearGradient>

            <linearGradient id={rightGradId} x1="40" y1="10" x2="52" y2="54" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#22D3EE" />
              <stop offset="55%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#2563EB" />
            </linearGradient>

            <linearGradient id={foldGradId} x1="20" y1="14" x2="44" y2="49" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0B1120" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#2563EB" stopOpacity="0.9" />
            </linearGradient>

            <linearGradient id={neuralGradId} x1="14" y1="16" x2="50" y2="50" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#22D3EE" />
              <stop offset="50%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#22D3EE" />
            </linearGradient>

            <linearGradient id={scanGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22D3EE" stopOpacity="0" />
              <stop offset="50%" stopColor="#22D3EE" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
            </linearGradient>

            <clipPath id={clipId}>
              <path d="M12 15L22 9V48L12 54V15Z" />
              <path d="M42 16L52 10V50L42 55V16Z" />
              <path d="M22 14L42 38V49L22 25V14Z" />
            </clipPath>
          </defs>

          {/* Folded document back crease */}
          <path d="M22 10L42 35V46L22 21V10Z" fill={badge ? "#172554" : "#0B1120"} fillOpacity="0.32" />

          {/* Left folded document pillar */}
          <path d="M12 15L22 9V48L12 54V15Z" fill={`url(#${leftGradId})`} />

          {/* Diagonal folded bridge */}
          <path d="M22 14L42 38V49L22 25V14Z" fill={`url(#${foldGradId})`} />

          {/* Right folded document pillar */}
          <path d="M42 16L52 10V50L42 55V16Z" fill={`url(#${rightGradId})`} />

          {/* Subtle paper fold highlight edge */}
          <path
            d="M22 9V48M42 16V55"
            stroke="#38BDF8"
            strokeOpacity="0.35"
            strokeWidth="0.9"
          />

          {/* Document scanning beam inside the N geometry */}
          {scanning && (
            <g clipPath={`url(#${clipId})`}>
              <rect
                x="10"
                y="8"
                width="44"
                height="12"
                fill={`url(#${scanGradId})`}
                className="nx-scan-beam"
              />
            </g>
          )}

          {/* Neural diagonal pathway */}
          <path
            d="M15 16L32 33L49 50"
            stroke={`url(#${neuralGradId})`}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Neural connection nodes */}
          <circle
            cx="15"
            cy="16"
            r="3.4"
            fill="#22D3EE"
            stroke="#0B1120"
            strokeWidth="1.2"
            className={animated ? "nx-node-pulse" : undefined}
          />
          <circle
            cx="32"
            cy="33"
            r="3.9"
            fill="#22D3EE"
            stroke="#0B1120"
            strokeWidth="1.3"
            className={animated ? "nx-node-pulse nx-node-pulse--delay-1" : undefined}
          />
          <circle
            cx="49"
            cy="50"
            r="3.4"
            fill="#22D3EE"
            stroke="#0B1120"
            strokeWidth="1.2"
            className={animated ? "nx-node-pulse nx-node-pulse--delay-2" : undefined}
          />
        </svg>
      </span>

      {showWordmark && (
        <span className="nx-brand-text">
          <span
            className={`nx-wordmark ${darkSurface ? "nx-wordmark--dark-surface" : ""}`.trim()}
            style={{ fontSize: metrics.title, ...wordmarkStyle }}
          >
            Nexcript
          </span>
          {showTagline && (
            <span
              className={`nx-tagline ${darkSurface ? "nx-tagline--dark-surface" : ""}`.trim()}
              style={{ fontSize: metrics.tagline, ...taglineStyle }}
            >
              Beyond reading. Into understanding.
            </span>
          )}
        </span>
      )}
    </span>
  );
}

/**
 * Branded loading indicator for document processing and AI operations.
 */
export function BrandLoader({
  label = "Nexcript is processing...",
  size = "md",
  minHeight,
  className = "",
}) {
  return (
    <div
      className={`nx-brand-loader ${className}`.trim()}
      style={minHeight ? { minHeight } : undefined}
      role="status"
      aria-live="polite"
    >
      <BrandLogo variant="symbol" size={size} animated scanning badge />
      {label && <span className="nx-brand-loader__label">{label}</span>}
    </div>
  );
}

export default BrandLogo;

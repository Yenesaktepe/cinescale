import { clampScore, formatScore, getTierForScore } from '../lib/scale';

interface ScoreRingProps {
  score: number;
  size?: number;
  strokeWidth?: number;
  showLetter?: boolean;
}

export function ScoreRing({
  score,
  size = 56,
  strokeWidth = 5,
  showLetter = false,
}: ScoreRingProps) {
  const clamped = clampScore(score);
  const tier = getTierForScore(clamped);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = (clamped / 100) * circumference;

  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        flexShrink: 0,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
      title={`${formatScore(clamped)} / 100 — ${tier.label}`}
    >
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--bg-control)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={tier.color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={circumference - progress}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.35s cubic-bezier(0.2, 0.8, 0.2, 1), stroke 0.2s ease' }}
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          lineHeight: 1,
        }}
      >
        <span
          style={{
            fontSize: size >= 64 ? 17 : size >= 52 ? 13.5 : 11.5,
            fontWeight: 800,
            letterSpacing: '-0.03em',
            fontVariantNumeric: 'tabular-nums',
            color: 'var(--text-primary)',
          }}
        >
          {formatScore(clamped)}
        </span>
        {showLetter && (
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              color: tier.color,
              marginTop: 2,
            }}
          >
            {tier.letter}
          </span>
        )}
      </div>
    </div>
  );
}

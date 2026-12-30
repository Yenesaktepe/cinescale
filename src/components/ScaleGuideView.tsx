import { CRITERIA_META, RATING_TIERS } from '../lib/scale';

export function ScaleGuideView() {
  return (
    <div>
      <div className="panel-card">
        <h3 className="panel-title">0.0 – 100.0</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 10 }}>
          {RATING_TIERS.map((tier) => (
            <div
              key={tier.id}
              style={{
                background: 'var(--bg-canvas)',
                border: '1px solid var(--border-hairline)',
                borderRadius: 999,
                padding: '10px 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <span className="tier-tag" style={{ background: tier.bgSoft, color: tier.color }}>
                {tier.letter} • {tier.label}
              </span>
              <span style={{ fontSize: 12.5, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--text-secondary)' }}>
                {tier.min.toFixed(1)}–{tier.max.toFixed(1)}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="panel-card">
        <h3 className="panel-title">10 × 10 = 100</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 10 }}>
          {CRITERIA_META.map((c) => (
            <div
              key={c.key}
              style={{
                padding: '11px 16px',
                borderRadius: 999,
                background: 'var(--bg-canvas)',
                border: '1px solid var(--border-hairline)',
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 13.5,
                fontWeight: 600,
              }}
            >
              <span>{c.label}</span>
              <span style={{ color: 'var(--accent)' }}>10</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

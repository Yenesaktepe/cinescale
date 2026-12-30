import type { MediaEntry } from '../types/entry';
import { RATING_TIERS, formatScore, getTierForScore } from '../lib/scale';
import { ScoreRing } from './ScoreRing';

interface StatsViewProps {
  entries: MediaEntry[];
  onSelectEntry: (entry: MediaEntry) => void;
}

export function StatsView({ entries, onSelectEntry }: StatsViewProps) {
  const movies = entries.filter((e) => e.mediaType === 'movie');
  const series = entries.filter((e) => e.mediaType === 'series');

  const avg = (list: MediaEntry[]) =>
    list.length === 0 ? 0 : list.reduce((acc, item) => acc + item.score, 0) / list.length;

  const overallAvg = avg(entries);
  const movieAvg = avg(movies);
  const seriesAvg = avg(series);

  const tierCounts = RATING_TIERS.map((tier) => ({
    tier,
    count: entries.filter((e) => getTierForScore(e.score).id === tier.id).length,
  }));
  const maxTierCount = Math.max(1, ...tierCounts.map((t) => t.count));

  const topEntries = [...entries].sort((a, b) => b.score - a.score).slice(0, 5);

  const genreMap = new Map<string, { count: number; total: number }>();
  for (const e of entries) {
    const g = e.genre || 'Diğer';
    const cur = genreMap.get(g) || { count: 0, total: 0 };
    cur.count += 1;
    cur.total += e.score;
    genreMap.set(g, cur);
  }
  const genreStats = Array.from(genreMap.entries())
    .map(([name, v]) => ({ name, count: v.count, avg: v.total / v.count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  if (entries.length === 0) {
    return (
      <div className="empty-state">
        <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-secondary)' }}>Veri yok</div>
      </div>
    );
  }

  return (
    <div>
      <div className="stats-summary-grid">
        <div className="stat-card">
          <div className="stat-label">Toplam</div>
          <div className="stat-value">{entries.length}</div>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
            {movies.length} Film • {series.length} Dizi
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Ortalama</div>
          <div className="stat-value" style={{ color: getTierForScore(overallAvg).color }}>
            {formatScore(overallAvg)}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Film</div>
          <div className="stat-value" style={{ color: movies.length ? getTierForScore(movieAvg).color : 'var(--text-tertiary)' }}>
            {movies.length ? formatScore(movieAvg) : '—'}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Dizi</div>
          <div className="stat-value" style={{ color: series.length ? getTierForScore(seriesAvg).color : 'var(--text-tertiary)' }}>
            {series.length ? formatScore(seriesAvg) : '—'}
          </div>
        </div>
      </div>

      <div className="panel-card">
        <h3 className="panel-title">Dağılım</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {tierCounts.map(({ tier, count }) => (
            <div key={tier.id} style={{ display: 'grid', gridTemplateColumns: '132px 1fr 40px', alignItems: 'center', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: 600 }}>
                <span
                  style={{
                    width: 28,
                    textAlign: 'center',
                    padding: '2px 0',
                    borderRadius: 999,
                    background: tier.bgSoft,
                    color: tier.color,
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  {tier.letter}
                </span>
                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {tier.shortLabel}
                </span>
              </div>
              <div style={{ height: 10, borderRadius: 999, background: 'var(--bg-control)', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${(count / maxTierCount) * 100}%`,
                    minWidth: count > 0 ? 8 : 0,
                    height: '100%',
                    borderRadius: 999,
                    background: tier.color,
                    transition: 'width 0.35s ease',
                  }}
                />
              </div>
              <span style={{ textAlign: 'right', fontSize: 13, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: count > 0 ? 'var(--text-primary)' : 'var(--text-tertiary)' }}>
                {count}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18 }}>
        <div className="panel-card" style={{ marginBottom: 0 }}>
          <h3 className="panel-title">En Yüksek</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {topEntries.map((item, idx) => (
              <div
                key={item.id}
                onClick={() => onSelectEntry(item)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '8px 12px',
                  borderRadius: 999,
                  background: 'var(--bg-canvas)',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <span style={{ width: 20, fontSize: 13, fontWeight: 800, color: 'var(--text-tertiary)' }}>
                    {idx + 1}
                  </span>
                  <div style={{ fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {item.title}
                  </div>
                </div>
                <ScoreRing score={item.score} size={40} strokeWidth={4} />
              </div>
            ))}
          </div>
        </div>

        <div className="panel-card" style={{ marginBottom: 0 }}>
          <h3 className="panel-title">Türler</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {genreStats.map((g) => {
              const gt = getTierForScore(g.avg);
              return (
                <div
                  key={g.name}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '9px 14px',
                    borderRadius: 999,
                    background: 'var(--bg-canvas)',
                  }}
                >
                  <span style={{ fontSize: 14, fontWeight: 600 }}>
                    {g.name} <span style={{ color: 'var(--text-tertiary)', fontWeight: 500 }}>({g.count})</span>
                  </span>
                  <div className="tier-tag" style={{ background: gt.bgSoft, color: gt.color }}>
                    {formatScore(g.avg)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

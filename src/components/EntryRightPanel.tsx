import { useEffect, useState } from 'react';
import { X, Heart, Edit3, Trash2, Check, Plus } from 'lucide-react';
import type { MediaEntry } from '../types/entry';
import {
  CRITERIA_META,
  clampTenScore,
  formatScore,
  formatTenScore,
  formatWatchStatus,
  getTierForScore,
  normalizeCriteriaFromEntry,
} from '../lib/scale';
import { ScoreRing } from './ScoreRing';

interface EntryRightPanelProps {
  entry: MediaEntry | null;
  onClose: () => void;
  onEdit: (entry: MediaEntry) => void;
  onDelete: (entry: MediaEntry) => Promise<void>;
  onToggleFavorite: (entry: MediaEntry) => Promise<void>;
  onToggleEpisodeWatched: (entry: MediaEntry, seasonNum: number, epNum: number) => Promise<void>;
  onRateEpisode: (entry: MediaEntry, seasonNum: number, epNum: number, score?: number) => Promise<void>;
}

export function EntryRightPanel({
  entry,
  onClose,
  onEdit,
  onDelete,
  onToggleFavorite,
  onToggleEpisodeWatched,
  onRateEpisode,
}: EntryRightPanelProps) {
  const [activeSeasonNum, setActiveSeasonNum] = useState<number>(1);
  const [selectedEpNum, setSelectedEpNum] = useState<number | null>(null);
  const [epScoreDraft, setEpScoreDraft] = useState<string>('');
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);

  useEffect(() => {
    setConfirmDelete(false);
    setSelectedEpNum(null);
    if (entry?.seasons && entry.seasons.length > 0) {
      setActiveSeasonNum(entry.seasons[0].number);
    } else {
      setActiveSeasonNum(1);
    }
  }, [entry?.id]);

  if (!entry) return null;

  const tier = getTierForScore(entry.score);
  const bg = entry.accentColor || tier.color;
  const seasons = entry.seasons || [];
  const currentSeason = seasons.find((s) => s.number === activeSeasonNum) || seasons[0] || null;
  const normalizedCriteria = entry.useCriteria
    ? normalizeCriteriaFromEntry(entry.criteria, entry.score)
    : null;

  const activeEp =
    currentSeason && selectedEpNum !== null
      ? currentSeason.episodes.find((ep) => ep.number === selectedEpNum) || null
      : null;

  const handleSelectEpisodeTile = (epNum: number, currentScore?: number) => {
    if (selectedEpNum === epNum) {
      setSelectedEpNum(null);
      return;
    }
    setSelectedEpNum(epNum);
    if (typeof currentScore === 'number') {
      const normalized = currentScore > 10 ? clampTenScore(currentScore / 10) : clampTenScore(currentScore);
      setEpScoreDraft(String(normalized));
    } else {
      setEpScoreDraft('');
    }
  };

  return (
    <aside className="right-panel" aria-label="Detay paneli">
      {/* Top Poster with Top Soft Gradient & Bottom Fade-to-Black Gradient */}
      <div
        className="right-hero"
        style={{
          background: `linear-gradient(135deg, ${bg} 0%, #141416 100%)`,
        }}
      >
        {entry.posterUrl && (
          <img src={entry.posterUrl} alt={entry.title} className="right-hero-img" />
        )}
        <div className="right-hero-top-fade" />
        <div className="right-hero-gradient" />

        <div className="right-hero-top">
          <span className="glass-pill">
            {entry.mediaType === 'movie' ? 'Film' : 'Dizi'}
            {entry.releaseYear ? ` • ${entry.releaseYear}` : ''}
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className={`fav-chip ${entry.isFavorite ? 'active' : ''}`}
              onClick={() => onToggleFavorite(entry)}
              aria-label="Favori"
            >
              <Heart size={15} fill={entry.isFavorite ? '#ff2d55' : 'none'} />
            </button>
            <button type="button" className="fav-chip" onClick={onClose} aria-label="Kapat">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="right-hero-title-zone">
          {entry.titleLogoUrl ? (
            <img src={entry.titleLogoUrl} alt={entry.title} className="right-hero-logo" />
          ) : (
            <h2 className="right-hero-title">{entry.title}</h2>
          )}
          <div className="right-hero-sub">
            {[entry.genre, entry.director, formatWatchStatus(entry.watchStatus)]
              .filter(Boolean)
              .join(' • ')}
          </div>
        </div>
      </div>

      {/* Pure Black Detail Body */}
      <div className="right-panel-body">
        {/* Total Score Card — Score Only */}
        <div className="right-score-card" style={{ justifyContent: 'center', padding: '18px 14px' }}>
          <ScoreRing score={entry.score} size={74} strokeWidth={6} showLetter={false} />
        </div>

        {/* 10x10 Criteria Breakdown */}
        {normalizedCriteria && (
          <div className="right-section">
            <div className="right-section-head">
              <span>10 × 10</span>
              <span style={{ color: tier.color, fontVariantNumeric: 'tabular-nums' }}>
                {formatScore(entry.score)} / 100
              </span>
            </div>
            <div className="right-criteria-grid">
              {CRITERIA_META.map((meta) => {
                const val = normalizedCriteria[meta.key];
                const cTier = getTierForScore(val * 10);
                return (
                  <div key={meta.key} className="right-criterion-row">
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 600 }}>
                      <span>{meta.label}</span>
                      <span style={{ color: cTier.color, fontVariantNumeric: 'tabular-nums' }}>
                        {formatTenScore(val)}
                      </span>
                    </div>
                    <div style={{ height: 5, borderRadius: 999, background: 'var(--bg-control)', overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${(val / 10) * 100}%`,
                          height: '100%',
                          borderRadius: 999,
                          background: cTier.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Seasons & Episodes — Minimal Square Rating Tiles */}
        {entry.mediaType === 'series' && (
          <div className="right-section">
            <div className="right-section-head">
              <span>Sezonlar</span>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ height: 28, fontSize: 12, padding: '0 10px' }}
                onClick={() => onEdit(entry)}
              >
                <Plus size={13} /> Ekle
              </button>
            </div>

            {seasons.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>Sezon yok</div>
            ) : (
              <>
                <div className="season-pills">
                  {seasons.map((s) => {
                    const active = currentSeason?.number === s.number;
                    return (
                      <button
                        key={s.number}
                        type="button"
                        className={`season-pill ${active ? 'active' : ''}`}
                        onClick={() => {
                          setActiveSeasonNum(s.number);
                          setSelectedEpNum(null);
                        }}
                      >
                        S{s.number}
                      </button>
                    );
                  })}
                </div>

                {currentSeason && (
                  <>
                    <div className="episode-square-grid">
                      {currentSeason.episodes.map((ep) => {
                        const normalizedScore =
                          typeof ep.score === 'number'
                            ? ep.score > 10
                              ? clampTenScore(ep.score / 10)
                              : clampTenScore(ep.score)
                            : null;
                        const epTier = normalizedScore !== null ? getTierForScore(normalizedScore * 10) : null;
                        const isSelected = selectedEpNum === ep.number;
                        return (
                          <button
                            key={ep.number}
                            type="button"
                            className={`episode-square ${isSelected ? 'selected' : ''}`}
                            onClick={() => handleSelectEpisodeTile(ep.number, ep.score)}
                            style={{
                              background: epTier ? epTier.bgSoft : 'rgba(255, 255, 255, 0.06)',
                              borderColor: isSelected
                                ? '#ffffff'
                                : epTier
                                  ? `${epTier.color}55`
                                  : 'rgba(255, 255, 255, 0.1)',
                            }}
                            aria-label={`Bölüm ${ep.number}`}
                          >
                            <span className="ep-sq-num">{ep.number}</span>
                            {ep.watched && <span className="ep-sq-dot" />}
                            <span
                              className="ep-sq-score"
                              style={{ color: epTier ? epTier.color : 'rgba(255,255,255,0.45)' }}
                            >
                              {normalizedScore !== null ? formatTenScore(normalizedScore) : '—'}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Inline Auto-Saving Quick Rate Bar for Tapped Square */}
                    {activeEp && (
                      <div className="ep-quick-bar">
                        <span style={{ fontSize: 13, fontWeight: 700 }}>B{activeEp.number}</span>
                        <button
                          type="button"
                          className={`ep-check-btn ${activeEp.watched ? 'watched' : ''}`}
                          onClick={() => onToggleEpisodeWatched(entry, currentSeason.number, activeEp.number)}
                          aria-label="İzlendi"
                        >
                          {activeEp.watched && <Check size={13} />}
                        </button>
                        <input
                          type="number"
                          min={0}
                          max={10}
                          step={0.1}
                          placeholder="0–10"
                          value={epScoreDraft}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEpScoreDraft(val);
                          }}
                          onBlur={() => {
                            const trimmed = epScoreDraft.trim();
                            const nextScore = trimmed === '' ? undefined : clampTenScore(parseFloat(trimmed));
                            if (trimmed === '' || !Number.isNaN(nextScore)) {
                              void onRateEpisode(entry, currentSeason.number, activeEp.number, nextScore);
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              (e.target as HTMLInputElement).blur();
                            }
                          }}
                          style={{
                            width: 72,
                            height: 30,
                            textAlign: 'center',
                            borderRadius: 999,
                            border: '1px solid rgba(255,255,255,0.18)',
                            background: '#000',
                            color: '#fff',
                            fontWeight: 700,
                            fontSize: 13,
                          }}
                        />
                        <span style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.5)' }}>/ 10</span>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          style={{ width: 28, height: 28, marginLeft: 'auto' }}
                          onClick={() => setSelectedEpNum(null)}
                          aria-label="Kapat"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        )}

        {/* Notes */}
        {entry.notes && (
          <div className="right-section">
            <div className="right-section-head">
              <span>Not</span>
            </div>
            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
              {entry.notes}
            </p>
          </div>
        )}

        {/* Bottom Actions: Edit & Delete */}
        <div style={{ paddingTop: 6, marginTop: 'auto', display: 'flex', justifyContent: 'space-between', gap: 10 }}>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ flex: 1, height: 38, fontSize: 13.5 }}
            onClick={() => onEdit(entry)}
          >
            <Edit3 size={14} /> Düzenle
          </button>

          {confirmDelete ? (
            <button
              type="button"
              className="btn btn-danger"
              style={{ flex: 1, height: 38, fontSize: 13.5 }}
              onClick={() => onDelete(entry)}
            >
              <Trash2 size={14} /> Silmeyi Onayla
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-danger"
              style={{ flex: 1, height: 38, fontSize: 13.5 }}
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 size={14} /> Sil
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}

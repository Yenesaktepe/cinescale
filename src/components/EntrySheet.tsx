import { useEffect, useRef, useState } from 'react';
import { X, Heart, ImagePlus, Check, Plus, Type } from 'lucide-react';
import type {
  CriteriaScores,
  EpisodeEntry,
  MediaEntry,
  MediaEntryPayload,
  MediaType,
  SeasonEntry,
  WatchStatus,
} from '../types/entry';
import {
  ACCENT_SWATCHES,
  CRITERIA_META,
  DEFAULT_CRITERIA,
  GENRES,
  clampScore,
  clampTenScore,
  formatScore,
  formatTenScore,
  getTierForScore,
  normalizeCriteriaFromEntry,
  sumCriteriaScore,
} from '../lib/scale';

interface EntrySheetProps {
  isOpen: boolean;
  editingEntry: MediaEntry | null;
  saving: boolean;
  saveError?: string | null;
  onClose: () => void;
  onSave: (
    data: Omit<MediaEntryPayload, 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
    opts?: { silent?: boolean }
  ) => Promise<boolean>;
}

async function compressImage(
  file: File,
  opts: { maxW: number; maxH: number; preserveAlpha: boolean }
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Görsel okunamadı.'));
    reader.onload = () => {
      const rawDataUrl = String(reader.result);
      // Keep original transparent PNG/WebP untouched if already within size limit
      if (
        opts.preserveAlpha &&
        (rawDataUrl.startsWith('data:image/png;base64,') ||
          rawDataUrl.startsWith('data:image/webp;base64,')) &&
        rawDataUrl.length <= 175000
      ) {
        resolve(rawDataUrl);
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Geçersiz görsel dosyası.'));
      img.onload = () => {
        const scale = Math.min(1, opts.maxW / img.width, opts.maxH / img.height);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { alpha: opts.preserveAlpha });
        if (!ctx) {
          reject(new Error('Görsel işlenemedi.'));
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        let dataUrl: string;
        if (opts.preserveAlpha) {
          dataUrl = canvas.toDataURL('image/png');
          if (dataUrl.length > 175000) {
            dataUrl = canvas.toDataURL('image/webp', 0.85);
          }
          if (dataUrl.length > 175000) {
            dataUrl = canvas.toDataURL('image/webp', 0.62);
          }
        } else {
          dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          if (dataUrl.length > 175000) {
            dataUrl = canvas.toDataURL('image/jpeg', 0.58);
          }
        }

        if (dataUrl.length > 178000) {
          reject(new Error('Görsel boyutu çok büyük.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function EntrySheet({
  isOpen,
  editingEntry,
  saving,
  saveError,
  onClose,
  onSave,
}: EntrySheetProps) {
  const [title, setTitle] = useState('');
  const [titleLogoUrl, setTitleLogoUrl] = useState('');
  const [mediaType, setMediaType] = useState<MediaType>('movie');
  const [releaseYear, setReleaseYear] = useState<string>(String(new Date().getFullYear()));
  const [genre, setGenre] = useState<string>('Dram');
  const [director, setDirector] = useState('');
  const [watchStatus, setWatchStatus] = useState<WatchStatus>('watched');
  const [watchedAt, setWatchedAt] = useState<string>(new Date().toISOString().slice(0, 10));
  const [criteria, setCriteria] = useState<CriteriaScores>({ ...DEFAULT_CRITERIA });
  const [score, setScore] = useState<number>(75.0);
  const [seasons, setSeasons] = useState<SeasonEntry[]>([]);
  const [activeSeasonNum, setActiveSeasonNum] = useState<number>(1);
  const [notes, setNotes] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [accentColor, setAccentColor] = useState<string>(ACCENT_SWATCHES[0]);
  const [isFavorite, setIsFavorite] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saved'>('idle');
  const hydratedIdRef = useRef<string | null>(null);
  const lastSavedJsonRef = useRef<string>('');
  const posterInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const isValidImageRef = (val: string) =>
    /^https:\/\/.+/i.test(val) || /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(val);

  const buildPayload = (): {
    payload?: Omit<MediaEntryPayload, 'ownerId' | 'createdAt' | 'updatedAt'>;
    error?: string;
  } => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return { error: 'Başlık gerekli.' };

    const parsedYear = releaseYear.trim() ? Number(releaseYear.trim()) : undefined;
    if (parsedYear !== undefined && (!Number.isInteger(parsedYear) || parsedYear < 1888 || parsedYear > 2100)) {
      return { error: 'Yıl 1888–2100 arası olmalı.' };
    }
    const trimmedPoster = posterUrl.trim();
    if (trimmedPoster && !isValidImageRef(trimmedPoster)) {
      return { error: 'Geçersiz poster görseli.' };
    }
    const trimmedLogo = titleLogoUrl.trim();
    if (trimmedLogo && !isValidImageRef(trimmedLogo)) {
      return { error: 'Geçersiz başlık görseli.' };
    }

    const sanitizedSeasons: SeasonEntry[] =
      mediaType === 'series'
        ? seasons.slice(0, 40).map((s) => ({
            number: s.number,
            episodes: s.episodes.slice(0, 50).map((ep) => {
              const clean: EpisodeEntry = {
                number: ep.number,
                watched: Boolean(ep.watched),
              };
              if (ep.title && ep.title.trim()) clean.title = ep.title.trim().slice(0, 100);
              if (typeof ep.score === 'number' && !Number.isNaN(ep.score)) {
                clean.score = clampTenScore(ep.score);
              }
              return clean;
            }),
          }))
        : [];

    const totalScore = sumCriteriaScore(criteria);

    return {
      payload: {
        title: trimmedTitle.slice(0, 160),
        ...(trimmedLogo ? { titleLogoUrl: trimmedLogo } : {}),
        mediaType,
        ...(parsedYear !== undefined ? { releaseYear: parsedYear } : {}),
        ...(genre ? { genre: genre.slice(0, 48) } : {}),
        ...(director.trim() ? { director: director.trim().slice(0, 100) } : {}),
        ...(mediaType === 'series' && sanitizedSeasons.length > 0 ? { seasons: sanitizedSeasons } : {}),
        watchStatus,
        ...(watchedAt ? { watchedAt: watchedAt.slice(0, 20) } : {}),
        score: totalScore,
        useCriteria: true,
        criteria,
        ...(notes.trim() ? { notes: notes.trim().slice(0, 2500) } : {}),
        ...(trimmedPoster ? { posterUrl: trimmedPoster } : {}),
        accentColor,
        isFavorite,
      },
    };
  };

  useEffect(() => {
    if (!isOpen) {
      hydratedIdRef.current = null;
      setAutoSaveStatus('idle');
      return;
    }
    const targetKey = editingEntry ? editingEntry.id : '__new__';
    if (hydratedIdRef.current === targetKey) return;
    hydratedIdRef.current = targetKey;
    setFormError(null);
    setAutoSaveStatus('idle');

    if (editingEntry) {
      setTitle(editingEntry.title);
      setTitleLogoUrl(editingEntry.titleLogoUrl || '');
      setMediaType(editingEntry.mediaType);
      setReleaseYear(editingEntry.releaseYear ? String(editingEntry.releaseYear) : '');
      setGenre(editingEntry.genre || 'Dram');
      setDirector(editingEntry.director || '');
      setWatchStatus(editingEntry.watchStatus);
      setWatchedAt(editingEntry.watchedAt || new Date().toISOString().slice(0, 10));
      const norm = normalizeCriteriaFromEntry(editingEntry.criteria, editingEntry.score);
      setCriteria(norm);
      setScore(editingEntry.useCriteria ? sumCriteriaScore(norm) : clampScore(editingEntry.score));
      const loadedSeasons = editingEntry.seasons
        ? editingEntry.seasons.map((s) => ({ ...s, episodes: [...s.episodes] }))
        : [];
      setSeasons(loadedSeasons);
      setActiveSeasonNum(loadedSeasons[0]?.number ?? 1);
      setNotes(editingEntry.notes || '');
      setPosterUrl(editingEntry.posterUrl || '');
      setAccentColor(editingEntry.accentColor || ACCENT_SWATCHES[0]);
      setIsFavorite(editingEntry.isFavorite);
      lastSavedJsonRef.current = '__init__';
    } else {
      setTitle('');
      setTitleLogoUrl('');
      setMediaType('movie');
      setReleaseYear(String(new Date().getFullYear()));
      setGenre('Dram');
      setDirector('');
      setWatchStatus('watched');
      setWatchedAt(new Date().toISOString().slice(0, 10));
      setCriteria({ ...DEFAULT_CRITERIA });
      setScore(sumCriteriaScore(DEFAULT_CRITERIA));
      setSeasons([]);
      setActiveSeasonNum(1);
      setNotes('');
      setPosterUrl('');
      setAccentColor(ACCENT_SWATCHES[Math.floor(Math.random() * ACCENT_SWATCHES.length)]);
      setIsFavorite(false);
      lastSavedJsonRef.current = '';
    }
  }, [isOpen, editingEntry]);

  // Debounced Auto-Save for existing entries
  useEffect(() => {
    if (!isOpen || !editingEntry) return;
    const { payload } = buildPayload();
    if (!payload) return;
    const serialized = JSON.stringify(payload);

    // Record initial baseline right after hydration without saving
    if (lastSavedJsonRef.current === '__init__') {
      lastSavedJsonRef.current = serialized;
      return;
    }
    if (serialized === lastSavedJsonRef.current) return;

    setAutoSaveStatus('idle');
    const timer = window.setTimeout(async () => {
      const ok = await onSave(payload, editingEntry.id, { silent: true });
      if (ok) {
        lastSavedJsonRef.current = serialized;
        setAutoSaveStatus('saved');
      }
    }, 450);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isOpen,
    editingEntry?.id,
    title,
    titleLogoUrl,
    mediaType,
    releaseYear,
    genre,
    director,
    watchStatus,
    watchedAt,
    criteria,
    seasons,
    notes,
    posterUrl,
    accentColor,
    isFavorite,
  ]);

  const handleCloseSheet = async () => {
    if (editingEntry) {
      const { payload } = buildPayload();
      if (payload) {
        const serialized = JSON.stringify(payload);
        if (lastSavedJsonRef.current !== '__init__' && serialized !== lastSavedJsonRef.current) {
          const ok = await onSave(payload, editingEntry.id, { silent: true });
          if (ok) lastSavedJsonRef.current = serialized;
        }
      }
    }
    onClose();
  };

  if (!isOpen) return null;

  const tier = getTierForScore(score);

  const handleCriterionChange = (key: keyof CriteriaScores, value: number) => {
    const next = { ...criteria, [key]: clampTenScore(value) };
    setCriteria(next);
    setScore(sumCriteriaScore(next));
  };

  const handlePosterFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    try {
      const dataUrl = await compressImage(file, { maxW: 380, maxH: 570, preserveAlpha: false });
      setPosterUrl(dataUrl);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Poster yüklenemedi.');
    }
    e.target.value = '';
  };

  const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    try {
      const dataUrl = await compressImage(file, { maxW: 420, maxH: 160, preserveAlpha: true });
      setTitleLogoUrl(dataUrl);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Başlık görseli yüklenemedi.');
    }
    e.target.value = '';
  };

  // Season & Episode Management
  const addSeason = () => {
    if (seasons.length >= 40) return;
    const nextNum = seasons.length > 0 ? Math.max(...seasons.map((s) => s.number)) + 1 : 1;
    setSeasons((prev) => [...prev, { number: nextNum, episodes: [{ number: 1, title: '', watched: false }] }]);
    setActiveSeasonNum(nextNum);
  };

  const removeSeason = (seasonNum: number) => {
    setSeasons((prev) => {
      const next = prev.filter((s) => s.number !== seasonNum);
      if (activeSeasonNum === seasonNum) setActiveSeasonNum(next[0]?.number ?? 1);
      return next;
    });
  };

  const addEpisodesToSeason = (seasonNum: number, count: number) => {
    setSeasons((prev) =>
      prev.map((s) => {
        if (s.number !== seasonNum) return s;
        const start = s.episodes.length > 0 ? Math.max(...s.episodes.map((ep) => ep.number)) + 1 : 1;
        const allowed = Math.max(0, Math.min(count, 50 - s.episodes.length));
        const additions: EpisodeEntry[] = Array.from({ length: allowed }, (_, idx) => ({
          number: start + idx,
          title: '',
          watched: false,
        }));
        return { ...s, episodes: [...s.episodes, ...additions] };
      })
    );
  };

  const updateEpisode = (seasonNum: number, epNum: number, patch: Partial<EpisodeEntry>) => {
    setSeasons((prev) =>
      prev.map((s) =>
        s.number !== seasonNum
          ? s
          : {
              ...s,
              episodes: s.episodes.map((ep) => (ep.number === epNum ? { ...ep, ...patch } : ep)),
            }
      )
    );
  };

  const removeEpisode = (seasonNum: number, epNum: number) => {
    setSeasons((prev) =>
      prev.map((s) =>
        s.number !== seasonNum
          ? s
          : { ...s, episodes: s.episodes.filter((ep) => ep.number !== epNum) }
      )
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { payload, error } = buildPayload();
    if (error || !payload) {
      setFormError(error || 'Eksik bilgi.');
      return;
    }
    setFormError(null);
    lastSavedJsonRef.current = JSON.stringify(payload);
    await onSave(payload, editingEntry?.id, { silent: false });
  };

  const isPosterData = posterUrl.startsWith('data:image/');
  const isLogoData = titleLogoUrl.startsWith('data:image/');
  const currentEditSeason = seasons.find((s) => s.number === activeSeasonNum) || seasons[0] || null;

  return (
    <div className="sheet-backdrop" onClick={() => void handleCloseSheet()}>
      <div className="bottom-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="sheet-handle-wrap" onClick={() => void handleCloseSheet()}>
          <div className="sheet-handle" />
        </div>

        <div className="sheet-header">
          <h2 className="sheet-title">{editingEntry ? 'Düzenle' : 'Yeni Kayıt'}</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              onClick={() => setIsFavorite((f) => !f)}
              style={{ color: isFavorite ? '#ff2d55' : 'var(--text-secondary)' }}
              aria-label="Favori"
            >
              <Heart size={16} fill={isFavorite ? '#ff2d55' : 'none'} />
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              onClick={() => void handleCloseSheet()}
              aria-label="Kapat"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
          <div className="sheet-body">
            {(formError || saveError) && (
              <div className="alert-banner" style={{ marginBottom: 0 }}>
                {formError || saveError}
              </div>
            )}

            {/* Poster Uploader */}
            <div className="poster-picker">
              <div
                className="poster-thumb"
                style={{ background: `linear-gradient(135deg, ${accentColor} 0%, #1c1c1e 100%)` }}
              >
                {posterUrl ? <img src={posterUrl} alt="Poster" /> : <ImagePlus size={24} />}
              </div>

              <div className="poster-controls">
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    ref={posterInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    style={{ display: 'none' }}
                    onChange={handlePosterFile}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ height: 34, fontSize: 13 }}
                    onClick={() => posterInputRef.current?.click()}
                  >
                    <ImagePlus size={15} /> {posterUrl ? 'Posteri Değiştir' : 'Poster Yükle'}
                  </button>
                  {posterUrl && (
                    <button
                      type="button"
                      className="btn btn-ghost"
                      style={{ height: 34, fontSize: 13 }}
                      onClick={() => setPosterUrl('')}
                    >
                      Kaldır
                    </button>
                  )}
                </div>

                <input
                  className="form-input"
                  type="url"
                  maxLength={500}
                  placeholder="Poster URL (https://...)"
                  value={isPosterData ? '' : posterUrl}
                  onChange={(e) => setPosterUrl(e.target.value)}
                />

                <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                  {ACCENT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setAccentColor(hex)}
                      aria-label={hex}
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: '50%',
                        background: hex,
                        border: accentColor === hex ? '2px solid var(--text-primary)' : '1px solid var(--border-hairline)',
                        cursor: 'pointer',
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Title Logo Image Uploader (replaces title text in right panel hero) */}
            <div className="poster-picker" style={{ padding: '12px 14px' }}>
              <div
                style={{
                  width: 112,
                  height: 54,
                  borderRadius: 14,
                  background: '#000',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  padding: 6,
                  flexShrink: 0,
                  color: 'rgba(255,255,255,0.6)',
                }}
              >
                {titleLogoUrl ? (
                  <img
                    src={titleLogoUrl}
                    alt="Başlık görseli"
                    style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                  />
                ) : (
                  <Type size={18} />
                )}
              </div>

              <div className="poster-controls">
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/webp,image/jpeg"
                    style={{ display: 'none' }}
                    onChange={handleLogoFile}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ height: 32, fontSize: 12.5 }}
                    onClick={() => logoInputRef.current?.click()}
                  >
                    <ImagePlus size={14} /> {titleLogoUrl ? 'İsim Görselini Değiştir' : 'İsim Görseli Ekle'}
                  </button>
                  {titleLogoUrl && (
                    <button
                      type="button"
                      className="btn btn-ghost"
                      style={{ height: 32, fontSize: 12.5 }}
                      onClick={() => setTitleLogoUrl('')}
                    >
                      Kaldır
                    </button>
                  )}
                </div>
                <input
                  className="form-input"
                  type="url"
                  maxLength={500}
                  placeholder="İsim Görseli URL (PNG/WebP)"
                  value={isLogoData ? '' : titleLogoUrl}
                  onChange={(e) => setTitleLogoUrl(e.target.value)}
                />
              </div>
            </div>

            {/* Type & Status */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div className="segmented">
                <button
                  type="button"
                  className={`segmented-btn ${mediaType === 'movie' ? 'active' : ''}`}
                  onClick={() => setMediaType('movie')}
                >
                  Film
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${mediaType === 'series' ? 'active' : ''}`}
                  onClick={() => setMediaType('series')}
                >
                  Dizi
                </button>
              </div>

              <select
                className="apple-select"
                value={watchStatus}
                onChange={(e) => setWatchStatus(e.target.value as WatchStatus)}
                aria-label="Durum"
              >
                <option value="watched">İzlendi</option>
                <option value="watching">İzleniyor</option>
                <option value="rewatched">Tekrar İzlendi</option>
              </select>
            </div>

            {/* Metadata */}
            <div className="form-grid">
              <div className="form-field full">
                <label className="form-label" htmlFor="entry-title">Adı</label>
                <input
                  id="entry-title"
                  className="form-input"
                  type="text"
                  maxLength={160}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="entry-genre">Tür</label>
                <select
                  id="entry-genre"
                  className="form-input"
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                >
                  {GENRES.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="entry-year">Yıl</label>
                <input
                  id="entry-year"
                  className="form-input"
                  type="number"
                  min={1888}
                  max={2100}
                  value={releaseYear}
                  onChange={(e) => setReleaseYear(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="entry-director">Yönetmen</label>
                <input
                  id="entry-director"
                  className="form-input"
                  type="text"
                  maxLength={100}
                  value={director}
                  onChange={(e) => setDirector(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="entry-date">Tarih</label>
                <input
                  id="entry-date"
                  className="form-input"
                  type="date"
                  value={watchedAt}
                  onChange={(e) => setWatchedAt(e.target.value)}
                />
              </div>
            </div>

            {/* 10 x 10 = 100 Rating Studio */}
            <div className="score-studio">
              <div className="score-studio-top">
                <div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
                    <span className="score-hero-num" style={{ color: tier.color }}>
                      {formatScore(score)}
                    </span>
                    <span className="score-hero-max">/ 100</span>
                  </div>
                </div>
                <div className="tier-tag" style={{ background: tier.bgSoft, color: tier.color }}>
                  {tier.letter} • {tier.label}
                </div>
              </div>

              <div className="criteria-grid">
                {CRITERIA_META.map((meta) => {
                  const val = criteria[meta.key];
                  const cTier = getTierForScore(val * 10);
                  return (
                    <div key={meta.key} className="criterion-box">
                      <div className="criterion-head">
                        <span>{meta.label}</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          <input
                            type="number"
                            min={0}
                            max={10}
                            step={0.1}
                            value={val}
                            onChange={(e) => handleCriterionChange(meta.key, parseFloat(e.target.value))}
                            aria-label={meta.label}
                            style={{
                              width: 48,
                              height: 24,
                              textAlign: 'center',
                              borderRadius: 999,
                              border: '1px solid var(--border-hairline)',
                              background: 'var(--bg-card)',
                              color: cTier.color,
                              fontWeight: 700,
                              fontSize: 12,
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          />
                          <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>/10</span>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={10}
                        step={0.1}
                        value={val}
                        onChange={(e) => handleCriterionChange(meta.key, parseFloat(e.target.value))}
                        className="apple-range"
                        style={{
                          height: 6,
                          background: `linear-gradient(90deg, ${cTier.color} ${(val / 10) * 100}%, var(--bg-control) ${(val / 10) * 100}%)`,
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Seasons & Episodes Editor (Series Only) */}
            {mediaType === 'series' && (
              <div className="panel-card" style={{ marginBottom: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
                  <h3 className="panel-title" style={{ margin: 0 }}>Sezonlar &amp; Bölümler</h3>
                  <button type="button" className="btn btn-secondary" style={{ height: 32, fontSize: 12.5 }} onClick={addSeason}>
                    <Plus size={14} /> Sezon Ekle
                  </button>
                </div>

                {seasons.length > 0 && (
                  <>
                    <div className="season-pills">
                      {seasons.map((s) => (
                        <button
                          key={s.number}
                          type="button"
                          className={`season-pill ${currentEditSeason?.number === s.number ? 'active' : ''}`}
                          onClick={() => setActiveSeasonNum(s.number)}
                        >
                          {s.number}. Sezon ({s.episodes.length})
                        </button>
                      ))}
                    </div>

                    {currentEditSeason && (
                      <div style={{ marginTop: 12 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ height: 30, fontSize: 12 }}
                              onClick={() => addEpisodesToSeason(currentEditSeason.number, 1)}
                            >
                              +1 Bölüm
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ height: 30, fontSize: 12 }}
                              onClick={() => addEpisodesToSeason(currentEditSeason.number, 5)}
                            >
                              +5 Bölüm
                            </button>
                          </div>
                          <button
                            type="button"
                            className="btn btn-danger"
                            style={{ height: 30, fontSize: 12 }}
                            onClick={() => removeSeason(currentEditSeason.number)}
                          >
                            Sezonu Sil
                          </button>
                        </div>

                        <div className="episode-list" style={{ marginTop: 0 }}>
                          {currentEditSeason.episodes.map((ep) => (
                            <div key={ep.number} className="episode-row" style={{ flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className={`ep-check-btn ${ep.watched ? 'watched' : ''}`}
                                onClick={() =>
                                  updateEpisode(currentEditSeason.number, ep.number, { watched: !ep.watched })
                                }
                                aria-label="İzlendi"
                              >
                                {ep.watched && <Check size={14} />}
                              </button>
                              <span style={{ fontSize: 13, fontWeight: 700, minWidth: 28 }}>B{ep.number}</span>
                              <input
                                type="text"
                                className="form-input"
                                style={{ flex: 1, minWidth: 110, padding: '6px 12px', fontSize: 13 }}
                                placeholder="Bölüm adı"
                                maxLength={100}
                                value={ep.title || ''}
                                onChange={(e) =>
                                  updateEpisode(currentEditSeason.number, ep.number, { title: e.target.value })
                                }
                              />
                              <input
                                type="number"
                                min={0}
                                max={10}
                                step={0.1}
                                className="form-input"
                                style={{ width: 64, padding: '6px 8px', fontSize: 13, textAlign: 'center' }}
                                placeholder="/10"
                                value={ep.score ?? ''}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  updateEpisode(currentEditSeason.number, ep.number, {
                                    score: raw === '' ? undefined : clampTenScore(parseFloat(raw)),
                                  });
                                }}
                              />
                              <button
                                type="button"
                                className="btn btn-ghost btn-icon"
                                style={{ width: 30, height: 30 }}
                                onClick={() => removeEpisode(currentEditSeason.number, ep.number)}
                                aria-label="Bölümü sil"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Notes */}
            <div className="form-field full">
              <label className="form-label" htmlFor="entry-notes">Not</label>
              <textarea
                id="entry-notes"
                className="form-textarea"
                maxLength={2500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <div className="sheet-footer">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: tier.color, fontVariantNumeric: 'tabular-nums' }}>
                {formatScore(score)} / 100
              </span>
              {editingEntry && (
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  {saving ? 'Kaydediliyor...' : autoSaveStatus === 'saved' ? 'Kaydedildi' : ''}
                </span>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-secondary" onClick={() => void handleCloseSheet()}>
                Kapat
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Kaydediliyor...' : 'Kaydet'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Heart,
  Film,
  Settings,
  SlidersHorizontal,
} from 'lucide-react';
import { loadEntries, putEntry, removeEntry, replaceAllEntries } from './lib/storage';
import { formatScore, GENRES, getTierForScore, RATING_TIERS } from './lib/scale';
import type { MediaEntry, MediaEntryPayload, MediaType } from './types/entry';
import { EntrySheet } from './components/EntrySheet';
import { EntryRightPanel } from './components/EntryRightPanel';
import { SettingsView } from './components/SettingsView';

type NavTab = 'library' | 'favorites' | 'settings';
type SortOption = 'score-desc' | 'score-asc' | 'recent' | 'title';

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `entry_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export default function App() {
  const [entries, setEntries] = useState<MediaEntry[]>([]);
  const [loadingEntries, setLoadingEntries] = useState(true);

  const [activeTab, setActiveTab] = useState<NavTab>('library');
  const [mediaFilter, setMediaFilter] = useState<'all' | MediaType>('all');
  const [genreFilter, setGenreFilter] = useState<string>('all');
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('score-desc');
  const [searchQuery, setSearchQuery] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = window.localStorage.getItem('cinescale_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return 'light';
  });

  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);

  const selectedEntry = useMemo(
    () => (selectedEntryId ? entries.find((e) => e.id === selectedEntryId) || null : null),
    [entries, selectedEntryId]
  );

  const editingEntry = useMemo(
    () => (editingEntryId ? entries.find((e) => e.id === editingEntryId) || null : null),
    [entries, editingEntryId]
  );

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.style.colorScheme = theme === 'light' ? 'only light' : 'dark';
    try {
      window.localStorage.setItem('cinescale_theme', theme);
    } catch {
      // ignore
    }
    const csMeta = document.querySelector('meta[name="color-scheme"]');
    if (csMeta) csMeta.setAttribute('content', theme === 'light' ? 'only light' : 'dark');
    const tcMeta = document.querySelector('meta[name="theme-color"]');
    if (tcMeta) tcMeta.setAttribute('content', theme === 'light' ? '#ffffff' : '#000000');
  }, [theme]);

  useEffect(() => {
    let mounted = true;
    void loadEntries().then((items) => {
      if (mounted) {
        setEntries(items);
        setLoadingEntries(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const openNewSheet = () => {
    setEditingEntryId(null);
    setIsSheetOpen(true);
  };

  const openEditSheet = (entry: MediaEntry) => {
    setEditingEntryId(entry.id);
    setIsSheetOpen(true);
  };

  const openRightPanel = (entry: MediaEntry) => {
    setSelectedEntryId(entry.id);
  };

  const handleSaveEntry = async (data: MediaEntryPayload, existingId?: string) => {
    const now = Date.now();
    if (existingId) {
      const existing = entries.find((e) => e.id === existingId);
      const updated: MediaEntry = {
        ...data,
        id: existingId,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await putEntry(updated);
      setEntries((prev) => prev.map((item) => (item.id === existingId ? updated : item)));
    } else {
      const created: MediaEntry = {
        ...data,
        id: generateId(),
        createdAt: now,
        updatedAt: now,
      };
      await putEntry(created);
      setEntries((prev) => [created, ...prev]);
      setSelectedEntryId(created.id);
    }
    setIsSheetOpen(false);
    setEditingEntryId(null);
  };

  const handleDeleteEntry = async (entry: MediaEntry) => {
    await removeEntry(entry.id);
    setEntries((prev) => prev.filter((item) => item.id !== entry.id));
    if (selectedEntryId === entry.id) setSelectedEntryId(null);
    setIsSheetOpen(false);
    setEditingEntryId(null);
  };

  const handleToggleFavorite = async (entry: MediaEntry) => {
    const updated: MediaEntry = {
      ...entry,
      isFavorite: !entry.isFavorite,
      updatedAt: Date.now(),
    };
    await putEntry(updated);
    setEntries((prev) => prev.map((item) => (item.id === entry.id ? updated : item)));
  };

  const handleToggleEpisodeWatched = async (entry: MediaEntry, seasonNum: number, epNum: number) => {
    const nextSeasons = (entry.seasons || []).map((s) =>
      s.number !== seasonNum
        ? s
        : {
            ...s,
            episodes: s.episodes.map((ep) =>
              ep.number === epNum ? { ...ep, watched: !ep.watched } : ep
            ),
          }
    );
    const updated: MediaEntry = {
      ...entry,
      seasons: nextSeasons,
      updatedAt: Date.now(),
    };
    await putEntry(updated);
    setEntries((prev) => prev.map((item) => (item.id === entry.id ? updated : item)));
  };

  const handleRateEpisode = async (
    entry: MediaEntry,
    seasonNum: number,
    epNum: number,
    score?: number
  ) => {
    const nextSeasons = (entry.seasons || []).map((s) =>
      s.number !== seasonNum
        ? s
        : {
            ...s,
            episodes: s.episodes.map((ep) => {
              if (ep.number !== epNum) return ep;
              const copy = { ...ep };
              if (typeof score === 'number' && !Number.isNaN(score)) {
                copy.score = score;
              } else {
                delete copy.score;
              }
              return copy;
            }),
          }
    );
    const updated: MediaEntry = {
      ...entry,
      seasons: nextSeasons,
      updatedAt: Date.now(),
    };
    await putEntry(updated);
    setEntries((prev) => prev.map((item) => (item.id === entry.id ? updated : item)));
  };

  const handleImportEntries = async (imported: MediaEntry[]) => {
    const valid = imported.filter((item) => item && typeof item.title === 'string' && typeof item.id === 'string');
    await replaceAllEntries(valid);
    setEntries(valid);
    setSelectedEntryId(null);
  };

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries
      .filter((e) => {
        if (activeTab === 'favorites' && !e.isFavorite) return false;
        if (mediaFilter !== 'all' && e.mediaType !== mediaFilter) return false;
        if (genreFilter !== 'all' && e.genre !== genreFilter) return false;
        if (tierFilter !== 'all' && getTierForScore(e.score).id !== tierFilter) return false;
        if (q) {
          const hay = `${e.title} ${e.director || ''} ${e.genre || ''} ${e.notes || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'score-desc':
            return b.score - a.score || b.updatedAt - a.updatedAt;
          case 'score-asc':
            return a.score - b.score || b.updatedAt - a.updatedAt;
          case 'recent':
            return (b.watchedAt || '').localeCompare(a.watchedAt || '') || b.createdAt - a.createdAt;
          case 'title':
            return a.title.localeCompare(b.title, 'tr');
        }
      });
  }, [entries, activeTab, mediaFilter, genreFilter, tierFilter, searchQuery, sortBy]);

  const favCount = useMemo(() => entries.filter((e) => e.isFavorite).length, [entries]);
  const watchingEntries = useMemo(
    () => entries.filter((e) => e.watchStatus === 'watching').sort((a, b) => b.updatedAt - a.updatedAt),
    [entries]
  );

  const tabTitles: Record<NavTab, string> = {
    library: 'Arşiv',
    favorites: 'Favoriler',
    settings: 'Ayarlar',
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-wordmark">CineScale</div>

        <nav className="nav-list">
          <button
            type="button"
            className={`nav-item ${activeTab === 'library' ? 'active' : ''}`}
            onClick={() => setActiveTab('library')}
          >
            <span className="nav-item-left">
              <Film size={16} /> Arşiv
            </span>
            <span className="nav-badge">{entries.length}</span>
          </button>

          <button
            type="button"
            className={`nav-item ${activeTab === 'favorites' ? 'active' : ''}`}
            onClick={() => setActiveTab('favorites')}
          >
            <span className="nav-item-left">
              <Heart size={16} /> Favoriler
            </span>
            <span className="nav-badge">{favCount}</span>
          </button>

          <button
            type="button"
            className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <span className="nav-item-left">
              <Settings size={16} /> Ayarlar
            </span>
          </button>
        </nav>

        {/* Bottom-Left Always-Visible Watching Dock */}
        <div className="watching-dock">
          <div className="watching-dock-header">
            <span>
              <span className="watching-dot" />
              İzleniyor
            </span>
            <span>{watchingEntries.length}</span>
          </div>

          {watchingEntries.length === 0 ? (
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)', padding: '4px 4px 2px' }}>
              Şu an yok
            </div>
          ) : (
            watchingEntries.map((item) => {
              const tier = getTierForScore(item.score);
              return (
                <button
                  key={item.id}
                  type="button"
                  className="watching-item"
                  onClick={() => openRightPanel(item)}
                >
                  <div className="watching-thumb" style={{ background: item.accentColor || tier.color }}>
                    {item.posterUrl ? <img src={item.posterUrl} alt={item.title} /> : tier.letter}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {item.title}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                      {item.mediaType === 'movie' ? 'Film' : 'Dizi'} • {formatScore(item.score)}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <h1 className="topbar-title">{tabTitles[activeTab]}</h1>

            {(activeTab === 'library' || activeTab === 'favorites') && (
              <>
                <button
                  type="button"
                  className={`btn ${filtersOpen ? 'btn-primary' : 'btn-secondary'} filter-toggle-btn`}
                  onClick={() => setFiltersOpen((o) => !o)}
                >
                  <SlidersHorizontal size={14} />
                  <span>Filtrele</span>
                  {(mediaFilter !== 'all' || genreFilter !== 'all' || tierFilter !== 'all' || sortBy !== 'score-desc') &&
                    !filtersOpen && <span className="filter-active-dot" />}
                </button>

                {filtersOpen && (
                  <div className="filter-drawer-row">
                    <div className="segmented">
                      <button
                        type="button"
                        className={`segmented-btn ${mediaFilter === 'all' ? 'active' : ''}`}
                        onClick={() => setMediaFilter('all')}
                      >
                        Tümü
                      </button>
                      <button
                        type="button"
                        className={`segmented-btn ${mediaFilter === 'movie' ? 'active' : ''}`}
                        onClick={() => setMediaFilter('movie')}
                      >
                        Film
                      </button>
                      <button
                        type="button"
                        className={`segmented-btn ${mediaFilter === 'series' ? 'active' : ''}`}
                        onClick={() => setMediaFilter('series')}
                      >
                        Dizi
                      </button>
                    </div>

                    <select
                      className="apple-select"
                      value={genreFilter}
                      onChange={(e) => setGenreFilter(e.target.value)}
                      aria-label="Tür"
                    >
                      <option value="all">Tür</option>
                      {GENRES.map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>

                    <select
                      className="apple-select"
                      value={tierFilter}
                      onChange={(e) => setTierFilter(e.target.value)}
                      aria-label="Derece"
                    >
                      <option value="all">Derece</option>
                      {RATING_TIERS.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.letter} • {t.label}
                        </option>
                      ))}
                    </select>

                    <select
                      className="apple-select"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortOption)}
                      aria-label="Sıralama"
                    >
                      <option value="score-desc">Puan ↓</option>
                      <option value="score-asc">Puan ↑</option>
                      <option value="recent">Tarih</option>
                      <option value="title">A–Z</option>
                    </select>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="topbar-actions">
            {(activeTab === 'library' || activeTab === 'favorites') && (
              <div className="search-box">
                <Search size={15} />
                <input
                  type="search"
                  className="search-input"
                  placeholder="Ara..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            )}

            <button type="button" className="btn btn-primary" onClick={openNewSheet}>
              <Plus size={16} /> Ekle
            </button>
          </div>
        </header>

        <div className="workspace-split">
          <div className="workspace-surface">
            <main className="workspace">
              {watchingEntries.length > 0 && activeTab !== 'settings' && (
                <div className="mobile-watching-strip">
                  {watchingEntries.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="btn btn-secondary"
                      style={{ height: 34, fontSize: 12.5, padding: '0 12px' }}
                      onClick={() => openRightPanel(item)}
                    >
                      <span className="watching-dot" style={{ marginRight: 2 }} />
                      {item.title}
                    </button>
                  ))}
                </div>
              )}

              {(activeTab === 'library' || activeTab === 'favorites') && (
                <>
                  {loadingEntries ? (
                    <div className="empty-state">
                      <span style={{ color: 'var(--text-secondary)', fontSize: 14 }}>Yükleniyor...</span>
                    </div>
                  ) : filteredEntries.length === 0 ? (
                    <div className="empty-state">
                      <button type="button" className="btn btn-primary" onClick={openNewSheet}>
                        <Plus size={16} /> İlk Kaydı Ekle
                      </button>
                    </div>
                  ) : (
                    <div className="poster-grid">
                      {filteredEntries.map((entry) => {
                        const tier = getTierForScore(entry.score);
                        const bg = entry.accentColor || tier.color;
                        const isSelected = selectedEntry?.id === entry.id;
                        return (
                          <button
                            key={entry.id}
                            type="button"
                            className={`poster-card ${isSelected ? 'selected' : ''}`}
                            onClick={() => openRightPanel(entry)}
                            aria-label={entry.title}
                            style={{
                              background: `linear-gradient(155deg, ${bg} 0%, #141416 100%)`,
                            }}
                          >
                            {entry.posterUrl ? (
                              <img
                                src={entry.posterUrl}
                                alt={entry.title}
                                className="poster-card-img"
                                loading="lazy"
                              />
                            ) : (
                              <div className="poster-card-fallback">
                                {entry.titleLogoUrl ? (
                                  <img
                                    src={entry.titleLogoUrl}
                                    alt={entry.title}
                                    style={{ maxWidth: '80%', maxHeight: 72, objectFit: 'contain' }}
                                  />
                                ) : (
                                  <span>{entry.title}</span>
                                )}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {activeTab === 'settings' && (
                <SettingsView
                  theme={theme}
                  entries={entries}
                  onToggleTheme={setTheme}
                  onImportEntries={handleImportEntries}
                  onSelectEntry={openRightPanel}
                />
              )}
            </main>
          </div>

          {selectedEntry && (
            <EntryRightPanel
              entry={selectedEntry}
              onClose={() => setSelectedEntryId(null)}
              onEdit={openEditSheet}
              onDelete={handleDeleteEntry}
              onToggleFavorite={handleToggleFavorite}
              onToggleEpisodeWatched={handleToggleEpisodeWatched}
              onRateEpisode={handleRateEpisode}
            />
          )}
        </div>
      </div>

      <nav className="mobile-tabbar" aria-label="Menü">
        <button
          type="button"
          className={`mobile-tab-btn ${activeTab === 'library' ? 'active' : ''}`}
          onClick={() => setActiveTab('library')}
        >
          <Film size={18} />
          <span>Arşiv</span>
        </button>
        <button
          type="button"
          className={`mobile-tab-btn ${activeTab === 'favorites' ? 'active' : ''}`}
          onClick={() => setActiveTab('favorites')}
        >
          <Heart size={18} />
          <span>Favoriler</span>
        </button>
        <button
          type="button"
          className={`mobile-tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => setActiveTab('settings')}
        >
          <Settings size={18} />
          <span>Ayarlar</span>
        </button>
      </nav>

      <EntrySheet
        isOpen={isSheetOpen}
        editingEntry={editingEntry}
        onClose={() => {
          setIsSheetOpen(false);
          setEditingEntryId(null);
        }}
        onSave={handleSaveEntry}
      />
    </div>
  );
}

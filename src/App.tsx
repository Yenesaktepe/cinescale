import { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Heart,
  Film,
  Settings,
  LogIn,
  ExternalLink,
  SlidersHorizontal,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './lib/firebase';
import { formatScore, GENRES, getTierForScore, RATING_TIERS } from './lib/scale';
import type { MediaEntry, MediaEntryPayload, MediaType } from './types/entry';
import { EntrySheet } from './components/EntrySheet';
import { EntryRightPanel } from './components/EntryRightPanel';
import { SettingsView } from './components/SettingsView';

type NavTab = 'library' | 'favorites' | 'settings';
type SortOption = 'score-desc' | 'score-asc' | 'recent' | 'title';

function getStandaloneUrl(): string {
  const url = new URL(window.location.href);
  if (url.hostname === '127.0.0.1') {
    url.hostname = 'localhost';
  }
  return url.toString();
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [entries, setEntries] = useState<MediaEntry[]>([]);
  const [loadingEntries, setLoadingEntries] = useState(false);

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
      // ignore storage errors
    }
    return 'light';
  });

  // Right-side inspector panel selection
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);

  // Bottom sheet for create / edit
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [authError, setAuthError] = useState<string | null>(null);
  const [showBrowserFallback, setShowBrowserFallback] = useState(false);
  const [appError, setAppError] = useState<string | null>(null);

  const isEmbedded = typeof window !== 'undefined' && window.self !== window.top;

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
    let unsubEntries: Unsubscribe | null = null;

    const unsubAuth = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (unsubEntries) {
        unsubEntries();
        unsubEntries = null;
      }

      if (!nextUser) {
        setEntries([]);
        setSelectedEntryId(null);
        setLoadingEntries(false);
        return;
      }

      setLoadingEntries(true);
      setAppError(null);
      const q = query(collection(db, 'entries'), where('ownerId', '==', nextUser.uid));
      unsubEntries = onSnapshot(
        q,
        (snap) => {
          const items: MediaEntry[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<MediaEntry, 'id'>),
          }));
          setEntries(items);
          setLoadingEntries(false);
        },
        (err) => {
          setLoadingEntries(false);
          setAppError('Kayıtlar yüklenemedi.');
          try {
            handleFirestoreError(err, OperationType.LIST, 'entries');
          } catch {
            // logged
          }
        }
      );
    });

    return () => {
      unsubAuth();
      if (unsubEntries) unsubEntries();
    };
  }, []);

  const performSignIn = async (): Promise<User | null> => {
    const standaloneUrl = new URL(window.location.href);
    if (standaloneUrl.hostname === '127.0.0.1') {
      standaloneUrl.hostname = 'localhost';
      window.location.replace(standaloneUrl.toString());
      return null;
    }

    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      setShowBrowserFallback(false);
      return result.user;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setShowBrowserFallback(true);
        setAuthError('Giriş penceresi engellendi.');
      } else {
        setAuthError('Giriş başarısız.');
      }
      return null;
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setIsSheetOpen(false);
    setEditingEntryId(null);
    setSelectedEntryId(null);
  };

  const openNewSheet = () => {
    setSaveError(null);
    setEditingEntryId(null);
    setIsSheetOpen(true);
  };

  const openEditSheet = (entry: MediaEntry) => {
    setSaveError(null);
    setEditingEntryId(entry.id);
    setIsSheetOpen(true);
  };

  const openRightPanel = (entry: MediaEntry) => {
    setSelectedEntryId(entry.id);
  };

  const handleSaveEntry = async (
    data: Omit<MediaEntryPayload, 'ownerId' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
    opts?: { silent?: boolean }
  ): Promise<boolean> => {
    setSaving(true);
    setSaveError(null);
    setAppError(null);
    try {
      let currentUser = auth.currentUser;
      if (!currentUser) {
        if (opts?.silent) {
          setSaving(false);
          return false;
        }
        currentUser = await performSignIn();
        if (!currentUser) {
          setSaving(false);
          return false;
        }
      }

      const now = Date.now();
      if (existingId) {
        const ref = doc(db, 'entries', existingId);
        const updatePayload: Record<string, unknown> = {
          ...data,
          updatedAt: now,
        };
        const optionalFields = [
          'titleLogoUrl',
          'posterUrl',
          'releaseYear',
          'genre',
          'director',
          'seasonsWatched',
          'seasons',
          'watchedAt',
          'notes',
        ] as const;
        for (const key of optionalFields) {
          if (!(key in data)) {
            updatePayload[key] = deleteField();
          }
        }
        try {
          await updateDoc(ref, updatePayload);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `entries/${existingId}`);
        }
      } else {
        const newRef = doc(collection(db, 'entries'));
        const createPayload: MediaEntryPayload = {
          ...data,
          ownerId: currentUser.uid,
          createdAt: now,
          updatedAt: now,
        };
        try {
          await setDoc(newRef, createPayload);
          setSelectedEntryId(newRef.id);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `entries/${newRef.id}`);
        }
      }

      if (!opts?.silent) {
        setIsSheetOpen(false);
        setEditingEntryId(null);
      }
      return true;
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      let detail = raw;
      try {
        const parsed = JSON.parse(raw) as { error?: string };
        if (parsed.error) detail = parsed.error;
      } catch {
        // plain string error
      }
      const isQuota =
        detail.toLowerCase().includes('quota') ||
        detail.toLowerCase().includes('resource-exhausted') ||
        detail.toLowerCase().includes('resource_exhausted');
      const friendly = isQuota
        ? 'Günlük ücretsiz yazım kotası doldu. Kota her gün otomatik sıfırlanır.'
        : `Kaydedilemedi: ${detail}`;
      setSaveError(friendly);
      setAppError(friendly);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEntry = async (entry: MediaEntry) => {
    try {
      await deleteDoc(doc(db, 'entries', entry.id));
      if (selectedEntryId === entry.id) setSelectedEntryId(null);
      setIsSheetOpen(false);
      setEditingEntryId(null);
    } catch (err) {
      setAppError('Silinemedi.');
      try {
        handleFirestoreError(err, OperationType.DELETE, `entries/${entry.id}`);
      } catch {
        // logged
      }
    }
  };

  const handleToggleFavorite = async (entry: MediaEntry) => {
    try {
      await updateDoc(doc(db, 'entries', entry.id), {
        isFavorite: !entry.isFavorite,
        updatedAt: Date.now(),
      });
    } catch (err) {
      setAppError('Güncellenemedi.');
      try {
        handleFirestoreError(err, OperationType.UPDATE, `entries/${entry.id}`);
      } catch {
        // logged
      }
    }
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
    try {
      await updateDoc(doc(db, 'entries', entry.id), {
        seasons: nextSeasons,
        updatedAt: Date.now(),
      });
    } catch (err) {
      setAppError('Bölüm güncellenemedi.');
      try {
        handleFirestoreError(err, OperationType.UPDATE, `entries/${entry.id}`);
      } catch {
        // logged
      }
    }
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
              const updated = { ...ep };
              if (typeof score === 'number' && !Number.isNaN(score)) {
                updated.score = score;
              } else {
                delete updated.score;
              }
              return updated;
            }),
          }
    );
    try {
      await updateDoc(doc(db, 'entries', entry.id), {
        seasons: nextSeasons,
        updatedAt: Date.now(),
      });
    } catch (err) {
      setAppError('Bölüm puanı kaydedilemedi.');
      try {
        handleFirestoreError(err, OperationType.UPDATE, `entries/${entry.id}`);
      } catch {
        // logged
      }
    }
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
              {/* Mobile Watching Strip */}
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

              {authError && (
                <div className="alert-banner" role="alert">
                  <span>{authError}</span>
                  {(showBrowserFallback || isEmbedded) && (
                    <a
                      href={getStandaloneUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-primary"
                      style={{ height: 32, fontSize: 12.5, textDecoration: 'none' }}
                    >
                      <ExternalLink size={14} /> Tarayıcıda Aç
                    </a>
                  )}
                </div>
              )}

              {appError && (
                <div className="alert-banner" role="alert">
                  <span>{appError}</span>
                  <button type="button" className="btn btn-ghost" style={{ height: 28 }} onClick={() => setAppError(null)}>
                    Kapat
                  </button>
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
                      {authReady && !user && (
                        <button type="button" className="btn btn-secondary" onClick={performSignIn}>
                          <LogIn size={15} /> Google ile Giriş Yap
                        </button>
                      )}
                    </div>
                  ) : (
                    /* Poster-Only Home Grid */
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
                  user={user}
                  authReady={authReady}
                  theme={theme}
                  entries={entries}
                  onToggleTheme={setTheme}
                  onSignIn={performSignIn}
                  onSignOut={handleSignOut}
                  onSelectEntry={openRightPanel}
                />
              )}
            </main>
          </div>

          {/* Right-Side Inspector Detail Panel */}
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
        saving={saving}
        saveError={saveError}
        onClose={() => {
          setIsSheetOpen(false);
          setEditingEntryId(null);
          setSaveError(null);
        }}
        onSave={handleSaveEntry}
      />
    </div>
  );
}

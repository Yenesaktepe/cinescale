import { useState } from 'react';
import { Sun, Moon, LogIn, LogOut } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { MediaEntry } from '../types/entry';
import { StatsView } from './StatsView';
import { ScaleGuideView } from './ScaleGuideView';

interface SettingsViewProps {
  user: User | null;
  authReady: boolean;
  theme: 'light' | 'dark';
  entries: MediaEntry[];
  onToggleTheme: (next: 'light' | 'dark') => void;
  onSignIn: () => Promise<User | null>;
  onSignOut: () => Promise<void>;
  onSelectEntry: (entry: MediaEntry) => void;
}

type SettingsSection = 'general' | 'stats' | 'scale';

export function SettingsView({
  user,
  authReady,
  theme,
  entries,
  onToggleTheme,
  onSignIn,
  onSignOut,
  onSelectEntry,
}: SettingsViewProps) {
  const [section, setSection] = useState<SettingsSection>('general');

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <div className="segmented">
          <button
            type="button"
            className={`segmented-btn ${section === 'general' ? 'active' : ''}`}
            onClick={() => setSection('general')}
          >
            Genel
          </button>
          <button
            type="button"
            className={`segmented-btn ${section === 'stats' ? 'active' : ''}`}
            onClick={() => setSection('stats')}
          >
            İstatistik
          </button>
          <button
            type="button"
            className={`segmented-btn ${section === 'scale' ? 'active' : ''}`}
            onClick={() => setSection('scale')}
          >
            Skala
          </button>
        </div>
      </div>

      {section === 'general' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 560 }}>
          {/* Theme Setting */}
          <div className="panel-card" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 15, fontWeight: 700 }}>Tema</span>
              <div className="segmented">
                <button
                  type="button"
                  className={`segmented-btn ${theme === 'light' ? 'active' : ''}`}
                  onClick={() => onToggleTheme('light')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <Sun size={14} /> Açık
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${theme === 'dark' ? 'active' : ''}`}
                  onClick={() => onToggleTheme('dark')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <Moon size={14} /> Koyu
                </button>
              </div>
            </div>
          </div>

          {/* Account Setting */}
          <div className="panel-card" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap' }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 700 }}>Hesap</div>
                {authReady && user && (
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
                    {user.displayName ? `${user.displayName} • ` : ''}{user.email}
                  </div>
                )}
              </div>

              {authReady && (
                user ? (
                  <button type="button" className="btn btn-danger" onClick={onSignOut}>
                    <LogOut size={15} /> Çıkış Yap
                  </button>
                ) : (
                  <button type="button" className="btn btn-primary" onClick={onSignIn}>
                    <LogIn size={15} /> Google ile Giriş Yap
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {section === 'stats' && (
        <StatsView entries={entries} onSelectEntry={onSelectEntry} />
      )}

      {section === 'scale' && <ScaleGuideView />}
    </div>
  );
}

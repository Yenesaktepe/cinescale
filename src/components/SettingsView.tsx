import { useRef, useState } from 'react';
import { Sun, Moon, Download, Upload } from 'lucide-react';
import type { MediaEntry } from '../types/entry';
import { StatsView } from './StatsView';
import { ScaleGuideView } from './ScaleGuideView';

interface SettingsViewProps {
  theme: 'light' | 'dark';
  entries: MediaEntry[];
  onToggleTheme: (next: 'light' | 'dark') => void;
  onImportEntries: (entries: MediaEntry[]) => Promise<void>;
  onSelectEntry: (entry: MediaEntry) => void;
}

type SettingsSection = 'general' | 'stats' | 'scale';

export function SettingsView({
  theme,
  entries,
  onToggleTheme,
  onImportEntries,
  onSelectEntry,
}: SettingsViewProps) {
  const [section, setSection] = useState<SettingsSection>('general');
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(entries, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cinescale-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMsg('Yedek indirildi.');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) throw new Error('Geçersiz dosya.');
      await onImportEntries(parsed as MediaEntry[]);
      setBackupMsg(`${parsed.length} kayıt yüklendi.`);
    } catch {
      setBackupMsg('Yedek dosyası okunamadı.');
    }
    e.target.value = '';
  };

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

          {/* Local Backup Setting */}
          <div className="panel-card" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 15, fontWeight: 700 }}>Yedek</span>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  style={{ display: 'none' }}
                  onChange={handleImport}
                />
                <button type="button" className="btn btn-secondary" onClick={handleExport}>
                  <Download size={15} /> Dışa Aktar
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => fileInputRef.current?.click()}>
                  <Upload size={15} /> İçe Aktar
                </button>
              </div>
            </div>
            {backupMsg && (
              <div style={{ marginTop: 10, fontSize: 13, color: 'var(--text-secondary)' }}>
                {backupMsg}
              </div>
            )}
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

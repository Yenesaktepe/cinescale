import type { CriteriaScores } from '../types/entry';

export interface RatingTier {
  id: string;
  min: number;
  max: number;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
  bgSoft: string;
  letter: string;
}

export const RATING_TIERS: RatingTier[] = [
  {
    id: 'masterpiece',
    min: 95,
    max: 100,
    label: 'Mutlak Başyapıt',
    shortLabel: 'Başyapıt',
    description: 'Zirve eserler.',
    color: '#AF52DE',
    bgSoft: 'rgba(175, 82, 222, 0.14)',
    letter: 'S+',
  },
  {
    id: 'near-masterpiece',
    min: 90,
    max: 94.9,
    label: 'Başyapıt Adayı',
    shortLabel: 'Efsanevi',
    description: 'Olağanüstü yapımlar.',
    color: '#5856D6',
    bgSoft: 'rgba(88, 86, 214, 0.14)',
    letter: 'S',
  },
  {
    id: 'exceptional',
    min: 85,
    max: 89.9,
    label: 'Üst Düzey',
    shortLabel: 'Üst Düzey',
    description: 'Çok yüksek kalite.',
    color: '#007AFF',
    bgSoft: 'rgba(0, 122, 255, 0.14)',
    letter: 'A+',
  },
  {
    id: 'great',
    min: 80,
    max: 84.9,
    label: 'Harika',
    shortLabel: 'Harika',
    description: 'Çok tatmin edici.',
    color: '#32ADE6',
    bgSoft: 'rgba(50, 173, 230, 0.15)',
    letter: 'A',
  },
  {
    id: 'very-good',
    min: 70,
    max: 79.9,
    label: 'Çok İyi',
    shortLabel: 'Çok İyi',
    description: 'Keyifle izlenen.',
    color: '#34C759',
    bgSoft: 'rgba(52, 199, 89, 0.14)',
    letter: 'B+',
  },
  {
    id: 'good',
    min: 60,
    max: 69.9,
    label: 'İyi',
    shortLabel: 'İyi',
    description: 'İzlemeye değer.',
    color: '#30B0C7',
    bgSoft: 'rgba(48, 176, 199, 0.14)',
    letter: 'B',
  },
  {
    id: 'average',
    min: 50,
    max: 59.9,
    label: 'Ortalama',
    shortLabel: 'Ortalama',
    description: 'Standart yapım.',
    color: '#FFCC00',
    bgSoft: 'rgba(255, 204, 0, 0.16)',
    letter: 'C',
  },
  {
    id: 'below-average',
    min: 40,
    max: 49.9,
    label: 'Ortalama Altı',
    shortLabel: 'Ort. Altı',
    description: 'Kusurları belirgin.',
    color: '#FF9500',
    bgSoft: 'rgba(255, 149, 0, 0.15)',
    letter: 'C-',
  },
  {
    id: 'mediocre',
    min: 30,
    max: 39.9,
    label: 'Vasat Altı',
    shortLabel: 'Vasat Altı',
    description: 'Zayıf kalan.',
    color: '#FF6B35',
    bgSoft: 'rgba(255, 107, 53, 0.15)',
    letter: 'D',
  },
  {
    id: 'weak',
    min: 20,
    max: 29.9,
    label: 'Zayıf',
    shortLabel: 'Zayıf',
    description: 'Hayal kırıklığı.',
    color: '#FF3B30',
    bgSoft: 'rgba(255, 59, 48, 0.14)',
    letter: 'D-',
  },
  {
    id: 'very-weak',
    min: 10,
    max: 19.9,
    label: 'Çok Zayıf',
    shortLabel: 'Çok Zayıf',
    description: 'Başarısız.',
    color: '#D70015',
    bgSoft: 'rgba(215, 0, 21, 0.14)',
    letter: 'E',
  },
  {
    id: 'disaster',
    min: 0,
    max: 9.9,
    label: 'Felaket',
    shortLabel: 'Felaket',
    description: 'Vakit kaybı.',
    color: '#8E8E93',
    bgSoft: 'rgba(142, 142, 147, 0.16)',
    letter: 'F',
  },
];

export interface CriterionMeta {
  key: keyof CriteriaScores;
  label: string;
}

// 10 criteria, each rated 0.0 - 10.0 -> sum equals 0.0 - 100.0
export const CRITERIA_META: CriterionMeta[] = [
  { key: 'story', label: 'Senaryo' },
  { key: 'acting', label: 'Oyunculuk' },
  { key: 'direction', label: 'Yönetmenlik' },
  { key: 'visuals', label: 'Sinematografi' },
  { key: 'sound', label: 'Müzik & Ses' },
  { key: 'pacing', label: 'Tempo' },
  { key: 'atmosphere', label: 'Atmosfer' },
  { key: 'characters', label: 'Karakterler' },
  { key: 'originality', label: 'Özgünlük' },
  { key: 'rewatch', label: 'Etki & Tekrar' },
];

export const DEFAULT_CRITERIA: CriteriaScores = {
  story: 7.5,
  acting: 7.5,
  direction: 7.5,
  visuals: 7.5,
  sound: 7.5,
  pacing: 7.5,
  atmosphere: 7.5,
  characters: 7.5,
  originality: 7.5,
  rewatch: 7.5,
};

export const GENRES = [
  'Bilim Kurgu',
  'Dram',
  'Gerilim',
  'Suç',
  'Aksiyon',
  'Komedi',
  'Fantastik',
  'Korku',
  'Animasyon',
  'Belgesel',
  'Romantik',
  'Gizem',
  'Tarih',
  'Biyografi',
  'Macera',
  'Psikolojik',
];

export const ACCENT_SWATCHES = [
  '#007AFF',
  '#5856D6',
  '#AF52DE',
  '#FF2D55',
  '#FF3B30',
  '#FF9500',
  '#34C759',
  '#30B0C7',
  '#1C1C1E',
];

export function clampScore(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.round(Math.min(100, Math.max(0, value)) * 10) / 10;
}

export function clampTenScore(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.round(Math.min(10, Math.max(0, value)) * 10) / 10;
}

export function formatScore(score: number): string {
  return clampScore(score).toFixed(1);
}

export function formatTenScore(score: number): string {
  return clampTenScore(score).toFixed(1);
}

export function getTierForScore(score: number): RatingTier {
  const s = clampScore(score);
  for (const tier of RATING_TIERS) {
    if (s >= tier.min) {
      return tier;
    }
  }
  return RATING_TIERS[RATING_TIERS.length - 1];
}

export function normalizeCriteriaFromEntry(raw?: Partial<CriteriaScores>, fallbackTotal = 75): CriteriaScores {
  const perItem = clampTenScore(fallbackTotal / 10);
  const res: CriteriaScores = { ...DEFAULT_CRITERIA };
  for (const meta of CRITERIA_META) {
    const val = raw?.[meta.key];
    if (typeof val === 'number' && !Number.isNaN(val)) {
      // Handle legacy 0-100 values gracefully by scaling down if > 10
      res[meta.key] = val > 10 ? clampTenScore(val / 10) : clampTenScore(val);
    } else {
      res[meta.key] = perItem;
    }
  }
  return res;
}

export function sumCriteriaScore(criteria: CriteriaScores): number {
  let total = 0;
  for (const meta of CRITERIA_META) {
    total += clampTenScore(criteria[meta.key] ?? 0);
  }
  return clampScore(total);
}

export function formatWatchStatus(status: 'watched' | 'watching' | 'rewatched'): string {
  switch (status) {
    case 'watched':
      return 'İzlendi';
    case 'watching':
      return 'İzleniyor';
    case 'rewatched':
      return 'Tekrar İzlendi';
  }
}

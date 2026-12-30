export type MediaType = 'movie' | 'series';

export type WatchStatus = 'watched' | 'watching' | 'rewatched';

export interface CriteriaScores {
  story: number;
  acting: number;
  direction: number;
  visuals: number;
  sound: number;
  pacing: number;
  atmosphere: number;
  characters: number;
  originality: number;
  rewatch: number;
}

export interface EpisodeEntry {
  number: number;
  title?: string;
  watched: boolean;
  score?: number;
}

export interface SeasonEntry {
  number: number;
  episodes: EpisodeEntry[];
}

export interface MediaEntry {
  id: string;
  ownerId: string;
  title: string;
  titleLogoUrl?: string;
  mediaType: MediaType;
  releaseYear?: number;
  genre?: string;
  director?: string;
  seasonsWatched?: string;
  seasons?: SeasonEntry[];
  watchStatus: WatchStatus;
  watchedAt?: string;
  score: number;
  useCriteria: boolean;
  criteria?: Partial<CriteriaScores>;
  notes?: string;
  posterUrl?: string;
  accentColor?: string;
  isFavorite: boolean;
  createdAt: number;
  updatedAt: number;
}

export type MediaEntryPayload = Omit<MediaEntry, 'id'>;

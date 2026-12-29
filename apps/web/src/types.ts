export interface ChronologyEntry {
  id: string;
  tmdbId: number;
  type: 'movie' | 'tv';
  titleRu: string;
  titleOrig?: string;
  releaseYear?: number;
  releaseDate?: string;
  posterUrl?: string;
}

export interface ChronologyInfo {
  franchise: string;
  items: ChronologyEntry[];
}

export type AudioLanguage = 'uk' | 'en' | 'ru';

export interface StreamTranslation {
  id: string;
  name: string;
  lang: AudioLanguage;
  quality?: string;
  isUhd?: boolean;
}

export interface StreamSeasonData {
  seasonNumber: number;
  episodeNumbers: number[];
}

export interface MediaItem {
  id: string;
  tmdbId: number;
  kpId?: number;
  imdbId?: string;
  type: 'movie' | 'tv';
  titleRu: string;
  titleOrig: string;
  posterUrl: string;
  backdropUrl: string;
  overview: string;
  releaseYear: number;
  releaseDate?: string;
  // КП и RT приходят только из реальных источников (KP/OMDb API); если данных нет —
  // поля отсутствуют и карточки рейтингов не показываются
  ratingKp?: number;
  ratingImdb: number;
  ratingSource?: 'IMDb' | 'TMDB' | 'Каталог' | 'Оценка';
  ratingRt?: number;
  quality: string;
  durationMinutes: number;
  genres: string[];
  cast?: Array<{ name: string; character: string; avatarUrl?: string }>;
  trailerYoutubeKey?: string;
  seasonsData?: Array<{ seasonNumber: number; episodeCount: number; name?: string }>;
  chronology?: ChronologyInfo;
}

export interface User {
  id: string;
  username: string;
  role: 'admin' | 'user';
}

export type MediaListStatus = 'watching' | 'planned' | 'completed' | 'dropped';

export interface UserMediaRecord {
  id: string;
  userId: string;
  mediaId: string;
  status: 'watching' | 'planned' | 'completed' | 'dropped';
  currentSeason: number;
  currentEpisode: number;
  progressSeconds: number;
  durationSeconds: number;
  translationId?: string;
  translationName?: string;
  percent: number;
  remainingMinutes: number;
  isFavorite: boolean;
  isBookmarked: boolean;
  updatedAt: string;
  media: MediaItem;
}

export interface UserLists {
  watching: UserMediaRecord[];
  planned: UserMediaRecord[];
  completed: UserMediaRecord[];
  dropped: UserMediaRecord[];
}

export interface Invite {
  code: string;
  createdBy: string;
  usedBy: string | null;
  isUsed: boolean;
  createdAt: string;
  usedAt: string | null;
}

export interface PersonalReleaseItem {
  id: string;
  kind: 'new_season' | 'new_episode' | 'new_sequel' | 'upcoming_season' | 'upcoming_sequel';
  isAvailableNow: boolean;
  badgeText: string;
  reasonText: string;
  releaseDate?: string;
  targetSeason?: number;
  targetEpisode?: number;
  media: MediaItem;
}

export interface ReleasesData {
  availableNow: PersonalReleaseItem[];
  upcomingPersonal: PersonalReleaseItem[];
  upcomingCatalog: MediaItem[];
}

export interface DailyStatPoint {
  day: string;
  watchSeconds: number;
  episodesCount: number;
  moviesCount: number;
}

export interface SeriesForecastItem {
  mediaId: string;
  titleRu: string;
  posterUrl: string;
  releaseYear: number;
  currentSeason: number;
  currentEpisode: number;
  progressSeconds: number;
  durationSeconds: number;
  episodePercent: number;
  translationName?: string;
  totalEpisodes: number | null;
  completedEpisodes: number | null;
  remainingEpisodes: number | null;
  seriesProgressPercent: number | null;
  avgEpisodeMinutes: number;
  remainingMinutes: number | null;
  paceSource: 'series' | 'overall' | 'none';
  episodesPerDay: number | null;
  watchMinutesPerDay: number | null;
  estimatedDaysLeft: number | null;
  estimatedFinishDate: string | null;
  updatedAt: string;
}

export interface WatchHistoryEntry {
  mediaId: string;
  type: 'movie' | 'tv';
  titleRu: string;
  posterUrl: string;
  releaseYear: number;
  season: number;
  episode: number;
  watchSeconds: number;
  progressSeconds: number;
  durationSeconds: number;
  percent: number;
  isCompleted: boolean;
  lastWatchedAt: string;
}

export interface WatchHistoryDay {
  day: string;
  totalWatchSeconds: number;
  episodesCount: number;
  moviesCount: number;
  items: WatchHistoryEntry[];
}

export interface UserStatsSummary {
  days: 7 | 14 | 30 | 90 | 'all';
  totalWatchSeconds: number;
  periodWatchSeconds: number;
  todayWatchSeconds: number;
  todayEpisodes: number;
  todayMovies: number;
  periodEpisodes: number;
  periodMovies: number;
  activeDaysInPeriod: number;
  avgDailyWatchSeconds: number;
  avgCalendarDailyWatchSeconds: number;
  avgEpisodesPerActiveDay: number;
  streakDays: number;
}

export interface UserStatsData {
  summary: UserStatsSummary;
  daily: DailyStatPoint[];
  heatmap: DailyStatPoint[];
  seriesForecasts: SeriesForecastItem[];
  historyDays: WatchHistoryDay[];
}

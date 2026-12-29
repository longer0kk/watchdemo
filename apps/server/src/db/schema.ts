export interface UserDb {
  id: string;
  username: string;
  password_hash: string;
  role: 'admin' | 'user';
  created_at: number;
  token_version?: number;
  is_banned?: number;
  last_seen_at?: number | null;
  last_login_at?: number | null;
  last_ip?: string | null;
  // Накопленное время просмотра (по пульсам плеера)
  watch_seconds?: number;
}

export interface ActivityLogDb {
  id: number;
  event_type: string;
  user_id: string | null;
  username: string | null;
  ip: string | null;
  details: string | null;
  created_at: number;
}

export interface InviteDb {
  code: string;
  created_by: string;
  used_by: string | null;
  is_used: number;
  created_at: number;
  used_at: number | null;
}

export interface UserMediaStatusDb {
  id: string;
  user_id: string;
  media_id: string;
  status: 'watching' | 'planned' | 'completed' | 'dropped';
  current_season: number;
  current_episode: number;
  progress_seconds: number;
  duration_seconds: number;
  is_favorite: number;
  is_bookmarked: number;
  updated_at: number;
  // Метка авто-перехода на следующую серию (для игнорирования пульсов из титров)
  auto_advanced_at: number | null;
  // Синхронизация выбранной озвучки плеера между устройствами аккаунта
  translation_id?: string | null;
  translation_name?: string | null;
}

export interface WatchHistoryDb {
  id: number;
  user_id: string;
  day: string;
  media_id: string;
  season: number;
  episode: number;
  watch_seconds: number;
  progress_seconds: number;
  duration_seconds: number;
  is_completed: number;
  first_watched_at: number;
  last_watched_at: number;
}

// Один элемент блока «Хронология» на странице тайтла
export interface ChronologyEntry {
  // Идентификатор вида 'movie_<tmdbId>' | 'tv_<tmdbId>' — по нему работает переход
  id: string;
  tmdbId: number;
  type: 'movie' | 'tv';
  titleRu: string;
  titleOrig?: string;
  releaseYear?: number;
  releaseDate?: string;
  posterUrl?: string;
}

// Хронология вселенной/франшизы: элементы в порядке выхода (сериалы + фильмы)
export interface ChronologyInfo {
  franchise: string;
  items: ChronologyEntry[];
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
  // Рейтинги Кинопоиска и RT заполняются только реальными данными (KP/OMDb API),
  // иначе остаются undefined — фронтенд скрывает такие блоки
  ratingKp?: number;
  ratingImdb: number;
  ratingSource?: 'IMDb' | 'TMDB' | 'Каталог' | 'Оценка';
  detailsAt?: number;
  streamCheckedAt?: number;
  streamMissingAt?: number;
  ratingRt?: number;
  quality: string;
  durationMinutes: number;
  genres: string[];
  cast?: Array<{ name: string; character: string; avatarUrl?: string }>;
  trailerYoutubeKey?: string;
  seasonsData?: Array<{ seasonNumber: number; episodeCount: number; name?: string }>;
  // Заполняется только для страницы деталей (GET /api/media/:id), в кэш не пишется
  chronology?: ChronologyInfo;
}

export interface CachedMediaDb {
  id: string;
  tmdb_id: number;
  kp_id: number | null;
  imdb_id: string | null;
  type: string;
  title_ru: string;
  title_orig: string | null;
  poster_url: string;
  backdrop_url: string;
  overview: string;
  release_year: number;
  release_date: string | null;
  rating_kp: number | null;
  rating_imdb: number;
  rating_source: MediaItem['ratingSource'] | null;
  details_at: number | null;
  stream_checked_at: number | null;
  stream_missing_at: number | null;
  rating_rt: number | null;
  quality: string;
  duration_minutes: number;
  genres_json: string;
  cast_json: string | null;
  trailer_youtube_key: string | null;
  seasons_data_json: string | null;
  updated_at: number;
}


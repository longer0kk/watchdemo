import { AudioLanguage, MediaItem, StreamSeasonData, StreamTranslation, User, UserLists, UserMediaRecord, ReleasesData, UserStatsData } from '../types.js';
import { getSavedUiLanguage } from '../i18n.js';

type PlaybackRecord = Pick<UserMediaRecord,
  'status' | 'currentSeason' | 'currentEpisode' | 'progressSeconds' | 'durationSeconds' |
  'translationId' | 'translationName' | 'isBookmarked'
>;

const API_BASE = '/api';

export async function fetchApi<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'X-UI-Lang': getSavedUiLanguage(),
    ...(options.headers as Record<string, string> || {}),
  };

  // Content-Type только при наличии тела: пустой JSON на DELETE ломает парсер Fastify (400)
  if (options.body) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  const contentType = res.headers.get('content-type') || '';
  let data: any;
  if (contentType.includes('application/json')) {
    data = await res.json().catch(() => ({}));
  } else {
    const text = await res.text().catch(() => '');
    data = { error: text || `Ошибка сервера (${res.status})` };
  }

  if (!res.ok) {
    throw new Error(data.error || 'Ошибка запроса к серверу');
  }

  return data;
}

// Пул одновременных in-flight запросов getDetails для исключения дублирующих вызовов
const inFlightDetails = new Map<string, Promise<MediaItem>>();

function clearLegacyToken() {
  try { localStorage.removeItem('kinofil_token'); } catch {}
}

export const api = {
  // Аутентификация
  auth: {
    async register(username: string, password: string, inviteCode: string): Promise<{ user: User }> {
      const res = await fetchApi<{ user: User }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ username, password, inviteCode }),
      });
      clearLegacyToken();
      return res;
    },
    async login(username: string, password: string): Promise<{ user: User }> {
      const res = await fetchApi<{ user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      clearLegacyToken();
      return res;
    },
    async me(): Promise<{ user: User }> {
      return fetchApi<{ user: User }>('/auth/me');
    },
    async logout(): Promise<void> {
      clearLegacyToken();
      const result = await fetchApi<{ success: boolean }>('/auth/logout', {
        method: 'POST', signal: AbortSignal.timeout(10000),
      });
      if (!result.success) throw new Error('Выход не подтверждён');
    }
  },

  // Медиа каталог
  media: {
    async getTrending(type: 'all' | 'movie' | 'tv' = 'all', filter: 'trending' | 'new' | 'top' = 'trending', page: number = 1): Promise<MediaItem[]> {
      const res = await fetchApi<{ items: MediaItem[] }>(`/media/trending?type=${type}&filter=${filter}&page=${page}`);
      return res.items;
    },
    async discover(params: {
      type?: 'all' | 'movie' | 'tv';
      filter?: 'trending' | 'new' | 'top' | 'popularity';
      genre?: string;
      year?: string;
      yearFrom?: number | null;
      yearTo?: number | null;
      actor?: string;
      minRating?: number | null;
      maxRating?: number | null;
      page?: number;
    } = {}, signal?: AbortSignal): Promise<MediaItem[]> {
      const q = new URLSearchParams();
      if (params.type) q.set('type', params.type);
      if (params.filter) q.set('filter', params.filter);
      if (params.genre && params.genre !== 'Все') q.set('genre', params.genre);
      if (params.year && params.year !== 'Все года') q.set('year', params.year);
      if (typeof params.yearFrom === 'number' && params.yearFrom > 0) q.set('yearFrom', String(params.yearFrom));
      if (typeof params.yearTo === 'number' && params.yearTo > 0) q.set('yearTo', String(params.yearTo));
      if (params.actor && params.actor.trim()) q.set('actor', params.actor.trim());
      if (typeof params.minRating === 'number' && params.minRating > 0) q.set('minRating', String(params.minRating));
      if (typeof params.maxRating === 'number' && params.maxRating < 10) q.set('maxRating', String(params.maxRating));
      if (params.page && params.page > 1) q.set('page', String(params.page));

      const res = await fetchApi<{ items: MediaItem[] }>(`/media/discover?${q.toString()}`, { signal });
      return res.items;
    },
    async getRecommendations(signal?: AbortSignal): Promise<MediaItem[]> {
      const res = await fetchApi<{ items: MediaItem[] }>('/media/recommendations', { signal });
      return res.items;
    },
    async getReleases(type: 'all' | 'movie' | 'tv' = 'all', signal?: AbortSignal): Promise<ReleasesData> {
      return fetchApi<ReleasesData>(`/media/releases?type=${type}`, { signal });
    },
    async search(query: string, signal?: AbortSignal): Promise<MediaItem[]> {
      const res = await fetchApi<{ results: MediaItem[] }>(`/media/search?q=${encodeURIComponent(query)}`, { signal });
      return res.results;
    },
    async getActors(query?: string, signal?: AbortSignal): Promise<Array<{ name: string; avatarUrl?: string; knownFor?: string }>> {
      const q = query && query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
      const res = await fetchApi<{ actors: Array<{ name: string; avatarUrl?: string; knownFor?: string }> }>(`/media/actors${q}`, { signal });
      return res.actors || [];
    },
    async getRandom(params: {
      type: 'movie' | 'tv';
      genre?: string;
      minRating?: number | null;
      excludeWatched?: boolean;
      excludeIds?: string[];
    }, signal?: AbortSignal): Promise<MediaItem | null> {
      const q = new URLSearchParams();
      q.set('type', params.type);
      if (params.genre && params.genre !== 'Все') q.set('genre', params.genre);
      if (typeof params.minRating === 'number' && params.minRating > 0) q.set('minRating', String(params.minRating));
      if (params.excludeWatched === false) q.set('excludeWatched', '0');
      if (params.excludeIds && params.excludeIds.length > 0) q.set('excludeIds', params.excludeIds.join(','));
      const res = await fetchApi<{ item: MediaItem | null }>(`/media/random?${q.toString()}`, { signal });
      return res.item ?? null;
    },
    async getDetails(id: string): Promise<MediaItem> {
      const existing = inFlightDetails.get(id);
      if (existing) return existing;

      const promise = fetchApi<{ media: MediaItem }>(`/media/${id}`)
        .then((res) => res.media)
        .finally(() => {
          inFlightDetails.delete(id);
        });

      inFlightDetails.set(id, promise);
      return promise;
    },
    async getStream(params: {
      tmdbId?: number | string;
      imdbId?: string;
      kpId?: number | string;
      title?: string;
      titleOrig?: string;
      year?: number;
      type?: 'movie' | 'tv';
      season?: number;
      episode?: number;
      translation?: string;
      lang?: AudioLanguage;
      start?: number;
      mediaId?: string;
      retry?: boolean;
    }): Promise<{
      success: boolean;
      reason?: 'not_found' | 'temporary_error' | 'episode_unavailable';
      iframeUrl: string;
      translations: StreamTranslation[];
      availableLanguages: AudioLanguage[];
      activeLanguage?: AudioLanguage;
      requestedLanguage?: AudioLanguage;
      languageFallback?: boolean;
      quality?: string;
      isUhd?: boolean;
      durationMinutes?: number;
      source: string;
      seasons?: StreamSeasonData[];
      activeSeason?: number;
      activeEpisode?: number;
      activeTranslationId?: string;
    }> {
      const q = new URLSearchParams();
      if (params.tmdbId) q.set('tmdbId', String(params.tmdbId));
      if (params.imdbId) q.set('imdbId', params.imdbId);
      if (params.kpId) q.set('kpId', String(params.kpId));
      if (params.title) q.set('title', params.title);
      if (params.titleOrig) q.set('titleOrig', params.titleOrig);
      if (params.year) q.set('year', String(params.year));
      if (params.type) q.set('type', params.type);
      if (params.season) q.set('season', String(params.season));
      if (params.episode) q.set('episode', String(params.episode));
      if (params.translation) q.set('translation', params.translation);
      if (params.lang) q.set('lang', params.lang);
      if (params.start && params.start > 0) q.set('start', String(Math.floor(params.start)));
      if (params.mediaId) q.set('mediaId', params.mediaId);
      if (params.retry) q.set('retry', '1');

      const res = await fetchApi<{ stream: any }>(`/media/stream?${q.toString()}`);
      return res.stream;
    }
  },

  // Трекинг и личный кабинет
  tracking: {
    async sendProgress(event: {
      mediaId: string;
      playbackId: string;
      sequence: number;
      progressSeconds: number;
      durationSeconds: number;
      season?: number;
      episode?: number;
      translationId?: string;
      translationName?: string;
    }) {
      return fetchApi<{ success: boolean; ignored: boolean }>('/tracking/progress', {
        method: 'POST',
        body: JSON.stringify(event),
        signal: AbortSignal.timeout(10000),
      });
    },
    async toggleBookmark(mediaId: string, bookmarked?: boolean): Promise<{ status: string }> {
      return fetchApi<{ status: string }>('/tracking/bookmark', {
        method: 'POST',
        body: JSON.stringify({ mediaId, bookmarked }),
      });
    },
    async setStatus(mediaId: string, status: string) {
      return fetchApi('/tracking/status', {
        method: 'POST',
        body: JSON.stringify({ mediaId, status }),
      });
    },
    async getUserLists(): Promise<UserLists> {
      return fetchApi<UserLists>('/tracking/lists');
    },
    async getStatus(mediaId: string) {
      return fetchApi<{ record: PlaybackRecord | null }>(`/tracking/status/${mediaId}`, { signal: AbortSignal.timeout(10000) });
    },
    // Отметить "начал смотреть" — создает запись в "Смотрю сейчас", не сбрасывая прогресс
    async startWatching(mediaId: string): Promise<void> {
      await fetchApi('/tracking/start', {
        method: 'POST',
        body: JSON.stringify({ mediaId }),
      });
    },
    // Ручное редактирование записи списка
    async updateRecord(mediaId: string, data: {
      status: 'watching' | 'planned' | 'completed' | 'dropped';
      progressSeconds?: number;
      durationSeconds?: number;
      season?: number;
      episode?: number;
    }): Promise<void> {
      await fetchApi('/tracking/update', {
        method: 'POST',
        body: JSON.stringify({ mediaId, ...data }),
      });
    },
    // Удалить запись из списков
    async removeRecord(mediaId: string): Promise<void> {
      await fetchApi(`/tracking/${mediaId}`, { method: 'DELETE' });
    },
    // Личная статистика просмотров
    async getStats(days: number | 'all' = 30, signal?: AbortSignal): Promise<UserStatsData> {
      return fetchApi<UserStatsData>(`/tracking/stats?days=${days}`, { signal });
    }
  }
};

import { config } from '../config.js';
import {
  AudioLanguage,
  collectAvailableLanguages,
  detectTranslationLanguage,
  normalizeAudioLanguage,
  pickTranslationForLanguage,
} from './audioLanguage.js';

export type { AudioLanguage };
export { detectTranslationLanguage, normalizeAudioLanguage };

interface StreamResolveParams {
  retry?: boolean;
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
}

// Озвучка с ID балансера — позволяет предвыбрать её прямо в URL iframe (&translation=<id>)
export interface StreamTranslation {
  id: string;
  name: string;
  lang: AudioLanguage;
  quality?: string;
  isUhd?: boolean;
}

export interface StreamSeason {
  seasonNumber: number;
  episodeNumbers: number[];
}

export interface StreamResult {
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
  source: 'alloha' | 'none';
  seasons?: StreamSeason[];
  // Хронометраж от балансера (минуты) — оценка длительности для прогресса просмотра,
  // если плеер ещё не прислал точный duration
  durationMinutes?: number;
  activeSeason?: number;
  activeEpisode?: number;
  activeTranslationId?: string;
}

interface AllohaTranslationNode {
  translation?: string;
  name?: string;
  quality?: string;
  iframe?: string;
  uhd?: boolean;
}

interface AllohaResponse {
  status: 'success' | 'error' | 'not_found';
  error_info?: string;
  data?: {
    name?: string;
    original_name?: string;
    year?: number | string;
    category?: number | string;
    id_tmdb?: number | string;
    id_kp?: number | string;
    id_imdb?: string;
    iframe?: string;
    quality?: string;
    uhd?: boolean;
    // Хронометраж в минутах (для фильмов — длина фильма, для сериалов — серии)
    time?: number;
    translation?: string;
    translation_iframe?: Record<string, AllohaTranslationNode>;
    seasons?: Record<string, {
      iframe?: string;
      season?: number;
      episodes?: Record<string, {
        iframe?: string;
        episode?: number;
        translation?: Record<string, AllohaTranslationNode>;
      }>;
    }>;
  };
}

type AllohaData = NonNullable<AllohaResponse['data']>;
type LookupResult =
  | { data: AllohaData }
  | { reason: 'not_found' | 'temporary_error' | 'mismatch' };

const MAX_STREAM_CACHE_SIZE = 3000;
const allohaDataCache = new Map<string, { result: LookupResult; expiresAt: number }>();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const NOT_FOUND_TTL_MS = 2 * 60 * 60 * 1000;
const RETRY_DELAY_MS = 5000;

function setAllohaDataCache(key: string, result: LookupResult): void {
  if (allohaDataCache.size >= MAX_STREAM_CACHE_SIZE) {
    const oldestKey = allohaDataCache.keys().next().value;
    if (oldestKey) allohaDataCache.delete(oldestKey);
  }
  const ttl = 'data' in result ? CACHE_TTL_MS
    : result.reason === 'not_found' ? NOT_FOUND_TTL_MS : RETRY_DELAY_MS;
  allohaDataCache.set(key, { result, expiresAt: Date.now() + ttl });
}

const UA_HEADERS = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' };

function resolveTitleCacheKey(params: StreamResolveParams): string {
  return JSON.stringify([
    params.type, String(params.tmdbId ?? ''), params.imdbId, String(params.kpId ?? ''),
    params.year, params.title, params.titleOrig,
  ]);
}

export function normalizeTitle(s?: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function isAllohaTv(data: NonNullable<AllohaResponse['data']>): boolean {
  const cat = String(data.category ?? '').toLowerCase();
  if (cat === '2' || cat === 'serial' || cat === 'tv' || cat === 'tv_series' || cat === 'anime-serial') {
    return true;
  }
  return Boolean(data.seasons && Object.keys(data.seasons).length > 0);
}

type LookupSource = 'tmdb' | 'kp' | 'imdb' | 'name';

function isMatchingAllohaResult(data: AllohaData, params: StreamResolveParams, source: LookupSource): boolean {
  if (params.type && (params.type === 'tv') !== isAllohaTv(data)) return false;
  const year = Number(data.year);
  if (params.year && year > 0 && Math.abs(year - params.year) > 1) return false;

  // Проверяем все известные идентификаторы, независимо от способа поиска.
  if (params.tmdbId && data.id_tmdb && String(params.tmdbId) !== String(data.id_tmdb)) return false;
  if (params.kpId && data.id_kp && String(params.kpId) !== String(data.id_kp)) return false;
  if (params.imdbId && data.id_imdb && params.imdbId.toLowerCase() !== String(data.id_imdb).toLowerCase()) return false;

  if (source === 'name') {
    if (!params.type || !params.year || year !== params.year) return false;
    if (params.type === 'movie' && !['1', 'film', 'movie'].includes(String(data.category).toLowerCase())) return false;
    const wanted = [params.title, params.titleOrig].map(normalizeTitle).filter(Boolean);
    return [data.name, data.original_name].map(normalizeTitle).some(name => wanted.includes(name));
  }
  return true;
}

// Хронометраж балансера приходит строкой "ЧЧ:ММ" ("02:28") — переводим в минуты
function parseAllohaTime(raw: unknown): number | undefined {
  const s = String(raw ?? '').trim();
  const hm = s.match(/^(\d{1,3}):(\d{2})$/);
  if (hm) return Number(hm[1]) * 60 + Number(hm[2]);
  const hms = s.match(/^(\d{1,3}):(\d{2}):(\d{2})$/);
  if (hms) return Number(hms[1]) * 60 + Number(hms[2]);
  return undefined;
}

async function fetchAlloha(source: LookupSource, value: string): Promise<LookupResult> {
  try {
    const url = new URL('https://api.alloha.tv/');
    url.searchParams.set('token', config.allohaToken);
    url.searchParams.set(source, value);
    const res = await fetch(url.toString(), { headers: UA_HEADERS, signal: AbortSignal.timeout(2500) });
    if (!res.ok && res.status !== 404) return { reason: 'temporary_error' };
    const json = (await res.json()) as AllohaResponse;
    if (res.ok && json.status === 'success' && json.data?.iframe) return { data: json.data };
    // Только явное отсутствие видео можно запоминать надолго.
    if (json.status === 'not_found' || (json.status === 'error' &&
        /^(?:not[ _]found|(?:фильм|сериал|видео|контент) не найден[оа]?)[.!]?$/i.test(json.error_info?.trim() ?? ''))) {
      return { reason: 'not_found' };
    }
  } catch {
    // Таймаут, сетевая ошибка или некорректный JSON.
  }
  return { reason: 'temporary_error' };
}

async function lookupTitle(params: StreamResolveParams): Promise<LookupResult> {
  const attempts: [LookupSource, string][] = [];
  const tmdb = String(params.tmdbId ?? '').trim();
  const kp = String(params.kpId ?? '').trim();
  const imdb = String(params.imdbId ?? '').trim();
  if (/^\d{1,10}$/.test(tmdb)) attempts.push(['tmdb', tmdb]);
  if (/^\d{1,10}$/.test(kp)) attempts.push(['kp', kp]);
  if (/^tt\d{4,12}$/i.test(imdb)) attempts.push(['imdb', imdb]);
  if (params.type && params.year) {
    const names = [params.titleOrig, params.title].map(t => String(t ?? '').trim().slice(0, 150));
    for (const name of new Set(names)) {
      if (name) attempts.push(['name', name]);
    }
  }

  if (!attempts.length) return { reason: 'mismatch' };
  let temporaryError = false;
  let mismatch = false;
  for (const [source, value] of attempts) {
    const result = await fetchAlloha(source, value);
    if ('data' in result) {
      if (isMatchingAllohaResult(result.data, params, source)) return result;
      mismatch = true;
    } else if (result.reason === 'temporary_error') {
      temporaryError = true;
    }
  }
  if (temporaryError) return { reason: 'temporary_error' };
  return { reason: mismatch ? 'mismatch' : 'not_found' };
}

function movieTranslations(data: NonNullable<AllohaResponse['data']>): StreamTranslation[] {
  const dict = data.translation_iframe;
  if (dict && Object.keys(dict).length > 0) {
    return Object.entries(dict).map(([id, node]) => {
      const name = node.name || node.translation || `Озвучка ${id}`;
      return {
        id,
        name,
        lang: detectTranslationLanguage(name),
        quality: node.quality,
        isUhd: Boolean(node.uhd),
      };
    });
  }
  // Запасной вариант: только имена без ID
  return (data.translation || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .map((name, i) => ({
      id: String(i),
      name,
      lang: detectTranslationLanguage(name),
    }));
}

function tvSeasons(data: NonNullable<AllohaResponse['data']>): StreamSeason[] {
  if (!data.seasons) return [];
  return Object.entries(data.seasons)
    .map(([key, s]) => ({
      seasonNumber: Number(s.season ?? key),
      episodeNumbers: Object.keys(s.episodes || {}).map(Number)
        .filter(n => Number.isInteger(n) && n > 0).sort((a, b) => a - b),
    }))
    .filter(s => Number.isInteger(s.seasonNumber) && s.seasonNumber > 0 && s.episodeNumbers.length > 0)
    .sort((a, b) => a.seasonNumber - b.seasonNumber);
}

function episodeTranslations(
  data: NonNullable<AllohaResponse['data']>,
  season: number,
  episode: number,
): StreamTranslation[] {
  const seasonNode = data.seasons?.[String(season)];
  const episodeNode = seasonNode?.episodes?.[String(episode)];
  const dict = episodeNode?.translation;
  if (!dict) return [];
  return Object.entries(dict).map(([id, node]) => {
    const name = node.translation || node.name || `Озвучка ${id}`;
    return {
      id,
      name,
      lang: detectTranslationLanguage(name),
      quality: node.quality,
      isUhd: Boolean(node.uhd),
    };
  });
}

function unavailable(reason: NonNullable<StreamResult['reason']>): StreamResult {
  return { success: false, reason, iframeUrl: '', translations: [], availableLanguages: [], source: 'none' };
}

export async function resolveStream(params: StreamResolveParams): Promise<StreamResult> {
  const cacheKey = resolveTitleCacheKey(params);
  const cached = allohaDataCache.get(cacheKey);
  let result = cached && cached.expiresAt > Date.now() ? cached.result : undefined;
  if (!result || params.retry) {
    result = await lookupTitle(params);
    setAllohaDataCache(cacheKey, result);
  }
  if ('reason' in result) {
    return unavailable(result.reason === 'mismatch' ? 'not_found' : result.reason);
  }
  const { data } = result;

  const isTv = Boolean(data.seasons && Object.keys(data.seasons).length > 0);
  let iframeUrl = data.iframe!;
  let translations: StreamTranslation[] = movieTranslations(data);
  let seasons: StreamSeason[] | undefined;
  let activeSeason: number | undefined;
  let activeEpisode: number | undefined;
  let activeTranslationId: string | undefined;

  const cleanTr = params.translation ? String(params.translation).trim().replace(/^t/i, '') : '';
  const requestedLang = normalizeAudioLanguage(params.lang);
  let languageFallback = false;
  const startSec = params.start && Number.isFinite(params.start) && params.start > 5
    ? Math.floor(params.start)
    : 0;

  if (isTv) {
    seasons = tvSeasons(data);

    const selectedSeason = params.season
      ? seasons.find(s => s.seasonNumber === params.season)
      : seasons[0];
    if (!selectedSeason || (params.episode && !selectedSeason.episodeNumbers.includes(params.episode))) {
      return unavailable('episode_unavailable');
    }
    const season = selectedSeason.seasonNumber;
    const episode = params.episode || selectedSeason.episodeNumbers[0];

    activeSeason = season;
    activeEpisode = episode;
    const episodeNode = data.seasons?.[String(season)]?.episodes?.[String(episode)];
    const epTranslations = episodeTranslations(data, season, episode);
    if (epTranslations.length > 0) translations = epTranslations;

    const epDict = episodeNode?.translation;
    let selectedTrId: string | undefined;
    if (cleanTr && epDict?.[cleanTr]) {
      selectedTrId = cleanTr;
    } else if (requestedLang) {
      const preferred = pickTranslationForLanguage(translations, requestedLang);
      if (preferred) {
        selectedTrId = preferred.id;
      } else {
        languageFallback = true;
      }
    }

    const trNode = selectedTrId ? epDict?.[selectedTrId] : undefined;
    if (trNode?.iframe) {
      iframeUrl = trNode.iframe;
      activeTranslationId = selectedTrId;
    } else if (episodeNode?.iframe) {
      iframeUrl = episodeNode.iframe;
      if (selectedTrId) activeTranslationId = selectedTrId;
    } else if (selectedTrId) {
      activeTranslationId = selectedTrId;
    }

    try {
      const u = new URL(iframeUrl);
      u.searchParams.set('season', String(season));
      u.searchParams.set('episode', String(episode));
      if (selectedTrId) {
        u.searchParams.set('translation', selectedTrId);
        activeTranslationId = selectedTrId;
      }
      if (startSec > 0) {
        u.searchParams.set('start', String(startSec));
      }
      iframeUrl = u.toString();
    } catch {
      const sep = iframeUrl.includes('?') ? '&' : '?';
      iframeUrl += `${sep}season=${season}&episode=${episode}`;
    }
  } else {
    if (params.type === 'tv' && (params.season || params.episode)) return unavailable('episode_unavailable');
    const mvDict = data.translation_iframe;
    let selectedTrId: string | undefined;
    if (cleanTr && mvDict?.[cleanTr]) {
      selectedTrId = cleanTr;
    } else if (requestedLang) {
      const preferred = pickTranslationForLanguage(translations, requestedLang);
      if (preferred) {
        selectedTrId = preferred.id;
      } else {
        languageFallback = true;
      }
    }

    const trNode = selectedTrId ? mvDict?.[selectedTrId] : undefined;
    if (trNode?.iframe) {
      iframeUrl = trNode.iframe;
      activeTranslationId = selectedTrId;
    } else if (selectedTrId) {
      activeTranslationId = selectedTrId;
    }
    try {
      const u = new URL(iframeUrl);
      if (selectedTrId) {
        u.searchParams.set('translation', selectedTrId);
        activeTranslationId = selectedTrId;
      }
      if (startSec > 0) {
        u.searchParams.set('start', String(startSec));
      }
      iframeUrl = u.toString();
    } catch {}
  }

  const availableLanguages = collectAvailableLanguages(translations);
  const activeTranslation = activeTranslationId
    ? translations.find((t) => t.id === activeTranslationId)
    : undefined;
  const activeLanguage = activeTranslation?.lang
    ?? (data.translation ? detectTranslationLanguage(data.translation) : translations[0]?.lang);

  const anyUhd = Boolean(data.uhd) || translations.some((t) => t.isUhd);
  return {
    success: true,
    iframeUrl,
    translations,
    availableLanguages,
    activeLanguage,
    requestedLanguage: requestedLang,
    languageFallback: languageFallback || undefined,
    // Реальный максимум плеера Alloha: фиксированная лестница 360/480/720/1080,
    // 2160p добавляется только для тайтлов с флагом uhd. Ярлык источника
    // (WEB-DL/TS/...) с реальным разрешением не связан
    quality: anyUhd ? '2160p' : '1080p',
    isUhd: anyUhd,
    durationMinutes: parseAllohaTime(data.time),
    source: 'alloha',
    seasons,
    activeSeason,
    activeEpisode,
    activeTranslationId,
  };
}


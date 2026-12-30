import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Play,
  Film,
  Bookmark,
  Tv,
  CheckCircle,
  RotateCw,
  History,
  Languages
} from 'lucide-react';
import { AudioLanguage, MediaItem, ChronologyEntry, MediaListStatus, StreamSeasonData, StreamTranslation } from '../types.js';
import { api } from '../services/api.js';
import { useI18n } from '../i18n.js';

const AUDIO_LANG_STORAGE_KEY = 'watchdemo_audio_lang';

const AUDIO_LANGUAGE_OPTIONS: ReadonlyArray<{
  code: AudioLanguage;
  shortLabel: string;
  label: string;
}> = [
  { code: 'uk', shortLabel: 'Укр', label: 'Українська' },
  { code: 'en', shortLabel: 'Eng', label: 'English' },
  { code: 'ru', shortLabel: 'Рус', label: 'Русский' },
];

function getSavedAudioLanguage(): AudioLanguage {
  try {
    const saved = localStorage.getItem(AUDIO_LANG_STORAGE_KEY);
    if (saved === 'uk' || saved === 'en' || saved === 'ru') return saved;
  } catch {}
  return 'uk';
}

function saveAudioLanguage(lang: AudioLanguage): void {
  try {
    localStorage.setItem(AUDIO_LANG_STORAGE_KEY, lang);
  } catch {}
}

interface MovieDetailsViewProps {
  media: MediaItem;
  releaseTarget?: { season: number; episode: number };
  onBack: () => void;
  onOpenTrailer: (youtubeKey: string) => void;
  onOpenMedia?: (mediaId: string) => void;
  status?: MediaListStatus | null;
  onSetWatched?: () => void;
  onProgressUpdate?: () => void;
  isBookmarked?: boolean;
  onToggleBookmark?: () => void;
}

function parseTimeSaveSeconds(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  const s = String(raw ?? '').trim();
  const hms = s.match(/^(\d{1,3}):(\d{2}):(\d{2})$/);
  if (hms) return Number(hms[1]) * 3600 + Number(hms[2]) * 60 + Number(hms[3]);
  const ms = s.match(/^(\d{1,3}):(\d{2})$/);
  if (ms) return Number(ms[1]) * 60 + Number(ms[2]);
  return null;
}

function formatSyncTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${m}:${String(rem).padStart(2, '0')}`;
}

// Карточка рейтинга: если известна ссылка на страницу тайтла у агрегатора — рендерим <a>
const RatingCard: React.FC<{ href?: string | null; style: React.CSSProperties; children: React.ReactNode }> = ({ href, style, children }) => {
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" style={{ ...style, textDecoration: 'none' }}>
        {children}
      </a>
    );
  }
  return <div style={style}>{children}</div>;
};

// Строка блока «Хронология» — как в каталогах франшиз: номер, название, год справа
const ChronologyRow: React.FC<{
  entry: ChronologyEntry;
  index: number;
  isLast: boolean;
  isCurrent: boolean;
  onOpen: (mediaId: string) => void;
}> = ({ entry, index, isLast, isCurrent, onOpen }) => {
  const { t } = useI18n();
  const [hovered, setHovered] = useState(false);

  return (
    <div
      onClick={() => { if (!isCurrent) onOpen(entry.id); }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '14px',
        padding: '11px 12px',
        cursor: isCurrent ? 'default' : 'pointer',
        borderBottom: isLast ? 'none' : '1px dashed var(--border-subtle)',
        borderRadius: 'var(--radius-sm)',
        background: hovered && !isCurrent ? 'rgba(184, 50, 58, 0.08)' : 'transparent',
        transition: 'var(--transition)',
      }}
    >
      <span style={{
        minWidth: '20px',
        textAlign: 'right',
        fontSize: '13px',
        fontWeight: 700,
        color: isCurrent ? 'var(--accent)' : 'var(--text-muted)',
      }}>
        {index + 1}
      </span>
      <span style={{
        flex: 1,
        minWidth: 0,
        fontSize: '14px',
        fontWeight: isCurrent ? 700 : 500,
        color: isCurrent ? 'var(--accent)' : 'var(--text-primary)',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      }}>
        {entry.titleRu}
      </span>
      {isCurrent && (
        <span style={{
          fontSize: '10px',
          fontWeight: 700,
          color: 'var(--accent)',
          border: '1px solid rgba(184, 50, 58, 0.4)',
          background: 'rgba(184, 50, 58, 0.12)',
          padding: '2px 8px',
          borderRadius: 'var(--radius-full)',
          whiteSpace: 'nowrap',
        }}>
          {t('details.youAreHere')}
        </span>
      )}
      <span style={{
        fontSize: '13px',
        color: 'var(--text-muted)',
        fontVariantNumeric: 'tabular-nums',
        whiteSpace: 'nowrap',
      }}>
        {entry.releaseYear || '—'}
      </span>
    </div>
  );
};

// Компонент аватара актера с надежным fallback при ошибках загрузки
const ActorBadge: React.FC<{ actor: { name: string; character: string; avatarUrl?: string } }> = ({ actor }) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      background: 'rgba(255, 255, 255, 0.05)',
      padding: '5px 12px',
      borderRadius: 'var(--radius-sm)',
      border: '1px solid var(--border-subtle)',
    }}>
      {!imgFailed && actor.avatarUrl ? (
        <img
          src={actor.avatarUrl}
          alt={actor.name}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover' }}
        />
      ) : (
        <div style={{
          width: '32px',
          height: '32px',
          borderRadius: '50%',
          background: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-dark) 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#ffffff',
          fontSize: '12px',
          fontWeight: 700,
        }}>
          {actor.name.charAt(0)}
        </div>
      )}
      <div>
        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{actor.name}</div>
        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{actor.character}</div>
      </div>
    </div>
  );
};

export const MovieDetailsView: React.FC<MovieDetailsViewProps> = ({
  media,
  onBack,
  onOpenTrailer,
  onOpenMedia,
  status = null,
  onSetWatched,
  onProgressUpdate,
  releaseTarget,
  isBookmarked: bookmarked = false,
  onToggleBookmark,
}) => {
  const { lang, locale, t, translateGenre } = useI18n();
  const [currentMedia, setCurrentMedia] = useState<MediaItem>(media);

  useEffect(() => {
    setCurrentMedia(media);
    api.media.getDetails(media.id)
      .then((detailed) => {
        if (detailed) {
          setCurrentMedia((prev) => ({ ...prev, ...detailed }));
        }
      })
      .catch(() => {});
  }, [media.id, lang]);

  const activeMedia = currentMedia;

  // Переход между тайтлами (в т.ч. по клику из хронологии) — начинаем просмотр страницы сверху
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeMedia.id]);

  const [playerRefreshKey, setPlayerRefreshKey] = useState<number>(0);
  const [streamSelectionKey, setStreamSelectionKey] = useState<number>(0);
  const [preferredLang, setPreferredLang] = useState<AudioLanguage>(getSavedAudioLanguage);
  const manualSelectionRef = useRef<{
    lang?: AudioLanguage;
    translationId?: string;
    season?: number;
    episode?: number;
    start?: number;
  } | null>(null);

  // Состояние стрима из основного плеера Alloha (плеер №1 Kinojump).
  // Сезоны, серии и озвучки выбираются внутри самого плеера и синхронизируются с аккаунтом.
  const [streamData, setStreamData] = useState<{
    iframeUrl: string;
    translations: StreamTranslation[];
    availableLanguages: AudioLanguage[];
    activeLanguage?: AudioLanguage;
    requestedLanguage?: AudioLanguage;
    languageFallback?: boolean;
    quality?: string;
    isUhd?: boolean;
    durationMinutes?: number;
    source?: string;
    seasons?: StreamSeasonData[];
    activeSeason?: number;
    activeEpisode?: number;
    activeTranslationId?: string;
  } | null>(null);
  const [isLoadingStream, setIsLoadingStream] = useState<boolean>(true);
  const [streamError, setStreamError] = useState<'not_found' | 'episode_unavailable' | 'status_error' | 'error' | null>(null);

  // Живой индикатор синхронизированного состояния плеера с аккаунтом
  const [syncedInfo, setSyncedInfo] = useState<{
    season?: number;
    episode?: number;
    translationName?: string;
    progressSeconds?: number;
  } | null>(null);

  const [retryProgress, setRetryProgress] = useState<(() => void) | null>(null);
  const desiredEpisode = useRef(releaseTarget);
  const startFromFirst = useRef(false);

  const [posterError, setPosterError] = useState(false);

  // Фильм ещё не вышел: по точной дате премьеры или по году.
  // Невышедшие не запрашиваем вовсе — балансер может отдать чужой фильм под этим ID.
  const isNotReleased = activeMedia.releaseDate
    ? new Date(activeMedia.releaseDate).getTime() > Date.now()
    : (activeMedia.releaseYear || 0) > new Date().getFullYear();
  const releaseDateLabel = activeMedia.releaseDate
    ? new Date(activeMedia.releaseDate).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })
    : null;

  // Реф состояния плеера (текущий сезон, серия, озвучка, точный duration и таймкод)
  const playerStateRef = useRef<{
    season?: number;
    episode?: number;
    translationId?: string;
    translationName?: string;
    duration: number;
    currentTime: number;
  }>({ duration: 0, currentTime: 0 });
  const hasStartedPlaybackRef = useRef<boolean>(false);
  const loadedRefreshKey = useRef(0);
  const loadedSelectionKey = useRef(0);
  const initialSeekRef = useRef<number>(0);
  const lastPulseRef = useRef<{ at: number; time: number; season?: number; episode?: number; translationId?: string }>({
    at: 0,
    time: -1,
  });
  const lastApiPollRef = useRef<{ timeSaveAt: number; durationAt: number }>({ timeSaveAt: 0, durationAt: 0 });
  const onProgressUpdateRef = useRef(onProgressUpdate);
  onProgressUpdateRef.current = onProgressUpdate;

  // Резолв потока основного плеера Alloha с предварительной синхронизацией прогресса аккаунта с сервера
  useEffect(() => {
    const isRefresh = loadedRefreshKey.current !== playerRefreshKey;
    const isSelectionChange = loadedSelectionKey.current !== streamSelectionKey;
    // Дополнительные ID из запоздавшего ответа карточки не должны перезапускать воспроизведение.
    if (hasStartedPlaybackRef.current && !isRefresh && !isSelectionChange) return;
    loadedRefreshKey.current = playerRefreshKey;
    loadedSelectionKey.current = streamSelectionKey;
    const manualSelection = manualSelectionRef.current;
    manualSelectionRef.current = null;
    let cancelled = false;
    hasStartedPlaybackRef.current = false;
    initialSeekRef.current = 0;
    lastPulseRef.current = { at: 0, time: -1 };
    lastApiPollRef.current = { timeSaveAt: 0, durationAt: 0 };

    if (isNotReleased) {
      setStreamData(null);
      setIsLoadingStream(false);
      setStreamError('not_found');
      setSyncedInfo(null);
      return;
    }

    setIsLoadingStream(true);
    setStreamError(null);

    (async () => {
      // Запрашиваем актуальную запись аккаунта с сервера, чтобы на любом устройстве и после F5
      // открылись именно сохранённый сезон, серия, озвучка и секунда
      const statusRes = await api.tracking.getStatus(activeMedia.id).catch(() => null);
      if (cancelled) return;
      // Ошибка чтения позиции не означает, что пользователь смотрит впервые.
      if (!statusRes || !('record' in statusRes)) {
        setStreamError('status_error');
        setIsLoadingStream(false);
        return;
      }

      const rec = statusRes.record;
      const isTvMedia = activeMedia.type === 'tv' || activeMedia.id.startsWith('tv_');
      const hasPosition = rec && (rec.status !== 'planned' || rec.progressSeconds > 0 ||
        rec.currentSeason > 1 || rec.currentEpisode > 1);
      const savedSeason = hasPosition ? rec.currentSeason : undefined;
      const savedEpisode = hasPosition ? rec.currentEpisode : undefined;
      const target = desiredEpisode.current;
      const targetSeason = isTvMedia && !startFromFirst.current
        ? manualSelection?.season ?? target?.season ?? savedSeason
        : undefined;
      const targetEpisode = isTvMedia && !startFromFirst.current
        ? manualSelection?.episode ?? target?.episode ?? savedEpisode
        : undefined;
      const sameEpisode = !startFromFirst.current && (!target || (targetSeason === savedSeason && targetEpisode === savedEpisode));
      const targetTranslationId = manualSelection
        ? manualSelection.translationId
        : (rec?.translationId?.trim() || undefined);
      const targetLang = manualSelection?.lang ?? preferredLang;
      const savedTranslationName = rec?.translationName?.trim() || undefined;
      const savedProgress = rec?.progressSeconds ?? 0;
      const savedDuration = sameEpisode ? Number(rec?.durationSeconds ?? 0) : 0;
      const shouldSeek = sameEpisode && savedProgress > 5 && (rec?.status !== 'completed' || isTvMedia);
      const targetStart = manualSelection
        ? (manualSelection.start && manualSelection.start > 5 ? Math.floor(manualSelection.start) : undefined)
        : (shouldSeek ? Math.floor(savedProgress) : undefined);

      try {
        const data = await api.media.getStream({
          tmdbId: activeMedia.tmdbId,
          imdbId: activeMedia.imdbId,
          kpId: activeMedia.kpId,
          title: activeMedia.titleRu || activeMedia.titleOrig,
          titleOrig: activeMedia.titleOrig,
          year: activeMedia.releaseYear,
          type: activeMedia.type,
          mediaId: activeMedia.id,
          season: targetSeason,
          episode: targetEpisode,
          translation: targetTranslationId,
          lang: targetLang,
          start: targetStart,
          retry: isRefresh && playerRefreshKey > 0,
        });
        if (cancelled) return;

        if (data && data.iframeUrl) {
          setStreamData(data);
          const resolvedSeason = data.activeSeason ?? targetSeason;
          const resolvedEpisode = data.activeEpisode ?? targetEpisode;
          const resolvedTrId = data.activeTranslationId ?? targetTranslationId;
          const matchedTrName = resolvedTrId
            ? data.translations?.find((t) => t.id === resolvedTrId)?.name || savedTranslationName
            : savedTranslationName;

          initialSeekRef.current = targetStart || 0;
          playerStateRef.current = {
            season: resolvedSeason,
            episode: resolvedEpisode,
            translationId: resolvedTrId,
            translationName: matchedTrName,
            duration: savedDuration > 0 ? savedDuration : (data.durationMinutes || 0) * 60,
            currentTime: targetStart || 0,
          };

          setSyncedInfo(rec ? {
            season: isTvMedia ? savedSeason : undefined,
            episode: isTvMedia ? savedEpisode : undefined,
            translationName: savedTranslationName,
            progressSeconds: savedProgress,
          } : null);
        } else if (data?.reason === 'not_found' || data?.reason === 'episode_unavailable') {
          setStreamError(data.reason);
        } else {
          setStreamError('error');
        }
      } catch (err) {
        if (!cancelled) {
          console.warn('Ошибка загрузки потока Alloha:', err);
          setStreamError('error');
        }
      } finally {
        if (!cancelled) {
          setIsLoadingStream(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // Обновление личных списков во время просмотра не должно перезагружать iframe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeMedia.id,
    activeMedia.tmdbId,
    activeMedia.kpId,
    activeMedia.imdbId,
    isNotReleased,
    playerRefreshKey,
    streamSelectionKey,
  ]);

  const activeAudioLang: AudioLanguage = streamData?.activeLanguage ?? preferredLang;
  const translationsByLang: Record<AudioLanguage, StreamTranslation[]> = {
    uk: [],
    en: [],
    ru: [],
  };
  for (const tr of streamData?.translations || []) {
    translationsByLang[tr.lang].push(tr);
  }
  const activeLangTranslations = translationsByLang[activeAudioLang].length > 0
    ? translationsByLang[activeAudioLang]
    : (streamData?.translations || []);
  const activeLangMeta = AUDIO_LANGUAGE_OPTIONS.find((opt) => opt.code === activeAudioLang);

  const handleSelectLanguage = (lang: AudioLanguage) => {
    saveAudioLanguage(lang);
    setPreferredLang(lang);
    const candidates = translationsByLang[lang];
    const matched = candidates.find((t) => t.isUhd) ?? candidates[0];
    manualSelectionRef.current = {
      lang,
      translationId: matched?.id,
      season: playerStateRef.current.season,
      episode: playerStateRef.current.episode,
      start: playerStateRef.current.currentTime,
    };
    setStreamSelectionKey((prev) => prev + 1);
  };

  const handleSelectTranslation = (translationId: string) => {
    const matched = (streamData?.translations || []).find((t) => t.id === translationId);
    const nextLang = matched?.lang ?? preferredLang;
    if (matched) {
      saveAudioLanguage(matched.lang);
      setPreferredLang(matched.lang);
    }
    manualSelectionRef.current = {
      lang: nextLang,
      translationId,
      season: playerStateRef.current.season,
      episode: playerStateRef.current.episode,
      start: playerStateRef.current.currentTime,
    };
    setStreamSelectionKey((prev) => prev + 1);
  };

  const playerUrl = streamData?.iframeUrl || '';

  // Ссылки на карточках рейтингов — на страницу тайтла у соответствующего агрегатора
  const titleForSearch = activeMedia.titleOrig || activeMedia.titleRu;
  const imdbUrl = activeMedia.imdbId
    ? `https://www.imdb.com/title/${activeMedia.imdbId}/`
    : (activeMedia.ratingImdb ? `https://www.imdb.com/find/?q=${encodeURIComponent(titleForSearch)}` : null);
  const kpUrl = activeMedia.kpId
    ? `https://www.kinopoisk.ru/film/${activeMedia.kpId}/`
    : (activeMedia.ratingKp ? `https://www.kinopoisk.ru/index.php?what=mysearch&query=${encodeURIComponent(titleForSearch)}` : null);
  const rtUrl = titleForSearch
    ? `https://www.rottentomatoes.com/search?search=${encodeURIComponent(titleForSearch)}`
    : null;
  const watched = status === 'completed';

  // Реф на iframe плеера — для двустороннего обмена командами postMessage с Alloha
  const playerFrameRef = useRef<HTMLIFrameElement | null>(null);

  // Двусторонний протокол postMessage с плеером Alloha:
  // 1) Принимаем события 'play', 'pause', 'seek', 'timeupdate', 'duration', 'getTimeSave'.
  // 2) В "Смотрю сейчас" тайтл добавляется ТОЛЬКО после реального запуска воспроизведения ('play' или timeupdate > 0).
  // 3) Опрашиваем у плеера {"api":"getTimeSave"} и {"api":"duration"}, получая точный сезон,
  //    серию, выбранную озвучку (idTranslation/translation) и точную длительность серии/фильма.
  const playerOriginRef = useRef<string>('');
  playerOriginRef.current = playerUrl ? (() => {
    try {
      return new URL(playerUrl, window.location.href).origin;
    } catch {
      return '';
    }
  })() : '';
  useEffect(() => {
    const sendPlayerCommand = (payload: Record<string, unknown>) => {
      const win = playerFrameRef.current?.contentWindow;
      const origin = playerOriginRef.current;
      if (!win || !origin) return;
      try {
        win.postMessage(JSON.stringify(payload), origin);
      } catch {}
    };

    const playbackId = crypto.getRandomValues(new Uint32Array(4)).join('-');
    let sequence = 0;
    let confirmedSequence = 0;
    let active = true;
    let refreshLists = true;

    const flushProgress = (currentTime: number, force: boolean) => {
      if (!hasStartedPlaybackRef.current) return;
      const cleanTime = Math.max(0, Math.floor(currentTime));
      if (cleanTime <= 0 && !force) return;
      desiredEpisode.current = undefined;
      startFromFirst.current = false;
      const st = playerStateRef.current;
      const now = Date.now();
      const last = lastPulseRef.current;
      const changed = st.season !== last.season || st.episode !== last.episode || st.translationId !== last.translationId;
      if (!force && !changed && now - last.at < 10000 && Math.abs(cleanTime - last.time) < 15) return;

      lastPulseRef.current = {
        at: now, time: cleanTime, season: st.season, episode: st.episode, translationId: st.translationId,
      };
      if (changed) refreshLists = true;
      const event = {
        mediaId: activeMedia.id,
        playbackId,
        sequence: ++sequence,
        progressSeconds: cleanTime,
        durationSeconds: st.duration,
        season: st.season,
        episode: st.episode,
        translationId: st.translationId,
        translationName: st.translationName,
      };

      // Повтор отправляет тот же снимок и номер события, даже если плеер уже на паузе.
      const save = async () => {
        if (!active || event.sequence !== sequence) return;
        setRetryProgress(null);
        try {
          const result = await api.tracking.sendProgress(event);
          if (!result.success) throw new Error('Сохранение не подтверждено');
          if (!active || event.sequence <= confirmedSequence) return;
          if (result.ignored && event.sequence !== sequence) return;
          confirmedSequence = event.sequence;
          setSyncedInfo(event);
          if (refreshLists && event.sequence === sequence) {
            refreshLists = false;
            onProgressUpdateRef.current?.();
          }
        } catch {
          if (active && event.sequence === sequence) setRetryProgress(() => save);
        }
      };
      void save();
    };

    const handleMessage = (event: MessageEvent) => {
      if (!playerOriginRef.current || event.origin !== playerOriginRef.current ||
          event.source !== playerFrameRef.current?.contentWindow) return;
      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (!data || typeof data !== 'object') return;

        // 1. Ответ на {"api":"duration"} — точная длительность текущей серии/фильма в секундах
        if (data.event === 'duration') {
          const dur = Number(data.time);
          if (Number.isFinite(dur) && dur > 0) {
            playerStateRef.current.duration = Math.floor(dur);
          }
          return;
        }

        // 2. Ответ на {"api":"getTimeSave"} — точный сезон, серия и выбранная озвучка внутри Alloha
        if (data.event === 'getTimeSave' && data.status === 'success' && data.saveInfo) {
          if (!hasStartedPlaybackRef.current) return;
          const info = data.saveInfo;
          const savedSec = parseTimeSaveSeconds(info.time);
          const curTime = playerStateRef.current.currentTime;

          // Убеждаемся, что запись в localStorage плеера относится к текущему воспроизведению (>5 с)
          if (curTime > 5 && (savedSec === null || Math.abs(savedSec - curTime) <= 20)) {
            const rawSeason = Number(info.serial?.season);
            const rawEpisode = Number(info.serial?.episode);
            const rawTrId = String(info.idTranslation || '').replace(/^t/i, '').trim();
            const rawTrName = String(info.translation || '').trim();

            const prev = playerStateRef.current;
            const nextSeason = Number.isFinite(rawSeason) && rawSeason > 0 ? rawSeason : prev.season;
            const nextEpisode = Number.isFinite(rawEpisode) && rawEpisode > 0 ? rawEpisode : prev.episode;
            const nextTrId = rawTrId || prev.translationId;
            const nextTrName = rawTrName || prev.translationName;

            const episodeChanged = nextSeason !== prev.season || nextEpisode !== prev.episode;
            const voiceChanged = nextTrId !== prev.translationId;

            playerStateRef.current.season = nextSeason;
            playerStateRef.current.episode = nextEpisode;
            playerStateRef.current.translationId = nextTrId;
            playerStateRef.current.translationName = nextTrName;

            if (episodeChanged) {
              playerStateRef.current.duration = 0;
              sendPlayerCommand({ api: 'duration' });
            }
            if (episodeChanged || voiceChanged || lastPulseRef.current.season !== nextSeason || lastPulseRef.current.episode !== nextEpisode) {
              flushProgress(curTime, true);
            }
          }
          return;
        }

        // 3. Событие старта воспроизведения ('play')
        if (data.event === 'play') {
          const t = Number(data.time ?? 0);
          hasStartedPlaybackRef.current = true;
          if (Number.isFinite(t) && t > 0) {
            playerStateRef.current.currentTime = t;
          }

          // Если плеер стартовал с нуля, но для этой серии был сохранён таймкод — перематываем
          if (initialSeekRef.current > 5 && (!Number.isFinite(t) || t < 3)) {
            const targetSeek = initialSeekRef.current;
            initialSeekRef.current = 0;
            sendPlayerCommand({ api: 'seek', value: targetSeek });
            playerStateRef.current.currentTime = targetSeek;
          }

          sendPlayerCommand({ api: 'duration' });
          if (playerStateRef.current.currentTime > 5) {
            sendPlayerCommand({ api: 'getTimeSave' });
          }

          flushProgress(playerStateRef.current.currentTime, true);
          return;
        }

        // 4. Пауза или перемотка — сразу сохраняем точную позицию на сервер
        if (data.event === 'pause' || data.event === 'seek') {
          const t = Number(data.time ?? playerStateRef.current.currentTime);
          if (!hasStartedPlaybackRef.current) return;
          if (Number.isFinite(t) && t >= 0) {
            playerStateRef.current.currentTime = t;
          }
          if (playerStateRef.current.currentTime > 5) {
            sendPlayerCommand({ api: 'getTimeSave' });
          }
          flushProgress(playerStateRef.current.currentTime, true);
          return;
        }

        // 5. Периодический пульс времени воспроизведения ('timeupdate')
        if (data.event === 'timeupdate' || data.type === 'player:timeupdate') {
          const currentTime = Number(data.currentTime ?? data.time);
          // Игнорируем нулевые тики до фактического запуска плеера, чтобы открытие страницы
          // не добавляло фильм в "Смотрю сейчас"
          if (!Number.isFinite(currentTime) || currentTime <= 0) return;
          if ((desiredEpisode.current || startFromFirst.current) && !hasStartedPlaybackRef.current) return;

          hasStartedPlaybackRef.current = true;
          playerStateRef.current.currentTime = currentTime;

          if (initialSeekRef.current > 5 && currentTime < 3) {
            const targetSeek = initialSeekRef.current;
            initialSeekRef.current = 0;
            sendPlayerCommand({ api: 'seek', value: targetSeek });
            return;
          } else if (currentTime >= 5) {
            initialSeekRef.current = 0;
          }

          const inlineSeason = Number(data.season);
          const inlineEpisode = Number(data.episode);
          const state = playerStateRef.current;
          if (Number.isInteger(inlineSeason) && inlineSeason > 0 && inlineSeason !== state.season) {
            state.season = inlineSeason;
            state.duration = 0;
          }
          if (Number.isInteger(inlineEpisode) && inlineEpisode > 0 && inlineEpisode !== state.episode) {
            state.episode = inlineEpisode;
            state.duration = 0;
          }
          const playerDuration = Number(data.duration);
          if (Number.isFinite(playerDuration) && playerDuration > 0) {
            playerStateRef.current.duration = Math.floor(playerDuration);
          }

          const now = Date.now();
          if (playerStateRef.current.duration <= 0 || now - lastApiPollRef.current.durationAt > 15000) {
            lastApiPollRef.current.durationAt = now;
            sendPlayerCommand({ api: 'duration' });
          }
          if (currentTime > 5 && now - lastApiPollRef.current.timeSaveAt > 4000) {
            lastApiPollRef.current.timeSaveAt = now;
            sendPlayerCommand({ api: 'getTimeSave' });
          }

          flushProgress(currentTime, false);
        }
      } catch {}
    };

    window.addEventListener('message', handleMessage);
    return () => {
      active = false;
      window.removeEventListener('message', handleMessage);
    };
  }, [activeMedia.id]);

  return (
    <div style={{ paddingBottom: '60px', animation: 'fadeIn 0.25s ease' }}>
      {/* Кнопка "Назад в каталог" */}
      <button
        onClick={onBack}
        className="btn-secondary"
        style={{ marginBottom: '24px', padding: '8px 16px' }}
      >
        <ArrowLeft size={16} />
        <span>{t('details.back')}</span>
      </button>

      {/* 2.2 Hero-блок страницы фильма / сериала */}
      <div style={{
        position: 'relative',
        borderRadius: 'var(--radius-lg)',
        overflow: 'hidden',
        border: '1px solid var(--border-subtle)',
        marginBottom: '36px',
        backgroundColor: '#121217',
        backgroundImage: activeMedia.backdropUrl ? `url(${activeMedia.backdropUrl})` : 'none',
        backgroundPosition: 'top center',
        backgroundSize: 'cover',
        boxShadow: 'var(--shadow-card)',
      }}>
        {/* Затемняющие подложки */}
        <div style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(0deg, #09090b 12%, rgba(9, 9, 11, 0.74) 55%, rgba(9, 9, 11, 0.22) 100%)',
        }} />
        <div style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(circle at 25% 40%, rgba(9, 9, 11, 0.45) 0%, rgba(9, 9, 11, 0.80) 100%)',
        }} />

        {/* Контент Hero блока */}
        <div className="detail-hero" style={{
          position: 'relative',
          zIndex: 10,
          display: 'flex',
          gap: 'clamp(20px, 3vw, 36px)',
          padding: 'clamp(20px, 3vw, 40px)',
          alignItems: 'flex-start',
        }}>
          {/* Крупный постер 2:3 */}
          <div className="detail-hero-poster" style={{
            width: 'clamp(180px, 20vw, 260px)',
            flexShrink: 0,
            borderRadius: 'var(--radius-md)',
            overflow: 'hidden',
            boxShadow: 'var(--shadow-hover)',
            border: '1px solid var(--border-highlight)',
            aspectRatio: '2 / 3',
            backgroundColor: '#141417',
          }}>
            {!posterError && activeMedia.posterUrl ? (
              <img
                src={activeMedia.posterUrl}
                alt={activeMedia.titleRu}
                decoding="async"
                onError={() => setPosterError(true)}
                style={{ width: '100%', height: '100%', display: 'block', objectFit: 'cover' }}
              />
            ) : (
              <div style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '20px',
                textAlign: 'center',
                background: 'linear-gradient(135deg, #1e1e28 0%, #111116 100%)',
              }}>
                <Film size={36} color="var(--accent)" style={{ marginBottom: '12px' }} />
                <div style={{ fontSize: '16px', fontWeight: 700, color: '#ffffff' }}>{activeMedia.titleRu}</div>
              </div>
            )}
          </div>

          {/* Информационный столбец */}
          <div className="detail-hero-info" style={{ flex: 1, minWidth: 0 }}>
            <h1 className="detail-title" style={{
              fontFamily: 'var(--font-heading)',
              fontSize: 'clamp(24px, 2.6vw, 36px)',
              fontWeight: 800,
              color: '#ffffff',
              lineHeight: 1.2,
              marginBottom: '6px',
            }}>
              {activeMedia.titleRu}
            </h1>

            <div style={{ fontSize: '16px', color: 'var(--text-muted)', marginBottom: '16px' }}>
              {activeMedia.titleOrig} • {activeMedia.releaseYear} • {activeMedia.durationMinutes} {t('common.min')} • {activeMedia.genres.map(translateGenre).join(', ')}
            </div>

            {/* Блок рейтингов: показываем только реально полученные значения,
                без подстановки фиктивных «запасных» цифр */}
            {(activeMedia.ratingKp || activeMedia.ratingImdb || activeMedia.ratingRt) ? (
            <div className="detail-ratings" style={{
              display: 'flex',
              gap: '12px',
              flexWrap: 'wrap',
              marginBottom: '24px',
            }}>
              {/* Кинопоиск */}
              {activeMedia.ratingKp != null && activeMedia.ratingKp > 0 && (
                <RatingCard href={kpUrl} style={{
                  background: 'rgba(249, 115, 22, 0.12)',
                  border: '1px solid rgba(249, 115, 22, 0.35)',
                  padding: '8px 14px',
                  borderRadius: 'var(--radius-md)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}>
                  <span className="rating-label-kp" style={{
                    color: 'var(--kp-color)',
                    fontWeight: 800,
                    fontSize: '11px',
                    letterSpacing: '0.5px',
                    textTransform: 'uppercase',
                  }}>
                    {t('common.kp')}
                  </span>
                  <span className="rating-val" style={{ fontSize: '18px', fontWeight: 800, color: '#ffffff' }}>
                    {activeMedia.ratingKp}
                  </span>
                </RatingCard>
              )}

              {/* IMDb */}
              {activeMedia.ratingImdb > 0 && (
                <RatingCard href={imdbUrl} style={{
                  background: 'rgba(234, 179, 8, 0.12)',
                  border: '1px solid rgba(234, 179, 8, 0.35)',
                  padding: '8px 14px',
                  borderRadius: 'var(--radius-md)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}>
                  <span className="rating-label-imdb" style={{
                    background: 'var(--imdb-color)',
                    color: '#000000',
                    fontWeight: 900,
                    fontSize: '11px',
                    padding: '2px 4px',
                    borderRadius: '3px',
                  }}>
                    IMDb
                  </span>
                  <span className="rating-val" style={{ fontSize: '18px', fontWeight: 800, color: '#ffffff' }}>
                    {activeMedia.ratingImdb}
                  </span>
                </RatingCard>
              )}

              {/* Rotten Tomatoes */}
              {activeMedia.ratingRt != null && activeMedia.ratingRt > 0 && (
                <RatingCard href={rtUrl} style={{
                  background: 'rgba(239, 68, 68, 0.12)',
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  padding: '8px 14px',
                  borderRadius: 'var(--radius-md)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}>
                  <span className="rating-label-rt" style={{
                    color: 'var(--rt-color)',
                    fontWeight: 800,
                    fontSize: '11px',
                  }}>
                    🍅 Tomatometer
                  </span>
                  <span className="rating-val" style={{ fontSize: '18px', fontWeight: 800, color: '#ffffff' }}>
                    {activeMedia.ratingRt}%
                  </span>
                </RatingCard>
              )}
            </div>
            ) : null}

            {/* Синопсис */}
            <p className="detail-overview" style={{
              fontSize: '15px',
              color: 'var(--text-secondary)',
              lineHeight: 1.65,
              marginBottom: '24px',
              maxWidth: '820px',
            }}>
              {activeMedia.overview}
            </p>

            {/* В главных ролях */}
            {activeMedia.cast && activeMedia.cast.length > 0 && (
              <div style={{ marginBottom: '28px' }}>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  {t('details.cast')}
                </div>
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  {activeMedia.cast.slice(0, 6).map((actor, idx) => (
                    <ActorBadge key={idx} actor={actor} />
                  ))}
                </div>
              </div>
            )}

            {/* Кнопки управления */}
            <div className="detail-actions" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <button
                onClick={() => {
                  const playerEl = document.getElementById('player-section');
                  if (playerEl) playerEl.scrollIntoView({ behavior: 'smooth' });
                }}
                className="btn-primary detail-action-watch"
                style={{ padding: '12px 24px' }}
              >
                <Play size={18} fill="currentColor" />
                <span>{t('common.watchOnline')}</span>
              </button>

              {activeMedia.trailerYoutubeKey && (
                <button
                  onClick={() => onOpenTrailer(activeMedia.trailerYoutubeKey!)}
                  className="btn-secondary detail-action-sub"
                  style={{ padding: '12px 20px' }}
                >
                  <Film size={18} />
                  <span>{t('common.watchTrailer')}</span>
                </button>
              )}

              <button
                onClick={onToggleBookmark}
                className="btn-secondary detail-action-sub"
                style={{
                  padding: '12px 18px',
                  color: bookmarked ? 'var(--accent)' : 'inherit',
                  borderColor: bookmarked ? 'var(--accent)' : 'var(--border-subtle)',
                }}
              >
                <Bookmark size={18} fill={bookmarked ? 'currentColor' : 'none'} />
                <span>{bookmarked ? t('details.inBookmarks') : t('status.planned')}</span>
              </button>

              {/* «Просмотрено»: сразу ставит статус, без цепочки «буду смотреть → просмотрено» */}
              {onSetWatched && (
                <button
                  onClick={onSetWatched}
                  className="btn-secondary detail-action-sub"
                  style={{
                    padding: '12px 18px',
                    color: watched ? 'var(--green)' : 'inherit',
                    borderColor: watched ? 'var(--green)' : 'var(--border-subtle)',
                  }}
                  title={watched ? t('details.unmarkWatchedTitle') : t('details.markWatchedTitle')}
                >
                  <CheckCircle size={18} fill={watched ? 'currentColor' : 'none'} />
                  <span>{watched ? t('details.watched') : t('details.markWatched')}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2.2 Блок плеера с переключателем источников */}
      <div id="player-section" style={{
        background: 'var(--bg-surface)',
        borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--border-subtle)',
        padding: '28px',
        boxShadow: 'var(--shadow-card)',
      }}>
        {/* Заголовок секции онлайн-просмотра */}
        <div className="player-section-header" style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '16px',
          paddingBottom: '12px',
          borderBottom: '1px solid var(--border-subtle)',
          flexWrap: 'wrap',
          gap: '12px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
            <Tv size={18} color="var(--accent)" />
            <span>{t('details.onlinePlayer')}</span>
          </div>
        </div>
          <div>
            {/* Информационная строка плеера: источник + синхронизация + управление */}
            <div className="player-toolbar" style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-md)',
              padding: '10px 14px',
              marginBottom: '16px',
              flexWrap: 'wrap',
              gap: '10px',
            }}>
              <div className="player-toolbar-meta" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', minWidth: 0, flex: 1 }}>
                <span className="player-source-badge" style={{
                  fontSize: '13px',
                  fontWeight: 700,
                  color: '#ffffff',
                  background: 'var(--accent)',
                  padding: '4px 12px',
                  borderRadius: 'var(--radius-sm)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  flexShrink: 0,
                }}>
                  🎬 Alloha{streamData?.quality ? ` · ${streamData.quality}` : ''}
                </span>
                {syncedInfo && (syncedInfo.season || syncedInfo.translationName || (syncedInfo.progressSeconds ?? 0) > 0) && (
                  <span className="player-sync-badge" style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    color: 'var(--accent-soft)',
                    background: 'rgba(184, 50, 58, 0.14)',
                    border: '1px solid rgba(184, 50, 58, 0.35)',
                    padding: '4px 10px',
                    borderRadius: 'var(--radius-sm)',
                    maxWidth: '100%',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}>
                    {t('details.saved')} {[
                      syncedInfo.season && syncedInfo.episode ? `S${syncedInfo.season}:E${syncedInfo.episode}` : null,
                      syncedInfo.translationName || null,
                      syncedInfo.progressSeconds ? formatSyncTime(syncedInfo.progressSeconds) : null,
                    ].filter(Boolean).join(' · ')}
                  </span>
                )}
              </div>

              {/* Управление плеером: обновить поток */}
              <div className="player-toolbar-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                <button
                  onClick={() => setPlayerRefreshKey(prev => prev + 1)}
                  className="btn-secondary player-refresh-btn"
                  style={{ padding: '6px 12px', fontSize: '12px' }}
                  title={t('details.refreshTitle')}
                >
                  <RotateCw size={14} />
                  <span>{t('common.refresh')}</span>
                </button>
              </div>
            </div>

            {streamData && !isNotReleased && !streamError && (
              <div
                className="player-audio-bar"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '10px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  padding: '10px 14px',
                  marginBottom: '16px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '12px',
                    fontWeight: 600,
                    color: 'var(--text-secondary)',
                    marginRight: '2px',
                  }}>
                    <Languages size={14} color="var(--accent)" />
                    {t('details.audioLabel')}
                  </span>
                  {AUDIO_LANGUAGE_OPTIONS.map((opt) => {
                    const count = translationsByLang[opt.code].length;
                    const isAvailable = count > 0;
                    const isActive = activeAudioLang === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        disabled={!isAvailable}
                        onClick={() => handleSelectLanguage(opt.code)}
                        title={
                          isAvailable
                            ? `${opt.label} (${count})`
                            : t('details.audioUnavailable', { label: opt.label })
                        }
                        style={{
                          padding: '5px 12px',
                          borderRadius: 'var(--radius-sm)',
                          fontSize: '12px',
                          fontWeight: 700,
                          border: isActive
                            ? '1px solid var(--accent)'
                            : '1px solid var(--border-subtle)',
                          background: isActive
                            ? 'var(--accent)'
                            : 'rgba(255, 255, 255, 0.04)',
                          color: isActive
                            ? '#ffffff'
                            : isAvailable
                              ? 'var(--text-primary)'
                              : 'var(--text-muted)',
                          opacity: isAvailable ? 1 : 0.45,
                          cursor: isAvailable ? 'pointer' : 'not-allowed',
                          transition: 'var(--transition)',
                        }}
                      >
                        {opt.shortLabel}
                        {isAvailable ? ` · ${count}` : ''}
                      </button>
                    );
                  })}
                  {streamData.languageFallback && (
                    <span style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      color: '#fbbf24',
                      background: 'rgba(245, 158, 11, 0.12)',
                      border: '1px solid rgba(245, 158, 11, 0.35)',
                      padding: '4px 9px',
                      borderRadius: 'var(--radius-sm)',
                    }}>
                      {t('details.audioFallback', {
                        lang: AUDIO_LANGUAGE_OPTIONS.find((o) => o.code === streamData.requestedLanguage)?.shortLabel ?? '',
                        active: activeLangMeta?.shortLabel ?? activeAudioLang.toUpperCase(),
                      })}
                    </span>
                  )}
                </div>

                {activeLangTranslations.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <label
                      htmlFor="audio-translation-select"
                      style={{ fontSize: '12px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}
                    >
                      {t('details.studioLabel')}
                    </label>
                    <select
                      id="audio-translation-select"
                      value={streamData.activeTranslationId ?? activeLangTranslations[0]?.id ?? ''}
                      onChange={(e) => handleSelectTranslation(e.target.value)}
                      style={{
                        background: 'var(--bg-input)',
                        color: 'var(--text-primary)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-sm)',
                        padding: '5px 10px',
                        fontSize: '12px',
                        fontFamily: 'inherit',
                        maxWidth: '240px',
                        cursor: 'pointer',
                        outline: 'none',
                      }}
                    >
                      {activeLangTranslations.map((tr) => (
                        <option key={tr.id} value={tr.id}>
                          {tr.name}{tr.isUhd ? ' (4K)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            {retryProgress && (
              <div role="alert" style={{ marginBottom: 12 }}>
                {t('details.saveFailed')}{' '}
                <button className="btn-secondary" onClick={retryProgress}>{t('details.saveRetry')}</button>
              </div>
            )}
            {/* Сам плеер */}
            <div className="player-box" style={{
              width: '100%',
              aspectRatio: '16 / 9',
              minHeight: 'clamp(240px, 40vw, 480px)',
              maxHeight: '75vh',
              backgroundColor: '#09090b',
              borderRadius: 'var(--radius-md)',
              overflow: 'hidden',
              border: '1px solid var(--border-highlight)',
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.9)',
              position: 'relative',
            }}>
              {isLoadingStream || streamError || !playerUrl ? (
                <div style={{
                  width: '100%',
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'linear-gradient(180deg, rgba(24, 24, 28, 0.95) 0%, rgba(15, 15, 18, 0.98) 100%)',
                  padding: '32px',
                  textAlign: 'center',
                  gap: '18px',
                }}>
                  {streamError === 'episode_unavailable' ? (
                    <>
                      <h2>{t('details.episodeUnavailable')}</h2>
                      <button className="btn-primary" onClick={() => {
                        startFromFirst.current = true;
                        setPlayerRefreshKey(prev => prev + 1);
                      }}>{t('details.openFirstEpisode')}</button>
                    </>
                  ) : streamError === 'not_found' ? (
                    <>
                      <div style={{ fontSize: '48px' }}>{isNotReleased ? '🍿' : '📡'}</div>
                      <div style={{ maxWidth: '560px' }}>
                        <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#ffffff', marginBottom: '10px' }}>
                          {isNotReleased ? t('details.notReleasedTitle') : t('details.videoNotFoundTitle')}
                        </h2>
                        <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                          {isNotReleased
                            ? t('details.notReleasedBody', { title: activeMedia.titleRu || activeMedia.titleOrig, date: releaseDateLabel ? ` — ${releaseDateLabel}` : '' })
                            : t('details.videoNotFoundBody')}
                        </p>
                      </div>
                      {isNotReleased && (
                        <div style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '8px',
                          background: 'rgba(184, 50, 58, 0.15)',
                          border: '1px solid rgba(184, 50, 58, 0.4)',
                          padding: '6px 16px',
                          borderRadius: '20px',
                          fontSize: '13px',
                          fontWeight: 700,
                          color: 'var(--accent)',
                        }}>
                          📅 {releaseDateLabel || t('details.premiereYear', { year: activeMedia.releaseYear })}
                        </div>
                      )}
                    </>
                  ) : streamError === 'error' || streamError === 'status_error' ? (
                    <>
                      <div style={{ fontSize: '40px' }}>📡</div>
                      <div>
                        <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#ffffff', marginBottom: '8px' }}>
                          {streamError === 'status_error' ? t('details.statusErrorTitle') : t('details.sourceErrorTitle')}
                        </h2>
                        <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.6, maxWidth: '520px' }}>
                          {streamError === 'status_error'
                            ? t('details.statusErrorBody')
                            : t('details.sourceErrorBody')}
                        </p>
                      </div>
                      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
                        <button
                          onClick={() => setPlayerRefreshKey(prev => prev + 1)}
                          className="btn-primary"
                          style={{ padding: '10px 20px', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}
                        >
                          <RotateCw size={16} />
                          <span>{t('common.refresh')}</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div style={{
                        width: '52px',
                        height: '52px',
                        borderRadius: '50%',
                        border: '3px solid rgba(184, 50, 58, 0.25)',
                        borderTopColor: 'var(--accent)',
                        animation: 'spin 0.9s linear infinite',
                      }} />
                      <div style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
                        {t('details.connectingPlayer')}
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <iframe
                  ref={playerFrameRef}
                  key={`${playerRefreshKey}_${playerUrl}`}
                  src={playerUrl}
                  title={`${activeMedia.titleRu} плеер`}
                  referrerPolicy="no-referrer-when-downgrade"
                  style={{
                    width: '100%',
                    height: '100%',
                    border: 'none',
                    display: 'block',
                  }}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              )}
            </div>
          </div>
      </div>

      {/* Хронология вселенной: тайтлы одной франшизы в порядке выхода.
          Сериалы — из курируемых вселенных (services/franchises.ts),
          фильмы — из коллекций TMDB (у вселенной Человека-паука их три отдельных). */}
      {activeMedia.chronology && activeMedia.chronology.items.length > 1 && (
        <div style={{
          background: 'var(--bg-surface)',
          borderRadius: 'var(--radius-lg)',
          border: '1px solid var(--border-subtle)',
          padding: '22px 26px',
          boxShadow: 'var(--shadow-card)',
          marginTop: '28px',
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '16px',
            fontWeight: 700,
            color: 'var(--text-primary)',
            marginBottom: '2px',
          }}>
            <History size={18} color="var(--accent)" />
            <span>{t('details.chronology')}</span>
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '12px', paddingLeft: '26px' }}>
            {t('details.chronologySub', { franchise: activeMedia.chronology.franchise })}
          </div>
          <div>
            {activeMedia.chronology.items.map((entry, idx) => (
              <ChronologyRow
                key={entry.id}
                entry={entry}
                index={idx}
                isLast={idx === activeMedia.chronology!.items.length - 1}
                isCurrent={entry.id === activeMedia.id}
                onOpen={(mediaId) => onOpenMedia?.(mediaId)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

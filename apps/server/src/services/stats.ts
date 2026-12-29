import { db, toDayKey, MediaItem, WatchHistoryDb } from '../db/index.js';
import { getMediaDetails } from './tmdb.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const PACE_WINDOW_DAYS = 30;
const HISTORY_LIMIT = 200;

export type AllowedStatsDays = 7 | 14 | 30 | 90 | 'all';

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
  days: AllowedStatsDays;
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

export interface UserStatsResponse {
  summary: UserStatsSummary;
  daily: DailyStatPoint[];
  heatmap: DailyStatPoint[];
  seriesForecasts: SeriesForecastItem[];
  historyDays: WatchHistoryDay[];
}

function normalizeDays(daysInput?: number | string): AllowedStatsDays {
  if (daysInput === 'all') return 'all';
  const num = typeof daysInput === 'string' ? Number(daysInput) : daysInput;
  if (num === 7 || num === 14 || num === 30 || num === 90) {
    return num;
  }
  return 30;
}

function buildDayKeys(days: number, now: number): string[] {
  return Array.from({ length: days }, (_, i) => toDayKey(now - (days - 1 - i) * DAY_MS));
}

function buildHeatmapDayKeys(today: string): string[] {
  const todayNoon = new Date(`${today}T12:00:00`).getTime();
  const baseStart = new Date(todayNoon - 364 * DAY_MS);
  const mondayOffset = (baseStart.getDay() + 6) % 7;
  const startNoon = baseStart.getTime() - mondayOffset * DAY_MS;
  const totalDays = Math.round((todayNoon - startNoon) / DAY_MS) + 1;
  return Array.from({ length: totalDays }, (_, i) => toDayKey(startNoon + i * DAY_MS));
}

function diffDayKeys(fromDay: string, toDay: string): number {
  const fromMs = new Date(`${fromDay}T00:00:00`).getTime();
  const toMs = new Date(`${toDay}T00:00:00`).getTime();
  return Math.max(0, Math.round((toMs - fromMs) / DAY_MS));
}

function isCountedEpisode(row: WatchHistoryDb): boolean {
  return row.season > 0 && (row.is_completed === 1 || row.watch_seconds >= 180 || row.progress_seconds >= 180);
}

function isCountedMovie(row: WatchHistoryDb): boolean {
  return row.season === 0 && (row.is_completed === 1 || row.watch_seconds >= 300 || row.progress_seconds >= 300);
}

function aggregateDailyStats(
  dayKeys: string[],
  activityRows: Array<{ day: string; watch_seconds: number }>,
  historyRows: WatchHistoryDb[]
): DailyStatPoint[] {
  const activityMap = new Map(activityRows.map((r) => [r.day, r.watch_seconds]));
  const historySecondsByDay = new Map<string, number>();
  const episodesByDay = new Map<string, Set<string>>();
  const moviesByDay = new Map<string, Set<string>>();

  for (const row of historyRows) {
    historySecondsByDay.set(row.day, (historySecondsByDay.get(row.day) ?? 0) + (row.watch_seconds || 0));
    if (isCountedEpisode(row)) {
      let set = episodesByDay.get(row.day);
      if (!set) {
        set = new Set<string>();
        episodesByDay.set(row.day, set);
      }
      set.add(`${row.media_id}:${row.season}:${row.episode}`);
    } else if (isCountedMovie(row)) {
      let set = moviesByDay.get(row.day);
      if (!set) {
        set = new Set<string>();
        moviesByDay.set(row.day, set);
      }
      set.add(row.media_id);
    }
  }

  return dayKeys.map((day) => ({
    day,
    watchSeconds: Math.max(activityMap.get(day) ?? 0, historySecondsByDay.get(day) ?? 0),
    episodesCount: episodesByDay.get(day)?.size ?? 0,
    moviesCount: moviesByDay.get(day)?.size ?? 0,
  }));
}

function computeStreakDays(activeDaysDesc: string[], today: string, yesterday: string): number {
  if (activeDaysDesc.length === 0) return 0;
  const activeSet = new Set(activeDaysDesc);
  let cursor = activeSet.has(today) ? today : (activeSet.has(yesterday) ? yesterday : null);
  if (!cursor) return 0;

  let streak = 0;
  let cursorMs = new Date(`${cursor}T00:00:00`).getTime();
  while (activeSet.has(toDayKey(cursorMs))) {
    streak += 1;
    cursorMs -= DAY_MS;
  }
  return streak;
}

export async function getUserStats(userId: string, daysInput?: number | string): Promise<UserStatsResponse> {
  const days = normalizeDays(daysInput);
  const now = Date.now();
  const today = toDayKey(now);
  const yesterday = toDayKey(now - DAY_MS);

  const activeDaysDesc = db.watchHistory.getAllActiveDays(userId);
  const earliestDay = activeDaysDesc[activeDaysDesc.length - 1] ?? today;

  const numericDays = days === 'all' ? PACE_WINDOW_DAYS : days;
  const dayKeys = buildDayKeys(numericDays, now);
  const paceDayKeys = numericDays === PACE_WINDOW_DAYS ? dayKeys : buildDayKeys(PACE_WINDOW_DAYS, now);
  const heatmapDayKeys = buildHeatmapDayKeys(today);
  const fetchSinceDay = (days === 'all'
    ? [earliestDay, paceDayKeys[0], heatmapDayKeys[0]]
    : [dayKeys[0], paceDayKeys[0], heatmapDayKeys[0]]
  ).sort()[0];

  const [activityRows, historyRows] = [
    db.watchHistory.getDailyActivity(userId, fetchSinceDay),
    db.watchHistory.getHistorySince(userId, fetchSinceDay),
  ];

  const daily = aggregateDailyStats(dayKeys, activityRows, historyRows);
  const heatmap = aggregateDailyStats(heatmapDayKeys, activityRows, historyRows);
  const paceDaily = numericDays === PACE_WINDOW_DAYS
    ? daily
    : aggregateDailyStats(paceDayKeys, activityRows, historyRows);

  const todayPoint = daily[daily.length - 1] ?? { day: today, watchSeconds: 0, episodesCount: 0, moviesCount: 0 };

  const user = db.users.findById(userId);
  const totalWatchSeconds = Math.max(user?.watch_seconds ?? 0, db.watchHistory.getTotalDailyWatchSeconds(userId));
  const streakDays = computeStreakDays(activeDaysDesc, today, yesterday);

  let periodWatchSeconds: number;
  let periodEpisodes: number;
  let periodMovies: number;
  let activeDaysInPeriod: number;

  if (days === 'all') {
    periodWatchSeconds = totalWatchSeconds;
    activeDaysInPeriod = activeDaysDesc.length;
    const epSet = new Set<string>();
    const movSet = new Set<string>();
    for (const row of historyRows) {
      if (isCountedEpisode(row)) {
        epSet.add(`${row.day}:${row.media_id}:${row.season}:${row.episode}`);
      } else if (isCountedMovie(row)) {
        movSet.add(`${row.day}:${row.media_id}`);
      }
    }
    periodEpisodes = epSet.size;
    periodMovies = movSet.size;
  } else {
    periodWatchSeconds = daily.reduce((acc, d) => acc + d.watchSeconds, 0);
    periodEpisodes = daily.reduce((acc, d) => acc + d.episodesCount, 0);
    periodMovies = daily.reduce((acc, d) => acc + d.moviesCount, 0);
    activeDaysInPeriod = daily.filter((d) => d.watchSeconds > 0 || d.episodesCount > 0 || d.moviesCount > 0).length;
  }

  const paceActiveDays = paceDaily.filter((d) => d.watchSeconds > 0 || d.episodesCount > 0 || d.moviesCount > 0);
  const paceTotalWatchSeconds = paceDaily.reduce((acc, d) => acc + d.watchSeconds, 0);
  const avgDailyWatchSeconds = paceActiveDays.length > 0
    ? Math.round(paceTotalWatchSeconds / paceActiveDays.length)
    : 0;

  let avgCalendarDailyWatchSeconds = 0;
  if (paceActiveDays.length > 0) {
    const firstActiveDay = paceActiveDays[0].day;
    const spanEndDay = todayPoint.watchSeconds === 0 && firstActiveDay <= yesterday ? yesterday : today;
    const spanDays = Math.max(1, diffDayKeys(firstActiveDay, spanEndDay) + 1);
    avgCalendarDailyWatchSeconds = Math.round(paceTotalWatchSeconds / spanDays);
  }

  const episodeDays = paceDaily.filter((d) => d.episodesCount > 0);
  const avgEpisodesPerActiveDay = episodeDays.length > 0
    ? Math.round((episodeDays.reduce((acc, d) => acc + d.episodesCount, 0) / episodeDays.length) * 10) / 10
    : 0;

  // Локальный кэш метаданных в рамках одного запроса статистики
  const mediaCache = new Map<string, MediaItem | null>();
  const resolveMedia = async (mediaId: string, requireSeasons = false): Promise<MediaItem | null> => {
    if (mediaCache.has(mediaId)) {
      return mediaCache.get(mediaId) ?? null;
    }
    let item = db.media.findById(mediaId) ?? null;
    if (!item || (requireSeasons && (!item.seasonsData || item.seasonsData.length === 0))) {
      try {
        const detailed = await getMediaDetails(mediaId);
        if (detailed) item = detailed;
      } catch {
        // оставляем кэшированную запись или null
      }
    }
    mediaCache.set(mediaId, item);
    return item;
  };

  // Прогноз окончания сериалов из списка «Смотрю»
  const allTracking = db.tracking.getByUser(userId);
  const watchingTvRecords = allTracking.filter((rec) => {
    if (rec.status !== 'watching') return false;
    const cached = db.media.findById(rec.media_id);
    return cached?.type === 'tv' || rec.media_id.startsWith('tv_');
  });

  const seriesForecasts: SeriesForecastItem[] = await Promise.all(
    watchingTvRecords.map(async (rec) => {
      const media = await resolveMedia(rec.media_id, true);
      const currentSeason = Math.max(1, rec.current_season || 1);
      const currentEpisode = Math.max(1, rec.current_episode || 1);
      const progressSeconds = Math.max(0, rec.progress_seconds || 0);
      const durationSeconds = Math.max(0, rec.duration_seconds || 0);
      const episodePercent = durationSeconds > 0
        ? Math.min(100, Math.round((progressSeconds / durationSeconds) * 100))
        : 0;
      const avgEpisodeMinutes = durationSeconds >= 600
        ? Math.round(durationSeconds / 60)
        : (media?.durationMinutes && media.durationMinutes > 0 ? media.durationMinutes : 45);

      const validSeasons = (media?.seasonsData || [])
        .filter((s) => s.seasonNumber >= 1 && s.episodeCount > 0)
        .sort((a, b) => a.seasonNumber - b.seasonNumber);

      let totalEpisodes: number | null = null;
      let completedEpisodes: number | null = null;
      let remainingEpisodes: number | null = null;
      let seriesProgressPercent: number | null = null;
      let remainingMinutes: number | null = null;

      if (validSeasons.length > 0) {
        totalEpisodes = validSeasons.reduce((acc, s) => acc + s.episodeCount, 0);
        let watchedBeforeCurrent = 0;
        for (const s of validSeasons) {
          if (s.seasonNumber < currentSeason) {
            watchedBeforeCurrent += s.episodeCount;
          } else if (s.seasonNumber === currentSeason) {
            watchedBeforeCurrent += Math.min(s.episodeCount, Math.max(0, currentEpisode - 1));
          }
        }
        const currentEpDone = durationSeconds > 0 && progressSeconds / durationSeconds >= 0.85 ? 1 : 0;
        completedEpisodes = Math.min(totalEpisodes, watchedBeforeCurrent + currentEpDone);
        remainingEpisodes = Math.max(0, totalEpisodes - completedEpisodes);
        seriesProgressPercent = totalEpisodes > 0
          ? Math.min(100, Math.round((completedEpisodes / totalEpisodes) * 100))
          : 0;

        if (remainingEpisodes === 0) {
          remainingMinutes = 0;
        } else {
          const currentEpRemainingMin = currentEpDone === 1
            ? 0
            : Math.max(1, avgEpisodeMinutes - Math.round(progressSeconds / 60));
          const fullRemainingEpisodes = Math.max(0, remainingEpisodes - (currentEpDone === 1 ? 0 : 1));
          remainingMinutes = currentEpRemainingMin + fullRemainingEpisodes * avgEpisodeMinutes;
        }
      }

      // Расчёт темпа просмотра по общему среднему времени просмотра пользователя в день
      let paceSource: 'series' | 'overall' | 'none' = 'none';
      let episodesPerDay: number | null = null;
      let watchMinutesPerDay: number | null = null;

      if (avgCalendarDailyWatchSeconds >= 300) {
        paceSource = 'overall';
        watchMinutesPerDay = Math.round(avgCalendarDailyWatchSeconds / 60);
        episodesPerDay = Math.max(0.1, Math.round((watchMinutesPerDay / avgEpisodeMinutes) * 10) / 10);
      }

      let estimatedDaysLeft: number | null = null;
      let estimatedFinishDate: string | null = null;
      if (remainingMinutes !== null && remainingMinutes > 0 && watchMinutesPerDay && watchMinutesPerDay > 0) {
        estimatedDaysLeft = Math.max(1, Math.ceil(remainingMinutes / watchMinutesPerDay));
        estimatedFinishDate = toDayKey(now + estimatedDaysLeft * DAY_MS);
      }

      return {
        mediaId: rec.media_id,
        titleRu: media?.titleRu || 'Сериал',
        posterUrl: media?.posterUrl || '',
        releaseYear: media?.releaseYear || 2024,
        currentSeason,
        currentEpisode,
        progressSeconds,
        durationSeconds,
        episodePercent,
        translationName: rec.translation_name ?? undefined,
        totalEpisodes,
        completedEpisodes,
        remainingEpisodes,
        seriesProgressPercent,
        avgEpisodeMinutes,
        remainingMinutes,
        paceSource,
        episodesPerDay,
        watchMinutesPerDay,
        estimatedDaysLeft,
        estimatedFinishDate,
        updatedAt: new Date(rec.updated_at).toISOString(),
      };
    })
  );

  seriesForecasts.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  // История просмотров по дням за выбранный период
  const periodStartDay = dayKeys[0];
  const periodHistory = days === 'all'
    ? historyRows.slice(0, 300)
    : historyRows.filter((r) => r.day >= periodStartDay).slice(0, HISTORY_LIMIT);

  const historyGroupsMap = new Map<string, WatchHistoryEntry[]>();

  for (const row of periodHistory) {
    const media = await resolveMedia(row.media_id, false);
    const type: 'movie' | 'tv' = row.season > 0 || media?.type === 'tv' || row.media_id.startsWith('tv_') ? 'tv' : 'movie';
    const duration = row.duration_seconds > 0
      ? row.duration_seconds
      : (media?.durationMinutes ? media.durationMinutes * 60 : 0);
    const percent = row.is_completed === 1
      ? 100
      : (duration > 0 ? Math.min(100, Math.round((row.progress_seconds / duration) * 100)) : 0);

    const entry: WatchHistoryEntry = {
      mediaId: row.media_id,
      type,
      titleRu: media?.titleRu || 'Медиа',
      posterUrl: media?.posterUrl || '',
      releaseYear: media?.releaseYear || 2024,
      season: row.season,
      episode: row.episode,
      watchSeconds: row.watch_seconds,
      progressSeconds: row.progress_seconds,
      durationSeconds: duration,
      percent,
      isCompleted: row.is_completed === 1,
      lastWatchedAt: new Date(row.last_watched_at).toISOString(),
    };

    const existingGroup = historyGroupsMap.get(row.day);
    if (existingGroup) {
      existingGroup.push(entry);
    } else {
      historyGroupsMap.set(row.day, [entry]);
    }
  }

  const historyDayStats = aggregateDailyStats(
    Array.from(historyGroupsMap.keys()),
    activityRows,
    historyRows
  );
  const dayMetaMap = new Map(historyDayStats.map((d) => [d.day, d]));

  const historyDays: WatchHistoryDay[] = Array.from(historyGroupsMap.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([day, items]) => {
      const meta = dayMetaMap.get(day);
      const fallbackSeconds = items.reduce((acc, it) => acc + it.watchSeconds, 0);
      return {
        day,
        totalWatchSeconds: meta ? Math.max(meta.watchSeconds, fallbackSeconds) : fallbackSeconds,
        episodesCount: meta?.episodesCount ?? 0,
        moviesCount: meta?.moviesCount ?? 0,
        items: items.sort((a, b) => new Date(b.lastWatchedAt).getTime() - new Date(a.lastWatchedAt).getTime()),
      };
    });

  return {
    summary: {
      days,
      totalWatchSeconds,
      periodWatchSeconds,
      todayWatchSeconds: todayPoint.watchSeconds,
      todayEpisodes: todayPoint.episodesCount,
      todayMovies: todayPoint.moviesCount,
      periodEpisodes,
      periodMovies,
      activeDaysInPeriod,
      avgDailyWatchSeconds,
      avgCalendarDailyWatchSeconds,
      avgEpisodesPerActiveDay,
      streakDays,
    },
    daily,
    heatmap,
    seriesForecasts,
    historyDays,
  };
}

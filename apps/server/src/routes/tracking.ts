import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { db, transaction } from '../db/index.js';
import { getMediaDetails, fetchTvReleaseMeta, invalidatePersonalReleasesCache, normalizeUiLang } from '../services/tmdb.js';
import { resolveStream } from '../services/player.js';
import { isFinished } from '../services/progress.js';
import { getUserStats } from '../services/stats.js';

// Пульсы приходят примерно раз в 15 с: больший скачок — это перемотка, а не просмотр
const MAX_PULSE_WATCH_SECONDS = 60;

interface ProgressBody {
  playbackId?: string;
  sequence?: number;
  mediaId: string;
  progressSeconds: number;
  durationSeconds: number;
  season?: number;
  episode?: number;
  translationId?: string;
  translationName?: string;
}

interface StatusBody {
  mediaId: string;
  status: 'watching' | 'planned' | 'completed' | 'dropped';
}

interface BookmarkBody {
  mediaId: string;
  bookmarked?: boolean;
}

const progressSchema = {
  body: {
    type: 'object',
    required: ['mediaId', 'progressSeconds'],
    dependencies: { playbackId: ['sequence'], sequence: ['playbackId'] },
    properties: {
      playbackId: { type: 'string', minLength: 1, maxLength: 64 },
      sequence: { type: 'integer', minimum: 1, maximum: Number.MAX_SAFE_INTEGER },
      mediaId: { type: 'string', minLength: 1, maxLength: 64 },
      progressSeconds: { type: 'number', minimum: 0, maximum: 86400 },
      durationSeconds: { type: 'number', minimum: 0, maximum: 86400 },
      season: { type: 'integer', minimum: 1, maximum: 500 },
      episode: { type: 'integer', minimum: 1, maximum: 5000 },
      translationId: { type: 'string', maxLength: 64 },
      translationName: { type: 'string', maxLength: 150 },
    },
    additionalProperties: false,
  },
};

const bookmarkSchema = {
  body: {
    type: 'object',
    required: ['mediaId'],
    properties: {
      bookmarked: { type: 'boolean' },
      mediaId: { type: 'string', minLength: 1, maxLength: 64 },
    },
    additionalProperties: false,
  },
};

const statusSchema = {
  body: {
    type: 'object',
    required: ['mediaId', 'status'],
    properties: {
      mediaId: { type: 'string', minLength: 1, maxLength: 64 },
      status: { type: 'string', enum: ['watching', 'planned', 'completed', 'dropped'] },
    },
    additionalProperties: false,
  },
};

const startSchema = {
  body: {
    type: 'object',
    required: ['mediaId'],
    properties: {
      mediaId: { type: 'string', minLength: 1, maxLength: 64 },
    },
    additionalProperties: false,
  },
};

const updateSchema = {
  body: {
    type: 'object',
    required: ['mediaId', 'status'],
    properties: {
      mediaId: { type: 'string', minLength: 1, maxLength: 64 },
      status: { type: 'string', enum: ['watching', 'planned', 'completed', 'dropped'] },
      progressSeconds: { type: 'number', minimum: 0, maximum: 86400 },
      durationSeconds: { type: 'number', minimum: 0, maximum: 86400 },
      season: { type: 'integer', minimum: 1, maximum: 500 },
      episode: { type: 'integer', minimum: 1, maximum: 5000 },
    },
    additionalProperties: false,
  },
};

const mediaParamSchema = {
  params: {
    type: 'object',
    required: ['mediaId'],
    properties: {
      mediaId: { type: 'string', minLength: 1, maxLength: 64 },
    },
    additionalProperties: false,
  },
};

interface UpdateBody {
  mediaId: string;
  status: 'watching' | 'planned' | 'completed' | 'dropped';
  progressSeconds?: number;
  durationSeconds?: number;
  season?: number;
  episode?: number;
}

// Количество серий в плане сезона не говорит, сколько из них уже вышло.
async function resolveCompletedPosition(mediaId: string, current?: ReturnType<typeof db.tracking.findById>) {
  const media = db.media.findById(mediaId) ?? await getMediaDetails(mediaId);
  const isTv = media?.type === 'tv' || mediaId.startsWith('tv_');
  let position: { season: number; episode: number } | null = null;
  if (!isTv) {
    position = { season: 1, episode: 1 };
  } else if (media?.tmdbId) {
    const meta = await fetchTvReleaseMeta(media.tmdbId).catch(() => null);
    const last = meta?.lastEpisode;
    if (last && last.seasonNumber > 0 && last.episodeNumber > 0 &&
        (!last.airDate || last.airDate <= new Date().toISOString().slice(0, 10))) {
      position = { season: last.seasonNumber, episode: last.episodeNumber };
    } else {
      const stream = await resolveStream({
        tmdbId: media.tmdbId, kpId: media.kpId, imdbId: media.imdbId,
        title: media.titleRu, titleOrig: media.titleOrig, year: media.releaseYear, type: 'tv',
      }).catch(() => null);
      const season = stream?.seasons?.at(-1);
      const episode = season?.episodeNumbers.at(-1);
      if (season && episode) position = { season: season.seasonNumber, episode };
    }
  }
  if (!position) return null;
  const sameEpisode = current?.current_season === position.season && current.current_episode === position.episode;
  const durationSeconds = (sameEpisode && current.duration_seconds) || (media?.durationMinutes || 0) * 60;
  return { ...position, progressSeconds: durationSeconds, durationSeconds, isTv };
}

async function markCompleted(userId: string, mediaId: string) {
  const id = `${userId}_${mediaId}`;
  const existing = db.tracking.findById(id);
  const position = await resolveCompletedPosition(mediaId, existing);
  if (position) writePosition(userId, mediaId, 'completed', position);
  else db.tracking.markWithoutEpisode(id, userId, mediaId);
}

function savePulse(userId: string, body: ProgressBody) {
  const { mediaId, playbackId, sequence, translationId, translationName } = body;
  const id = `${userId}_${mediaId}`;
  const now = Date.now();
  if (playbackId && sequence && !db.tracking.acceptPulse(userId, mediaId, playbackId, sequence, now)) {
    return { success: true, ignored: true };
  }

  const existing = db.tracking.findById(id);
  const season = body.season ?? existing?.current_season ?? 1;
  const episode = body.episode ?? existing?.current_episode ?? 1;
  const sameEpisode = existing?.current_season === season && existing.current_episode === episode;
  const progressSeconds = Math.floor(body.progressSeconds);
  const durationSeconds = Math.floor(body.durationSeconds || 0) || (sameEpisode ? existing.duration_seconds : 0);
  const delta = progressSeconds - (sameEpisode ? existing.progress_seconds : 0);
  const watchedDelta = delta > 0 && delta <= MAX_PULSE_WATCH_SECONDS ? delta : 0;
  const isTv = mediaId.startsWith('tv_') || db.media.findById(mediaId)?.type === 'tv';
  const finished = isFinished(isTv, progressSeconds, durationSeconds);
  const status = !isTv && finished ? 'completed' : 'watching';
  const position = { userId, mediaId, season, episode, progressSeconds, durationSeconds };

  if (watchedDelta) db.users.addWatchTime(userId, watchedDelta, now);
  db.tracking.saveProgress({ ...position, id, status, translationId, translationName });
  if (progressSeconds > 0) {
    db.watchHistory.recordPulse({
      ...position, isTv, watchedDelta, isCompleted: finished, timestamp: now,
    });
  }
  return {
    success: true, ignored: false, status, season, episode, progressSeconds, durationSeconds,
    translationId: translationId?.trim() || existing?.translation_id || undefined,
    translationName: translationName?.trim() || existing?.translation_name || undefined,
  };
}

// Позиция и история ручной правки должны оставаться согласованными при сбое записи.
function writePosition(userId: string, mediaId: string, status: StatusBody['status'], position: {
  season: number; episode: number; progressSeconds: number; durationSeconds: number; isTv: boolean;
}) {
  const { season, episode, progressSeconds, durationSeconds, isTv } = position;
  const record = { userId, mediaId, season, episode, progressSeconds, durationSeconds };
  transaction(() => {
    db.tracking.updateRecord({ ...record, id: `${userId}_${mediaId}`, status });
    if (status === 'completed' || progressSeconds > 0) {
      db.watchHistory.recordPulse({
        ...record, isTv, watchedDelta: 0,
        isCompleted: status === 'completed' || isFinished(isTv, progressSeconds, durationSeconds),
      });
    }
  });
}

export async function trackingRoutes(fastify: FastifyInstance) {
  fastify.post<{ Body: ProgressBody }>('/progress', { preHandler: [fastify.authenticate], schema: progressSchema }, async (request, reply) => {
    const result = transaction(() => savePulse(request.user.id, request.body));
    if (!result.ignored) invalidatePersonalReleasesCache(request.user.id);
    return reply.send(result);
  });

  fastify.post<{ Body: BookmarkBody }>('/bookmark', { preHandler: [fastify.authenticate], schema: bookmarkSchema }, async (request, reply) => {
    const { mediaId, bookmarked } = request.body;
    const userId = request.user.id;
    const id = `${userId}_${mediaId}`;
    const enabled = transaction(() => {
      const record = db.tracking.findById(id);
      const next = bookmarked ?? !(record?.is_bookmarked || record?.status === 'planned');
      db.tracking.setBookmark(id, userId, mediaId, next);
      return next;
    });
    invalidatePersonalReleasesCache(userId);
    return reply.send({ success: true, bookmarked: enabled, status: enabled ? 'planned' : 'none' });
  });

  // Ручная смена статуса
  fastify.post<{ Body: StatusBody }>('/status', { preHandler: [fastify.authenticate], schema: statusSchema }, async (request, reply) => {
    const { mediaId, status } = request.body;

    const id = `${request.user.id}_${mediaId}`;
    if (status === 'completed') {
      await markCompleted(request.user.id, mediaId);
    } else {
      db.tracking.setStatus(id, request.user.id, mediaId, status);
    }
    invalidatePersonalReleasesCache(request.user.id);
    return reply.send({ success: true, status });
  });

  // Отметка "начал смотреть"
  fastify.post<{ Body: { mediaId: string } }>('/start', { preHandler: [fastify.authenticate], schema: startSchema }, async (request, reply) => {
    const { mediaId } = request.body;
    const id = `${request.user.id}_${mediaId}`;
    db.tracking.ensureWatching(id, request.user.id, mediaId);
    invalidatePersonalReleasesCache(request.user.id);
    return reply.send({ success: true });
  });

  // Ручное редактирование записи
  fastify.post<{ Body: UpdateBody }>('/update', { preHandler: [fastify.authenticate], schema: updateSchema }, async (request, reply) => {
    const { mediaId, status, progressSeconds, durationSeconds, season, episode } = request.body;

    const id = `${request.user.id}_${mediaId}`;
    const hasExplicitPosition =
      progressSeconds !== undefined ||
      durationSeconds !== undefined ||
      season !== undefined ||
      episode !== undefined;

    const existing = db.tracking.findById(id);
    if (!hasExplicitPosition) {
      if (!existing && status === 'completed') {
        await markCompleted(request.user.id, mediaId);
      } else {
        db.tracking.setStatus(id, request.user.id, mediaId, status);
      }
    } else {
      const finalSeason = season ?? existing?.current_season ?? 1;
      const finalEpisode = episode ?? existing?.current_episode ?? 1;
      const sameEpisode = finalSeason === existing?.current_season && finalEpisode === existing.current_episode;
      writePosition(request.user.id, mediaId, status, {
        season: finalSeason,
        episode: finalEpisode,
        progressSeconds: Math.floor(progressSeconds ?? (sameEpisode ? existing.progress_seconds : 0)),
        durationSeconds: Math.floor(durationSeconds ?? (sameEpisode ? existing.duration_seconds : 0)),
        isTv: mediaId.startsWith('tv_') || db.media.findById(mediaId)?.type === 'tv',
      });
    }
    invalidatePersonalReleasesCache(request.user.id);
    return reply.send({ success: true });
  });

  // Удаление записи из списков
  fastify.delete<{ Params: { mediaId: string } }>('/:mediaId', { preHandler: [fastify.authenticate], schema: mediaParamSchema }, async (request, reply) => {
    const userId = request.user.id;
    const { mediaId } = request.params;
    const id = `${userId}_${mediaId}`;
    transaction(() => {
      const record = db.tracking.findById(id);
      if (record?.status === 'planned') {
        db.tracking.setBookmark(id, userId, mediaId, false);
        return;
      }
      db.tracking.remove(id);
      // Удаление из «Смотрю» или снятие «Просмотрено» не должно удалять закладку.
      if (record?.is_bookmarked) db.tracking.setBookmark(id, userId, mediaId, true);
    });
    invalidatePersonalReleasesCache(request.user.id);
    return reply.send({ success: true });
  });

  // Получение списков пользователя (с авто-восстановлением недостающих карточек в cached_media)
  fastify.get('/lists', { preHandler: [fastify.authenticate] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const uiLang = normalizeUiLang(request.headers['x-ui-lang']);
    const rows = db.tracking.getListRows(request.user.id);

    // Если в списке есть записи без метаданных в cached_media (например, добавленные из «Премьер»),
    // догружаем их из TMDB и сохраняем в SQLite с ограниченным параллелизмом
    const missingIds = [...new Set(rows.filter((r) => !r.media).map((r) => r.media_id))].slice(0, 20);
    const healedMap = new Map<string, Awaited<ReturnType<typeof getMediaDetails>>>();
    if (missingIds.length > 0) {
      let nextIdx = 0;
      const workerCount = Math.min(4, missingIds.length);
      await Promise.all(
        Array.from({ length: workerCount }, async () => {
          while (nextIdx < missingIds.length) {
            const mediaId = missingIds[nextIdx++];
            const details = await getMediaDetails(mediaId, uiLang).catch(() => null);
            if (details) healedMap.set(mediaId, details);
          }
        })
      );
    }

    const enrichedRecords = rows.map(rec => {
      const resolvedMedia = rec.media ?? healedMap.get(rec.media_id) ?? null;
      const percent = rec.duration_seconds > 0
        ? Math.min(100, Math.round(rec.progress_seconds / rec.duration_seconds * 100)) : 0;
      const remainingMinutes = rec.duration_seconds && rec.progress_seconds
        ? Math.max(0, Math.round((rec.duration_seconds - rec.progress_seconds) / 60)) : 0;
      return {
        id: rec.id, userId: rec.user_id, mediaId: rec.media_id, status: rec.status,
        currentSeason: rec.current_season, currentEpisode: rec.current_episode,
        progressSeconds: rec.progress_seconds, durationSeconds: rec.duration_seconds,
        translationId: rec.translation_id ?? undefined, translationName: rec.translation_name ?? undefined,
        isFavorite: Boolean(rec.is_favorite), isBookmarked: Boolean(rec.is_bookmarked) || rec.status === 'planned',
        updatedAt: new Date(rec.updated_at).toISOString(), percent, remainingMinutes,
        media: resolvedMedia ?? {
          id: rec.media_id, titleRu: rec.media_id, titleOrig: '', posterUrl: '', backdropUrl: '',
          overview: '', releaseYear: 0, ratingImdb: 0, quality: '', genres: [], durationMinutes: 0,
          type: rec.media_id.startsWith('tv_') ? 'tv' : 'movie',
        },
      };
    });

    return reply.send({
      watching: enrichedRecords.filter((r) => r.status === 'watching'),
      planned: enrichedRecords.filter((r) => r.isBookmarked),
      completed: enrichedRecords.filter((r) => r.status === 'completed'),
      dropped: enrichedRecords.filter((r) => r.status === 'dropped'),
    });
  });

  // Статус по конкретному фильму
  fastify.get<{ Params: { mediaId: string } }>('/status/:mediaId', { preHandler: [fastify.authenticate], schema: mediaParamSchema }, async (request, reply) => {
    const { mediaId } = request.params;
    const id = `${request.user.id}_${mediaId}`;
    const record = db.tracking.findById(id);

    if (!record) {
      return reply.send({ record: null });
    }

    return reply.send({
      record: {
        ...record,
        isBookmarked: Boolean(record.is_bookmarked),
        currentSeason: record.current_season,
        currentEpisode: record.current_episode,
        progressSeconds: record.progress_seconds,
        durationSeconds: record.duration_seconds,
        translationId: record.translation_id ?? undefined,
        translationName: record.translation_name ?? undefined,
      },
    });
  });

  // Личная статистика просмотров, история и прогноз окончания сериалов
  fastify.get<{ Querystring: { days?: string } }>('/stats', {
    preHandler: [fastify.authenticate],
    schema: {
      querystring: {
        type: 'object',
        properties: {
          days: { type: 'string', enum: ['7', '14', '30', '90', 'all'] },
        },
        additionalProperties: false,
      },
    },
  }, async (request, reply) => {
    const stats = await getUserStats(request.user.id, request.query.days);
    return reply.send(stats);
  });
}

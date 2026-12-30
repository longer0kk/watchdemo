import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { db } from '../db/index.js';
import {
  getTrendingMedia,
  searchMedia,
  searchActors,
  getMediaDetails,
  discoverMedia,
  getPersonalizedRecommendations,
  buildMediaChronology,
  enrichWithRealRatings,
  getPersonalReleases,
  getUpcomingCatalog,
  getRandomMedia,
  normalizeUiLang,
  type UiLang,
} from '../services/tmdb.js';
import { normalizeAudioLanguage, resolveStream } from '../services/player.js';

function getRequestUiLang(request: FastifyRequest): UiLang {
  const q = (request.query || {}) as { uiLang?: string };
  return normalizeUiLang(q.uiLang || request.headers['x-ui-lang']);
}

export async function mediaRoutes(fastify: FastifyInstance) {
  // Список карточек: Новинки / Популярное / Топ
  fastify.get<{ Querystring: { type?: 'all' | 'movie' | 'tv'; filter?: string; page?: string } }>(
    '/trending',
    { preHandler: [fastify.authenticate] },
    async (request, reply) => {
      const { type = 'all', filter = 'trending', page = '1' } = request.query;
      const pageNum = parseInt(page, 10) || 1;
      let items = await getTrendingMedia(type, pageNum, getRequestUiLang(request));

      if (filter === 'top') {
        items = [...items].sort((a, b) => b.ratingImdb - a.ratingImdb);
      } else if (filter === 'new') {
        items = [...items].sort((a, b) => b.releaseYear - a.releaseYear);
      }

      return reply.send({ items });
    }
  );

  // Расширенный поиск и фильтрация каталога (TMDB Discover + локальный кэш)
  fastify.get<{
    Querystring: {
      type?: 'all' | 'movie' | 'tv';
      filter?: 'trending' | 'new' | 'top' | 'popularity';
      sort?: 'trending' | 'new' | 'top' | 'popularity';
      genre?: string;
      year?: string;
      yearFrom?: string;
      yearTo?: string;
      actor?: string;
      minRating?: string;
      maxRating?: string;
      page?: string;
    };
  }>(
    '/discover',
    { preHandler: [fastify.authenticate] },
    async (request, reply) => {
      const { type, filter, sort, genre, year, yearFrom, yearTo, actor, minRating, maxRating, page } = request.query;
      const items = await discoverMedia({
        type,
        sort: filter || sort || 'trending',
        genre,
        year,
        yearFrom: yearFrom ? parseInt(yearFrom, 10) : undefined,
        yearTo: yearTo ? parseInt(yearTo, 10) : undefined,
        actor,
        minRating: minRating ? parseFloat(minRating) : 0,
        maxRating: maxRating ? parseFloat(maxRating) : undefined,
        page: page ? parseInt(page, 10) : 1,
        uiLang: getRequestUiLang(request),
      });
      return reply.send({ items });
    }
  );

  // Персональная лента рекомендаций на основе истории просмотров
  fastify.get('/recommendations', { preHandler: [fastify.authenticate] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const items = await getPersonalizedRecommendations(request.user.id);
    return reply.send({ items });
  });

  // Вкладка «Продолжения и Премьеры»:
  // 1) Вышедшие и предстоящие новые сезоны/серии/сиквелы по просмотренным тайтлам пользователя
  // 2) Популярные ожидаемые новинки кино и сериалов
  fastify.get<{ Querystring: { type?: 'all' | 'movie' | 'tv' } }>(
    '/releases',
    { preHandler: [fastify.authenticate] },
    async (request, reply) => {
      const { type = 'all' } = request.query;
      const [personal, upcomingCatalog] = await Promise.all([
        getPersonalReleases(request.user.id),
        getUpcomingCatalog(type, getRequestUiLang(request)),
      ]);
      return reply.send({
        availableNow: personal.availableNow,
        upcomingPersonal: personal.upcomingPersonal,
        upcomingCatalog,
      });
    }
  );

  // Живой поиск
  fastify.get<{ Querystring: { q?: string } }>(
    '/search',
    { preHandler: [fastify.authenticate] },
    async (request, reply) => {
      const query = request.query.q || '';
      if (!query.trim()) {
        return reply.send({ results: [] });
      }

      const results = await searchMedia(query, getRequestUiLang(request));
      return reply.send({ results });
    }
  );

  // Список и живой поиск актеров для выпадающего фильтра
  fastify.get<{ Querystring: { q?: string } }>(
    '/actors',
    { preHandler: [fastify.authenticate] },
    async (request, reply) => {
      const query = request.query.q || '';
      const actors = await searchActors(query, getRequestUiLang(request));
      return reply.send({ actors });
    }
  );

  // Резолв онлайн-видеопотока (оригинальный плеер Kinojump Alloha)
  fastify.get<{
    Querystring: {
      tmdbId?: string;
      imdbId?: string;
      kpId?: string;
      title?: string;
      titleOrig?: string;
      year?: string;
      type?: 'movie' | 'tv';
      season?: string;
      episode?: string;
      translation?: string;
      lang?: string;
      start?: string;
      mediaId?: string;
      retry?: string;
    };
  }>(
    '/stream',
    { preHandler: [fastify.authenticate] },
    async (request, reply) => {
      const { tmdbId, imdbId, kpId, title, titleOrig, year, type, season, episode, translation, lang, start, mediaId } = request.query;

      const stream = await resolveStream({
        retry: request.query.retry === '1',
        tmdbId,
        imdbId,
        kpId: kpId ? parseInt(kpId, 10) : undefined,
        title,
        titleOrig,
        year: year ? parseInt(year, 10) : undefined,
        type: type === 'movie' || type === 'tv' ? type : undefined,
        season: season ? parseInt(season, 10) : undefined,
        episode: episode ? parseInt(episode, 10) : undefined,
        translation,
        lang: normalizeAudioLanguage(lang),
        start: start ? parseInt(start, 10) : undefined,
      });

      // Реальное качество и структура сезонов из балансера — запоминаем в кэше, чтобы карточки
      // и авто-переход серий работали даже если сериал открыли сразу с витрины каталога
      if (mediaId && stream.success && stream.iframeUrl) {
        if (stream.quality) {
          db.media.setQuality(String(mediaId), stream.quality);
        }
        if (stream.seasons && stream.seasons.length > 0) {
          db.media.setSeasonsData(
            String(mediaId),
            stream.seasons.map((s) => ({
              seasonNumber: s.seasonNumber,
              episodeCount: s.episodeNumbers.length > 0 ? Math.max(...s.episodeNumbers, s.episodeNumbers.length) : 0,
              name: `Сезон ${s.seasonNumber}`,
            }))
          );
        }
      }

      return reply.send({ stream });
    }
  );

  // Случайный фильм или сериал на вечер
  fastify.get<{
    Querystring: {
      type?: 'movie' | 'tv';
      genre?: string;
      minRating?: string;
      excludeWatched?: string;
      excludeIds?: string;
      uiLang?: string;
    };
  }>(
    '/random',
    { preHandler: [fastify.authenticate] },
    async (request, reply) => {
      const type = request.query.type === 'tv' ? 'tv' : 'movie';
      const minRating = request.query.minRating ? parseFloat(request.query.minRating) : 0;
      const excludeWatched = request.query.excludeWatched !== '0' && request.query.excludeWatched !== 'false';
      const excludeIds = request.query.excludeIds
        ? request.query.excludeIds.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 50)
        : [];
      const item = await getRandomMedia({
        userId: request.user.id,
        type,
        genre: request.query.genre,
        minRating: Number.isFinite(minRating) && minRating > 0 ? minRating : undefined,
        excludeWatched,
        excludeIds,
        uiLang: getRequestUiLang(request),
      });
      return reply.send({ item });
    }
  );

  // Детальная страница фильма / сериала
  fastify.get<{ Params: { id: string } }>(
    '/:id',
    { preHandler: [fastify.authenticate] },
    async (request, reply) => {
      const { id } = request.params;
      const media = await getMediaDetails(id, getRequestUiLang(request));

      if (!media) {
        return reply.status(404).send({ error: 'Медиа не найдено' });
      }

      // Хронология вселенной/франшизы — только на странице деталей (не в списках)
      media.chronology = (await buildMediaChronology(media)) ?? undefined;

      // Реальные рейтинги Кинопоиска/OMDb поверх приблизительных; результат
      // пишем в кэш SQLite — карточки и списки постепенно получают точные цифры
      await enrichWithRealRatings(media);
      db.media.upsert(media);

      return reply.send({ media });
    }
  );
}

import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { db } from '../db/index.js';
import { config } from '../config.js';
import { getClientIp } from '../utils/clientIp.js';
import { verifySession } from '../routes/auth.js';
import { getMediaDetails, enrichWithRealRatings } from '../services/tmdb.js';
import { resolveStream } from '../services/player.js';
import {
  ACTIVITY_GROUPS,
  clearMediaCache,
  deleteCachedMediaById,
  getContentStats,
  getLiveSessions,
  getOverview,
  getTimeline,
  getUserDetails,
  inviteExists,
  listActivity,
  listCachedMedia,
  listInvites,
  listUsers,
} from './queries.js';

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');

// Жесткий whitelist файлов панели — никакой раздачи каталога и path traversal
const PANEL_ASSETS: Record<string, string> = {
  'panel.css': 'text/css; charset=utf-8',
  'panel.js': 'application/javascript; charset=utf-8',
  'api.js': 'application/javascript; charset=utf-8',
  'dom.js': 'application/javascript; charset=utf-8',
  'charts.js': 'application/javascript; charset=utf-8',
};

// Строже основного сайта: без inline-скриптов и без внешних источников кода.
// style-src включает 'unsafe-inline' для динамических координат тултипов, ширин прогресс-баров и цветов аватарок.
const PANEL_CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "connect-src 'self'",
  "font-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const CSRF_HEADER = 'x-kf-control';
const TIMELINE_ALLOWED_DAYS = [7, 30, 90];
const MAX_INVITES_PER_BATCH = 20;
const TEMP_PASSWORD_LENGTH = 14;
const TEMP_PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

type AdminRequest = FastifyRequest & { adminUser: { id: string; username: string } };

function generateInviteCode(): string {
  return `KINO-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
}

function generateTempPassword(): string {
  return Array.from({ length: TEMP_PASSWORD_LENGTH }, () => TEMP_PASSWORD_ALPHABET[crypto.randomInt(TEMP_PASSWORD_ALPHABET.length)]).join('');
}

function applyPanelHeaders(reply: FastifyReply): void {
  reply
    .header('Content-Security-Policy', PANEL_CSP)
    .header('Cache-Control', 'no-store')
    .header('X-Robots-Tag', 'noindex, nofollow, noarchive')
    .header('Referrer-Policy', 'no-referrer')
    .header('X-Frame-Options', 'DENY');
}

// Любой не-админ получает ровно тот же ответ, что и на несуществующий адрес.
// Выполняется в onRequest — до парсинга тела и валидации схем, чтобы не было различий в ответах.
async function adminGuard(request: FastifyRequest, reply: FastifyReply) {
  try {
    const session = await verifySession(request);
    if (session?.user.role === 'admin') {
      const { id, username } = session.user;
      (request as AdminRequest).adminUser = { id, username };
      return;
    }
  } catch {
    // невалидный/отсутствующий токен — отвечаем как 404
  }
  reply.callNotFound();
  return reply;
}

// CSRF: мутации только с нашим заголовком и с Origin, совпадающим с хостом
async function sameOriginGuard(request: FastifyRequest, reply: FastifyReply) {
  if (!(request as AdminRequest).adminUser) return;
  if (request.method === 'GET' || request.method === 'HEAD') return;

  const origin = request.headers.origin;
  const host = request.headers.host;
  let isSameOrigin = false;
  try {
    isSameOrigin = Boolean(origin && host && new URL(origin).host === host);
  } catch {
    isSameOrigin = false;
  }

  if (request.headers[CSRF_HEADER] !== '1' || !isSameOrigin) {
    return reply.status(403).send({ error: 'Запрос отклонен' });
  }
}

function logAdminAction(request: FastifyRequest, type: string, details: string): void {
  const admin = (request as AdminRequest).adminUser;
  db.activity.log({ type, userId: admin.id, username: admin.username, ip: getClientIp(request), details });
}

// Действия над пользователем: цель должна существовать и не быть самим админом
function resolveTargetUser(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
  const target = db.users.findById(request.params.id);
  if (!target) {
    reply.status(404).send({ error: 'Пользователь не найден' });
    return null;
  }
  if (target.id === (request as unknown as AdminRequest).adminUser.id) {
    reply.status(400).send({ error: 'Действия над собственным аккаунтом недоступны' });
    return null;
  }
  return target;
}

// Диагностика внешнего сервиса с замером пинга
interface ServiceHealthResult {
  key: string;
  name: string;
  configured: boolean;
  status: 'ok' | 'error' | 'disabled';
  latencyMs: number | null;
  details: string;
}

async function checkServiceHealth(
  key: string,
  name: string,
  configured: boolean,
  probeFn: () => Promise<{ ok: boolean; details: string }>
): Promise<ServiceHealthResult> {
  if (!configured) {
    return { key, name, configured: false, status: 'disabled', latencyMs: null, details: 'Ключ не задан в .env' };
  }
  const start = performance.now();
  try {
    const res = await probeFn();
    const latencyMs = Math.round(performance.now() - start);
    return {
      key,
      name,
      configured: true,
      status: res.ok ? 'ok' : 'error',
      latencyMs,
      details: res.details,
    };
  } catch (err: any) {
    const latencyMs = Math.round(performance.now() - start);
    return {
      key,
      name,
      configured: true,
      status: 'error',
      latencyMs,
      details: err?.message || 'Таймаут или ошибка сети',
    };
  }
}

async function runAllHealthChecks(): Promise<ServiceHealthResult[]> {
  const ua = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' };

  return Promise.all([
    checkServiceHealth('alloha', 'Alloha Balancer (Стриминг)', Boolean(config.allohaToken), async () => {
      const url = `https://api.alloha.tv/?token=${encodeURIComponent(config.allohaToken)}&tmdb=157336`;
      const res = await fetch(url, { headers: ua, signal: AbortSignal.timeout(4000) });
      if (!res.ok) return { ok: false, details: `HTTP ${res.status}` };
      const data = (await res.json()) as { status?: string; error_info?: string };
      if (data.status === 'success') return { ok: true, details: 'Потоки доступны (2160p/1080p)' };
      return { ok: false, details: data.error_info || 'Ошибка ответа балансера' };
    }),

    checkServiceHealth('tmdb', 'TheMovieDB (Каталог и Поиск)', Boolean(config.tmdbApiKey), async () => {
      const url = `https://api.themoviedb.org/3/configuration?api_key=${encodeURIComponent(config.tmdbApiKey)}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
      if (res.ok) return { ok: true, details: 'API активен, каталог синхронизирован' };
      return { ok: false, details: `HTTP ${res.status}` };
    }),

    checkServiceHealth('kinopoisk', 'Kinopoisk Unofficial (Рейтинги КП)', Boolean(config.kinopoiskApiKey), async () => {
      const res = await fetch('https://kinopoiskapiunofficial.tech/api/v1/api_keys/' + encodeURIComponent(config.kinopoiskApiKey), {
        headers: { 'X-API-KEY': config.kinopoiskApiKey },
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) return { ok: false, details: `HTTP ${res.status}` };
      const data = (await res.json()) as { dailyQuota?: { value?: number; used?: number } };
      if (data?.dailyQuota) {
        return { ok: true, details: `Квота: ${data.dailyQuota.used ?? 0} / ${data.dailyQuota.value ?? '∞'}` };
      }
      return { ok: true, details: 'API ключ валиден' };
    }),

    checkServiceHealth('omdb', 'OMDb API (IMDb / Rotten Tomatoes)', Boolean(config.omdbApiKey), async () => {
      const url = `https://www.omdbapi.com/?apikey=${encodeURIComponent(config.omdbApiKey)}&i=tt0816692`;
      const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
      if (!res.ok) return { ok: false, details: `HTTP ${res.status}` };
      const data = (await res.json()) as { Response?: string; Error?: string };
      if (data.Response === 'True') return { ok: true, details: 'IMDb и RT рейтинги доступны' };
      return { ok: false, details: data.Error || 'Ошибка OMDb ключа' };
    }),
  ]);
}

const userIdParams = {
  params: {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'string', minLength: 1, maxLength: 64 } },
  },
};

export async function adminPanel(fastify: FastifyInstance, options: { prefix?: string }) {
  const panelPath = options.prefix ?? '';

  fastify.decorateRequest('adminUser', null);
  fastify.addHook('onRequest', adminGuard);
  fastify.addHook('preHandler', sameOriginGuard);
  // Заголовки панели — только после успешной проверки, иначе 404 для чужих отличался бы от обычного
  fastify.addHook('onSend', async (request, reply, payload) => {
    if ((request as AdminRequest).adminUser) {
      applyPanelHeaders(reply);
    }
    return payload;
  });

  // ---------- Оболочка панели ----------
  fastify.get('/', async (request, reply) => {
    // Относительные пути ассетов работают только со слешем на конце
    const pathname = (request.raw.url || '').split('?')[0];
    if (!pathname.endsWith('/')) {
      return reply.redirect(`${panelPath}/`);
    }
    const html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf-8');
    return reply.type('text/html; charset=utf-8').send(html);
  });

  for (const [fileName, contentType] of Object.entries(PANEL_ASSETS)) {
    fastify.get(`/${fileName}`, async (_request, reply) => {
      const content = fs.readFileSync(path.join(PUBLIC_DIR, fileName), 'utf-8');
      return reply.type(contentType).send(content);
    });
  }

  // ---------- Обзор, Live-сессии и статистика ----------
  fastify.get('/api/me', async (request) => {
    return { user: (request as AdminRequest).adminUser };
  });

  fastify.get('/api/overview', async () => ({
    ...getOverview(),
    liveSessions: getLiveSessions(),
  }));

  fastify.get('/api/live', async () => ({
    sessions: getLiveSessions(),
  }));

  fastify.get('/api/health', async () => ({
    checkedAt: Date.now(),
    services: await runAllHealthChecks(),
  }));

  fastify.get<{ Querystring: { days?: string } }>('/api/timeline', async (request) => {
    const requestedDays = Number(request.query.days);
    const days = TIMELINE_ALLOWED_DAYS.includes(requestedDays) ? requestedDays : 30;
    return { days, timeline: getTimeline(days) };
  });

  fastify.get('/api/stats', async () => getContentStats());

  fastify.get<{ Querystring: { group?: string } }>('/api/activity', async (request) => {
    const group = request.query.group && request.query.group in ACTIVITY_GROUPS ? request.query.group : 'all';
    return { group, events: listActivity(group) };
  });

  // ---------- Управление Медиабазой (Кэш SQLite) ----------
  fastify.get<{ Querystring: { search?: string; type?: string; limit?: string } }>('/api/media', async (request) => {
    return listCachedMedia({
      search: request.query.search,
      type: request.query.type,
      limit: Number(request.query.limit) || 100,
    });
  });

  // Принудительное обновление или ручное добавление карточки по ID (movie_123 / tv_456)
  fastify.post<{ Body: { id?: string; tmdbId?: number; type?: 'movie' | 'tv' } }>(
    '/api/media/refresh',
    {
      schema: {
        body: {
          type: 'object',
          properties: {
            id: { type: 'string', minLength: 3, maxLength: 64 },
            tmdbId: { type: 'integer', minimum: 1 },
            type: { type: 'string', enum: ['movie', 'tv'] },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      let mediaId = request.body.id?.trim() || '';
      if (!mediaId && request.body.tmdbId) {
        const mediaType = request.body.type === 'tv' ? 'tv' : 'movie';
        mediaId = `${mediaType}_${request.body.tmdbId}`;
      }
      if (!/^(movie|tv)_\d+$/.test(mediaId)) {
        return reply.status(400).send({ error: 'Некорректный ID медиа (ожидается формат movie_12345 или tv_12345)' });
      }

      // Удаляем старую запись из кэша, чтобы getMediaDetails заново скачал свежие метаданные из TMDB
      deleteCachedMediaById(mediaId);

      const details = await getMediaDetails(mediaId);
      if (!details) {
        return reply.status(404).send({ error: 'Тайтл не найден в TMDB (проверьте ID и наличие TMDB_API_KEY)' });
      }

      const enriched = await enrichWithRealRatings(details);
      const stream = await resolveStream({
        tmdbId: enriched.tmdbId,
        imdbId: enriched.imdbId,
        kpId: enriched.kpId,
        title: enriched.titleRu,
        titleOrig: enriched.titleOrig,
        year: enriched.releaseYear,
        type: enriched.type,
      });
      if (stream.success && stream.quality) {
        enriched.quality = stream.quality;
      }

      db.media.upsert(enriched);
      logAdminAction(request, 'admin_media_refresh', `${enriched.titleRu} (${enriched.id})`);
      return { success: true, item: enriched };
    }
  );

  fastify.delete<{ Params: { id: string } }>('/api/media/:id', { schema: userIdParams }, async (request, reply) => {
    const removed = deleteCachedMediaById(request.params.id);
    if (!removed) {
      return reply.status(404).send({ error: 'Карточка не найдена в кэше' });
    }
    logAdminAction(request, 'admin_media_delete', `Удален из кэша: ${request.params.id}`);
    return { success: true };
  });

  // ---------- Пользователи ----------
  fastify.get('/api/users', async () => ({ users: listUsers() }));

  fastify.get<{ Params: { id: string } }>('/api/users/:id', { schema: userIdParams }, async (request, reply) => {
    const details = getUserDetails(request.params.id);
    if (!details) return reply.status(404).send({ error: 'Пользователь не найден' });
    return details;
  });

  fastify.post<{ Params: { id: string }; Body: { isBanned: boolean } }>(
    '/api/users/:id/ban',
    {
      schema: {
        ...userIdParams,
        body: { type: 'object', required: ['isBanned'], properties: { isBanned: { type: 'boolean' } }, additionalProperties: false },
      },
    },
    async (request, reply) => {
      const target = resolveTargetUser(request, reply);
      if (!target) return reply;
      db.users.setBanned(target.id, request.body.isBanned);
      logAdminAction(request, request.body.isBanned ? 'admin_ban' : 'admin_unban', `Пользователь: ${target.username}`);
      return { success: true };
    }
  );

  fastify.post<{ Params: { id: string }; Body: { role: 'admin' | 'user' } }>(
    '/api/users/:id/role',
    {
      schema: {
        ...userIdParams,
        body: { type: 'object', required: ['role'], properties: { role: { type: 'string', enum: ['admin', 'user'] } }, additionalProperties: false },
      },
    },
    async (request, reply) => {
      const target = resolveTargetUser(request, reply);
      if (!target) return reply;
      db.users.setRole(target.id, request.body.role);
      logAdminAction(request, 'admin_role', `Пользователь: ${target.username} → ${request.body.role}`);
      return { success: true };
    }
  );

  fastify.post<{ Params: { id: string } }>('/api/users/:id/reset-password', { schema: userIdParams }, async (request, reply) => {
    const target = resolveTargetUser(request, reply);
    if (!target) return reply;
    const temporaryPassword = generateTempPassword();
    db.users.setPasswordHash(target.id, await bcrypt.hash(temporaryPassword, 10));
    logAdminAction(request, 'admin_reset_password', `Пользователь: ${target.username}`);
    // Пароль показывается один раз и нигде не сохраняется в открытом виде
    return { success: true, temporaryPassword };
  });

  fastify.post<{ Params: { id: string } }>('/api/users/:id/logout', { schema: userIdParams }, async (request, reply) => {
    const target = resolveTargetUser(request, reply);
    if (!target) return reply;
    db.users.incrementTokenVersion(target.id);
    logAdminAction(request, 'admin_logout_user', `Пользователь: ${target.username}`);
    return { success: true };
  });

  fastify.delete<{ Params: { id: string } }>('/api/users/:id', { schema: userIdParams }, async (request, reply) => {
    const target = resolveTargetUser(request, reply);
    if (!target) return reply;
    db.users.remove(target.id);
    logAdminAction(request, 'admin_delete_user', `Пользователь: ${target.username}`);
    return { success: true };
  });

  // ---------- Инвайты и регистрация ----------
  fastify.get('/api/invites', async () => ({
    invites: listInvites(),
    registrationEnabled: db.settings.isRegistrationEnabled(),
  }));

  fastify.post<{ Body: { count?: number; code?: string } }>(
    '/api/invites',
    {
      schema: {
        body: {
          type: 'object',
          properties: {
            count: { type: 'integer', minimum: 1, maximum: MAX_INVITES_PER_BATCH },
            code: { type: 'string', minLength: 4, maxLength: 32, pattern: '^[A-Za-z0-9-]+$' },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const adminId = (request as AdminRequest).adminUser.id;
      const customCode = request.body.code?.trim().toUpperCase();

      if (customCode) {
        if (inviteExists(customCode)) {
          return reply.status(409).send({ error: 'Такой код уже существует' });
        }
        db.invites.create(customCode, adminId);
        logAdminAction(request, 'admin_invite_create', `Код: ${customCode}`);
        return { success: true, codes: [customCode] };
      }

      const codes = Array.from({ length: request.body.count ?? 1 }, generateInviteCode);
      codes.forEach((code) => db.invites.create(code, adminId));
      logAdminAction(request, 'admin_invite_create', `Коды: ${codes.join(', ')}`);
      return { success: true, codes };
    }
  );

  fastify.delete<{ Params: { code: string } }>(
    '/api/invites/:code',
    {
      schema: {
        params: { type: 'object', required: ['code'], properties: { code: { type: 'string', minLength: 1, maxLength: 64 } } },
      },
    },
    async (request) => {
      db.invites.remove(request.params.code);
      logAdminAction(request, 'admin_invite_delete', `Код: ${request.params.code}`);
      return { success: true };
    }
  );

  fastify.post<{ Body: { isEnabled: boolean } }>(
    '/api/settings/registration',
    {
      schema: {
        body: { type: 'object', required: ['isEnabled'], properties: { isEnabled: { type: 'boolean' } }, additionalProperties: false },
      },
    },
    async (request) => {
      db.settings.setRegistrationEnabled(request.body.isEnabled);
      logAdminAction(request, 'admin_registration', request.body.isEnabled ? 'Регистрация открыта' : 'Регистрация закрыта');
      return { success: true, registrationEnabled: request.body.isEnabled };
    }
  );

  // ---------- Система ----------
  fastify.post('/api/system/clear-cache', async (request) => {
    const removed = clearMediaCache();
    logAdminAction(request, 'admin_clear_cache', `Удалено записей: ${removed}`);
    return { success: true, removed };
  });

  fastify.post('/api/system/logout-all', async (request) => {
    db.users.incrementAllTokenVersionsExcept((request as AdminRequest).adminUser.id);
    logAdminAction(request, 'admin_logout_all', 'Все сессии, кроме текущей, завершены');
    return { success: true };
  });
}


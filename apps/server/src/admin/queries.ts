import fs from 'fs';
import { sqlite, toDayKey, db } from '../db/index.js';
import { config } from '../config.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const ONLINE_WINDOW_MS = 5 * 60 * 1000;
const TOP_MEDIA_LIMIT = 10;
const TOP_WATCHERS_LIMIT = 5;
const USER_RECENT_EVENTS_LIMIT = 50;
const USER_RECENT_IPS_LIMIT = 10;
const ACTIVITY_FEED_LIMIT = 300;

// Группы событий журнала (фильтр приходит из whitelist-а, в SQL идут только ?-параметры)
export const ACTIVITY_GROUPS: Record<string, string[] | null> = {
  all: null,
  auth: ['login', 'register'],
  security: ['login_failed', 'login_blocked'],
  admin: [
    'admin_ban', 'admin_unban', 'admin_role', 'admin_reset_password', 'admin_logout_user',
    'admin_delete_user', 'admin_invite_create', 'admin_invite_delete', 'admin_registration',
    'admin_clear_cache', 'admin_logout_all', 'admin_media_refresh', 'admin_media_delete',
  ],
};

function countOf(sql: string, ...params: (string | number)[]): number {
  return (sqlite.prepare(sql).get(...params) as { c: number | null }).c ?? 0;
}

function startOfDay(dayKey: string): number {
  return new Date(`${dayKey}T00:00:00`).getTime();
}

function databaseSizeBytes(): number {
  return ['', '-wal', '-shm'].reduce((total, suffix) => {
    try {
      return total + fs.statSync(`${config.databaseUrl}${suffix}`).size;
    } catch {
      return total;
    }
  }, 0);
}

export function getOverview() {
  const now = Date.now();
  const today = toDayKey(now);

  return {
    users: {
      total: countOf('SELECT COUNT(*) c FROM users'),
      admins: countOf("SELECT COUNT(*) c FROM users WHERE role = 'admin'"),
      banned: countOf('SELECT COUNT(*) c FROM users WHERE is_banned = 1'),
      onlineNow: countOf('SELECT COUNT(*) c FROM users WHERE last_seen_at > ?', now - ONLINE_WINDOW_MS),
      active24h: countOf('SELECT COUNT(*) c FROM users WHERE last_seen_at > ?', now - DAY_MS),
      active7d: countOf('SELECT COUNT(*) c FROM users WHERE last_seen_at > ?', now - 7 * DAY_MS),
      new7d: countOf('SELECT COUNT(*) c FROM users WHERE created_at > ?', now - 7 * DAY_MS),
    },
    invites: {
      active: countOf('SELECT COUNT(*) c FROM invites WHERE is_used = 0'),
      used: countOf('SELECT COUNT(*) c FROM invites WHERE is_used = 1'),
    },
    watch: {
      totalSeconds: countOf('SELECT SUM(watch_seconds) c FROM users'),
      todaySeconds: countOf('SELECT SUM(watch_seconds) c FROM daily_activity WHERE day = ?', today),
      visitorsToday: countOf('SELECT COUNT(*) c FROM daily_activity WHERE day = ?', today),
    },
    security: {
      failedLogins24h: countOf("SELECT COUNT(*) c FROM activity_log WHERE event_type = 'login_failed' AND created_at > ?", now - DAY_MS),
    },
    media: {
      cached: countOf('SELECT COUNT(*) c FROM cached_media'),
      trackedRecords: countOf('SELECT COUNT(*) c FROM user_media_status'),
    },
    system: {
      dbSizeBytes: databaseSizeBytes(),
      uptimeSeconds: Math.round(process.uptime()),
      memoryMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
      nodeVersion: process.version,
    },
    registrationEnabled: db.settings.isRegistrationEnabled(),
  };
}

// Подневная статистика: посетители, часы просмотра, регистрации, входы, неудачные входы
export function getTimeline(days: number) {
  const now = Date.now();
  const dayKeys = Array.from({ length: days }, (_, i) => toDayKey(now - (days - 1 - i) * DAY_MS));
  const since = startOfDay(dayKeys[0]);

  const dailyRows = sqlite.prepare(`
    SELECT day, COUNT(*) visitors, SUM(watch_seconds) watch_seconds
    FROM daily_activity WHERE day >= ? GROUP BY day
  `).all(dayKeys[0]) as unknown as { day: string; visitors: number; watch_seconds: number | null }[];
  const dailyByKey = new Map(dailyRows.map((row) => [row.day, row]));

  const countByDay = (timestamps: { created_at: number }[]) => {
    const counts = new Map<string, number>();
    for (const { created_at } of timestamps) {
      const key = toDayKey(created_at);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  };

  const registrations = countByDay(sqlite.prepare('SELECT created_at FROM users WHERE created_at >= ?').all(since) as unknown as { created_at: number }[]);
  const eventsSince = (type: string) => countByDay(
    sqlite.prepare('SELECT created_at FROM activity_log WHERE event_type = ? AND created_at >= ?').all(type, since) as unknown as { created_at: number }[]
  );
  const logins = eventsSince('login');
  const failedLogins = eventsSince('login_failed');

  return dayKeys.map((day) => ({
    day,
    visitors: dailyByKey.get(day)?.visitors ?? 0,
    watchHours: Math.round(((dailyByKey.get(day)?.watch_seconds ?? 0) / 3600) * 10) / 10,
    registrations: registrations.get(day) ?? 0,
    logins: logins.get(day) ?? 0,
    failedLogins: failedLogins.get(day) ?? 0,
  }));
}

export function getContentStats() {
  const topMedia = sqlite.prepare(`
    SELECT ums.media_id AS mediaId, COUNT(*) AS users,
      SUM(CASE WHEN ums.status = 'completed' THEN 1 ELSE 0 END) AS completed,
      cm.title_ru AS title, cm.poster_url AS posterUrl, cm.release_year AS year, cm.type AS type
    FROM user_media_status ums
    LEFT JOIN cached_media cm ON cm.id = ums.media_id
    GROUP BY ums.media_id
    ORDER BY users DESC, completed DESC
    LIMIT ?
  `).all(TOP_MEDIA_LIMIT);

  const statuses = sqlite.prepare('SELECT status, COUNT(*) AS count FROM user_media_status GROUP BY status').all();

  const topWatchers = sqlite.prepare(`
    SELECT id, username, watch_seconds AS watchSeconds FROM users
    WHERE watch_seconds > 0 ORDER BY watch_seconds DESC LIMIT ?
  `).all(TOP_WATCHERS_LIMIT);

  // Входы по часам суток за 30 дней
  const loginTimes = sqlite.prepare("SELECT created_at FROM activity_log WHERE event_type = 'login' AND created_at > ?")
    .all(Date.now() - 30 * DAY_MS) as unknown as { created_at: number }[];
  const loginsByHour = Array.from({ length: 24 }, () => 0);
  for (const { created_at } of loginTimes) {
    loginsByHour[new Date(created_at).getHours()] += 1;
  }

  return { topMedia, statuses, topWatchers, loginsByHour };
}

export function listUsers() {
  // Никогда не отдаем password_hash и token_version
  return sqlite.prepare(`
    SELECT u.id, u.username, u.role, u.created_at AS createdAt, u.last_seen_at AS lastSeenAt,
      u.last_login_at AS lastLoginAt, u.watch_seconds AS watchSeconds, u.is_banned AS isBanned,
      (SELECT code FROM invites WHERE used_by = u.id LIMIT 1) AS inviteCode,
      (SELECT COUNT(*) FROM user_media_status WHERE user_id = u.id) AS recordsCount
    FROM users u
    ORDER BY u.created_at DESC
  `).all();
}

export function getUserDetails(userId: string) {
  const user = sqlite.prepare(`
    SELECT id, username, role, created_at AS createdAt, last_seen_at AS lastSeenAt,
      last_login_at AS lastLoginAt, last_ip AS lastIp, watch_seconds AS watchSeconds, is_banned AS isBanned
    FROM users WHERE id = ?
  `).get(userId);
  if (!user) return null;

  const invite = sqlite.prepare(`
    SELECT i.code, i.created_at AS createdAt, i.used_at AS usedAt, i.created_by AS createdById, creator.username AS createdBy
    FROM invites i LEFT JOIN users creator ON creator.id = i.created_by
    WHERE i.used_by = ? LIMIT 1
  `).get(userId) ?? null;

  const records = sqlite.prepare(`
    SELECT ums.media_id AS mediaId, ums.status, ums.current_season AS season, ums.current_episode AS episode,
      ums.progress_seconds AS progressSeconds, ums.duration_seconds AS durationSeconds,
      ums.is_favorite AS isFavorite, ums.updated_at AS updatedAt,
      cm.title_ru AS title, cm.poster_url AS posterUrl, cm.type AS type, cm.release_year AS year
    FROM user_media_status ums
    LEFT JOIN cached_media cm ON cm.id = ums.media_id
    WHERE ums.user_id = ?
    ORDER BY ums.updated_at DESC
  `).all(userId);

  const recentEvents = sqlite.prepare(`
    SELECT id, event_type AS type, ip, details, created_at AS createdAt
    FROM activity_log WHERE user_id = ? ORDER BY created_at DESC LIMIT ?
  `).all(userId, USER_RECENT_EVENTS_LIMIT);

  const ips = sqlite.prepare(`
    SELECT ip, COUNT(*) AS count, MAX(created_at) AS lastAt
    FROM activity_log WHERE user_id = ? AND ip IS NOT NULL
    GROUP BY ip ORDER BY lastAt DESC LIMIT ?
  `).all(userId, USER_RECENT_IPS_LIMIT);

  const now = Date.now();
  const dayKeys = Array.from({ length: 30 }, (_, i) => toDayKey(now - (29 - i) * DAY_MS));
  const dailyRows = sqlite.prepare('SELECT day, watch_seconds FROM daily_activity WHERE user_id = ? AND day >= ?')
    .all(userId, dayKeys[0]) as unknown as { day: string; watch_seconds: number }[];
  const dailyByKey = new Map(dailyRows.map((row) => [row.day, row.watch_seconds]));
  const daily = dayKeys.map((day) => ({
    day,
    isVisited: dailyByKey.has(day),
    watchMinutes: Math.round((dailyByKey.get(day) ?? 0) / 60),
  }));

  const invitesCreated = countOf('SELECT COUNT(*) c FROM invites WHERE created_by = ?', userId);

  return { user, invite, records, recentEvents, ips, daily, invitesCreated };
}

export function listInvites() {
  return sqlite.prepare(`
    SELECT i.code, i.is_used AS isUsed, i.created_at AS createdAt, i.used_at AS usedAt,
      i.created_by AS createdById, creator.username AS createdBy,
      i.used_by AS usedById, consumer.username AS usedBy
    FROM invites i
    LEFT JOIN users creator ON creator.id = i.created_by
    LEFT JOIN users consumer ON consumer.id = i.used_by
    ORDER BY i.created_at DESC
  `).all();
}

export function inviteExists(code: string): boolean {
  return Boolean(sqlite.prepare('SELECT 1 FROM invites WHERE code = ?').get(code));
}

export function listActivity(group: string) {
  const types = ACTIVITY_GROUPS[group] ?? null;
  if (!types) {
    return sqlite.prepare(`
      SELECT id, event_type AS type, user_id AS userId, username, ip, details, created_at AS createdAt
      FROM activity_log ORDER BY created_at DESC LIMIT ?
    `).all(ACTIVITY_FEED_LIMIT);
  }
  const placeholders = types.map(() => '?').join(', ');
  return sqlite.prepare(`
    SELECT id, event_type AS type, user_id AS userId, username, ip, details, created_at AS createdAt
    FROM activity_log WHERE event_type IN (${placeholders}) ORDER BY created_at DESC LIMIT ?
  `).all(...types, ACTIVITY_FEED_LIMIT);
}

// Полная очистка кэша метаданных: карточки заново подтянутся из TMDB по запросу
export function clearMediaCache(): number {
  const result = sqlite.prepare('DELETE FROM cached_media').run();
  sqlite.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  return Number(result.changes);
}

// Активные сессии просмотра («Смотрят прямо сейчас»): только события плеера за последние 30 минут
const LIVE_WATCH_WINDOW_MS = 30 * 60 * 1000;

export function getLiveSessions() {
  const now = Date.now();
  const cutoff = now - LIVE_WATCH_WINDOW_MS;

  return sqlite.prepare(`
    SELECT
      u.id AS userId,
      u.username,
      u.last_seen_at AS lastSeenAt,
      ums.media_id AS mediaId,
      ums.status,
      ums.current_season AS season,
      ums.current_episode AS episode,
      ums.progress_seconds AS progressSeconds,
      ums.duration_seconds AS durationSeconds,
      ums.last_playback_at AS updatedAt,
      cm.title_ru AS title,
      cm.poster_url AS posterUrl,
      cm.type AS type,
      cm.release_year AS year,
      cm.quality AS quality
    FROM user_media_status ums
    JOIN users u ON u.id = ums.user_id
    LEFT JOIN cached_media cm ON cm.id = ums.media_id
    WHERE ums.status = 'watching' AND ums.last_playback_at > ?
    ORDER BY ums.last_playback_at DESC
    LIMIT 20
  `).all(cutoff);
}

// Список закэшированных медиа с фильтрацией и поиском для вкладки «Медиабаза»
export function listCachedMedia(params: { search?: string; type?: string; limit?: number } = {}) {
  const limit = Math.min(Math.max(params.limit || 100, 10), 300);
  const search = (params.search || '').trim().toLowerCase();
  const type = params.type && params.type !== 'all' ? params.type : null;

  let sql = `
    SELECT
      cm.id,
      cm.tmdb_id AS tmdbId,
      cm.kp_id AS kpId,
      cm.imdb_id AS imdbId,
      cm.type,
      cm.title_ru AS titleRu,
      cm.title_orig AS titleOrig,
      cm.poster_url AS posterUrl,
      cm.release_year AS releaseYear,
      cm.rating_kp AS ratingKp,
      cm.rating_imdb AS ratingImdb,
      cm.rating_source AS ratingSource,
      cm.rating_rt AS ratingRt,
      cm.quality,
      cm.duration_minutes AS durationMinutes,
      cm.updated_at AS updatedAt,
      (SELECT COUNT(*) FROM user_media_status ums WHERE ums.media_id = cm.id) AS usersCount
    FROM cached_media cm
    WHERE 1=1
  `;
  const sqlParams: (string | number)[] = [];

  if (type === 'movie' || type === 'tv') {
    sql += ' AND cm.type = ?';
    sqlParams.push(type);
  }

  if (search) {
    sql += ` AND instr(fold_text(
      cm.title_ru || char(10) || COALESCE(cm.title_orig, '') || char(10) || cm.id || char(10) ||
      COALESCE(cm.tmdb_id, '') || char(10) || COALESCE(cm.kp_id, '') || char(10) || COALESCE(cm.imdb_id, '')
    ), fold_text(?)) > 0`;
    sqlParams.push(search);
  }
  sql += ' ORDER BY cm.updated_at DESC, cm.id LIMIT ?';
  sqlParams.push(limit);

  const items = sqlite.prepare(sql).all(...sqlParams);

  return {
    totalCached: countOf('SELECT COUNT(*) c FROM cached_media'),
    moviesCached: countOf("SELECT COUNT(*) c FROM cached_media WHERE type = 'movie'"),
    tvCached: countOf("SELECT COUNT(*) c FROM cached_media WHERE type = 'tv'"),
    items,
  };
}

export function deleteCachedMediaById(id: string): boolean {
  const res = sqlite.prepare('DELETE FROM cached_media WHERE id = ?').run(id);
  return Number(res.changes) > 0;
}


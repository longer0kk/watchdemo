import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';
import { config } from '../config.js';
import { EPISODE_COMPLETION, MOVIE_COMPLETION, isFinished } from '../services/progress.js';
import { JUNK_GENRES, DISALLOWED_FOREIGN_SCRIPTS } from './filters.js';

// Создание папки data при необходимости
const dbDir = path.dirname(config.databaseUrl);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

export const sqlite = new DatabaseSync(config.databaseUrl);
// SQLite lower() обрабатывает только ASCII. Поиск по русским названиям должен работать и до LIMIT.
sqlite.function('fold_text', { deterministic: true }, value => String(value ?? '').toLowerCase().replace(/ё/g, 'е'));

// Внутри транзакции выполняем только синхронные операции SQLite.
export function transaction<T>(work: () => T): T {
  sqlite.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    sqlite.exec('COMMIT');
    return result;
  } catch (err) {
    sqlite.exec('ROLLBACK');
    throw err;
  }
}

// Режим WAL для высокой скорости одновременного чтения и записи
sqlite.exec('PRAGMA journal_mode = WAL;');
sqlite.exec('PRAGMA synchronous = NORMAL;');
sqlite.exec('PRAGMA foreign_keys = ON;');

import { UserDb, InviteDb, UserMediaStatusDb, MediaItem, CachedMediaDb, ActivityLogDb, WatchHistoryDb } from './schema.js';
export type { UserDb, InviteDb, UserMediaStatusDb, MediaItem, CachedMediaDb, ActivityLogDb, WatchHistoryDb };

// Сколько дней хранить журнал активности
const ACTIVITY_LOG_RETENTION_DAYS = 180;
const DAY_MS = 24 * 60 * 60 * 1000;

// Ключ дня по локальному времени сервера: 'YYYY-MM-DD'
export function toDayKey(timestamp: number): string {
  const date = new Date(timestamp);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function parseDbMedia(row: CachedMediaDb): MediaItem {
  return {
    id: row.id,
    tmdbId: row.tmdb_id,
    kpId: row.kp_id ?? undefined,
    imdbId: row.imdb_id ?? undefined,
    type: row.type as 'movie' | 'tv',
    titleRu: row.title_ru,
    titleOrig: row.title_orig || row.title_ru,
    posterUrl: row.poster_url,
    backdropUrl: row.backdrop_url,
    overview: row.overview || '',
    releaseYear: row.release_year,
    releaseDate: row.release_date ?? undefined,
    ratingKp: row.rating_kp ?? undefined,
    ratingImdb: row.rating_imdb || 0,
    ratingSource: row.rating_source ?? 'Оценка',
    detailsAt: row.details_at ?? undefined,
    streamCheckedAt: row.stream_checked_at ?? undefined,
    streamMissingAt: row.stream_missing_at ?? undefined,
    ratingRt: row.rating_rt ?? undefined,
    // Пустая строка = качество неизвестно (плашка скрывается), реальное значение
    // появляется после первого резолва стрима
    quality: row.quality || '',
    durationMinutes: row.duration_minutes || 0,
    genres: JSON.parse(row.genres_json || '[]'),
    cast: row.cast_json ? JSON.parse(row.cast_json) : undefined,
    trailerYoutubeKey: row.trailer_youtube_key ?? undefined,
    seasonsData: row.seasons_data_json ? JSON.parse(row.seasons_data_json) : undefined,
  };
}

export function initDatabase() {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      created_at INTEGER NOT NULL,
      token_version INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS revoked_sessions (
      session_id TEXT PRIMARY KEY,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS playback_sequences (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      media_id TEXT NOT NULL,
      playback_id TEXT NOT NULL,
      sequence INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, media_id, playback_id)
    );
    CREATE INDEX IF NOT EXISTS idx_playback_updated ON playback_sequences(updated_at);

    CREATE TABLE IF NOT EXISTS invites (
      code TEXT PRIMARY KEY,
      created_by TEXT,
      used_by TEXT,
      is_used INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      used_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS user_media_status (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      media_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'planned',
      current_season INTEGER DEFAULT 1,
      current_episode INTEGER DEFAULT 1,
      progress_seconds INTEGER DEFAULT 0,
      duration_seconds INTEGER DEFAULT 0,
      is_favorite INTEGER NOT NULL DEFAULT 0,
      is_bookmarked INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL,
      auto_advanced_at INTEGER,
      translation_id TEXT,
      translation_name TEXT
    );

    CREATE TABLE IF NOT EXISTS cached_media (
      id TEXT PRIMARY KEY,
      tmdb_id INTEGER,
      kp_id INTEGER,
      imdb_id TEXT,
      type TEXT NOT NULL,
      title_ru TEXT NOT NULL,
      title_orig TEXT,
      poster_url TEXT,
      backdrop_url TEXT,
      overview TEXT,
      release_year INTEGER,
      release_date TEXT,
      rating_kp REAL,
      rating_imdb REAL,
      rating_rt INTEGER,
      quality TEXT,
      duration_minutes INTEGER,
      genres_json TEXT,
      cast_json TEXT,
      trailer_youtube_key TEXT,
      seasons_data_json TEXT,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_cached_media_type_year ON cached_media(type, release_year);
    CREATE INDEX IF NOT EXISTS idx_cached_media_ratings ON cached_media(rating_imdb, rating_kp);
    CREATE INDEX IF NOT EXISTS idx_ums_user_id ON user_media_status(user_id);
    CREATE INDEX IF NOT EXISTS idx_ums_media ON user_media_status(media_id);
    CREATE INDEX IF NOT EXISTS idx_cached_media_updated ON cached_media(updated_at DESC, id);
    CREATE INDEX IF NOT EXISTS idx_cached_media_type_updated ON cached_media(type, updated_at DESC, id);
    CREATE INDEX IF NOT EXISTS idx_ums_updated ON user_media_status(user_id, updated_at);

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS daily_activity (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      day TEXT NOT NULL,
      watch_seconds INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, day)
    );

    CREATE TABLE IF NOT EXISTS activity_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL,
      user_id TEXT,
      username TEXT,
      ip TEXT,
      details TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_daily_activity_day ON daily_activity(day);
    CREATE INDEX IF NOT EXISTS idx_activity_log_created ON activity_log(created_at);
    CREATE INDEX IF NOT EXISTS idx_activity_log_user ON activity_log(user_id, created_at);

    CREATE TABLE IF NOT EXISTS watch_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      day TEXT NOT NULL,
      media_id TEXT NOT NULL,
      season INTEGER NOT NULL DEFAULT 0,
      episode INTEGER NOT NULL DEFAULT 0,
      watch_seconds INTEGER NOT NULL DEFAULT 0,
      progress_seconds INTEGER NOT NULL DEFAULT 0,
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      is_completed INTEGER NOT NULL DEFAULT 0,
      first_watched_at INTEGER NOT NULL,
      last_watched_at INTEGER NOT NULL,
      UNIQUE(user_id, day, media_id, season, episode)
    );
    CREATE INDEX IF NOT EXISTS idx_watch_history_user_day ON watch_history(user_id, day);
    CREATE INDEX IF NOT EXISTS idx_watch_history_user_last ON watch_history(user_id, last_watched_at DESC);
    CREATE INDEX IF NOT EXISTS idx_watch_history_user_media ON watch_history(user_id, media_id, day);
  `);

  // Миграции колонок пользователей для админ-панели
  const userColumnMigrations = [
    'ALTER TABLE users ADD COLUMN is_banned INTEGER NOT NULL DEFAULT 0',
    'ALTER TABLE users ADD COLUMN last_seen_at INTEGER',
    'ALTER TABLE users ADD COLUMN last_login_at INTEGER',
    'ALTER TABLE users ADD COLUMN last_ip TEXT',
  ];
  for (const migration of userColumnMigrations) {
    try {
      sqlite.exec(migration);
    } catch {
      // колонка уже есть
    }
  }

  // Время просмотра: при первом добавлении колонки заполняем оценкой по текущим записям
  try {
    sqlite.exec('ALTER TABLE users ADD COLUMN watch_seconds INTEGER NOT NULL DEFAULT 0');
    sqlite.exec(`
      UPDATE users SET watch_seconds = COALESCE((
        SELECT SUM(CASE WHEN status = 'completed' THEN duration_seconds ELSE progress_seconds END)
        FROM user_media_status WHERE user_id = users.id
      ), 0)
    `);
  } catch {
    // колонка уже есть
  }

  sqlite.prepare('DELETE FROM activity_log WHERE created_at < ?').run(Date.now() - ACTIVITY_LOG_RETENTION_DAYS * DAY_MS);
  sqlite.prepare('DELETE FROM revoked_sessions WHERE expires_at <= ?').run(Date.now());
  sqlite.prepare('DELETE FROM playback_sequences WHERE updated_at < ?').run(Date.now() - DAY_MS);

  // Миграция для существующих баз: колонка метки авто-перехода серий и синхронизация озвучки
  for (const umsMigration of [
    'ALTER TABLE user_media_status ADD COLUMN auto_advanced_at INTEGER',
    'ALTER TABLE user_media_status ADD COLUMN translation_id TEXT',
    'ALTER TABLE user_media_status ADD COLUMN translation_name TEXT',
  ]) {
    try {
      sqlite.exec(umsMigration);
    } catch {
      // колонка уже есть
    }
  }

  // Миграция для существующих баз: колонка версии токена для отзыва JWT
  try {
    sqlite.exec('ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0');
  } catch {
    // колонка уже есть
  }

  const columns = sqlite.prepare('PRAGMA table_info(user_media_status)').all();
  const mediaColumns = sqlite.prepare('PRAGMA table_info(cached_media)').all();
  transaction(() => {
    if (!columns.some(column => column.name === 'last_playback_at')) {
      sqlite.exec('ALTER TABLE user_media_status ADD COLUMN last_playback_at INTEGER');
      // Ранее автоматическая отметка истории имела общий порог 85%.
      // Не переопределяем ручные отметки пользователя и запись о полном просмотре.
      sqlite.prepare(`
        UPDATE watch_history SET is_completed = CASE WHEN season > 0 THEN 1 ELSE 0 END
        WHERE duration_seconds > 0 AND (
          (season > 0 AND progress_seconds >= duration_seconds * ? AND is_completed = 0)
          OR (season = 0 AND is_completed = 1 AND progress_seconds >= duration_seconds * 0.85
            AND progress_seconds < duration_seconds * ? AND NOT EXISTS (
              SELECT 1 FROM user_media_status u WHERE u.user_id = watch_history.user_id
              AND u.media_id = watch_history.media_id AND u.status = 'completed'
            ))
        )
      `).run(EPISODE_COMPLETION, MOVIE_COMPLETION);
    }
    sqlite.exec('CREATE INDEX IF NOT EXISTS idx_ums_playback ON user_media_status(last_playback_at DESC) WHERE status = \'watching\'');
    for (const [name, type] of [['rating_source', 'TEXT'], ['details_at', 'INTEGER'],
      ['stream_checked_at', 'INTEGER'], ['stream_missing_at', 'INTEGER']]) {
      if (!mediaColumns.some(column => column.name === name)) {
        sqlite.exec(`ALTER TABLE cached_media ADD COLUMN ${name} ${type}`);
      }
    }
  });
  if (!columns.some((column) => column.name === 'is_bookmarked')) {
    transaction(() => {
      sqlite.exec('ALTER TABLE user_media_status ADD COLUMN is_bookmarked INTEGER NOT NULL DEFAULT 0');
      sqlite.exec("UPDATE user_media_status SET is_bookmarked = 1 WHERE status = 'planned'");
    });
  }

  // Одноразовый мягкий backfill истории просмотров из текущих записей user_media_status
  try {
    const historyCount = (sqlite.prepare('SELECT COUNT(*) as count FROM watch_history').get() as { count: number }).count;
    if (historyCount === 0) {
      const rows = sqlite.prepare(`
        SELECT ums.user_id, ums.media_id, ums.status, ums.current_season, ums.current_episode,
               ums.progress_seconds, ums.duration_seconds, ums.updated_at, cm.type AS media_type
        FROM user_media_status ums
        LEFT JOIN cached_media cm ON cm.id = ums.media_id
        WHERE ums.status IN ('watching', 'completed')
          AND (ums.progress_seconds > 0 OR ums.status = 'completed')
      `).all() as unknown as Array<{
        user_id: string;
        media_id: string;
        status: string;
        current_season: number | null;
        current_episode: number | null;
        progress_seconds: number | null;
        duration_seconds: number | null;
        updated_at: number;
        media_type: string | null;
      }>;

      const insertHistory = sqlite.prepare(`
        INSERT OR IGNORE INTO watch_history (
          user_id, day, media_id, season, episode, watch_seconds, progress_seconds, duration_seconds, is_completed, first_watched_at, last_watched_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const row of rows) {
        const isTv = row.media_type === 'tv' || row.media_id.startsWith('tv_');
        const season = isTv ? Math.max(1, row.current_season || 1) : 0;
        const episode = isTv ? Math.max(1, row.current_episode || 1) : 0;
        const progressSeconds = Math.max(0, row.progress_seconds || 0);
        const durationSeconds = Math.max(0, row.duration_seconds || 0);
        const isCompleted = Number(row.status === 'completed' || isFinished(isTv, progressSeconds, durationSeconds));
        const day = toDayKey(row.updated_at);
        insertHistory.run(
          row.user_id,
          day,
          row.media_id,
          season,
          episode,
          progressSeconds,
          progressSeconds,
          durationSeconds,
          isCompleted,
          row.updated_at,
          row.updated_at
        );
      }
    }
  } catch {
    // игнорируем ошибки backfill
  }

  // Очистка нерелевантного кэша (невышедшие годы в будущем, кроме сохранённых в списках пользователя, нелокализованные иероглифы, ток-шоу)
  try {
    const currentYear = new Date().getFullYear();
    sqlite.prepare(`
      DELETE FROM cached_media
      WHERE release_year > ?
        AND id NOT IN (SELECT media_id FROM user_media_status)
    `).run(currentYear);

    // Нормализация качества: старые фейковые '4K HDR' обнуляем, у остальных
    // ставим реальный максимум плеера Alloha (2160p при флаге 4K, иначе 1080p)
    const qualityRows = sqlite.prepare("SELECT id, quality FROM cached_media WHERE quality IS NOT NULL AND quality != ''").all() as unknown as { id: string; quality: string }[];
    const updQuality = sqlite.prepare('UPDATE cached_media SET quality = ? WHERE id = ?');
    for (const row of qualityRows) {
      const isFakeDefault = /^4k hdr$/i.test(row.quality.trim());
      const normalized = isFakeDefault ? '' : (/4k|2160/i.test(row.quality) ? '2160p' : '1080p');
      if (normalized !== row.quality) {
        updQuality.run(normalized, row.id);
      }
    }

    // Миграция разрешений TMDB картинок в кэше: original -> w1280 (в 9 раз легче), w600_and_h900_bestv2 -> w342
    sqlite.prepare(`
      UPDATE cached_media
      SET backdrop_url = REPLACE(backdrop_url, '/t/p/original/', '/t/p/w1280/'),
          poster_url = REPLACE(poster_url, '/t/p/w600_and_h900_bestv2/', '/t/p/w342/')
      WHERE backdrop_url LIKE '%/t/p/original/%' OR poster_url LIKE '%/t/p/w600_and_h900_bestv2/%'
    `).run();

    const allCached = sqlite.prepare('SELECT id, title_ru, genres_json FROM cached_media').all() as unknown as { id: string; title_ru: string; genres_json?: string }[];
    const delStmt = sqlite.prepare('DELETE FROM cached_media WHERE id = ?');
    for (const row of allCached) {
      if (DISALLOWED_FOREIGN_SCRIPTS.test(row.title_ru)) {
        delStmt.run(row.id);
        continue;
      }
      if (row.genres_json) {
        try {
          const genres: string[] = JSON.parse(row.genres_json);
          if (genres.some(g => JUNK_GENRES.has(g.toLowerCase()))) {
            delStmt.run(row.id);
            continue;
          }
        } catch {}
      }
    }
  } catch {
    // игнорируем если таблица пуста
  }

  // Создание начального инвайта, если пользователей еще нет.
  // Проверяем только пользователей: если админ удалил все инвайты до регистрации
  // первого пользователя, код должен пересоздаться, иначе вход в систему заблокируется.
  const userCount = (sqlite.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number }).count;

  if (userCount === 0 && config.initialAdminInviteCode) {
    const existing = sqlite.prepare('SELECT code FROM invites WHERE code = ?').get(config.initialAdminInviteCode);
    if (!existing) {
      const insertInvite = sqlite.prepare(`
        INSERT INTO invites (code, created_by, is_used, created_at)
        VALUES (?, ?, 0, ?)
      `);
      insertInvite.run(config.initialAdminInviteCode, 'SYSTEM', Date.now());
      console.log(`[Database] Initial admin invite code generated: ${config.initialAdminInviteCode}`);
    }
  }
}

// Репозитории запросов
export const db = {
  sessions: {
    isRevoked(sessionId: string): boolean {
      return Boolean(sqlite.prepare('SELECT 1 FROM revoked_sessions WHERE session_id = ?').get(sessionId));
    },
    revoke(sessionId: string, expiresAt: number): void {
      sqlite.prepare('DELETE FROM revoked_sessions WHERE expires_at <= ?').run(Date.now());
      sqlite.prepare('INSERT OR IGNORE INTO revoked_sessions (session_id, expires_at) VALUES (?, ?)').run(sessionId, expiresAt);
    },
  },
  users: {
    findByUsername(username: string): UserDb | undefined {
      return sqlite.prepare('SELECT * FROM users WHERE username = ?').get(username) as UserDb | undefined;
    },
    findById(id: string): UserDb | undefined {
      return sqlite.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserDb | undefined;
    },
    create(user: { id: string; username: string; passwordHash: string; role: string; tokenVersion?: number }): void {
      sqlite.prepare(`
        INSERT INTO users (id, username, password_hash, role, created_at, token_version)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(user.id, user.username, user.passwordHash, user.role, Date.now(), user.tokenVersion ?? 0);
    },
    incrementTokenVersion(userId: string): void {
      sqlite.prepare('UPDATE users SET token_version = token_version + 1 WHERE id = ?').run(userId);
    },
    count(): number {
      return (sqlite.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number }).count;
    },
    countAdmins(): number {
      return (sqlite.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'admin'").get() as { count: number }).count;
    },
    // Отметка «был онлайн» + уникальный посетитель дня
    touchSeen(userId: string, ip: string): void {
      const now = Date.now();
      sqlite.prepare('UPDATE users SET last_seen_at = ?, last_ip = ? WHERE id = ?').run(now, ip, userId);
      sqlite.prepare('INSERT OR IGNORE INTO daily_activity (user_id, day) VALUES (?, ?)').run(userId, toDayKey(now));
    },
    recordLogin(userId: string, ip: string): void {
      const now = Date.now();
      sqlite.prepare('UPDATE users SET last_login_at = ?, last_seen_at = ?, last_ip = ? WHERE id = ?').run(now, now, ip, userId);
      sqlite.prepare('INSERT OR IGNORE INTO daily_activity (user_id, day) VALUES (?, ?)').run(userId, toDayKey(now));
    },
    addWatchTime(userId: string, seconds: number, now = Date.now()): void {
      sqlite.prepare('UPDATE users SET watch_seconds = watch_seconds + ? WHERE id = ?').run(seconds, userId);
      sqlite.prepare(`
        INSERT INTO daily_activity (user_id, day, watch_seconds) VALUES (?, ?, ?)
        ON CONFLICT(user_id, day) DO UPDATE SET watch_seconds = watch_seconds + excluded.watch_seconds
      `).run(userId, toDayKey(now), seconds);
    },
    // Блокировка всегда инвалидирует активные сессии
    setBanned(userId: string, isBanned: boolean): void {
      sqlite.prepare('UPDATE users SET is_banned = ?, token_version = token_version + 1 WHERE id = ?').run(isBanned ? 1 : 0, userId);
    },
    setRole(userId: string, role: 'admin' | 'user'): void {
      sqlite.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, userId);
    },
    setPasswordHash(userId: string, passwordHash: string): void {
      sqlite.prepare('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?').run(passwordHash, userId);
    },
    incrementAllTokenVersionsExcept(userId: string): void {
      sqlite.prepare('UPDATE users SET token_version = token_version + 1 WHERE id != ?').run(userId);
    },
    remove(userId: string): void {
      sqlite.prepare('DELETE FROM users WHERE id = ?').run(userId);
    }
  },

  settings: {
    get(key: string): string | undefined {
      const row = sqlite.prepare('SELECT value FROM app_settings WHERE key = ?').get(key) as { value: string } | undefined;
      return row?.value;
    },
    set(key: string, value: string): void {
      sqlite.prepare(`
        INSERT INTO app_settings (key, value) VALUES (?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value
      `).run(key, value);
    },
    // По умолчанию регистрация по инвайтам включена
    isRegistrationEnabled(): boolean {
      return this.get('registration_enabled') !== '0';
    },
    setRegistrationEnabled(isEnabled: boolean): void {
      this.set('registration_enabled', isEnabled ? '1' : '0');
    }
  },

  activity: {
    log(event: { type: string; userId?: string | null; username?: string | null; ip?: string | null; details?: string | null }): void {
      sqlite.prepare(`
        INSERT INTO activity_log (event_type, user_id, username, ip, details, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(event.type, event.userId ?? null, event.username ?? null, event.ip ?? null, event.details ?? null, Date.now());
    }
  },

  invites: {
    findActive(code: string): InviteDb | undefined {
      return sqlite.prepare('SELECT * FROM invites WHERE code = ? AND is_used = 0').get(code) as InviteDb | undefined;
    },
    consume(code: string, userId: string): boolean {
      const res = sqlite.prepare(`
        UPDATE invites
        SET is_used = 1, used_by = ?, used_at = ?
        WHERE code = ? AND is_used = 0
      `).run(userId, Date.now(), code);
      return res.changes === 1;
    },
    markUsed(code: string, userId: string): void {
      sqlite.prepare(`
        UPDATE invites
        SET is_used = 1, used_by = ?, used_at = ?
        WHERE code = ?
      `).run(userId, Date.now(), code);
    },
    create(code: string, createdBy: string): void {
      sqlite.prepare(`
        INSERT INTO invites (code, created_by, is_used, created_at)
        VALUES (?, ?, 0, ?)
      `).run(code, createdBy, Date.now());
    },
    getAll(): InviteDb[] {
      return sqlite.prepare('SELECT * FROM invites ORDER BY created_at DESC').all() as unknown as InviteDb[];
    },
    remove(code: string): void {
      sqlite.prepare('DELETE FROM invites WHERE code = ?').run(code);
    }
  },

  tracking: {
    acceptPulse(userId: string, mediaId: string, playbackId: string, sequence: number, now: number): boolean {
      if (sequence === 1) {
        sqlite.prepare('DELETE FROM playback_sequences WHERE updated_at < ?').run(now - DAY_MS);
      }
      const result = sqlite.prepare(`
        INSERT INTO playback_sequences (user_id, media_id, playback_id, sequence, updated_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(user_id, media_id, playback_id) DO UPDATE SET
          sequence = excluded.sequence, updated_at = excluded.updated_at
        WHERE excluded.sequence > playback_sequences.sequence
      `).run(userId, mediaId, playbackId, sequence, now);
      return result.changes === 1;
    },
    setBookmark(id: string, userId: string, mediaId: string, enabled: boolean): void {
      if (enabled) {
        sqlite.prepare(`
          INSERT INTO user_media_status (id, user_id, media_id, status, is_bookmarked, updated_at)
          VALUES (?, ?, ?, 'planned', 1, ?)
          ON CONFLICT(id) DO UPDATE SET is_bookmarked = 1
        `).run(id, userId, mediaId, Date.now());
        return;
      }
      // Старые записи «Буду смотреть» могли уже содержать позицию и озвучку.
      const row = this.findById(id);
      if (!row) return;
      if (row.status === 'planned' && !row.progress_seconds && !row.duration_seconds &&
          row.current_season <= 1 && row.current_episode <= 1 &&
          !row.translation_id && !row.translation_name && !row.is_favorite) {
        this.remove(id);
        return;
      }
      sqlite.prepare(`
        UPDATE user_media_status SET is_bookmarked = 0,
          status = CASE WHEN status = 'planned' THEN 'watching' ELSE status END
        WHERE id = ?
      `).run(id);
    },
    findById(id: string): UserMediaStatusDb | undefined {
      return sqlite.prepare('SELECT * FROM user_media_status WHERE id = ?').get(id) as UserMediaStatusDb | undefined;
    },
    saveProgress(params: {
      id: string;
      userId: string;
      mediaId: string;
      status: string;
      season: number;
      episode: number;
      progressSeconds: number;
      durationSeconds: number;
      // Метка авто-перехода: ставится при переключении серии, сбрасывается обычным пульсом
      autoAdvancedAt?: number | null;
      translationId?: string | null;
      translationName?: string | null;
    }): void {
      const existing = sqlite.prepare('SELECT id FROM user_media_status WHERE id = ?').get(params.id);
      const now = Date.now();
      const trId = params.translationId && params.translationId.trim() ? params.translationId.trim() : null;
      const trName = params.translationName && params.translationName.trim() ? params.translationName.trim() : null;

      if (existing) {
        sqlite.prepare(`
          UPDATE user_media_status
          SET status = ?,
              current_season = ?,
              current_episode = ?,
              progress_seconds = ?,
              duration_seconds = ?,
              updated_at = ?,
              auto_advanced_at = ?,
              translation_id = COALESCE(?, translation_id),
              translation_name = COALESCE(?, translation_name),
              is_bookmarked = CASE WHEN ? = 'completed' THEN 0 ELSE is_bookmarked END,
              last_playback_at = ?
          WHERE id = ?
        `).run(
          params.status,
          params.season,
          params.episode,
          params.progressSeconds,
          params.durationSeconds,
          now,
          params.autoAdvancedAt ?? null,
          trId,
          trName,
          params.status,
          now,
          params.id
        );
      } else {
        sqlite.prepare(`
          INSERT INTO user_media_status (
            id, user_id, media_id, status, current_season, current_episode, progress_seconds, duration_seconds, is_favorite, updated_at, auto_advanced_at, translation_id, translation_name, last_playback_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
        `).run(
          params.id,
          params.userId,
          params.mediaId,
          params.status,
          params.season,
          params.episode,
          params.progressSeconds,
          params.durationSeconds,
          now,
          params.autoAdvancedAt ?? null,
          trId,
          trName,
          now
        );
      }
    },
    markWithoutEpisode(id: string, userId: string, mediaId: string): void {
      // Если позиция уже была, сохраняем её. Для новой отметки серия неизвестна.
      sqlite.prepare(`
        INSERT INTO user_media_status (id, user_id, media_id, status, is_bookmarked, current_season, current_episode, updated_at)
        VALUES (?, ?, ?, 'completed', 0, NULL, NULL, ?)
        ON CONFLICT(id) DO UPDATE SET status = 'completed', is_bookmarked = 0, updated_at = excluded.updated_at
      `).run(id, userId, mediaId, Date.now());
    },
    setStatus(id: string, userId: string, mediaId: string, status: string): void {
      const existing = sqlite.prepare('SELECT id FROM user_media_status WHERE id = ?').get(id);
      const now = Date.now();
      const isBookmarked = status === 'planned' ? 1 : 0;

      if (existing) {
        sqlite.prepare(
          'UPDATE user_media_status SET status = ?, is_bookmarked = ?, updated_at = ?, auto_advanced_at = NULL WHERE id = ?'
        ).run(status, isBookmarked, now, id);
      } else {
        sqlite.prepare(`
          INSERT INTO user_media_status (id, user_id, media_id, status, is_bookmarked, updated_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(id, userId, mediaId, status, isBookmarked, now);
      }
    },
    getListRows(userId: string) {
      const rows = sqlite.prepare(`
        SELECT u.id AS tracking_id, u.user_id, u.media_id, u.status, u.current_season, u.current_episode,
               u.progress_seconds, u.duration_seconds, u.translation_id, u.translation_name, u.is_favorite,
               u.is_bookmarked, u.updated_at AS tracking_updated_at,
               m.id, m.type, m.tmdb_id, m.kp_id, m.imdb_id, m.title_ru, m.title_orig, m.release_year, m.release_date,
               m.poster_url, m.backdrop_url, m.rating_kp, m.rating_imdb, m.rating_rt, m.rating_source,
               m.duration_minutes, m.quality, m.genres_json
        FROM user_media_status u LEFT JOIN cached_media m ON m.id = u.media_id
        WHERE u.user_id = ? ORDER BY u.updated_at DESC, u.id
      `).all(userId) as unknown as Array<UserMediaStatusDb & CachedMediaDb & { tracking_id: string; tracking_updated_at: number }>;
      return rows.map(row => ({
        ...row, id: row.tracking_id, updated_at: row.tracking_updated_at,
        media: row.id ? parseDbMedia(row) : null,
      }));
    },
    getByUser(userId: string): UserMediaStatusDb[] {
      return sqlite.prepare('SELECT * FROM user_media_status WHERE user_id = ? ORDER BY updated_at DESC').all(userId) as unknown as UserMediaStatusDb[];
    },
    // Отмечает просмотр стартовавшим: создает запись "Смотрю сейчас" либо
    // переводит "Буду смотреть" в "Смотрю" (прогресс и серия сохраняются)
    ensureWatching(id: string, userId: string, mediaId: string): void {
      const existing = sqlite.prepare('SELECT id, status FROM user_media_status WHERE id = ?').get(id) as { id: string; status: string } | undefined;
      if (!existing) {
        sqlite.prepare(`
          INSERT INTO user_media_status (id, user_id, media_id, status, updated_at)
          VALUES (?, ?, ?, 'watching', ?)
        `).run(id, userId, mediaId, Date.now());
        return;
      }
      if (existing.status === 'planned') {
        sqlite.prepare("UPDATE user_media_status SET status = 'watching', updated_at = ?, auto_advanced_at = NULL WHERE id = ?").run(Date.now(), id);
      }
    },
    // Полное ручное редактирование записи (статус, прогресс, сезон/серия)
    updateRecord(params: {
      id: string;
      userId: string;
      mediaId: string;
      status: string;
      season: number;
      episode: number;
      progressSeconds: number;
      durationSeconds: number;
    }): void {
      const existing = sqlite.prepare('SELECT id FROM user_media_status WHERE id = ?').get(params.id);
      const now = Date.now();
      const isBookmarked = params.status === 'planned' ? 1 : 0;
      if (existing) {
        sqlite.prepare(`
          UPDATE user_media_status
          SET status = ?,
              current_season = ?,
              current_episode = ?,
              progress_seconds = ?,
              duration_seconds = ?,
              updated_at = ?,
              auto_advanced_at = NULL,
              is_bookmarked = ?
          WHERE id = ?
        `).run(params.status, params.season, params.episode, params.progressSeconds, params.durationSeconds, now, isBookmarked, params.id);
      } else {
        sqlite.prepare(`
          INSERT INTO user_media_status (id, user_id, media_id, status, current_season, current_episode, progress_seconds, duration_seconds, updated_at, is_bookmarked)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(params.id, params.userId, params.mediaId, params.status, params.season, params.episode, params.progressSeconds, params.durationSeconds, now, isBookmarked);
      }
    },
    remove(id: string): void {
      sqlite.prepare('DELETE FROM user_media_status WHERE id = ?').run(id);
    }
  },

  media: {
    findById(id: string): MediaItem | undefined {
      const row = sqlite.prepare('SELECT * FROM cached_media WHERE id = ?').get(id) as CachedMediaDb | undefined;
      if (!row) return undefined;
      return parseDbMedia(row);
    },
    findMany(ids: string[]): Map<string, MediaItem> {
      if (!ids.length) return new Map();
      const rows = sqlite.prepare(`
        SELECT * FROM cached_media WHERE id IN (SELECT value FROM json_each(?))
      `).all(JSON.stringify(ids)) as unknown as CachedMediaDb[];
      return new Map(rows.map(row => [row.id, parseDbMedia(row)]));
    },
    search(query: string, limit = 60): MediaItem[] {
      const rows = sqlite.prepare(`
        WITH q AS (SELECT fold_text(?) AS term)
        SELECT m.* FROM cached_media m, q
        WHERE instr(fold_text(title_ru), term) OR instr(fold_text(title_orig), term)
        ORDER BY (fold_text(title_ru) = term OR fold_text(title_orig) = term) DESC, updated_at DESC, id
        LIMIT ?
      `).all(query, limit) as unknown as CachedMediaDb[];
      return rows.map(parseDbMedia);
    },
    markStream(id: string, available: boolean, quality?: string): void {
      const now = Date.now();
      if (available) {
        sqlite.prepare(`UPDATE cached_media SET stream_checked_at = ?, stream_missing_at = NULL,
          quality = COALESCE(?, quality) WHERE id = ?`).run(now, quality ?? null, id);
      } else {
        sqlite.prepare('UPDATE cached_media SET stream_missing_at = ? WHERE id = ?').run(now, id);
      }
    },
    upsert(item: MediaItem, kind: 'summary' | 'details' | 'ratings' = 'summary'): void {
      // Только успешная загрузка подробностей подтверждает полноту карточки.
      const detailsAt = kind === 'details' ? Date.now() : null;
      const replaceRating = `excluded.rating_imdb > 0 AND (
        COALESCE(rating_imdb, 0) = 0 OR excluded.rating_source = 'IMDb'
        OR (COALESCE(rating_source, '') <> 'IMDb' AND (
          excluded.details_at IS NOT NULL
          OR (details_at IS NULL AND (excluded.rating_source = 'TMDB' OR excluded.imdb_id IS NOT NULL))
        )))`;
      const stmt = sqlite.prepare(`
        INSERT INTO cached_media (
          id, tmdb_id, kp_id, imdb_id, type, title_ru, title_orig,
          poster_url, backdrop_url, overview, release_year, release_date,
          rating_kp, rating_imdb, rating_rt, quality, duration_minutes,
          genres_json, cast_json, trailer_youtube_key, seasons_data_json, updated_at,
          details_at, rating_source, stream_checked_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          kp_id = COALESCE(excluded.kp_id, kp_id),
          imdb_id = COALESCE(excluded.imdb_id, imdb_id),
          title_ru = CASE WHEN excluded.details_at IS NOT NULL THEN excluded.title_ru ELSE title_ru END,
          title_orig = CASE WHEN excluded.details_at IS NOT NULL THEN excluded.title_orig ELSE title_orig END,
          release_year = COALESCE(excluded.release_year, release_year),
          release_date = COALESCE(excluded.release_date, release_date),
          poster_url = COALESCE(NULLIF(excluded.poster_url, ''), poster_url),
          backdrop_url = COALESCE(NULLIF(excluded.backdrop_url, ''), backdrop_url),
          overview = CASE WHEN details_at IS NULL OR excluded.details_at IS NOT NULL
            THEN COALESCE(NULLIF(excluded.overview, ''), overview) ELSE overview END,
          rating_kp = COALESCE(excluded.rating_kp, rating_kp),
          rating_rt = COALESCE(excluded.rating_rt, rating_rt),
          rating_imdb = CASE WHEN ${replaceRating} THEN excluded.rating_imdb ELSE rating_imdb END,
          rating_source = CASE WHEN ${replaceRating} THEN excluded.rating_source ELSE rating_source END,
          quality = COALESCE(NULLIF(excluded.quality, ''), quality),
          duration_minutes = CASE WHEN excluded.details_at IS NOT NULL
            OR (details_at IS NULL AND excluded.imdb_id IS NOT NULL AND imdb_id IS NULL)
            THEN COALESCE(excluded.duration_minutes, duration_minutes)
            ELSE COALESCE(duration_minutes, excluded.duration_minutes) END,
          genres_json = CASE WHEN details_at IS NULL OR excluded.details_at IS NOT NULL
            THEN COALESCE(excluded.genres_json, genres_json) ELSE genres_json END,
          cast_json = CASE WHEN excluded.details_at IS NOT NULL THEN COALESCE(excluded.cast_json, cast_json)
            ELSE COALESCE(cast_json, excluded.cast_json) END,
          trailer_youtube_key = COALESCE(excluded.trailer_youtube_key, trailer_youtube_key),
          seasons_data_json = COALESCE(excluded.seasons_data_json, seasons_data_json),
          details_at = COALESCE(excluded.details_at, details_at),
          stream_checked_at = COALESCE(excluded.stream_checked_at, stream_checked_at),
          stream_missing_at = CASE WHEN excluded.stream_checked_at > stream_missing_at THEN NULL ELSE stream_missing_at END,
          updated_at = excluded.updated_at
      `);
      stmt.run(
        item.id, item.tmdbId, item.kpId || null, item.imdbId || null, item.type, item.titleRu,
        item.titleOrig || item.titleRu, item.posterUrl, item.backdropUrl, item.overview || '',
        item.releaseYear, item.releaseDate || null, item.ratingKp ?? null, item.ratingImdb || 0,
        item.ratingRt ?? null, item.quality || '', item.durationMinutes || null,
        item.genres?.length ? JSON.stringify(item.genres) : null,
        item.cast?.length ? JSON.stringify(item.cast) : null, item.trailerYoutubeKey || null,
        item.seasonsData?.length ? JSON.stringify(item.seasonsData) : null, Date.now(),
        detailsAt, item.ratingSource ?? 'Оценка', item.streamCheckedAt ?? null
      );
    },
    upsertMany(items: MediaItem[]): void {
      for (const item of items) {
        try {
          this.upsert(item);
        } catch {
          // ignore individual item parse/upsert errors
        }
      }
    },
    filterCached(filters: {
      type?: 'all' | 'movie' | 'tv';
      genre?: string;
      year?: string;
      yearFrom?: number;
      yearTo?: number;
      actor?: string;
      minRating?: number;
      maxRating?: number;
      sort?: string;
      limit?: number;
      offset?: number;
    }): MediaItem[] {
      // ВАЖНО: в SQL подставляются только фиксированные значения через ?-параметры
      // или проверки на конкретные строки (sort/year/type). Произвольные строки
      // пользователя (genre, actor) фильтруются в JS после выборки — не подставлять их в запрос!
      let query = 'SELECT * FROM cached_media WHERE 1=1';
      const params: (string | number)[] = [];

      if (filters.type && filters.type !== 'all') {
        query += ' AND type = ?';
        params.push(filters.type);
      }

      if (filters.minRating && filters.minRating > 0) {
        query += ' AND (rating_imdb >= ? OR rating_kp >= ?)';
        params.push(filters.minRating, filters.minRating);
      }

      if (filters.maxRating && filters.maxRating > 0 && filters.maxRating < 10) {
        query += ' AND (rating_imdb <= ? AND (rating_kp IS NULL OR rating_kp <= ?))';
        params.push(filters.maxRating, filters.maxRating);
      }

      if (filters.yearFrom && Number.isFinite(filters.yearFrom) && filters.yearFrom > 1880) {
        query += ' AND release_year >= ?';
        params.push(Math.floor(filters.yearFrom));
      }

      if (filters.yearTo && Number.isFinite(filters.yearTo) && filters.yearTo > 1880) {
        query += ' AND release_year <= ?';
        params.push(Math.floor(filters.yearTo));
      }

      if (!filters.yearFrom && !filters.yearTo && filters.year && filters.year !== 'Все года') {
        if (filters.year === '2025') {
          query += ' AND release_year = 2025';
        } else if (filters.year === '2024') {
          query += ' AND release_year = 2024';
        } else if (filters.year === '2023') {
          query += ' AND release_year = 2023';
        } else if (filters.year === '2022') {
          query += ' AND release_year = 2022';
        } else if (filters.year === '2020-2022') {
          query += ' AND release_year BETWEEN 2020 AND 2022';
        } else if (filters.year === '2010-2019') {
          query += ' AND release_year BETWEEN 2010 AND 2019';
        } else if (filters.year === '2000-2009') {
          query += ' AND release_year BETWEEN 2000 AND 2009';
        } else if (filters.year === '1990-1999') {
          query += ' AND release_year BETWEEN 1990 AND 1999';
        } else if (filters.year === 'До 1990') {
          query += ' AND release_year < 1990';
        }
      }

      if (filters.sort === 'top') {
        query += ' ORDER BY rating_imdb DESC, rating_kp DESC, id';
      } else if (filters.sort === 'new') {
        query += ' ORDER BY release_year DESC, release_date DESC, id';
      } else {
        query += ' ORDER BY updated_at DESC, id';
      }

      // Фильтрация до пагинации. Останавливаем SQLite сразу после заполнения окна.
      const wantedLimit = filters.limit || 60;
      const offset = filters.offset || 0;
      const results: MediaItem[] = [];
      const genre = filters.genre && filters.genre !== 'Все' ? filters.genre.toLowerCase() : '';
      const actor = filters.actor?.trim().toLowerCase();
      const today = new Date().toISOString().slice(0, 10);
      const currentYear = Number(today.slice(0, 4));
      let matched = 0;
      for (const row of sqlite.prepare(query).iterate(...params)) {
        const i = parseDbMedia(row as unknown as CachedMediaDb);
        if (!i.releaseYear || i.releaseYear > currentYear || (i.releaseDate && i.releaseDate > today)) continue;
        if (DISALLOWED_FOREIGN_SCRIPTS.test(i.titleRu)) continue;
        if (i.genres.some(g => JUNK_GENRES.has(g.toLowerCase()))) continue;
        if (!/[а-яА-ЯёЁ]/.test(i.titleRu) && (!i.overview || i.overview.includes('Описание отсутствует') || i.overview.trim().length < 15)) continue;
        if (genre && !i.genres.some(g => g.toLowerCase().includes(genre))) continue;
        if (actor && !i.cast?.some(person => person.name.toLowerCase().includes(actor))) continue;
        if (matched++ < offset) continue;
        results.push(i);
        if (results.length >= wantedLimit) break;
      }
      return results;
    },
    count(): number {
      return (sqlite.prepare('SELECT COUNT(*) as count FROM cached_media').get() as { count: number }).count;
    },
    // Обновляет реальное качество после резолва стрима (только для существующих записей кэша)
    setQuality(id: string, quality: string): void {
      sqlite.prepare('UPDATE cached_media SET quality = ? WHERE id = ?').run(quality, id);
    },
    // Сохраняет данные о сезонах сериала (из TMDB или балансера Alloha), если их еще не было в кэше
    setSeasonsData(id: string, seasonsData: Array<{ seasonNumber: number; episodeCount: number; name?: string }>): void {
      if (!seasonsData || seasonsData.length === 0) return;
      sqlite.prepare(`
        UPDATE cached_media
        SET seasons_data_json = ?
        WHERE id = ? AND (seasons_data_json IS NULL OR seasons_data_json = '' OR seasons_data_json = '[]')
      `).run(JSON.stringify(seasonsData), id);
    }
  },

  watchHistory: {
    recordPulse(params: {
      userId: string;
      mediaId: string;
      isTv: boolean;
      season: number;
      episode: number;
      watchedDelta: number;
      progressSeconds: number;
      durationSeconds: number;
      isCompleted: boolean;
      timestamp?: number;
    }): void {
      const now = params.timestamp ?? Date.now();
      const day = toDayKey(now);
      const season = params.isTv ? Math.max(1, Math.floor(params.season || 1)) : 0;
      const episode = params.isTv ? Math.max(1, Math.floor(params.episode || 1)) : 0;
      const watchedDelta = Math.max(0, Math.floor(params.watchedDelta || 0));
      const progress = Math.max(0, Math.floor(params.progressSeconds || 0));
      const duration = Math.max(0, Math.floor(params.durationSeconds || 0));
      const isCompleted = params.isCompleted ? 1 : 0;

      sqlite.prepare(`
        INSERT INTO watch_history (
          user_id, day, media_id, season, episode, watch_seconds, progress_seconds, duration_seconds, is_completed, first_watched_at, last_watched_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id, day, media_id, season, episode) DO UPDATE SET
          watch_seconds = watch_seconds + excluded.watch_seconds,
          progress_seconds = excluded.progress_seconds,
          duration_seconds = CASE WHEN excluded.duration_seconds > 0 THEN excluded.duration_seconds ELSE watch_history.duration_seconds END,
          is_completed = excluded.is_completed,
          last_watched_at = excluded.last_watched_at
      `).run(
        params.userId,
        day,
        params.mediaId,
        season,
        episode,
        watchedDelta,
        progress,
        duration,
        isCompleted,
        now,
        now
      );
    },
    getDailyActivity(userId: string, sinceDay: string): Array<{ day: string; watch_seconds: number }> {
      return sqlite.prepare(`
        SELECT day, watch_seconds
        FROM daily_activity
        WHERE user_id = ? AND day >= ?
        ORDER BY day ASC
      `).all(userId, sinceDay) as unknown as Array<{ day: string; watch_seconds: number }>;
    },
    getTotalDailyWatchSeconds(userId: string): number {
      const row = sqlite.prepare('SELECT COALESCE(SUM(watch_seconds), 0) AS total FROM daily_activity WHERE user_id = ?').get(userId) as { total: number };
      return row?.total ?? 0;
    },
    getAllActiveDays(userId: string): string[] {
      const rows = sqlite.prepare(`
        SELECT day FROM daily_activity WHERE user_id = ? AND watch_seconds > 0
        UNION
        SELECT day FROM watch_history WHERE user_id = ? AND (watch_seconds > 0 OR progress_seconds > 0)
        ORDER BY day DESC
      `).all(userId, userId) as unknown as Array<{ day: string }>;
      return rows.map((r) => r.day);
    },
    getHistorySince(userId: string, sinceDay: string): WatchHistoryDb[] {
      return sqlite.prepare(`
        SELECT * FROM watch_history
        WHERE user_id = ? AND day >= ?
        ORDER BY last_watched_at DESC
      `).all(userId, sinceDay) as unknown as WatchHistoryDb[];
    },
    getRecentHistory(userId: string, limit: number): WatchHistoryDb[] {
      return sqlite.prepare(`
        SELECT * FROM watch_history
        WHERE user_id = ?
        ORDER BY last_watched_at DESC
        LIMIT ?
      `).all(userId, limit) as unknown as WatchHistoryDb[];
    },
    getHistoryForMediaSince(userId: string, mediaIds: string[], sinceDay: string): WatchHistoryDb[] {
      if (mediaIds.length === 0) return [];
      const placeholders = mediaIds.map(() => '?').join(', ');
      return sqlite.prepare(`
        SELECT * FROM watch_history
        WHERE user_id = ? AND day >= ? AND media_id IN (${placeholders})
        ORDER BY last_watched_at DESC
      `).all(userId, sinceDay, ...mediaIds) as unknown as WatchHistoryDb[];
    }
  }
};

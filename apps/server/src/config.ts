import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Попытка загрузить .env из корня проекта или локального каталога
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

export const nodeEnv = process.env.NODE_ENV || 'development';

// JWT_SECRET: в продакшене обязателен сильный уникальный секрет, иначе сервер не стартует.
// Известные плейсхолдеры из .env.example / docker-compose считаются незаданными.
const jwtSecret = (() => {
  const secret = process.env.JWT_SECRET || '';
  const knownPlaceholders = [
    'dev_jwt_secret_watchdemo_2026',
    'dev_jwt_secret_kinofil_2026',
    'change_me_in_production_jwt_secret',
    'super_secret_jwt_key_change_me_in_production',
  ];
  if (!secret || knownPlaceholders.includes(secret) || secret.length < 16) {
    if (nodeEnv === 'production') {
      throw new Error('[Config] JWT_SECRET должен быть задан в .env сильным случайным значением (минимум 16 символов)');
    }
    console.warn('[Config] JWT_SECRET не задан или слишком короткий — используется девелоперский. Для продакшена задайте JWT_SECRET в .env');
    return 'dev_jwt_secret_watchdemo_2026';
  }
  return secret;
})();

// Разрешенные CORS-источники через запятую (например: https://kino.example.com,http://192.168.1.5:8083).
// Пустое значение = CORS открыт для всех (приемлемо только для локальной отладки).
const corsOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

export const config = {
  port: parseInt(process.env.PORT || '3001', 10),
  host: process.env.HOST || '0.0.0.0',
  nodeEnv,
  jwtSecret,
  corsOrigins,
  databaseUrl: process.env.DATABASE_URL || path.resolve(__dirname, '../../../data/watchdemo.sqlite'),
  tmdbApiKey: process.env.TMDB_API_KEY || '',
  kinopoiskApiKey: process.env.KINOPOISK_API_KEY || '',
  omdbApiKey: process.env.OMDB_API_KEY || '',
  initialAdminInviteCode: (() => {
    const code = process.env.INITIAL_ADMIN_INVITE_CODE || '';
    if (nodeEnv === 'production' && (!code || code === 'WATCHDEMO-ADMIN-INIT' || code === 'KINOFIL-ADMIN-INIT')) {
      console.warn('[Security] Предупреждение: INITIAL_ADMIN_INVITE_CODE не задан или равен дефолтному значению. Рекомендуется задать уникальный код в .env.');
    }
    return code || 'WATCHDEMO-ADMIN-INIT';
  })(),
  // Токен видео-балансера Alloha — единственный источник плеера, без него сервис не имеет смысла
  allohaToken: (() => {
    const token = process.env.ALLOHA_TOKEN;
    if (!token) {
      throw new Error('[Config] ALLOHA_TOKEN не задан — укажите его в .env (см. .env.example)');
    }
    return token;
  })(),
  // Каталог собранного фронтенда: если задан, сервер раздает статику (прод-режим в Docker)
  staticDir: process.env.STATIC_DIR || '',
  // Секретный путь админ-панели. Пусто или невалидно = панель полностью отключена
  // (никакого дефолтного «угадываемого» адреса)
  adminPanelPath: (() => {
    const panelPath = (process.env.ADMIN_PANEL_PATH || '').trim();
    if (!panelPath) {
      console.warn('[Config] ADMIN_PANEL_PATH не задан — админ-панель отключена');
      return '';
    }
    const isValidFormat = /^\/[A-Za-z0-9_-]{12,64}$/.test(panelPath);
    const isReservedPrefix = /^\/(api|assets)/i.test(panelPath);
    if (!isValidFormat || isReservedPrefix) {
      console.warn('[Config] ADMIN_PANEL_PATH невалиден (нужно: /<12-64 символов A-Z a-z 0-9 _ ->, не /api и не /assets) — админ-панель отключена');
      return '';
    }
    return panelPath;
  })(),
};

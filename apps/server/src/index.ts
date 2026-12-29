import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import path from 'path';
import fs from 'fs';
import { config } from './config.js';
import { initDatabase } from './db/index.js';
import { authRoutes, registerSessionAuth } from './routes/auth.js';
import { mediaRoutes } from './routes/media.js';
import { trackingRoutes } from './routes/tracking.js';
import { adminPanel } from './admin/panel.js';
import { getClientIp } from './utils/clientIp.js';

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { id: string; tv?: number; sid: string };
    user: { id: string; username: string; role: 'admin' | 'user' };
  }
}

const fastify = Fastify({
  logger: {
    transport: {
      target: 'pino-pretty',
      options: {
        translateTime: 'HH:MM:ss Z',
        ignore: 'pid,hostname',
      },
    },
  },
});

async function main() {
  try {
    // 1. Инициализация базы данных
    initDatabase();

    // 2. Плагины безопасности
    await fastify.register(helmet, {
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", 'https://static.cloudflareinsights.com'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: [
            "'self'",
            'data:',
            'https:',
          ],
          frameSrc: [
            "'self'",
            'https:',
          ],
          connectSrc: ["'self'", 'https://cloudflareinsights.com'],
          frameAncestors: ["'none'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
        },
      },
      crossOriginEmbedderPolicy: false,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    });

    await fastify.register(rateLimit, {
      global: false,
      keyGenerator: getClientIp,
    });

    if (config.corsOrigins.length === 0) {
      console.warn('[Security] CORS_ORIGIN не задан — CORS открыт для всех источников. Задайте CORS_ORIGIN в .env для приватного сервера.');
    }
    await fastify.register(cors, {
      origin: (origin, cb) => {
        if (!origin || config.corsOrigins.length === 0 || config.corsOrigins.includes(origin)) {
          cb(null, true);
        } else {
          cb(null, false);
        }
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    });

    await registerSessionAuth(fastify);

    // 3. Маршруты API
    await fastify.register(authRoutes, { prefix: '/api/auth' });
    await fastify.register(mediaRoutes, { prefix: '/api/media' });
    await fastify.register(trackingRoutes, { prefix: '/api/tracking' });

    // Health check
    fastify.get('/api/health', async () => {
      return { status: 'ok', service: 'Watch Demo Core', timestamp: new Date().toISOString() };
    });

    // Раздача собранного фронтенда (прод-режим, Docker): API и статика на одном порту
    if (config.staticDir && fs.existsSync(config.staticDir)) {
      await fastify.register(fastifyStatic, {
        root: path.resolve(config.staticDir),
        setHeaders(res, filePath) {
          const isHashedAsset = filePath.includes(`${path.sep}assets${path.sep}`);
          if (isHashedAsset) {
            res.header('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.header('Cache-Control', 'no-cache');
          }
        },
      });
      fastify.setNotFoundHandler(async (request, reply) => {
        if (request.url.startsWith('/api') || request.url.startsWith('/assets/')) {
          return reply.status(404).send({ error: 'Не найдено' });
        }
        return reply.sendFile('index.html');
      });
      console.log(`🌐 Фронтенд раздается из: ${path.resolve(config.staticDir)}`);
    }

    // Скрытая админ-панель: регистрируется ПОСЛЕ 404-хендлера, чтобы для посторонних
    // ее адрес отвечал ровно так же, как любая несуществующая страница
    if (config.adminPanelPath) {
      await fastify.register(adminPanel, { prefix: config.adminPanelPath });
    }

    // 4. Запуск сервера
    await fastify.listen({ port: config.port, host: config.host });
    console.log(`\n======================================================`);
    console.log(`🎬 Watch Demo API Server успешно запущен!`);
    console.log(`🌐 Адрес API: http://${config.host === '0.0.0.0' ? 'localhost' : config.host}:${config.port}`);
    console.log(`======================================================\n`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

main();

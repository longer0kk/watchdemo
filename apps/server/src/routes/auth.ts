import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import cookie from '@fastify/cookie';
import jwt from '@fastify/jwt';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { db, sqlite } from '../db/index.js';
import { config } from '../config.js';
import { getClientIp } from '../utils/clientIp.js';

interface RegisterBody {
  username: string;
  password: string;
  inviteCode: string;
}

interface LoginBody {
  username: string;
  password: string;
}

// Защита от timing attack при переборе существующих логинов
const DUMMY_BCRYPT_HASH = '$2a$10$7EqJtq98hPqEX7fNZaFWoO3fQnQ6CqO6rI5rUuDkJmGg9f9rW/Tee';

const LAST_SEEN_THROTTLE_MS = 60_000;
export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 дней
export const SESSION_REFRESH_THRESHOLD_SECONDS = 15 * 24 * 60 * 60; // продлеваем, если осталось < 15 дней

interface SessionClaims {
  id: string;
  tv?: number;
  sid?: string;
  iat?: number;
  exp?: number;
}

function sessionId(claims: SessionClaims): string {
  // Токены до появления sid сохраняют один идентификатор и после продления.
  return claims.sid ?? `legacy:${claims.id}:${claims.tv ?? 0}:${claims.iat ?? claims.exp}`;
}

export async function verifySession(request: FastifyRequest) {
  const claims = await request.jwtVerify<SessionClaims>();
  const user = db.users.findById(claims.id);
  const sid = sessionId(claims);
  if (!user || user.is_banned || (user.token_version ?? 0) !== (claims.tv ?? 0) || db.sessions.isRevoked(sid)) {
    return null;
  }
  return { user, sid, exp: claims.exp };
}

export const COOKIE_OPTIONS = {
  path: '/',
  httpOnly: true,
  secure: config.nodeEnv === 'production',
  sameSite: 'lax' as const,
  maxAge: SESSION_MAX_AGE_SECONDS,
};

const authRateLimitConfig = {
  rateLimit: {
    max: 5,
    timeWindow: '1 minute',
    errorResponseBuilder: () => ({
      error: 'Слишком много попыток авторизации. Пожалуйста, подождите одну минуту.',
    }),
  },
};

const registerSchema = {
  body: {
    type: 'object',
    required: ['username', 'password', 'inviteCode'],
    properties: {
      username: { type: 'string', minLength: 3, maxLength: 32 },
      password: { type: 'string', minLength: 6, maxLength: 72 },
      inviteCode: { type: 'string', minLength: 3, maxLength: 64 },
    },
    additionalProperties: false,
  },
};

const loginSchema = {
  body: {
    type: 'object',
    required: ['username', 'password'],
    properties: {
      username: { type: 'string', minLength: 1, maxLength: 100 },
      password: { type: 'string', minLength: 1, maxLength: 100 },
    },
    additionalProperties: false,
  },
};

export async function registerSessionAuth(fastify: FastifyInstance) {
  await fastify.register(cookie);
  await fastify.register(jwt, {
    secret: config.jwtSecret,
    sign: {
      expiresIn: SESSION_MAX_AGE_SECONDS,
    },
    cookie: {
      cookieName: 'token',
      signed: false,
    },
  });

  // Декоратор обязательной авторизации (валидация JWT + проверка в БД + автопродление сессии на каждом устройстве)
  fastify.decorate('authenticate', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const session = await verifySession(request);
      if (!session) {
        return reply.status(401).send({ error: 'Необходима авторизация' });
      }
      const { user, exp, sid } = session;
      // Независимое скользящее продление: если до истечения токена конкретного устройства осталось меньше 15 дней,
      // автоматически выдаем свежий 30-дневный токен в cookie (не затрагивая остальные устройства)
      const nowSec = Math.floor(Date.now() / 1000);
      if (typeof exp === 'number' && exp - nowSec < SESSION_REFRESH_THRESHOLD_SECONDS) {
        const refreshedToken = fastify.jwt.sign({ id: user.id, tv: user.token_version ?? 0, sid });
        reply.setCookie('token', refreshedToken, COOKIE_OPTIONS);
      }
      if (!user.last_seen_at || Date.now() - user.last_seen_at > LAST_SEEN_THROTTLE_MS) {
        db.users.touchSeen(user.id, getClientIp(request));
      }
      request.user = { id: user.id, username: user.username, role: user.role };
    } catch {
      return reply.status(401).send({ error: 'Необходима авторизация' });
    }
  });
}

export async function authRoutes(fastify: FastifyInstance) {
  // Регистрация только по действительному инвайт-коду (атомарная операция)
  fastify.post(
    '/register',
    { config: authRateLimitConfig, schema: registerSchema },
    async (request: FastifyRequest<{ Body: RegisterBody }>, reply: FastifyReply) => {
      const { username, password, inviteCode } = request.body;
      const cleanUsername = username.trim();
      const cleanCode = inviteCode.trim().toUpperCase();

      if (cleanUsername.length < 3 || password.length < 6) {
        return reply.status(400).send({ error: 'Логин должен быть от 3 символов, а пароль от 6 символов' });
      }

      // Регистрация может быть закрыта админом; первого пользователя пускаем всегда
      if (!db.settings.isRegistrationEnabled() && db.users.count() > 0) {
        return reply.status(403).send({ error: 'Регистрация временно закрыта' });
      }

      // Быстрая проверка инвайта перед хэшированием пароля
      const invite = db.invites.findActive(cleanCode);
      if (!invite) {
        return reply.status(403).send({ error: 'Неверный или уже использованный инвайт-код' });
      }

      // Проверка уникальности логина
      if (db.users.findByUsername(cleanUsername)) {
        return reply.status(409).send({ error: 'Пользователь с таким логином уже существует' });
      }

      const userId = crypto.randomUUID();
      const passwordHash = await bcrypt.hash(password, 10);

      // Атомарная транзакция для предотвращения гонок и повторного использования инвайта
      sqlite.exec('BEGIN IMMEDIATE');
      let role: 'admin' | 'user' = 'user';
      try {
        const consumed = db.invites.consume(cleanCode, userId);
        if (!consumed) {
          sqlite.exec('ROLLBACK');
          return reply.status(403).send({ error: 'Неверный или уже использованный инвайт-код' });
        }

        const totalUsers = db.users.count();
        role = totalUsers === 0 ? 'admin' : 'user';

        db.users.create({
          id: userId,
          username: cleanUsername,
          passwordHash,
          role,
          tokenVersion: 0,
        });

        sqlite.exec('COMMIT');
      } catch (err: any) {
        sqlite.exec('ROLLBACK');
        if (err?.message?.includes('UNIQUE')) {
          return reply.status(409).send({ error: 'Пользователь с таким логином уже существует' });
        }
        throw err;
      }

      const token = fastify.jwt.sign({ id: userId, tv: 0, sid: crypto.randomUUID() });
      const ip = getClientIp(request);
      db.users.recordLogin(userId, ip);
      db.activity.log({ type: 'register', userId, username: cleanUsername, ip, details: `Инвайт: ${cleanCode}` });

      reply.setCookie('token', token, COOKIE_OPTIONS);

      return reply.send({
        success: true,
        user: { id: userId, username: cleanUsername },
      });
    }
  );

  // Вход с защитой от перебора (rate limiting) и timing attack
  fastify.post(
    '/login',
    { config: authRateLimitConfig, schema: loginSchema },
    async (request: FastifyRequest<{ Body: LoginBody }>, reply: FastifyReply) => {
      const { username, password } = request.body;
      const cleanUsername = username.trim();

      const user = db.users.findByUsername(cleanUsername);
      const isMatch = await bcrypt.compare(password, user ? user.password_hash : DUMMY_BCRYPT_HASH);
      const ip = getClientIp(request);

      if (!user || !isMatch) {
        db.activity.log({ type: 'login_failed', userId: user?.id, username: cleanUsername.slice(0, 64), ip });
        return reply.status(401).send({ error: 'Неверный логин или пароль' });
      }

      // Бан проверяем только после верного пароля — иначе по ответу можно перебирать логины
      if (user.is_banned) {
        db.activity.log({ type: 'login_blocked', userId: user.id, username: user.username, ip });
        return reply.status(403).send({ error: 'Аккаунт заблокирован' });
      }

      const token = fastify.jwt.sign({ id: user.id, tv: user.token_version ?? 0, sid: crypto.randomUUID() });
      db.users.recordLogin(user.id, ip);
      db.activity.log({ type: 'login', userId: user.id, username: user.username, ip });

      reply.setCookie('token', token, COOKIE_OPTIONS);

      return reply.send({
        success: true,
        user: { id: user.id, username: user.username },
      });
    }
  );

  // Проверка текущей сессии (роль клиенту не отдается)
  fastify.get('/me', { preHandler: [fastify.authenticate] }, async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.send({
      user: { id: request.user.id, username: request.user.username },
    });
  });

  // Выход
  fastify.post('/logout', async (request, reply) => {
    // Повтор после потери ответа также успешен, даже если браузер уже удалил cookie.
    const claims = await request.jwtVerify<SessionClaims>({ onlyCookie: Boolean(request.cookies.token) })
      .catch((error) => {
        if (error.statusCode === 401 || error.statusCode === 400) return null;
        throw error;
      });
    if (claims) {
      // Учитываем и токен, продлённый параллельным запросом того же устройства.
      db.sessions.revoke(sessionId(claims), Date.now() + SESSION_MAX_AGE_SECONDS * 1000);
    }
    reply.clearCookie('token', { path: '/', secure: COOKIE_OPTIONS.secure, httpOnly: true, sameSite: 'lax' });
    return reply.send({ success: true });
  });
}

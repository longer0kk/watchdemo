# ===================================================================
# Multi-stage Dockerfile for Watch Demo (порт 8083)
# Сборка фронтенда + сервер с раздачей статики на одном порту
# ===================================================================

FROM node:22-alpine AS builder

WORKDIR /app

# Манифесты зависимостей (для кэша слоев)
COPY package*.json ./
COPY apps/server/package*.json ./apps/server/
COPY apps/web/package*.json ./apps/web/

RUN npm ci

# Исходники и сборка фронтенда
COPY . .
RUN npm --workspace=apps/web run build

# -------------------------------------------------------------------

FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8083
ENV HOST=0.0.0.0
ENV STATIC_DIR=/app/apps/web/dist
ENV DATABASE_URL=/app/data/watchdemo.sqlite

# Только необходимое для запуска: манифесты, сервер, собранный фронтенд, зависимости
COPY package*.json ./
COPY apps/server/package.json ./apps/server/
COPY apps/web/package.json ./apps/web/
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/server ./apps/server
COPY --from=builder /app/apps/web/dist ./apps/web/dist

# Убираем dev-зависимости (vite, types и пр.) — образ меньше
RUN npm prune --omit=dev

# Каталог данных для SQLite (монтируется как volume)
RUN mkdir -p /app/data

EXPOSE 8083

CMD ["npm", "--workspace=apps/server", "run", "start"]

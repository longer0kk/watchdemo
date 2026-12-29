# KinoFil — Technical Overview & AI Agent Context

> Architecture summary, tech stack, codebase navigation, data flow pipelines, and operating guidelines for AI coding agents and developers.

---

## 🛠 Tech Stack & Core Dependencies

### Backend (`apps/server`)
- **Runtime**: Node.js 22 LTS (ES Modules: `"type": "module"`).
- **Web Framework**: [Fastify](https://fastify.dev/) v4.28 (`@fastify/cors`, `@fastify/cookie`, `@fastify/jwt`, `@fastify/static`).
- **Database Engine**: Built-in `node:sqlite` ([`DatabaseSync`](https://nodejs.org/api/sqlite.html)) in **WAL (Write-Ahead Logging)** mode. Zero native C++ compilation overhead; atomic, performant, embedded single-file storage.
- **Security & Hashing**: `bcryptjs` for password hashing, `crypto.randomUUID()` for IDs.
- **Logging**: `pino` + `pino-pretty`.
- **Runtime Transpiler**: `tsx` (TypeScript Execution and Watcher).

### Frontend (`apps/web`)
- **Framework**: React 18.3 + TypeScript 5.7.
- **Bundler & Dev Server**: Vite 6.0.
- **Styling Architecture**: Vanilla CSS with comprehensive CSS custom properties / design tokens inspired by Kinojump (dark aesthetic `#0b0b0e` / `#16161a`, 2:3 card aspect ratio). No Tailwind or bulky UI component libraries.
- **Iconography**: `lucide-react`.

### Deployment & Infrastructure
- **Containerization**: Multi-stage Docker build ([Dockerfile](file:///e:/antigravity/KinoFil/Dockerfile)) bundling Vite frontend into Fastify static delivery on unified port `8083`.
- **Orchestration**: [docker-compose.yml](file:///e:/antigravity/KinoFil/docker-compose.yml) managing the single service `kinofil-app` with host-mounted volume `./data:/app/data`.
- **Security Scripts**: Firewall setup in `scripts/ufw-docker-cloudflare.sh` and `scripts/ufw-cloudflare.sh`.

---

## 📁 Directory & Module Map

```
KinoFil/
├── apps/
│   ├── server/                         # Backend Fastify service
│   │   ├── src/
│   │   │   ├── config.ts               # Env parsing & app configuration
│   │   │   ├── index.ts                # Server entry point, plugins & static routing
│   │   │   ├── admin/                  # Hidden Admin Panel subsystem
│   │   │   │   ├── panel.ts            # Fastify plugin with guard, CSRF & relative routing
│   │   │   │   ├── queries.ts          # Admin SQL metrics, users, timeline, activity queries
│   │   │   │   └── public/             # Zero-bundle static assets (HTML, CSS, JS, SVG charts)
│   │   │   ├── db/
│   │   │   │   ├── index.ts            # node:sqlite instance, WAL mode, queries & tables
│   │   │   │   └── schema.ts           # Shared DB type interfaces
│   │   │   ├── routes/
│   │   │   │   ├── auth.ts             # /api/auth: login, register, me, logout
│   │   │   │   ├── media.ts            # /api/media: discover, recommendations, trending, search, details, stream
│   │   │   │   └── tracking.ts         # /api/tracking: progress pulse, bookmarks, lists
│   │   │   ├── services/
│   │   │   │   ├── player.ts           # Alloha / Kinobox streaming resolver & translations
│   │   │   │   ├── tmdb.ts             # TMDB, KP, OMDb metadata aggregator with offline cache
│   │   │   │   └── franchises.ts       # Curated TV universe definitions for the chronology block
│   │   │   └── utils/
│   │   │       └── clientIp.ts         # Cloudflare/Proxy IP extraction utility
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   └── web/                            # Frontend React SPA
│       ├── src/
│       │   ├── main.tsx                # React DOM mount point
│       │   ├── App.tsx                 # Root layout, router, modal & cabinet state
│       │   ├── types.ts                # Frontend TypeScript entities & interfaces
│       │   ├── index.css               # Global theme tokens, card grids, typography, animations
│       │   ├── services/
│       │   │   └── api.ts              # Fetch wrapper & typed backend API client
│       │   └── components/
│       │       ├── Header.tsx          # Nav bar, live instant search dropdown, user menu
│       │       ├── HeroBanner.tsx      # Cinematic featured hero banner on catalog
│       │       ├── Filters.tsx         # Type/Genre/Year/Rating filters & sorting bar
│       │       ├── MediaCard.tsx       # 2:3 poster card with triple ratings (KP/IMDb/RT)
│       │       ├── MovieDetailsView.tsx# Details page, metadata breakdown & embedded player
│       │       ├── UserCabinetView.tsx # Personal lists (watching, planned, completed, dropped)
│       │       ├── AuthModal.tsx       # Modal login / registration dialog
│       │       ├── AuthScreen.tsx      # Standalone auth screen
│       │       └── TrailerModal.tsx    # YouTube player popup
│       ├── package.json
│       ├── vite.config.ts
│       └── index.html
│
├── data/                               # SQLite database directory (mounted in Docker)
│   └── kinofil.sqlite                  # (+ kinofil.sqlite-wal, kinofil.sqlite-shm)
├── scripts/                            # DevOps helper scripts (UFW / Cloudflare IP filtering)
├── docker-compose.yml                  # Production compose descriptor
├── Dockerfile                          # Multi-stage production Dockerfile
├── .env.example                        # Template for environment configuration
├── package.json                        # Root npm workspace manifest
├── README.md                           # Quick repo overview
├── README_USER.md                      # Comprehensive user documentation
└── PROJECT_OVERVIEW.md                 # Technical overview for AI & developers (this file)
```

---

## 🚪 Key Entry Points & Execution Commands

### Local Development (Monorepo Workspaces)
- **Install dependencies**: `npm install` (installs across all workspace packages).
- **Run Backend in watch mode**: `npm run dev:server` (listens on `http://localhost:3001`).
- **Run Frontend with HMR**: `npm run dev:web` (listens on `http://localhost:5173`, proxies `/api` to port 3001).

### Production Docker
- **Build & start daemon**:
  ```bash
  docker compose up -d --build
  ```
- **View logs**:
  ```bash
  docker compose logs -f app
  ```
- **Stop containers**:
  ```bash
  docker compose down
  ```
- **Apply updates & clean orphans**:
  ```bash
  git pull && docker compose up -d --build --remove-orphans
  ```

---

## 🔄 Architecture & Data Flow Pipeline

### 1. Authentication & Invite System
```mermaid
sequenceDiagram
    participant User as Client (Browser)
    participant Auth as Fastify /api/auth
    participant DB as SQLite (node:sqlite)

    User->>Auth: POST /register { username, password, inviteCode }
    Auth->>DB: Check inviteCode active & not used
    Auth->>DB: Count users (if 0 -> role: 'admin', else 'user')
    Auth->>DB: Hash password with bcryptjs
    Auth->>DB: Mark inviteCode usedBy(userId)
    Auth-->>User: Set HttpOnly cookie with a signed JWT and return the user profile
```

Each login gets a unique session ID (`sid`) that survives token renewal. Logout revokes this ID in `revoked_sessions` and clears the cookie. Both the API and admin panel check revocation. The web app hides private content until logout is confirmed and offers a retry on failure.

### 2. Metadata Aggregation, Discovery & Recommendation System
- **Primary Catalog, Discover & Search**: Handled in [`tmdb.ts`](file:///e:/antigravity/KinoFil/apps/server/src/services/tmdb.ts).
- **Deep Discovery API (`/api/media/discover`)**: TMDB Discover API with rich server-side filtering:
  - Фильтрация по типам (фильмы, сериалы, всё).
  - Сортировки: по популярности, новизне (`now_playing` / `on_the_air` / дата премьеры) и рейтингу.
  - Гибкие диапазоны годов (2025, 2024, 2023, 2022, 2020-2022, 2010-е, 2000-е, 1990-е, до 1990).
  - Полный перечень из 19 жанров.
  - Поиск по актерам (`with_cast` через TMDB Person Search).
  - Минимальный порог рейтинга (6.0+, 7.0+, 7.5+, 8.0+, 8.5+).
  - Серверная пагинация («Загрузить ещё»).
- **Personalized Recommendations (`/api/media/recommendations`)**:
  - Анализ профиля интересов пользователя на основе SQLite `user_media_status`.
  - Учет статусов (`completed`, `watching`, `planned`, `dropped`) и избранного.
  - Подбор похожих картин к последним просмотренным фильмам и топам по любимым жанрам с исключением уже просмотренного.
- **SQLite Persistent Caching (`cached_media`)**:
  - Все запрашиваемые карточки из TMDB автоматически сохраняются в таблицу SQLite `cached_media`.
  - Обеспечивает мгновенную отдачу и бесперебойную работу даже без интернета или при лимитах API.
- **Triple Rating Aggregation**:
  1. **Kinopoisk**: Kinopoisk Unofficial API или эвристики.
  2. **IMDb**: OMDb API или TMDB vote average.
  3. **Rotten Tomatoes**: OMDb API Tomatometer score.


### 3. Online Streaming Resolution
- Stream resolver is implemented in [`player.ts`](file:///e:/antigravity/KinoFil/apps/server/src/services/player.ts).
- Queries Alloha streaming balancer using `ALLOHA_TOKEN` with TMDB ID, IMDb ID, KP ID, and title.
- Returns verified iframe URL along with available translations, UHD indicators, and season/episode hierarchy.
- Title-based matches require the same normalized title, year and type. A missing episode returns `episode_unavailable`. Temporary failures are cached for five seconds, confirmed misses for two hours. Manual refresh sends `retry=1`.

### 4. Franchise Chronology (Block Below the Player)
- [`tmdb.ts`](file:///e:/antigravity/KinoFil/apps/server/src/services/tmdb.ts) exposes `buildMediaChronology` (used only by `GET /api/media/:id`).
- Movies: built automatically from the TMDB `belongs_to_collection` + `/collection/:id` parts (separate universes such as the three Spider-Man trilogies are distinct TMDB collections).
- TV shows: TMDB has no collection concept, so shared universes (The Walking Dead, Breaking Bad, ...) are curated in [`franchises.ts`](file:///e:/antigravity/KinoFil/apps/server/src/services/franchises.ts) — extend `UNIVERSES` there with verified TMDB IDs.
- Entries are sorted by full release date, cached in memory for 12 hours, never persisted to SQLite; the frontend renders them in `MovieDetailsView.tsx` with click-through navigation.

### 5. Playback Progress Synchronization (Pulse Loop)
- [`MovieDetailsView.tsx`](file:///e:/antigravity/KinoFil/apps/web/src/components/MovieDetailsView.tsx) embeds player iframe and listens for user interactions.
- The web player sends `playbackId` and an increasing `sequence` with each `POST /api/tracking/progress`. Older clients can omit both. Only numbered events support ordering and deduplication.
- SQLite commits the sequence, position, watch history and counters in one transaction. A newer event can move the playhead backwards. The UI displays the latest acknowledged position.
- Movies switch to `completed` at 90%. New playback events mark episodes complete at 80%. The forecast still uses the previous threshold. Opening a release only selects an available episode. Playback must begin before the position changes.
- Bookmarks use `user_media_status.is_bookmarked` independently of watch status. Startup migrates existing `planned` entries. A title can appear in both lists.

Run `node --import tsx --test apps/server/test/p1.test.mjs` from the workspace root to exercise these flows with in-memory SQLite and simulated providers.

---

## 🔑 Environment Variables Reference (`.env`)

Documented strictly from [`.env.example`](file:///e:/antigravity/KinoFil/.env.example):

| Variable | Type | Default | Description & Runtime Impact |
| :--- | :--- | :--- | :--- |
| `PORT` | `number` | `3001` (Dev) / `8083` (Docker) | Network port for Fastify server HTTP listener. |
| `HOST` | `string` | `0.0.0.0` | Host IP binding. |
| `NODE_ENV` | `string` | `development` | Environment mode (`development` or `production`). |
| `JWT_SECRET` | `string` | — (required in production) | Secret key used to sign and verify user JWT session tokens. Server refuses to start in production if unset, placeholder or shorter than 16 chars. |
| `CORS_ORIGIN` | `string` | `""` (open, debug only) | Comma-separated list of allowed CORS origins (e.g. `https://kino.example.com,http://192.168.1.5:8083`). Empty value disables origin filtering. |
| `DATABASE_URL` | `string` | `./data/kinofil.sqlite` | Absolute or relative filesystem path to the SQLite DB file. |
| `STATIC_DIR` | `string` | `""` (Dev) / `/app/apps/web/dist` (Docker) | Directory for static SPA assets served by Fastify in production. |
| `INITIAL_ADMIN_INVITE_CODE` | `string` | `KINOFIL-ADMIN-INIT` | Master invite code seeded on empty database for initial administrator registration. |
| `ALLOHA_TOKEN` | `string` | — (required) | API token for Alloha streaming resolver. Server fails to start without it. |
| `TMDB_API_KEY` | `string` | `""` | TheMovieDB API key for online catalog search and trending feeds. |
| `KINOPOISK_API_KEY` | `string` | `""` | Kinopoisk Unofficial API key for Russian titles and Kinopoisk ratings. |
| `OMDB_API_KEY` | `string` | `""` | OMDb API key for IMDb and Rotten Tomatoes ratings. |
| `ADMIN_PANEL_PATH` | `string` | `""` | Секретный путь к админ-панели (например `/control-x9k2p7m1q8w4`). Если не задан — панель полностью отключена. |

---

## 🤖 AI Agent Guidelines & Known Gotchas

### 1. Strict Constraints
- **Strict Build/Compilation Ban**: Never run build commands on your own (`npm run build`, `docker build`, etc.) unless the user explicitly requests it.
- **Environment Variables Security**: Never hardcode secrets in source files. Never read or expose private keys from `.env`. Always verify `.env` is listed in [`.gitignore`](file:///e:/antigravity/KinoFil/.gitignore).
- **Clean Code & Surgical Changes**: Touch only files relevant to the user request. Clean up newly unused imports and variables immediately.

### 2. SQLite & WAL Mode Gotchas
- The database uses Node's native `DatabaseSync` (`node:sqlite`). It operates in `WAL` mode (`PRAGMA journal_mode = WAL;`).
- When copying or backing up `kinofil.sqlite`, **both `-wal` and `-shm` sidecar files must be preserved** unless the process is cleanly shut down.
- In Docker, `./data` is a bind-mount. Ensure the directory exists on host or is created by the app.

### 3. Fastify Request Body Parsing
- Avoid sending an empty JSON body on `DELETE` requests in the frontend `fetchApi` client. Fastify returns `400 Bad Request` if `Content-Type: application/json` is present with an empty payload.

### 4. Torrents & Prowlarr Decommissioned
- All Prowlarr, Torznab, and torrent subsystems have been completely removed.
- KinoFil relies exclusively on direct CDN online playback (Kinobox / Alloha). Do not reintroduce torrent client dependencies.

<p align="center">
  <a href="#watch-demo--user-guide">English</a> • <a href="#watch-demo--посібник-користувача">Українська</a>
</p>

# 🎬 Watch Demo — User Guide

> Private self-hosted online cinema with a clean dark Kinojump-inspired interface, ad-free embedded streaming, **3-language audio switching (Ukrainian, English, Russian)**, and automatic playback progress sync across all your devices.

---

## 📌 About the Project

**Watch Demo** is built for watching movies and TV series with family or friends without ads, subscriptions, or cluttered banners.

### Main Advantages
- 🚫 **Zero ads and pop-ups**: Clean, minimalist dark UI with 2:3 cinematic poster grids.
- 🎧 **3-Language Audio & Dubbing Switcher**: Quick switching between **Ukrainian (`Укр`)**, **English / Original (`Eng`)**, and **Russian (`Рус`)** directly above the player, with studio/dubbing selection, 4K/UHD preference within the chosen language, automatic track classification, and persisted language choice in your browser.
- ⚡ **All in one place**: Rich catalog powered by TMDB with real triple ratings (**Kinopoisk**, **IMDb**, **Rotten Tomatoes**).
- 🍿 **Embedded online player**: Instant streaming via the **Alloha** balancer with seasons, episodes, and dubbing synchronized to your account.
- ⏱️ **Smart progress sync**: Playback position, episode, and voice track are saved automatically via transactional updates so you can pause on desktop and resume on mobile.
- 🔒 **Private by design**: Invite-only registration, HttpOnly JWT cookies with per-device session revocation, and an optional hidden admin panel.

---

## ✨ Key Features

### 1. Catalog, Smart Recommendations & Filters
- Cinematic **2:3** poster grid with actual video quality badges (**4K / 2160p**, **1080p**).
- Triple ratings on cards and detail pages: **Kinopoisk**, **IMDb**, and **Rotten Tomatoes (Tomatometer)**.
- 🎯 **Personalized "For You" recommendations** based on your watch statuses, favorites, and top genres.
- ⏱️ **"Continue Watching" shelf** for quick access to unfinished movies and series.
- 📅 **Continuations & Premieres** radar tracking new episodes, seasons, and franchise sequels.
- 🧭 **Franchise Chronology** block below the player (automatic TMDB movie collections + curated TV universes).
- 🔍 **Deep filtering & instant search**:
  - Actor search and filmography filtering.
  - 19 popular genres with quick switching.
  - Flexible year ranges and minimum/maximum rating filters.
  - Server-side pagination and live search by localized and original titles.
- Persistent **SQLite caching (`cached_media`)** for fast responses and resilience.

### 2. Online Streaming & 3-Language Audio (`UK` / `EN` / `RU`)
- Streaming resolution powered by **Alloha** (`ALLOHA_TOKEN`) with strict title/year/type matching.
- Automatic classification of Alloha audio tracks into **3 languages**:
  - **Ukrainian (`uk`)** — explicit tags (`укр`, `ukr`, `UA`, `українська`), Ukrainian studios (`Цікава Ідея`, `DniproFilm`, `Le Doyen`, `Postmodern`, `1+1`, etc.), and Ukrainian Cyrillic detection.
  - **English / Original (`en`)** — `Original`, `English`, `Оригінал`, `Оригинал`, including original audio with subtitles (e.g., `Оригинал + укр. субтитры`).
  - **Russian (`ru`)** — default for other Russian dubbing studios (`LostFilm`, `HDRezka`, `Red Head Sound`, `Кубик в Кубе`, etc.).
- Dedicated audio bar right above the player:
  - Toggle buttons: **`Укр` · `Eng` · `Рус`** showing available track counts.
  - **Studio dropdown** filtered to the currently selected language (marks UHD/4K tracks).
  - Automatic fallback notice if the preferred language is unavailable for a specific title.
  - Remembers your preferred audio language in `localStorage` (`watchdemo_audio_lang`).
- Smooth official YouTube trailer popup.

### 3. Personal Lists & Statistics
- **Watching Now**: Dynamic progress bar with remaining time or current season/episode.
- **Plan to Watch (Bookmarks)**: Independent from watch status — a title can live in both lists simultaneously.
- **Completed**: Automatically marked at **90%** for movies and **80%** for TV episodes.
- **Dropped**: Titles you want to set aside.
- **Watch Statistics**: Daily activity charts, yearly heatmap, streak counter, watch history, and series finish-date forecasts.

### 4. Hidden Admin Panel
- Completely invisible in the main UI; mounted only at the secret URL set by `ADMIN_PANEL_PATH` (returns standard `404` for unauthorized requests).
- User management: activity history, watch hours, ban/unban, role switching, temporary password reset, and forced logout.
- Invite code generator (single or batch) and global registration toggle.
- Live sessions monitor, media cache management, and external API health checks (Alloha, TMDB, Kinopoisk, OMDb).

---

## 🚀 Quick Start

### System Requirements
- **Server (VPS / mini-PC with Docker)**:
  - Linux (Ubuntu 22.04+, Debian 11+), macOS, or Windows (WSL2 / Docker Desktop).
  - **1 GB+ RAM** and **2 GB+ free disk space**.
  - **Docker** and **Docker Compose**.
- **Local Development (without Docker)**:
  - **Node.js 22+ LTS** (uses built-in `node:sqlite` — no native compilation needed).
  - **npm**.

---

### Option 1: Production Deployment (Docker Compose)

1. **Clone the repository**:
   ```bash
   git clone <YOUR_REPO_URL> /opt/watch-demo
   cd /opt/watch-demo
   ```

2. **Create `.env` from the template**:
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and set a strong `JWT_SECRET` (at least 16 characters), your `ALLOHA_TOKEN`, and recommended API keys (`TMDB_API_KEY`, `KINOPOISK_API_KEY`, `OMDB_API_KEY`, `ADMIN_PANEL_PATH`).

3. **Build and start the container**:
   ```bash
   docker compose up -d --build
   ```

4. **Open in your browser**:
   - `http://<YOUR_SERVER_IP>:8083`

---

### Option 2: Local Development (without Docker)

1. **Install dependencies**:
   ```bash
   npm install
   ```
   *(On Windows PowerShell, if `.ps1` script execution is disabled, use `npm.cmd` instead of `npm`.)*

2. **Create `.env`**:
   ```bash
   cp .env.example .env
   ```
   Fill in `ALLOHA_TOKEN` (required for the server to start) and optionally `TMDB_API_KEY`, `KINOPOISK_API_KEY`, `OMDB_API_KEY`, and `ADMIN_PANEL_PATH`.

3. **Run backend and frontend in two terminals**:
   ```bash
   # Terminal 1: Fastify API server (port 3001)
   npm run dev:server

   # Terminal 2: Vite React client (port 5173, proxies /api to 3001)
   npm run dev:web
   ```

4. **Open in your browser**:
   - `http://localhost:5173`

5. **Run backend unit tests** (in-memory SQLite, mocked external APIs):
   ```bash
   node --import tsx --test apps/server/test/p1.test.mjs
   ```

---

## 🔑 First Sign-In (Admin Invite)

1. On first startup with an empty database, Watch Demo creates the initial admin invite code:
   - Default code: `WATCHDEMO-ADMIN-INIT` (customizable via `INITIAL_ADMIN_INVITE_CODE`).
2. Open the app and switch to the **Register** tab.
3. Choose a username (3+ chars), password (6+ chars), and enter the invite code.
4. The first registered user automatically receives the **admin** role.
5. Open the hidden admin panel at `http://<host>:<port><ADMIN_PANEL_PATH>` (e.g., `http://localhost:8083/control-x9k2p7m1q8w4`).

---

## ⚙️ Configuration (`.env`)

| Variable | Description | Default | Required |
| :--- | :--- | :--- | :--- |
| `PORT` | HTTP server port | `8083` (Docker) / `3001` (Dev) | Yes |
| `HOST` | Bind host address | `0.0.0.0` | No |
| `NODE_ENV` | Runtime mode (`development` / `production`) | `development` | No |
| `JWT_SECRET` | Secret key for signing JWT sessions (16+ chars in production) | dev fallback in dev only | Yes |
| `CORS_ORIGIN` | Comma-separated allowed origins (empty = open CORS, debug only) | `http://localhost:5173` (example) | Recommended |
| `DATABASE_URL` | Path to the SQLite database file | `./data/watchdemo.sqlite` | Yes |
| `INITIAL_ADMIN_INVITE_CODE` | Master invite code for the very first user | `WATCHDEMO-ADMIN-INIT` | No |
| `ALLOHA_TOKEN` | Alloha video balancer API token | — | **Yes** |
| `TMDB_API_KEY` | TMDB API key for catalog, search, discovery & trailers | — | Recommended |
| `KINOPOISK_API_KEY` | Kinopoisk Unofficial API token for KP ratings | — | Optional |
| `OMDB_API_KEY` | OMDb API key for IMDb & Rotten Tomatoes ratings | — | Optional |
| `ADMIN_PANEL_PATH` | Secret URL path for the hidden admin panel (12–64 chars) | disabled if empty | Recommended |

### 🔑 How to Get API Keys (Step-by-Step)

#### 1. `ALLOHA_TOKEN` *(Required — Video Streaming & Audio Tracks)*
- **Website**: [alloha.tv](https://alloha.tv) (mirror: [allohatv.com](https://allohatv.com))
1. Open the site and register an account (email + password).
2. Confirm your email and sign in to your **partner cabinet**.
3. Open **My Sites / Add Site** and add your site or project domain *(some accounts require site moderation or reaching out to Alloha support)*.
4. Go to the **Profile / API** section.
5. Copy your personal API token and paste it into `ALLOHA_TOKEN`.

> **Tip**: If you are running a friend's copy of the project, generate your own token in your Alloha cabinet (or use a valid token authorized for your deployment).

#### 2. `TMDB_API_KEY` *(Recommended — Catalog, Search, Posters, Trailers & Seasons)*
- **Website**: [themoviedb.org](https://www.themoviedb.org/)
1. Click **Join TMDB** and create a free account.
2. **Verify your email address** using the confirmation link in your inbox *(unverified accounts return HTTP `401`)*.
3. Sign in, click your **Avatar** (top-right) → **Settings** → **API** (or open [themoviedb.org/settings/api](https://www.themoviedb.org/settings/api) directly).
4. Click **Request an API Key**.
5. Choose **Developer** *(free, instant approval)*.
6. Accept the terms and fill out the short form:
   - **Application Name**: e.g., `Watch Demo`
   - **Application URL**: `http://localhost` (or your repository/site URL)
   - **Type of Use**: Website / Personal
   - **Application Summary**: briefly describe it (e.g., *personal / educational movie catalog*)
7. Submit the form and refresh the page.
8. Copy **API Key (v3 auth)** *(NOT the long v4 Bearer Read Access Token)* and paste it into `TMDB_API_KEY`.

#### 3. `KINOPOISK_API_KEY` *(Optional — Real Kinopoisk Ratings & KP IDs)*
- **Website**: [kinopoiskapiunofficial.tech](https://kinopoiskapiunofficial.tech/)
1. Open the site and click **Register / Зарегистрироваться** (top-right).
2. Create an account with your email and password.
3. Sign in and open **Profile / Settings**.
4. Copy your generated **API Key** (`X-API-KEY` token) and paste it into `KINOPOISK_API_KEY`.

> The free tier includes a daily request quota (see `/rates` on the site).

#### 4. `OMDB_API_KEY` *(Optional — Real IMDb & Rotten Tomatoes Ratings)*
- **Website**: [omdbapi.com/apikey.aspx](https://www.omdbapi.com/apikey.aspx)
1. Open [omdbapi.com/apikey.aspx](https://www.omdbapi.com/apikey.aspx).
2. Under **Account Type**, select **FREE! (1,000 daily limit)**.
3. Enter your **Email**, **Name**, and a short **Use** description.
4. Click **Submit**.
5. Check your inbox *(also Spam/Junk — Outlook/Hotmail/Yahoo can take up to an hour)*.
6. **Click the activation link inside the email** *(the key won't work until activated)*.
7. Copy the API key from the email and paste it into `OMDB_API_KEY`.

---

## 💡 Common Workflows

### Watching a Movie & Switching Audio Language (UK / EN / RU)
1. Pick a title from the catalog or live search.
2. Click **Watch Online** to scroll to the embedded player.
3. Use the **audio bar above the player** to switch between **`Укр`**, **`Eng`**, and **`Рус`**.
4. Choose a specific dubbing studio from the dropdown on the right (4K/UHD streams are prioritized and labeled).
5. Your selected language is remembered automatically for future titles, while playback progress and chosen track sync across your devices.

### Bookmarks & Watch Lists
1. Click the bookmark icon on any poster card or details page to add/remove it from **Plan to Watch**.
2. Removing a bookmark never wipes your playback progress, season, episode, or selected voice track.

### Inviting a Friend
1. Open the hidden admin panel at `ADMIN_PANEL_PATH`.
2. Go to **Invites** and generate one or multiple invite codes.
3. Send a code to your friend so they can register.

---

## 💾 Backup & Restore

All users, watch history, lists, and cached metadata are stored in `./data/watchdemo.sqlite` (along with WAL sidecar files `./data/watchdemo.sqlite-wal` and `./data/watchdemo.sqlite-shm`).

```bash
# Stop the container to flush WAL files cleanly
docker compose stop app

# Copy the data folder
cp -r ./data ./data_backup_$(date +%Y%m%d)

# Start the container again
docker compose start app
```

---

## ❓ FAQ

### 1. How do I protect the server and enable HTTPS?
Use **Cloudflare Tunnel** (Zero Trust) or a reverse proxy like **Nginx / Caddy**. Helper firewall scripts for Cloudflare are available in `scripts/ufw-docker-cloudflare.sh` and `scripts/ufw-cloudflare.sh`.

### 2. Why is one of the audio language buttons (`Укр`, `Eng`, `Рус`) disabled?
The button is disabled only when the Alloha balancer does not currently return an audio track for that language on the selected title/episode. Watch Demo automatically falls back to an available track and displays a small notice.

### 3. Why does the player say a video was not found?
Very recent theater releases may not yet exist on the streaming balancer. Once available, the player resolves them automatically. If a temporary provider error occurs, click **Refresh** above the player.

### 4. How do I update Watch Demo?
```bash
cd /opt/watch-demo
git pull
docker compose up -d --build --remove-orphans
```
Your SQLite database and user data inside `./data` are preserved.

---
---

# 🎬 Watch Demo — Посібник користувача

> Приватний self-hosted онлайн-кінотеатр зі зручним темним інтерфейсом у стилі Kinojump, вбудованими плеєрами без реклами, **перемикачем 3 мов озвучки (українська, англійська, російська)** та автоматичною синхронізацією прогресу перегляду між усіма вашими пристроями.

---

## 📌 Про проєкт

**Watch Demo** створений для комфортного перегляду фільмів і серіалів у колі сім'ї чи друзів без реклами, платних підписок і зайвих банерів.

### Головні переваги
- 🚫 **Без реклами та спливаючих вікон**: чистий мінімалістичний темний інтерфейс із сіткою постерів 2:3.
- 🎧 **3 мови озвучки**: швидке перемикання між **українською (`Укр`)**, **англійською / оригіналом (`Eng`)** та **російською (`Рус`)** прямо над плеєром, із вибором студії дубляжу, пріоритетом 4K/UHD у межах вибраної мови, автоматичною класифікацією доріжок та збереженням вибору мови в браузері.
- ⚡ **Усе в одному місці**: каталог на базі TMDB з реальними потрійними рейтингами (**Кінопошук**, **IMDb**, **Rotten Tomatoes**).
- 🍿 **Вбудований онлайн-плеєр**: миттєвий запуск через балансер **Alloha** із синхронізацією сезонів, серій та озвучки на акаунті.
- ⏱️ **Розумна синхронізація прогресу**: таймкод, серія та озвучка зберігаються автоматично транзакційними оновленнями — можна почати на ПК і продовжити на телефоні з того ж місця.
- 🔒 **Приватність та безпека**: закрита реєстрація за інвайтами, `HttpOnly` JWT-cookie з відкликанням сесій по кожному пристрою та опційна прихована адмін-панель.

---

## ✨ Ключові можливості

### 1. Каталог, рекомендації та фільтри
- Сітка постерів **2:3** з реальними бейджами якості (**4K / 2160p**, **1080p**).
- Потрійні рейтинги на картках і сторінці тайтла: **Кінопошук**, **IMDb** та **Rotten Tomatoes (Tomatometer)**.
- 🎯 **Персональні рекомендації «Для вас»** на основі історії переглядів, улюбленого та жанрів.
- ⏱️ **Полиця «Продовжити перегляд»** для швидкого повернення до недоглянутих фільмів і серіалів.
- 📅 **Продовження та Прем'єри**: відстеження нових серій, сезонів і сиквелів франшиз.
- 🧭 **Хронологія франшиз** під плеєром (автоматичні колекції TMDB для фільмів + курирувані всесвіти серіалів).
- 🔍 **Глибока фільтрація та живий пошук**:
  - Пошук за акторами та їхньою фільмографією.
  - 19 популярних жанрів із миттєвим перемиканням.
  - Гнучкі діапазони років і мінімального/максимального рейтингу.
  - Серверна пагінація та миттєвий пошук за локалізованими й оригінальними назвами.
- Постійне **кешування в SQLite (`cached_media`)** для швидкої роботи та стійкості до збоїв.

### 2. Онлайн-перегляд і 3 мови озвучки (`Укр` / `Eng` / `Рус`)
- Пошук відеопотоків через **Alloha** (`ALLOHA_TOKEN`) зі строгою перевіркою назви, року й типу.
- Автоматичне розпізнавання мови доріжок Alloha для **3 мов**:
  - **Українська (`uk`)** — явні мітки (`укр`, `ukr`, `UA`, `українська`), українські студії (`Цікава Ідея`, `DniproFilm`, `Le Doyen`, `Postmodern`, `1+1` тощо) та українські літери кирилиці (`і`, `ї`, `є`, `ґ`).
  - **Англійська / Оригінал (`en`)** — `Original`, `English`, `Оригінал`, `Оригинал`, зокрема оригінал із субтитрами (наприклад, `Оригинал + укр. субтитры`).
  - **Російська (`ru`)** — за замовчуванням для інших російськомовних студій (`LostFilm`, `HDRezka`, `Red Head Sound`, `Кубик в Кубе` тощо).
- Окрема панель озвучки прямо над плеєром:
  - Кнопки **`Укр` · `Eng` · `Рус`** із кількістю доступних доріжок.
  - **Випадаючий список студій** для вибраної мови (з позначкою `4K` для UHD).
  - Повідомлення про fallback, якщо бажана мова відсутня для конкретного тайтла.
  - Автоматичне запам'ятовування бажаної мови у `localStorage` (`watchdemo_audio_lang`).
- Швидкий перегляд офіційних трейлерів з YouTube у модальному вікні.

### 3. Особисті списки та статистика
- **Дивлюсь зараз**: динамічна смуга прогресу із залишком часу або сезоном/серією.
- **Буду дивитись (Закладки)**: працює незалежно від статусу перегляду — тайтл може бути в обох списках одночасно.
- **Переглянуто**: автоматично позначається при **90%** для фільмів і **80%** для серій.
- **Кинуто**: для контенту, який ви тимчасово відклали.
- **Статистика переглядів**: графіки активності по днях, річний heatmap, streak, історія переглядів і прогноз дати завершення серіалів.

### 4. Прихована адмін-панель
- Повністю відсутня в основному інтерфейсі та доступна лише за секретним URL `ADMIN_PANEL_PATH` (для сторонніх повертає звичайний `404`).
- Керування користувачами: історія активності, години перегляду, блокування/розблокування, зміна ролі, скидання пароля та примусовий вихід.
- Генератор інвайт-кодів (поштучно або пачками) і глобальний перемикач реєстрації.
- Монітор live-сесій, керування кешем медіабази та діагностика зовнішніх API (Alloha, TMDB, Kinopoisk, OMDb).

---

## 🚀 Швидкий старт

### Системні вимоги
- **Для сервера (VPS / міні-ПК з Docker)**:
  - Linux (Ubuntu 22.04+, Debian 11+), macOS або Windows (WSL2 / Docker Desktop).
  - Від **1 ГБ RAM** і від **2 ГБ вільного місця на диску**.
  - Встановлені **Docker** і **Docker Compose**.
- **Для локальної розробки (без Docker)**:
  - **Node.js 22+ LTS** (використовується вбудований `node:sqlite`, без нативної компіляції).
  - **npm**.

---

### Варіант 1: Продакшен-розгортання (Docker Compose)

1. **Клонуйте репозиторій**:
   ```bash
   git clone <URL_ВАШОГО_РЕПОЗИТОРІЮ> /opt/watch-demo
   cd /opt/watch-demo
   ```

2. **Створіть `.env` із шаблону**:
   ```bash
   cp .env.example .env
   ```
   Відкрийте `.env` та задайте надійний `JWT_SECRET` (мінімум 16 символів), ваш `ALLOHA_TOKEN` і рекомендовані ключі API (`TMDB_API_KEY`, `KINOPOISK_API_KEY`, `OMDB_API_KEY`, `ADMIN_PANEL_PATH`).

3. **Зберіть та запустіть контейнер**:
   ```bash
   docker compose up -d --build
   ```

4. **Відкрийте у браузері**:
   - `http://<IP_ВАШОГО_СЕРВЕРА>:8083`

---

### Варіант 2: Локальний запуск для розробки (без Docker)

1. **Встановіть залежності**:
   ```bash
   npm install
   ```
   *(У Windows PowerShell, якщо виконання `.ps1`-скриптів заблоковане політикою, використовуйте `npm.cmd` замість `npm`.)*

2. **Створіть `.env`**:
   ```bash
   cp .env.example .env
   ```
   Обов'язково заповніть `ALLOHA_TOKEN` (без нього сервер не запуститься), а також за бажанням `TMDB_API_KEY`, `KINOPOISK_API_KEY`, `OMDB_API_KEY` і `ADMIN_PANEL_PATH`.

3. **Запустіть бекенд і фронтенд у двох терміналах**:
   ```bash
   # Термінал 1: API-сервер Fastify (порт 3001)
   npm run dev:server

   # Термінал 2: React-клієнт Vite (порт 5173, проксує /api на 3001)
   npm run dev:web
   ```

4. **Відкрийте у браузері**:
   - `http://localhost:5173`

5. **Запуск тестів бекенду** (SQLite у пам'яті, імітація зовнішніх API):
   ```bash
   node --import tsx --test apps/server/test/p1.test.mjs
   ```

---

## 🔑 Перший вхід (Інвайт адміністратора)

1. При першому запуску з порожньою базою даних автоматично створюється стартовий інвайт-код:
   - Код за замовчуванням: `WATCHDEMO-ADMIN-INIT` (змінюється через `INITIAL_ADMIN_INVITE_CODE`).
2. Відкрийте сайт і перейдіть на вкладку **Реєстрація**.
3. Вкажіть логін (від 3 символів), пароль (від 6 символів) і вставте інвайт-код.
4. Перший зареєстрований користувач автоматично отримує права **адміністратора**.
5. Прихована адмін-панель доступна за адресою `http://<host>:<port><ADMIN_PANEL_PATH>` (наприклад, `http://localhost:8083/control-x9k2p7m1q8w4`).

---

## ⚙️ Конфігурація (`.env`)

| Параметр | Опис | За замовчуванням | Обов'язковий? |
| :--- | :--- | :--- | :--- |
| `PORT` | HTTP-порт сервера | `8083` (Docker) / `3001` (Dev) | Так |
| `HOST` | Адреса інтерфейсу для прослуховування | `0.0.0.0` | Ні |
| `NODE_ENV` | Режим роботи (`development` / `production`) | `development` | Ні |
| `JWT_SECRET` | Секретний ключ для підпису JWT-сесій (від 16 символів у prod) | dev-значення лише у dev | Так |
| `CORS_ORIGIN` | Дозволені джерела через кому (порожньо = відкритий CORS) | `http://localhost:5173` (приклад) | Рекомендовано |
| `DATABASE_URL` | Шлях до файлу бази даних SQLite | `./data/watchdemo.sqlite` | Так |
| `INITIAL_ADMIN_INVITE_CODE` | Стартовий інвайт-код для першого користувача | `WATCHDEMO-ADMIN-INIT` | Ні |
| `ALLOHA_TOKEN` | API-токен відеобалансера Alloha | — | **Так** |
| `TMDB_API_KEY` | Ключ TMDB API для каталогу, пошуку, фільтрів і трейлерів | — | Рекомендовано |
| `KINOPOISK_API_KEY` | Токен Kinopoisk Unofficial API для рейтингів КП | — | Опційно |
| `OMDB_API_KEY` | Ключ OMDb API для рейтингів IMDb і Rotten Tomatoes | — | Опційно |
| `ADMIN_PANEL_PATH` | Секретний URL прихованої адмін-панелі (12–64 символи) | вимкнено, якщо порожньо | Рекомендовано |

### 🔑 Як отримати API-ключі (покроково)

#### 1. `ALLOHA_TOKEN` *(Обов'язково — відеопотоки та озвучка)*
- **Сайт**: [alloha.tv](https://alloha.tv) (дзеркало: [allohatv.com](https://allohatv.com))
1. Відкрийте сайт і зареєструйте акаунт (email + пароль).
2. Підтвердьте email та увійдіть в **особистий кабінет партнера**.
3. Перейдіть у розділ **«Мої сайти» / «Додати сайт»** і додайте домен вашого проєкту *(для частини акаунтів потрібна модерація площадки або звернення в підтримку Alloha)*.
4. Відкрийте розділ **«Профіль» / «API»**.
5. Скопіюйте ваш персональний API-токен і вставте його в `ALLOHA_TOKEN`.

> **Порада**: Якщо ви запускаєте копію проєкту друга, потрібно отримати власний токен у своєму кабінеті Alloha (або використати дійсний токен, дозволений для вашого запуску).

#### 2. `TMDB_API_KEY` *(Рекомендовано — каталог, пошук, постери, трейлери та сезони)*
- **Сайт**: [themoviedb.org](https://www.themoviedb.org/)
1. Натисніть **Join TMDB** і зареєструйте безкоштовний акаунт.
2. **Підтвердьте email** за посиланням із листа *(непідтверджені акаунти отримують помилку HTTP `401`)*.
3. Увійдіть, натисніть на **аватар** (у правому верхньому куті) → **Settings** → **API** (або відкрийте напряму [themoviedb.org/settings/api](https://www.themoviedb.org/settings/api)).
4. Натисніть **Request an API Key**.
5. Оберіть тип **Developer** *(безкоштовно, миттєве схвалення)*.
6. Прийміть умови та заповніть коротку форму:
   - **Application Name**: наприклад, `Watch Demo`
   - **Application URL**: `http://localhost` (або URL вашого репозиторію чи сайту)
   - **Type of Use**: Website / Personal
   - **Application Summary**: коротко опишіть проєкт (наприклад, *особистий/навчальний каталог фільмів*)
7. Надішліть форму та оновіть сторінку.
8. Скопіюйте **API Key (v3 auth)** *(НЕ довгий v4 Bearer Read Access Token)* і вставте в `TMDB_API_KEY`.

#### 3. `KINOPOISK_API_KEY` *(Опційно — реальні рейтинги Кінопошуку та KP ID)*
- **Сайт**: [kinopoiskapiunofficial.tech](https://kinopoiskapiunofficial.tech/)
1. Відкрийте сайт і натисніть **«Зарегистрироваться»** (у правому верхньому куті).
2. Створіть акаунт за допомогою email та пароля.
3. Увійдіть і перейдіть у **налаштування профілю**.
4. Скопіюйте згенерований **API-ключ** (токен `X-API-KEY`) і вставте в `KINOPOISK_API_KEY`.

> На безкоштовному тарифі діє добова квота запитів (актуальні ліміти можна подивитися на `/rates`).

#### 4. `OMDB_API_KEY` *(Опційно — реальні рейтинги IMDb і Rotten Tomatoes)*
- **Сайт**: [omdbapi.com/apikey.aspx](https://www.omdbapi.com/apikey.aspx)
1. Відкрийте [omdbapi.com/apikey.aspx](https://www.omdbapi.com/apikey.aspx).
2. У полі **Account Type** оберіть **FREE! (1,000 daily limit)**.
3. Вкажіть свій **Email**, **Name** і короткий опис використання (**Use**).
4. Натисніть **Submit**.
5. Перевірте пошту *(включно зі «Спамом» — для Outlook/Hotmail/Yahoo лист може йти до години)*.
6. **Натисніть посилання активації в листі** *(без активації ключ не працюватиме)*.
7. Скопіюйте API-ключ із листа і вставте в `OMDB_API_KEY`.

---

## 💡 Типові сценарії використання

### Перегляд фільму та вибір мови озвучки (Укр / Eng / Рус)
1. Оберіть фільм або серіал у каталозі чи через живий пошук.
2. Натисніть **Дивитись онлайн**, щоб прокрутити сторінку до плеєра.
3. На **панелі озвучки над плеєром** перемикайтеся між **`Укр`**, **`Eng`** і **`Рус`**.
4. Оберіть конкретну студію дубляжу у списку праворуч (потоки 4K/UHD мають пріоритет і відповідну позначку).
5. Вибрана мова запам'ятовується автоматично, а прогрес і доріжка синхронізуються між пристроями.

### Закладки та списки перегляду
1. Натисніть іконку закладки на картці постера або сторінці тайтла, щоб додати/прибрати його з **Буду дивитись**.
2. Зняття закладки ніколи не скидає прогрес, сезон, серію чи обрану озвучку.

### Запрошення друга
1. Відкрийте приховану адмін-панель за адресою `ADMIN_PANEL_PATH`.
2. Перейдіть у розділ **Інвайти** та згенеруйте один або кілька кодів.
3. Передайте код другу для реєстрації.

---

## 💾 Резервне копіювання та перенесення

Усі користувачі, історія переглядів, списки й кешовані метадані зберігаються у файлі `./data/watchdemo.sqlite` (разом із файлами журналу WAL: `./data/watchdemo.sqlite-wal` і `./data/watchdemo.sqlite-shm`).

```bash
# Зупиніть контейнер для коректного скидання WAL-буфера
docker compose stop app

# Скопіюйте папку data
cp -r ./data ./data_backup_$(date +%Y%m%d)

# Запустіть контейнер знову
docker compose start app
```

---

## ❓ Часті питання (FAQ)

### 1. Як захистити сервер і підключити HTTPS?
Використовуйте **Cloudflare Tunnel** (Zero Trust) або зворотний проксі (**Nginx / Caddy**). Готові скрипти налаштування фаєрволу для Cloudflare є в `scripts/ufw-docker-cloudflare.sh` і `scripts/ufw-cloudflare.sh`.

### 2. Чому одна з кнопок мови озвучки (`Укр`, `Eng`, `Рус`) неактивна?
Кнопка стає неактивною лише тоді, коли балансер Alloha зараз не повертає жодної доріжки цією мовою для вибраного тайтла/серії. Watch Demo автоматично запускає доступну озвучку й показує коротке сповіщення.

### 3. Чому плеєр пише, що відео не знайдено?
Найсвіжіші кінотеатральні прем'єри можуть тимчасово бути відсутні в базі балансера. Щойно реліз з'явиться, плеєр підхопить його автоматично. При тимчасовій помилці натисніть **Оновити** над плеєром.

### 4. Як оновити Watch Demo?
```bash
cd /opt/watch-demo
git pull
docker compose up -d --build --remove-orphans
```
База даних SQLite і всі дані користувачів у `./data` зберігаються повністю.

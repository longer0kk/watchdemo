// node --import tsx --test apps/server/test/p1.test.mjs
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import dotenv from 'dotenv';
import Fastify from 'fastify';

// До импорта конфигурации исключаем локальный .env, рабочую БД и сетевые запросы.
dotenv.config = () => ({ parsed: {} });
Object.assign(process.env, {
  NODE_ENV: 'test', DATABASE_URL: ':memory:', JWT_SECRET: randomUUID(),
  ALLOHA_TOKEN: randomUUID(), INITIAL_ADMIN_INVITE_CODE: randomUUID().toUpperCase(),
  TMDB_API_KEY: '', KINOPOISK_API_KEY: '', OMDB_API_KEY: '', ADMIN_PANEL_PATH: '',
});
globalThis.fetch = async () => { throw Error('Внешняя сеть в тестах отключена'); };
const { config } = await import('../src/config.ts');
assert.equal(config.databaseUrl, ':memory:');
const { db, sqlite, initDatabase } = await import('../src/db/index.ts');
const { authRoutes, registerSessionAuth, SESSION_MAX_AGE_SECONDS } = await import('../src/routes/auth.ts');
const { trackingRoutes } = await import('../src/routes/tracking.ts');
const { mediaRoutes } = await import('../src/routes/media.ts');
const { adminPanel } = await import('../src/admin/panel.ts');
const { detectTranslationLanguage, resolveStream } = await import('../src/services/player.ts');
const { enrichWithRealRatings, filterWithStreamCheck, getPersonalReleases } = await import('../src/services/tmdb.ts');
const { api } = await import('../../web/src/services/api.ts');

initDatabase();
const app = Fastify();
await registerSessionAuth(app);
await app.register(authRoutes, { prefix: '/auth' });
await app.register(trackingRoutes, { prefix: '/tracking' });
await app.register(mediaRoutes, { prefix: '/media' });
await app.register(adminPanel, { prefix: '/panel' });
after(async () => {
  await app.close();
  sqlite.close();
});

function account(id) {
  db.users.create({ id, username: id, passwordHash: randomUUID(), role: 'user' });
  const token = app.jwt.sign({ id, tv: 0, sid: randomUUID() });
  const send = (url, payload, method = payload ? 'POST' : 'GET') =>
    app.inject({ method, url, payload, cookies: { token } });
  const track = async (path, payload, method) => {
    const response = await send('/tracking/' + path, payload, method);
    assert.equal(response.statusCode, 200, response.body);
    return response.json();
  };
  return { send, track, status: async mediaId => (await track('status/' + mediaId)).record };
}

function media(tmdbId, type = 'movie') {
  return {
    id: type + '_' + tmdbId, tmdbId, type, releaseYear: 2018,
    titleRu: 'Фильм ' + tmdbId, titleOrig: 'Film ' + tmdbId, genres: ['Драма'],
    cast: [{ name: 'Актёр' }], overview: 'Тестовая карточка', posterUrl: '/test.jpg',
    backdropUrl: '/test.jpg', durationMinutes: 120, quality: '1080p', ratingImdb: 6,
  };
}

const found = data => Response.json({ status: 'success', data: { iframe: 'https://video.invalid/', ...data } });
const missing = () => Response.json({ status: 'not_found' });

test('01. Миграция старой закладки и повторный запуск сохраняют позицию и озвучку', async () => {
  const { track, status } = account('legacy');
  const mediaId = 'tv_901';
  sqlite.exec('ALTER TABLE user_media_status DROP COLUMN is_bookmarked');
  sqlite.prepare(`INSERT INTO user_media_status
    (id, user_id, media_id, status, current_season, current_episode, progress_seconds,
     duration_seconds, translation_id, translation_name, updated_at)
    VALUES (?, ?, ?, 'planned', 3, 7, 825, 2401, '42', 'Голос', ?)`)
    .run('legacy_' + mediaId, 'legacy', mediaId, Date.now());
  initDatabase();
  initDatabase();
  assert.equal((await status(mediaId)).isBookmarked, true);
  await track('bookmark', { mediaId, bookmarked: false });
  const row = await status(mediaId);
  assert.deepEqual([row.status, row.currentSeason, row.currentEpisode, row.progressSeconds,
    row.durationSeconds, row.translationId, row.translationName],
    ['watching', 3, 7, 825, 2401, '42', 'Голос']);
});

test('01. Смена списка, частичная правка и снятие закладки независимы от позиции', async () => {
  const { track, status } = account('lists');
  const tv = media(900001, 'tv');
  db.media.upsert(tv);
  const mediaId = tv.id;
  await track('progress', { mediaId, season: 3, episode: 7, progressSeconds: 825, durationSeconds: 2401, translationId: 'v' });
  for (const value of ['watching', 'dropped', 'watching']) await track('update', { mediaId, status: value });
  await track('bookmark', { mediaId });
  const lists = await track('lists');
  assert.equal(lists.watching[0].mediaId, mediaId);
  assert.equal(lists.planned[0].mediaId, mediaId);
  await track('bookmark', { mediaId });
  const row = await status(mediaId);
  assert.deepEqual([row.status, row.currentSeason, row.currentEpisode, row.progressSeconds,
    row.durationSeconds, row.translationId, row.isBookmarked], ['watching', 3, 7, 825, 2401, 'v', false]);
  await track('update', { mediaId, status: 'watching', durationSeconds: 2500 });
  assert.equal((await status(mediaId)).progressSeconds, 825);
  await track('bookmark', { mediaId, bookmarked: true });
  await track(mediaId, undefined, 'DELETE');
  assert.equal((await status(mediaId)).isBookmarked, true);
  await track('bookmark', { mediaId, bookmarked: false });
  assert.equal(await status(mediaId), null);
});

test('Перенос между категориями удаляет запись из старой категории и сохраняет прогресс', async () => {
  const { track, status } = account('move_categories');
  const tv = media(900777, 'tv');
  db.media.upsert(tv);
  const mediaId = tv.id;

  const onlyIn = async (expected) => {
    const lists = await track('lists');
    for (const key of ['watching', 'planned', 'completed', 'dropped']) {
      const found = lists[key].some((r) => r.mediaId === mediaId);
      assert.equal(found, key === expected, `expected ${mediaId} in ${expected}, but in ${key}: ${found}`);
    }
  };

  await track('progress', { mediaId, season: 2, episode: 4, progressSeconds: 600, durationSeconds: 2400, translationId: 'ru1' });
  await onlyIn('watching');

  // Bookmark while watching is allowed independently
  await track('bookmark', { mediaId, bookmarked: true });
  const both = await track('lists');
  assert.equal(both.watching.some((r) => r.mediaId === mediaId), true);
  assert.equal(both.planned.some((r) => r.mediaId === mediaId), true);

  // Moving to completed clears bookmark and leaves it ONLY in completed
  await track('update', { mediaId, status: 'completed' });
  await onlyIn('completed');

  // Moving to planned moves it out of completed into planned, preserving progress
  await track('update', { mediaId, status: 'planned' });
  await onlyIn('planned');
  let row = await status(mediaId);
  assert.deepEqual([row.status, row.isBookmarked, row.currentSeason, row.currentEpisode, row.progressSeconds, row.translationId],
    ['planned', true, 2, 4, 600, 'ru1']);

  // Moving from planned to watching clears bookmark
  await track('update', { mediaId, status: 'watching' });
  await onlyIn('watching');

  // Moving via setStatus to dropped and then to planned leaves zero duplicates
  await track('status', { mediaId, status: 'dropped' });
  await onlyIn('dropped');
  await track('status', { mediaId, status: 'planned' });
  await onlyIn('planned');
  await track('status', { mediaId, status: 'watching' });
  await onlyIn('watching');
  row = await status(mediaId);
  assert.deepEqual([row.currentSeason, row.currentEpisode, row.progressSeconds, row.translationId], [2, 4, 600, 'ru1']);
});

test('02. Откат при ошибке истории, повтор, задержка и намеренная перемотка', async () => {
  const user = 'progress';
  const { send, track, status } = account(user);
  const mediaId = 'movie_900002';
  const pulse = (sequence, progressSeconds) => ({
    mediaId, playbackId: 'session', sequence, progressSeconds, durationSeconds: 2000,
  });
  const totals = () => [
    db.users.findById(user).watch_seconds, db.watchHistory.getTotalDailyWatchSeconds(user),
    db.tracking.findById(user + '_' + mediaId)?.progress_seconds,
    db.watchHistory.getRecentHistory(user, 1)[0]?.watch_seconds,
  ];
  sqlite.exec("CREATE TEMP TRIGGER write_failure BEFORE INSERT ON watch_history BEGIN SELECT RAISE(ABORT, 'test'); END");
  try {
    assert.equal((await send('/tracking/progress', pulse(1, 12))).statusCode, 500);
    assert.deepEqual(totals(), [0, 0, undefined, undefined]);
  } finally {
    sqlite.exec('DROP TRIGGER write_failure');
  }
  await track('progress', pulse(1, 12));
  assert.deepEqual(totals(), [12, 12, 12, 12]);
  await track('progress', pulse(3, 32));
  assert.equal((await track('progress', pulse(2, 22))).ignored, true);
  assert.equal((await status(mediaId)).progressSeconds, 32);
  await track('progress', pulse(4, 42));
  assert.equal((await track('progress', pulse(4, 42))).ignored, true);
  assert.deepEqual(totals(), [42, 42, 42, 42]);
  await track('progress', pulse(5, 8));
  assert.deepEqual(totals(), [42, 42, 8, 42]);
  assert.equal((await send('/tracking/progress', { mediaId, progressSeconds: 15, sequence: 6 })).statusCode, 400);
});

test('03. Выход отзывает одну сессию, включая продлённую cookie, и не выдаёт токен в JSON', async () => {
  const login = { username: 'viewer', password: randomUUID() };
  const post = (url, payload, token) => app.inject({
    method: 'POST', url: '/auth/' + url, payload, cookies: token ? { token } : {},
  });
  const me = token => app.inject({ method: 'GET', url: '/auth/me', cookies: { token } });
  const session = response => {
    assert.equal(response.statusCode, 200, response.body);
    assert.equal(response.json().token, undefined);
    const cookie = response.cookies.find(c => c.name === 'token');
    assert.equal(cookie.httpOnly, true);
    return cookie.value;
  };
  const first = session(await post('register', { ...login, inviteCode: config.initialAdminInviteCode }));
  const second = session(await post('login', login));
  const { id, sid, iat, exp } = app.jwt.verify(first);
  assert.equal(exp - iat, SESSION_MAX_AGE_SECONDS);
  assert.notEqual(sid, app.jwt.verify(second).sid);
  const short = app.jwt.sign({ id, tv: 0, sid }, { expiresIn: '5m' });
  const renewed = session(await me(short));
  assert.equal(app.jwt.verify(renewed).sid, sid);
  const logout = await post('logout', undefined, renewed);
  assert.equal(logout.statusCode, 200);
  assert.equal(logout.cookies[0].value, '');
  assert.equal((await me(first)).statusCode, 401);
  assert.equal((await me(renewed)).statusCode, 401);
  assert.equal((await post('logout', undefined, renewed)).statusCode, 200);
  assert.equal((await post('logout')).statusCode, 200);
  assert.equal((await me(second)).statusCode, 200);
  const legacy = app.jwt.sign({ id, tv: 0 }, { expiresIn: '5m' });
  const refreshedLegacy = session(await me(legacy));
  await post('logout', undefined, legacy);
  assert.equal((await me(refreshedLegacy)).statusCode, 401);
  assert.equal((await me(second)).statusCode, 200);
});

test('03. При сбое записи отзыва сервер не подтверждает выход и принимает повтор', async () => {
  const { send } = account('logout-retry');
  sqlite.exec("CREATE TEMP TRIGGER revoke_failure BEFORE INSERT ON revoked_sessions BEGIN SELECT RAISE(ABORT, 'test'); END");
  try {
    const failure = await send('/auth/logout', undefined, 'POST');
    assert.equal(failure.statusCode, 500);
    assert.equal(failure.cookies.length, 0);
    assert.equal((await send('/auth/me')).statusCode, 200);
  } finally {
    sqlite.exec('DROP TRIGGER revoke_failure');
  }
  assert.equal((await send('/auth/logout', undefined, 'POST')).statusCode, 200);
  assert.equal((await send('/auth/me')).statusCode, 401);
});

test('03. Панель администратора также учитывает отзыв сессии', async () => {
  const id = 'admin-test';
  db.users.create({ id, username: id, passwordHash: randomUUID(), role: 'admin' });
  const cookies = { token: app.jwt.sign({ id, tv: 0, sid: randomUUID() }) };
  const panel = () => app.inject({ url: '/panel/api/me', cookies });
  assert.equal((await panel()).statusCode, 200);
  assert.equal((await app.inject({ method: 'POST', url: '/auth/logout', cookies })).statusCode, 200);
  assert.equal((await panel()).statusCode, 404);
});

test('03. Клиент требует подтверждения выхода при обрыве, HTTP 500 и пустом ответе', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw Error('offline'); });
  await assert.rejects(api.auth.logout(), /offline/);
  fetch.mock.mockImplementation(async () => Response.json({}, { status: 500 }));
  await assert.rejects(api.auth.logout());
  fetch.mock.mockImplementation(async () => Response.json({}));
  await assert.rejects(api.auth.logout());
  fetch.mock.mockImplementation(async () => Response.json({ success: true }));
  await api.auth.logout();
});

test('04. Для поиска по названию нужны совпадение типа, года, названия и однозначный результат', async t => {
  config.kinopoiskApiKey = randomUUID();
  config.omdbApiKey = randomUUID();
  t.after(() => { config.kinopoiskApiKey = ''; config.omdbApiKey = ''; });
  const item = media(900004);
  const valid = { filmId: 42, type: 'FILM', nameEn: 'FILM-900004', year: '2018', rating: '7.9' };
  let films = [{ ...valid, nameEn: 'Другая картина' }, { ...valid, type: 'TV_SERIES' }, { ...valid, year: '2019' }];
  t.mock.method(globalThis, 'fetch', async url => new URL(url).hostname.includes('kinopoisk')
    ? Response.json({ films })
    : Response.json({ Response: 'True', Type: 'movie', Year: '2018', Title: 'Other', imdbID: 'tt999999' }));
  const rejected = await enrichWithRealRatings({ ...item });
  assert.equal(rejected.kpId, undefined);
  assert.equal(rejected.imdbId, undefined);
  films = [valid, { ...valid, filmId: 43 }];
  assert.equal((await enrichWithRealRatings({ ...item })).kpId, undefined);
  films = [valid];
  assert.equal((await enrichWithRealRatings({ ...item })).kpId, 42);
});

test('04. Поток с противоречащими типом, годом или ID отвергается для всех источников', async t => {
  const query = {
    tmdbId: 901004, kpId: 42, imdbId: 'tt909090', type: 'movie', title: 'Пример', year: 2018, retry: true,
  };
  let source, data;
  t.mock.method(globalThis, 'fetch', async url => new URL(url).searchParams.has(source) ? found(data) : missing());
  for (source of ['tmdb', 'kp', 'imdb', 'name']) {
    for (const conflict of [{ category: 2 }, { year: 2012 }, { id_tmdb: 123 }, { id_kp: 123 }, { id_imdb: 'tt123456' }]) {
      data = { name: query.title, category: 1, year: 2018, ...conflict };
      assert.equal((await resolveStream(query)).reason, 'not_found', source + JSON.stringify(conflict));
    }
    data = { name: query.title, category: 1, year: 2018 };
    assert.equal((await resolveStream(query)).success, true, source);
  }
  source = 'name';
  for (const conflict of [{ name: 'Чужое' }, { category: null }, { year: undefined }, { year: 2019 }]) {
    data = { name: query.title, category: 1, year: 2018, ...conflict };
    assert.equal((await resolveStream(query)).success, false);
  }
});

test('05. Пропуск серии и сезона, недоступная серия и открытие плеера без изменения позиции', async t => {
  const { track, send, status } = account('release');
  const tv = media(900005, 'tv');
  tv.seasonsData = [{ seasonNumber: 1, episodeCount: 3 }];
  db.media.upsert(tv);
  config.tmdbApiKey = randomUUID();
  t.after(() => { config.tmdbApiKey = ''; });
  const airDate = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  t.mock.method(globalThis, 'fetch', async url => new URL(url).host.includes('themoviedb')
    ? Response.json({ last_episode_to_air: { season_number: 3, episode_number: 4, air_date: airDate } })
    : found({ category: 2, seasons: { 1: { episodes: { 1: {}, 3: {} } }, 3: { episodes: { 4: {} } } } }));
  const mediaId = tv.id;
  await track('progress', { mediaId, season: 1, episode: 1, progressSeconds: 820, durationSeconds: 1000 });
  const [release] = (await getPersonalReleases('release')).availableNow;
  assert.deepEqual([release.targetSeason, release.targetEpisode], [1, 3]);
  const stream = async episode => {
    const params = new URLSearchParams({ mediaId, tmdbId: tv.tmdbId, type: 'tv', season: 1, episode });
    return (await send('/media/stream?' + params)).json().stream;
  };
  assert.equal((await stream(2)).reason, 'episode_unavailable');
  assert.equal((await stream(release.targetEpisode)).activeEpisode, 3);
  const before = await status(mediaId);
  assert.deepEqual([before.currentEpisode, before.progressSeconds], [1, 820]);
  const started = await track('progress', { mediaId, season: 1, episode: 3, progressSeconds: 2 });
  assert.deepEqual([started.episode, started.durationSeconds], [3, 0]);
  await track('progress', { mediaId, season: 1, episode: 3, progressSeconds: 900, durationSeconds: 1000 });
  const [next] = (await getPersonalReleases('release')).availableNow;
  assert.deepEqual([next.targetSeason, next.targetEpisode], [3, 4]);
});

test('06. При HTTP 503 сохраняется карточка, через 5 секунд или вручную источник опрашивается снова', async t => {
  const item = media(900006);
  db.media.upsert(item);
  const query = { tmdbId: item.tmdbId, title: item.titleRu, titleOrig: item.titleOrig, year: item.releaseYear, type: item.type };
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 503 }));
  assert.equal((await resolveStream(query)).reason, 'temporary_error');
  assert.equal((await filterWithStreamCheck([item]))[0].id, item.id);
  const calls = fetch.mock.callCount();
  fetch.mock.mockImplementation(async () => found({ category: 1, year: 2018 }));
  now += 4999;
  assert.equal((await resolveStream(query)).reason, 'temporary_error');
  assert.equal(fetch.mock.callCount(), calls);
  now += 1;
  assert.equal((await resolveStream(query)).success, true);
  const { send } = account('retry');
  const url = '/media/stream?tmdbId=900016&type=movie';
  fetch.mock.mockImplementation(async () => { throw Error('timeout'); });
  assert.equal((await send(url)).json().stream.reason, 'temporary_error');
  fetch.mock.mockImplementation(async () => found({ category: 1 }));
  assert.equal((await send(url + '&retry=1')).json().stream.success, true);
});

test('06. Долгий отрицательный кэш применяется только к явному отсутствию видео', async t => {
  const query = { tmdbId: 900026, type: 'movie' };
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const fetch = t.mock.method(globalThis, 'fetch', missing);
  assert.equal((await resolveStream(query)).reason, 'not_found');
  fetch.mock.mockImplementation(async () => found({ category: 1 }));
  now += 7199000;
  assert.equal((await resolveStream(query)).reason, 'not_found');
  assert.equal(fetch.mock.callCount(), 1);
  now += 1000;
  assert.equal((await resolveStream(query)).success, true);
  fetch.mock.mockImplementation(async () => Response.json({ status: 'error', error_info: 'Service busy' }));
  assert.equal((await resolveStream({ tmdbId: 900036 })).reason, 'temporary_error');
  fetch.mock.mockImplementation(async () => new Response('bad json'));
  assert.equal((await resolveStream({ tmdbId: 900046 })).reason, 'temporary_error');
});

test('Audio languages: detectTranslationLanguage classifies UK, EN/Original, and RU tracks', () => {
  // Ukrainian
  for (const name of [
    'Украинский дубляж',
    'Цікава Ідея',
    'DniproFilm',
    'Укр. дубляж',
    'Студія 1+1',
    'Мова (UA)',
    'НеЗупиняйПродакшн',
    'Le Doyen',
    'Професійний багатоголосий',
  ]) {
    assert.equal(detectTranslationLanguage(name), 'uk', name);
  }

  // English / Original (including original audio with Ukrainian subtitles)
  for (const name of [
    'Оригинал',
    'Оригінал',
    'Original',
    'English',
    'Английский',
    'Оригинал + укр. субтитры',
    'English + UA subs',
  ]) {
    assert.equal(detectTranslationLanguage(name), 'en', name);
  }

  // Russian (default)
  for (const name of [
    'Дубляж',
    'LostFilm',
    'HDRezka Studio',
    'Red Head Sound',
    'Кубик в Кубе',
  ]) {
    assert.equal(detectTranslationLanguage(name), 'ru', name);
  }
});

test('Audio languages: resolveStream selects matching language, prefers UHD, respects explicit ID and reports fallback', async t => {
  t.mock.method(globalThis, 'fetch', async () => found({
    category: 1,
    year: 2024,
    translation_iframe: {
      '10': { name: 'LostFilm', iframe: 'https://video.invalid/ru-hd', uhd: false },
      '11': { name: 'Red Head Sound', iframe: 'https://video.invalid/ru-4k', uhd: true },
      '20': { name: 'DniproFilm (UA)', iframe: 'https://video.invalid/uk-hd', uhd: false },
      '21': { name: 'Цікава Ідея', iframe: 'https://video.invalid/uk-4k', uhd: true },
      '30': { name: 'Original', iframe: 'https://video.invalid/en-hd', uhd: false },
    },
  }));

  const base = { tmdbId: 900099, type: 'movie', year: 2024 };

  const uk = await resolveStream({ ...base, lang: 'uk' });
  assert.equal(uk.success, true);
  assert.deepEqual(uk.availableLanguages, ['uk', 'en', 'ru']);
  assert.equal(uk.activeLanguage, 'uk');
  assert.equal(uk.activeTranslationId, '21');
  assert.equal(uk.languageFallback, undefined);
  assert.equal(new URL(uk.iframeUrl).searchParams.get('translation'), '21');

  const en = await resolveStream({ ...base, lang: 'en' });
  assert.equal(en.activeLanguage, 'en');
  assert.equal(en.activeTranslationId, '30');
  assert.equal(en.languageFallback, undefined);

  const ru = await resolveStream({ ...base, lang: 'ru' });
  assert.equal(ru.activeLanguage, 'ru');
  assert.equal(ru.activeTranslationId, '11');

  // Explicit translation ID takes priority over lang
  const explicit = await resolveStream({ ...base, lang: 'uk', translation: '10' });
  assert.equal(explicit.activeTranslationId, '10');
  assert.equal(explicit.activeLanguage, 'ru');

  // Fallback notice when requested language is unavailable
  t.mock.method(globalThis, 'fetch', async () => found({
    category: 1,
    year: 2024,
    translation_iframe: {
      '10': { name: 'LostFilm', iframe: 'https://video.invalid/ru-hd', uhd: false },
    },
  }));
  const fallback = await resolveStream({ tmdbId: 900100, type: 'movie', year: 2024, lang: 'uk' });
  assert.equal(fallback.success, true);
  assert.deepEqual(fallback.availableLanguages, ['ru']);
  assert.equal(fallback.requestedLanguage, 'uk');
  assert.equal(fallback.languageFallback, true);
});

test('Lists auto-heal missing cached_media metadata and cache it for subsequent loads', async t => {
  const { track } = account('heal_lists');
  const missingId = 'movie_1417668';
  await track('bookmark', { mediaId: missingId, bookmarked: true });
  config.tmdbApiKey = randomUUID();
  t.after(() => { config.tmdbApiKey = ''; });

  const fetchMock = t.mock.method(globalThis, 'fetch', async () => Response.json({
    id: 1417668,
    title: 'Восстановленный фильм',
    original_title: 'Healed Movie',
    release_date: '2026-05-01',
    poster_path: '/healed.jpg',
    backdrop_path: '/healed-bg.jpg',
    overview: 'Описание восстановленной карточки',
    vote_average: 7.4,
    runtime: 112,
    genres: [{ name: 'Драма' }],
  }));

  const first = await track('lists');
  assert.equal(first.planned[0].media.titleRu, 'Восстановленный фильм');
  assert.equal(first.planned[0].media.releaseYear, 2026);
  assert.equal(first.planned[0].media.posterUrl, 'https://image.tmdb.org/t/p/w342/healed.jpg');
  assert.equal(fetchMock.mock.callCount(), 1);

  // Second request reads directly from SQLite cache with 0 external calls
  const second = await track('lists');
  assert.equal(second.planned[0].media.titleRu, 'Восстановленный фильм');
  assert.equal(fetchMock.mock.callCount(), 1);
});

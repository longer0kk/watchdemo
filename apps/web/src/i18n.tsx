import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';

export type UiLanguage = 'uk' | 'en' | 'ru';

export const UI_LANG_STORAGE_KEY = 'watchdemo_ui_lang';

export const UI_LANGUAGES: ReadonlyArray<{
  code: UiLanguage;
  shortLabel: string;
  label: string;
  locale: string;
}> = [
  { code: 'uk', shortLabel: 'УКР', label: 'Українська', locale: 'uk-UA' },
  { code: 'en', shortLabel: 'EN', label: 'English', locale: 'en-US' },
  { code: 'ru', shortLabel: 'РУС', label: 'Русский', locale: 'ru-RU' },
];

export function getSavedUiLanguage(): UiLanguage {
  try {
    const saved = localStorage.getItem(UI_LANG_STORAGE_KEY);
    if (saved === 'uk' || saved === 'en' || saved === 'ru') return saved;
  } catch {}
  try {
    const nav = (navigator.language || '').toLowerCase();
    if (nav.startsWith('uk')) return 'uk';
    if (nav.startsWith('ru')) return 'ru';
  } catch {}
  return 'uk';
}

export function saveUiLanguage(lang: UiLanguage): void {
  try {
    localStorage.setItem(UI_LANG_STORAGE_KEY, lang);
  } catch {}
}

const GENRE_TRANSLATIONS: Record<string, { uk: string; en: string; ru: string }> = {
  'все': { uk: 'Усі', en: 'All', ru: 'Все' },
  'фантастика': { uk: 'Фантастика', en: 'Sci-Fi', ru: 'Фантастика' },
  'боевик': { uk: 'Бойовик', en: 'Action', ru: 'Боевик' },
  'приключения': { uk: 'Пригоди', en: 'Adventure', ru: 'Приключения' },
  'драма': { uk: 'Драма', en: 'Drama', ru: 'Драма' },
  'комедия': { uk: 'Комедія', en: 'Comedy', ru: 'Комедия' },
  'триллер': { uk: 'Трилер', en: 'Thriller', ru: 'Триллер' },
  'криминал': { uk: 'Кримінал', en: 'Crime', ru: 'Криминал' },
  'анимация': { uk: 'Анімація', en: 'Animation', ru: 'Анимация' },
  'мультфильм': { uk: 'Мультфільм', en: 'Animation', ru: 'Мультфильм' },
  'детектив': { uk: 'Детектив', en: 'Mystery', ru: 'Детектив' },
  'ужасы': { uk: 'Жахи', en: 'Horror', ru: 'Ужасы' },
  'фэнтези': { uk: 'Фентезі', en: 'Fantasy', ru: 'Фэнтези' },
  'мелодрама': { uk: 'Мелодрама', en: 'Romance', ru: 'Мелодрама' },
  'семейный': { uk: 'Сімейний', en: 'Family', ru: 'Семейный' },
  'биография': { uk: 'Біографія', en: 'Biography', ru: 'Биография' },
  'история': { uk: 'Історія', en: 'History', ru: 'История' },
  'военный': { uk: 'Військовий', en: 'War', ru: 'Военный' },
  'документальный': { uk: 'Документальний', en: 'Documentary', ru: 'Документальный' },
  'вестерн': { uk: 'Вестерн', en: 'Western', ru: 'Вестерн' },
  'музыка': { uk: 'Музика', en: 'Music', ru: 'Музыка' },
  'телефильм': { uk: 'Телефільм', en: 'TV Movie', ru: 'Телефильм' },
  'фильм': { uk: 'Фільм', en: 'Movie', ru: 'Фильм' },
  'сериал': { uk: 'Серіал', en: 'Series', ru: 'Сериал' },
};

const DICTIONARY = {
  uk: {
    // Common
    'common.loading': 'Завантаження...',
    'common.movie': 'Фільм',
    'common.series': 'Серіал',
    'common.all': 'Усі',
    'common.movies': 'Фільми',
    'common.tvShows': 'Серіали',
    'common.min': 'хв',
    'common.reset': 'Скинути',
    'common.save': 'Зберегти',
    'common.close': 'Закрити',
    'common.refresh': 'Оновити',
    'common.watchOnline': 'Дивитись онлайн',
    'common.trailer': 'Трейлер',
    'common.watchTrailer': 'Дивитись трейлер',
    'common.kp': 'Кінопошук',
    'common.kpShort': 'КП',
    'common.language': 'Мова інтерфейсу',

    // Titles
    'title.home': 'Watch Demo — Онлайн-кінотеатр',
    'title.stats': 'Статистика — Watch Demo',
    'title.releases': 'Продовження та Прем\'єри — Watch Demo',
    'title.lists': 'Мої списки — Watch Demo',
    'title.media': '{title} ({year}) — Watch Demo',

    // Logout
    'logout.pending': 'Виходимо з акаунта…',
    'logout.failed': 'Вихід не підтверджено. Акаунт може залишатися відкритим на цьому пристрої.',
    'logout.retry': 'Повторити вихід',

    // Header & Bottom Nav
    'nav.catalog': 'Каталог',
    'nav.watching': 'Дивлюсь зараз',
    'nav.watchingShort': 'Дивлюсь',
    'nav.planned': 'Буду дивитись',
    'nav.releases': 'Прем\'єри',
    'nav.stats': 'Статистика',
    'nav.searchPlaceholder': 'Пошук фільмів та серіалів...',
    'nav.profile': 'Профіль',
    'nav.logout': 'Вийти',
    'nav.signIn': 'Увійти',

    // Auth
    'auth.subtitle': 'Приватний домашній кінотеатр. Вхід лише за запрошенням.',
    'auth.loginTab': 'Увійти',
    'auth.registerTab': 'Реєстрація',
    'auth.modalLoginTitle': 'Вхід у Watch Demo',
    'auth.modalRegisterTitle': 'Реєстрація за інвайтом',
    'auth.username': 'Логін',
    'auth.usernameFull': 'Ім\'я користувача (Логін)',
    'auth.usernamePlaceholder': 'Ваш логін...',
    'auth.usernameCreatePlaceholder': 'Придумайте логін...',
    'auth.password': 'Пароль',
    'auth.passwordPlaceholder': 'Ваш пароль...',
    'auth.passwordMinPlaceholder': 'Мінімум 6 символів...',
    'auth.inviteCode': 'Інвайт-код адміністратора',
    'auth.inviteHint': 'Підказка: для першого запуску використайте стартовий код:',
    'auth.checking': 'Перевірка...',
    'auth.submitLogin': 'Увійти',
    'auth.submitRegister': 'Зареєструватися',
    'auth.errorDefault': 'Помилка входу',

    // Hero & Home
    'hero.freshRelease': 'СВІЖИЙ РЕЛІЗ',
    'home.continueWatching': 'Продовжити перегляд',
    'home.allInCabinet': 'Усі в кабінеті →',
    'home.seasonEpisode': 'Сезон {s}, Серія {e}',
    'home.remainingMin': 'Залишилось ~{m} хв',
    'home.percentWatched': '{p}% переглянуто',
    'home.recommendationsBanner': 'Персональні рекомендації ({count}), сформовані на основі ваших переглядів, оцінок і улюблених жанрів',
    'home.loadingCatalog': 'Завантаження колекції фільмів...',
    'home.emptyCatalog': 'За обраними фільтрами нічого не знайдено. Спробуйте змінити параметри або скинути фільтри.',
    'home.loadingMore': 'Завантаження наступних фільмів...',
    'home.loadMore': 'Показати ще новинки',

    // Filters
    'filters.popular': 'Популярне',
    'filters.new': 'Новинки',
    'filters.forYou': 'Для вас',
    'filters.randomPick': 'Випадковий',
    'filters.randomPickTitle': 'Підібрати випадковий фільм або серіал на вечір',
    'filters.actorPlaceholder': 'Актор (напр. Кіану Рівз)...',
    'filters.actorClear': 'Очистити актора',
    'filters.actorShowList': 'Показати список акторів',
    'filters.yearAll': 'Рік: усі',
    'filters.yearExact': 'Рік: {y}',
    'filters.yearRange': 'Рік: {from}–{to}',
    'filters.yearFrom': 'Рік: ≥ {from}',
    'filters.yearTo': 'Рік: ≤ {to}',
    'filters.ratingAny': 'Рейтинг: будь-який',
    'filters.myLists': 'Мої списки',
    'filters.hideWatched': 'Без переглянутих',
    'filters.hidePlanned': 'Без «Буду дивитись»',
    'filters.hideBoth': 'Сховані обидва списки',
    'filters.listNone': 'Нічого',
    'filters.listHideWatched': 'Сховати переглянуті',
    'filters.listHidePlanned': 'Сховати «Буду дивитись»',
    'filters.listHideBoth': 'Сховати обидва списки',

    // Card Statuses
    'status.watching': 'Дивлюсь',
    'status.planned': 'Буду дивитись',
    'status.completed': 'Переглянуто',
    'status.dropped': 'Кинуто',
    'card.bookmarkAdd': 'Додати в закладки',
    'card.bookmarkAdded': 'У закладках',

    // Movie Details
    'details.back': 'Назад до фільмів',
    'details.cast': 'У головних ролях',
    'details.inBookmarks': 'У закладках',
    'details.markWatched': 'Позначити переглянутим',
    'details.watched': 'Переглянуто',
    'details.markWatchedTitle': 'Позначити як переглянуте',
    'details.unmarkWatchedTitle': 'Зняти позначку про перегляд',
    'details.onlinePlayer': 'Онлайн-перегляд',
    'details.saved': 'Збережено',
    'details.refreshTitle': 'Перезавантажити відеопотік',
    'details.audioLabel': 'Озвучка:',
    'details.studioLabel': 'Студія:',
    'details.audioUnavailable': '{label} — немає озвучки цією мовою для цього тайтла',
    'details.audioFallback': '{lang} недоступна · грає {active}',
    'details.saveFailed': 'Не вдалося зберегти позицію.',
    'details.saveRetry': 'Повторити збереження',
    'details.episodeUnavailable': 'Вибрана серія недоступна',
    'details.openFirstEpisode': 'Відкрити з першої доступної серії',
    'details.notReleasedTitle': 'Ще не вийшов',
    'details.videoNotFoundTitle': 'Відповідне відео не знайдено',
    'details.notReleasedBody': '«{title}» ще не вийшов{date}. Плеєр з\'явиться одразу після релізу.',
    'details.videoNotFoundBody': 'Джерело поки не підтвердило збіг. Спробуйте пізніше.',
    'details.premiereYear': 'Прем\'єра — {year} рік',
    'details.statusErrorTitle': 'Не вдалося завантажити позицію перегляду',
    'details.sourceErrorTitle': 'Джерело недоступне',
    'details.statusErrorBody': 'Перевірте з\'єднання та повторіть запит, щоб продовжити з потрібного місця.',
    'details.sourceErrorBody': 'Не вдалося отримати потік із сервера. Спробуйте оновити плеєр.',
    'details.connectingPlayer': 'Підключення до плеєра Alloha…',
    'details.chronology': 'Хронологія',
    'details.chronologySub': '{franchise} — у порядку виходу',
    'details.youAreHere': 'Ви тут',
    'details.trailerTitle': 'Трейлер фільму',

    // Random Picker Modal
    'random.title': 'Що подивитись увечері?',
    'random.subtitle': 'Оберіть фільм або серіал — і ми випадково підберемо варіант',
    'random.typeLabel': 'Що обираємо?',
    'random.sourceLabel': 'Звідки брати',
    'random.sourceCatalog': 'З каталогу',
    'random.sourcePlanned': 'Із «Буду дивитись» ({count})',
    'random.genreLabel': 'Жанр',
    'random.ratingLabel': 'Мінімальний рейтинг',
    'random.ratingAny': 'Будь-який',
    'random.hideWatched': 'Не показувати вже переглянуті',
    'random.pickBtn': 'Підібрати',
    'random.picking': 'Шукаємо варіант…',
    'random.rollAgain': 'Інший варіант',
    'random.watchBtn': 'Дивитись',
    'random.empty': 'Не знайшли підходящих варіантів за цими фільтрами. Спробуйте розширити умови.',
    'random.error': 'Помилка підбору. Спробуйте ще раз.',

    // Cabinet
    'cabinet.title': 'Мої списки',
    'cabinet.addManualPlaceholder': 'Додати вручну: знайдіть фільм...',
    'cabinet.searching': 'Пошук...',
    'cabinet.nothingFound': 'Нічого не знайдено',
    'cabinet.addsToList': 'Додає у список «{list}»',
    'cabinet.typeLabel': 'Тип:',
    'cabinet.sortLabel': 'Сортування:',
    'cabinet.sortDefault': 'За датою (нещодавні)',
    'cabinet.sortRatingDesc': '★ За рейтингом (вищий спочатку)',
    'cabinet.sortRatingAsc': '★ За рейтингом (нижчий спочатку)',
    'cabinet.sortDurationDesc': '⏱ За тривалістю (довгі спочатку)',
    'cabinet.sortDurationAsc': '⏱ За тривалістю (короткі спочатку)',
    'cabinet.emptyList': 'У цьому списку поки нічого немає. Додайте через пошук вище або з каталогу!',
    'cabinet.emptyCategory': 'У списку «{list}» немає записів категорії «{type}».',
    'cabinet.showAll': 'Показати всі ({count})',
    'cabinet.started': 'Почато',
    'cabinet.watchedOf': 'Переглянуто {p} з {d} хв',
    'cabinet.watchedMin': 'Переглянуто {p} хв',
    'cabinet.editTitle': 'Редагувати: {title}',
    'cabinet.editStatus': 'Статус',
    'cabinet.editProgress': 'Переглянуто (хв)',
    'cabinet.editDuration': 'Тривалість (хв)',
    'cabinet.editSeason': 'Сезон',
    'cabinet.editEpisode': 'Серія',
    'cabinet.editProgressPercent': 'Прогрес: {p}%',
    'cabinet.edit': 'Редагувати',
    'cabinet.remove': 'Видалити зі списку',

    // Releases
    'releases.title': 'Продовження та Прем\'єри',
    'releases.tabPersonal': 'Нове з переглянутого',
    'releases.tabUpcoming': 'Популярні очікувані новинки',

    // Stats
    'stats.title': 'Моя статистика',
    'stats.allTime': 'Весь час',
  },
  en: {
    // Common
    'common.loading': 'Loading...',
    'common.movie': 'Movie',
    'common.series': 'Series',
    'common.all': 'All',
    'common.movies': 'Movies',
    'common.tvShows': 'Series',
    'common.min': 'min',
    'common.reset': 'Reset',
    'common.save': 'Save',
    'common.close': 'Close',
    'common.refresh': 'Refresh',
    'common.watchOnline': 'Watch Online',
    'common.trailer': 'Trailer',
    'common.watchTrailer': 'Watch Trailer',
    'common.kp': 'Kinopoisk',
    'common.kpShort': 'KP',
    'common.language': 'Interface language',

    // Titles
    'title.home': 'Watch Demo — Online Cinema',
    'title.stats': 'Statistics — Watch Demo',
    'title.releases': 'Continuations & Premieres — Watch Demo',
    'title.lists': 'My Lists — Watch Demo',
    'title.media': '{title} ({year}) — Watch Demo',

    // Logout
    'logout.pending': 'Signing out…',
    'logout.failed': 'Sign-out was not confirmed. This account may still be open on this device.',
    'logout.retry': 'Retry Sign Out',

    // Header & Bottom Nav
    'nav.catalog': 'Catalog',
    'nav.watching': 'Watching Now',
    'nav.watchingShort': 'Watching',
    'nav.planned': 'Plan to Watch',
    'nav.releases': 'Premieres',
    'nav.stats': 'Stats',
    'nav.searchPlaceholder': 'Search movies and series...',
    'nav.profile': 'Profile',
    'nav.logout': 'Sign Out',
    'nav.signIn': 'Sign In',

    // Auth
    'auth.subtitle': 'Private home cinema. Invite-only access.',
    'auth.loginTab': 'Sign In',
    'auth.registerTab': 'Register',
    'auth.modalLoginTitle': 'Sign In to Watch Demo',
    'auth.modalRegisterTitle': 'Register with Invite',
    'auth.username': 'Username',
    'auth.usernameFull': 'Username',
    'auth.usernamePlaceholder': 'Your username...',
    'auth.usernameCreatePlaceholder': 'Choose a username...',
    'auth.password': 'Password',
    'auth.passwordPlaceholder': 'Your password...',
    'auth.passwordMinPlaceholder': 'At least 6 characters...',
    'auth.inviteCode': 'Admin Invite Code',
    'auth.inviteHint': 'Tip: for the first launch use the initial code:',
    'auth.checking': 'Checking...',
    'auth.submitLogin': 'Sign In',
    'auth.submitRegister': 'Create Account',
    'auth.errorDefault': 'Sign-in failed',

    // Hero & Home
    'hero.freshRelease': 'NEW RELEASE',
    'home.continueWatching': 'Continue Watching',
    'home.allInCabinet': 'View all →',
    'home.seasonEpisode': 'Season {s}, Episode {e}',
    'home.remainingMin': '~{m} min left',
    'home.percentWatched': '{p}% watched',
    'home.recommendationsBanner': 'Personalized recommendations ({count}) based on your watch history, ratings, and favorite genres',
    'home.loadingCatalog': 'Loading collection...',
    'home.emptyCatalog': 'No titles match the selected filters. Try adjusting or resetting your filters.',
    'home.loadingMore': 'Loading more titles...',
    'home.loadMore': 'Show More',

    // Filters
    'filters.popular': 'Popular',
    'filters.new': 'New',
    'filters.forYou': 'For You',
    'filters.randomPick': 'Random',
    'filters.randomPickTitle': 'Pick a random movie or series for tonight',
    'filters.actorPlaceholder': 'Actor (e.g. Keanu Reeves)...',
    'filters.actorClear': 'Clear actor',
    'filters.actorShowList': 'Show actor list',
    'filters.yearAll': 'Year: any',
    'filters.yearExact': 'Year: {y}',
    'filters.yearRange': 'Year: {from}–{to}',
    'filters.yearFrom': 'Year: ≥ {from}',
    'filters.yearTo': 'Year: ≤ {to}',
    'filters.ratingAny': 'Rating: any',
    'filters.myLists': 'My Lists',
    'filters.hideWatched': 'Hide watched',
    'filters.hidePlanned': 'Hide Plan to Watch',
    'filters.hideBoth': 'Both lists hidden',
    'filters.listNone': 'Show all',
    'filters.listHideWatched': 'Hide watched',
    'filters.listHidePlanned': 'Hide Plan to Watch',
    'filters.listHideBoth': 'Hide both lists',

    // Card Statuses
    'status.watching': 'Watching',
    'status.planned': 'Plan to Watch',
    'status.completed': 'Completed',
    'status.dropped': 'Dropped',
    'card.bookmarkAdd': 'Add to bookmarks',
    'card.bookmarkAdded': 'Bookmarked',

    // Movie Details
    'details.back': 'Back to catalog',
    'details.cast': 'Top Cast',
    'details.inBookmarks': 'Bookmarked',
    'details.markWatched': 'Mark as Watched',
    'details.watched': 'Watched',
    'details.markWatchedTitle': 'Mark as watched',
    'details.unmarkWatchedTitle': 'Remove watched status',
    'details.onlinePlayer': 'Online Player',
    'details.saved': 'Saved',
    'details.refreshTitle': 'Reload video stream',
    'details.audioLabel': 'Audio:',
    'details.studioLabel': 'Studio:',
    'details.audioUnavailable': '{label} — no audio track in this language for this title',
    'details.audioFallback': '{lang} unavailable · playing {active}',
    'details.saveFailed': 'Failed to save playback position.',
    'details.saveRetry': 'Retry save',
    'details.episodeUnavailable': 'Selected episode is unavailable',
    'details.openFirstEpisode': 'Open first available episode',
    'details.notReleasedTitle': 'Not released yet',
    'details.videoNotFoundTitle': 'No matching video found',
    'details.notReleasedBody': '“{title}” has not been released yet{date}. The player will appear after release.',
    'details.videoNotFoundBody': 'The provider has not confirmed a match yet. Try again later.',
    'details.premiereYear': 'Premiere — {year}',
    'details.statusErrorTitle': 'Failed to load playback position',
    'details.sourceErrorTitle': 'Source unavailable',
    'details.statusErrorBody': 'Check your connection and retry to continue where you left off.',
    'details.sourceErrorBody': 'Could not retrieve the stream from the server. Try refreshing.',
    'details.connectingPlayer': 'Connecting to Alloha player…',
    'details.chronology': 'Chronology',
    'details.chronologySub': '{franchise} — release order',
    'details.youAreHere': 'You are here',
    'details.trailerTitle': 'Trailer',

    // Random Picker Modal
    'random.title': 'What to watch tonight?',
    'random.subtitle': 'Choose a movie or series and we will pick one at random',
    'random.typeLabel': 'Pick a type',
    'random.sourceLabel': 'Source',
    'random.sourceCatalog': 'From Catalog',
    'random.sourcePlanned': 'From Plan to Watch ({count})',
    'random.genreLabel': 'Genre',
    'random.ratingLabel': 'Minimum rating',
    'random.ratingAny': 'Any',
    'random.hideWatched': 'Exclude already watched',
    'random.pickBtn': 'Pick for me',
    'random.picking': 'Finding a pick…',
    'random.rollAgain': 'Roll again',
    'random.watchBtn': 'Watch',
    'random.empty': 'No matching titles found with these filters. Try broadening them.',
    'random.error': 'Could not pick a title. Please try again.',

    // Cabinet
    'cabinet.title': 'My Lists',
    'cabinet.addManualPlaceholder': 'Add manually: search title...',
    'cabinet.searching': 'Searching...',
    'cabinet.nothingFound': 'Nothing found',
    'cabinet.addsToList': 'Adds to “{list}”',
    'cabinet.typeLabel': 'Type:',
    'cabinet.sortLabel': 'Sort:',
    'cabinet.sortDefault': 'By date (recent)',
    'cabinet.sortRatingDesc': '★ Rating (high to low)',
    'cabinet.sortRatingAsc': '★ Rating (low to high)',
    'cabinet.sortDurationDesc': '⏱ Runtime (long to short)',
    'cabinet.sortDurationAsc': '⏱ Runtime (short to long)',
    'cabinet.emptyList': 'This list is empty. Add titles using the search bar or catalog!',
    'cabinet.emptyCategory': 'No “{type}” items in “{list}”.',
    'cabinet.showAll': 'Show all ({count})',
    'cabinet.started': 'Started',
    'cabinet.watchedOf': 'Watched {p} of {d} min',
    'cabinet.watchedMin': 'Watched {p} min',
    'cabinet.editTitle': 'Edit: {title}',
    'cabinet.editStatus': 'Status',
    'cabinet.editProgress': 'Watched (min)',
    'cabinet.editDuration': 'Duration (min)',
    'cabinet.editSeason': 'Season',
    'cabinet.editEpisode': 'Episode',
    'cabinet.editProgressPercent': 'Progress: {p}%',
    'cabinet.edit': 'Edit',
    'cabinet.remove': 'Remove from list',

    // Releases
    'releases.title': 'Continuations & Premieres',
    'releases.tabPersonal': 'New from your lists',
    'releases.tabUpcoming': 'Popular upcoming releases',

    // Stats
    'stats.title': 'My Statistics',
    'stats.allTime': 'All time',
  },
  ru: {
    // Common
    'common.loading': 'Загрузка...',
    'common.movie': 'Фильм',
    'common.series': 'Сериал',
    'common.all': 'Все',
    'common.movies': 'Фильмы',
    'common.tvShows': 'Сериалы',
    'common.min': 'мин',
    'common.reset': 'Сбросить',
    'common.save': 'Сохранить',
    'common.close': 'Закрыть',
    'common.refresh': 'Обновить',
    'common.watchOnline': 'Смотреть онлайн',
    'common.trailer': 'Трейлер',
    'common.watchTrailer': 'Смотреть трейлер',
    'common.kp': 'Кинопоиск',
    'common.kpShort': 'КП',
    'common.language': 'Язык интерфейса',

    // Titles
    'title.home': 'Watch Demo — Онлайн-кинотеатр',
    'title.stats': 'Статистика — Watch Demo',
    'title.releases': 'Продолжения и Премьеры — Watch Demo',
    'title.lists': 'Мои списки — Watch Demo',
    'title.media': '{title} ({year}) — Watch Demo',

    // Logout
    'logout.pending': 'Выходим из аккаунта…',
    'logout.failed': 'Выход не подтверждён. Аккаунт может оставаться открытым на этом устройстве.',
    'logout.retry': 'Повторить выход',

    // Header & Bottom Nav
    'nav.catalog': 'Каталог',
    'nav.watching': 'Смотрю сейчас',
    'nav.watchingShort': 'Смотрю',
    'nav.planned': 'Буду смотреть',
    'nav.releases': 'Премьеры',
    'nav.stats': 'Статистика',
    'nav.searchPlaceholder': 'Поиск фильмов и сериалов...',
    'nav.profile': 'Профиль',
    'nav.logout': 'Выйти',
    'nav.signIn': 'Войти',

    // Auth
    'auth.subtitle': 'Приватный домашний кинотеатр. Вход только по приглашению.',
    'auth.loginTab': 'Войти',
    'auth.registerTab': 'Регистрация',
    'auth.modalLoginTitle': 'Вход в Watch Demo',
    'auth.modalRegisterTitle': 'Регистрация по инвайту',
    'auth.username': 'Логин',
    'auth.usernameFull': 'Имя пользователя (Логин)',
    'auth.usernamePlaceholder': 'Ваш логин...',
    'auth.usernameCreatePlaceholder': 'Придумайте логин...',
    'auth.password': 'Пароль',
    'auth.passwordPlaceholder': 'Ваш пароль...',
    'auth.passwordMinPlaceholder': 'Минимум 6 символов...',
    'auth.inviteCode': 'Инвайт-код администратора',
    'auth.inviteHint': 'Подсказка: для первого запуска используйте стартовый код:',
    'auth.checking': 'Проверка...',
    'auth.submitLogin': 'Войти',
    'auth.submitRegister': 'Зарегистрироваться',
    'auth.errorDefault': 'Ошибка входа',

    // Hero & Home
    'hero.freshRelease': 'СВЕЖИЙ РЕЛИЗ',
    'home.continueWatching': 'Продолжить просмотр',
    'home.allInCabinet': 'Все в кабинете →',
    'home.seasonEpisode': 'Сезон {s}, Эпизод {e}',
    'home.remainingMin': 'Осталось ~{m} мин',
    'home.percentWatched': '{p}% просмотрено',
    'home.recommendationsBanner': 'Персональные рекомендации ({count}), сформированные на основе ваших просмотров, оценок и любимых жанров',
    'home.loadingCatalog': 'Загрузка коллекции фильмов...',
    'home.emptyCatalog': 'По выбранным фильтрам ничего не найдено. Попробуйте изменить параметры или сбросить фильтры.',
    'home.loadingMore': 'Загрузка следующих фильмов...',
    'home.loadMore': 'Показать ещё новинки',

    // Filters
    'filters.popular': 'Популярное',
    'filters.new': 'Новинки',
    'filters.forYou': 'Для вас',
    'filters.randomPick': 'Случайный',
    'filters.randomPickTitle': 'Подобрать случайный фильм или сериал на вечер',
    'filters.actorPlaceholder': 'Актер (напр. Киану Ривз)...',
    'filters.actorClear': 'Очистить актера',
    'filters.actorShowList': 'Показать список актеров',
    'filters.yearAll': 'Год: все',
    'filters.yearExact': 'Год: {y}',
    'filters.yearRange': 'Год: {from}–{to}',
    'filters.yearFrom': 'Год: ≥ {from}',
    'filters.yearTo': 'Год: ≤ {to}',
    'filters.ratingAny': 'Рейтинг: любой',
    'filters.myLists': 'Мои списки',
    'filters.hideWatched': 'Без просмотренных',
    'filters.hidePlanned': 'Без «Буду смотреть»',
    'filters.hideBoth': 'Скрыты оба списка',
    'filters.listNone': 'Ничего',
    'filters.listHideWatched': 'Скрыть просмотренные',
    'filters.listHidePlanned': 'Скрыть «Буду смотреть»',
    'filters.listHideBoth': 'Скрыть оба списка',

    // Card Statuses
    'status.watching': 'Смотрю',
    'status.planned': 'Буду смотреть',
    'status.completed': 'Просмотрено',
    'status.dropped': 'Брошено',
    'card.bookmarkAdd': 'Добавить в закладки',
    'card.bookmarkAdded': 'В закладках',

    // Movie Details
    'details.back': 'Назад к фильмам',
    'details.cast': 'В главных ролях',
    'details.inBookmarks': 'В закладках',
    'details.markWatched': 'Отметить просмотренным',
    'details.watched': 'Просмотрено',
    'details.markWatchedTitle': 'Отметить как просмотренное',
    'details.unmarkWatchedTitle': 'Снять отметку о просмотре',
    'details.onlinePlayer': 'Онлайн-просмотр',
    'details.saved': 'Сохранено',
    'details.refreshTitle': 'Перезагрузить видеопоток',
    'details.audioLabel': 'Озвучка:',
    'details.studioLabel': 'Студия:',
    'details.audioUnavailable': '{label} — нет озвучки на этом языке для этого тайтла',
    'details.audioFallback': '{lang} недоступна · играет {active}',
    'details.saveFailed': 'Не удалось сохранить позицию.',
    'details.saveRetry': 'Повторить сохранение',
    'details.episodeUnavailable': 'Выбранная серия недоступна',
    'details.openFirstEpisode': 'Открыть с первой доступной серии',
    'details.notReleasedTitle': 'Ещё не вышел',
    'details.videoNotFoundTitle': 'Подходящее видео не найдено',
    'details.notReleasedBody': '«{title}» ещё не вышел{date}. Плеер появится сразу после релиза.',
    'details.videoNotFoundBody': 'Источник пока не подтвердил совпадение. Попробуйте позже.',
    'details.premiereYear': 'Премьера — {year} год',
    'details.statusErrorTitle': 'Не удалось загрузить позицию просмотра',
    'details.sourceErrorTitle': 'Источник недоступен',
    'details.statusErrorBody': 'Проверьте соединение и повторите запрос, чтобы продолжить с нужного места.',
    'details.sourceErrorBody': 'Не удалось получить поток с сервера. Попробуйте обновить плеер.',
    'details.connectingPlayer': 'Подключение к плееру Alloha…',
    'details.chronology': 'Хронология',
    'details.chronologySub': '{franchise} — в порядке выхода',
    'details.youAreHere': 'Вы здесь',
    'details.trailerTitle': 'Трейлер фильма',

    // Random Picker Modal
    'random.title': 'Что посмотреть вечером?',
    'random.subtitle': 'Выберите фильм или сериал — и мы случайно подберём вариант',
    'random.typeLabel': 'Что выбираем?',
    'random.sourceLabel': 'Откуда брать',
    'random.sourceCatalog': 'Из каталога',
    'random.sourcePlanned': 'Из «Буду смотреть» ({count})',
    'random.genreLabel': 'Жанр',
    'random.ratingLabel': 'Минимальный рейтинг',
    'random.ratingAny': 'Любой',
    'random.hideWatched': 'Не показывать уже просмотренные',
    'random.pickBtn': 'Подобрать',
    'random.picking': 'Ищем вариант…',
    'random.rollAgain': 'Другой вариант',
    'random.watchBtn': 'Смотреть',
    'random.empty': 'Не нашли подходящих вариантов по этим фильтрам. Попробуйте расширить условия.',
    'random.error': 'Ошибка подбора. Попробуйте ещё раз.',

    // Cabinet
    'cabinet.title': 'Мои списки',
    'cabinet.addManualPlaceholder': 'Добавить вручную: найдите фильм...',
    'cabinet.searching': 'Поиск...',
    'cabinet.nothingFound': 'Ничего не найдено',
    'cabinet.addsToList': 'Добавляет в список «{list}»',
    'cabinet.typeLabel': 'Тип:',
    'cabinet.sortLabel': 'Сортировка:',
    'cabinet.sortDefault': 'По дате (недавние)',
    'cabinet.sortRatingDesc': '★ По рейтингу (высокий сначала)',
    'cabinet.sortRatingAsc': '★ По рейтингу (низкий сначала)',
    'cabinet.sortDurationDesc': '⏱ По продолжительности (длинные сначала)',
    'cabinet.sortDurationAsc': '⏱ По продолжительности (короткие сначала)',
    'cabinet.emptyList': 'В этом списке пока ничего нет. Добавьте через поиск выше или из каталога!',
    'cabinet.emptyCategory': 'В списке «{list}» нет записей категории «{type}».',
    'cabinet.showAll': 'Показать все ({count})',
    'cabinet.started': 'Начато',
    'cabinet.watchedOf': 'Просмотрено {p} из {d} мин',
    'cabinet.watchedMin': 'Просмотрено {p} мин',
    'cabinet.editTitle': 'Редактировать: {title}',
    'cabinet.editStatus': 'Статус',
    'cabinet.editProgress': 'Просмотрено (мин)',
    'cabinet.editDuration': 'Длительность (мин)',
    'cabinet.editSeason': 'Сезон',
    'cabinet.editEpisode': 'Серия',
    'cabinet.editProgressPercent': 'Прогресс: {p}%',
    'cabinet.edit': 'Редактировать',
    'cabinet.remove': 'Удалить из списка',

    // Releases
    'releases.title': 'Продолжения и Премьеры',
    'releases.tabPersonal': 'Новое из просмотренного',
    'releases.tabUpcoming': 'Популярные предстоящие новинки',

    // Stats
    'stats.title': 'Моя статистика',
    'stats.allTime': 'Всё время',
  },
} as const;

export type TranslationKey = keyof typeof DICTIONARY.uk;

interface I18nContextValue {
  lang: UiLanguage;
  locale: string;
  setLang: (lang: UiLanguage) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  translateGenre: (canonical: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<UiLanguage>(getSavedUiLanguage);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: UiLanguage) => {
    saveUiLanguage(next);
    setLangState(next);
  }, []);

  const locale = UI_LANGUAGES.find((l) => l.code === lang)?.locale ?? 'uk-UA';

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>): string => {
      let text: string = DICTIONARY[lang][key] ?? DICTIONARY.uk[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          text = text.replaceAll(`{${k}}`, String(v));
        }
      }
      return text;
    },
    [lang],
  );

  const translateGenre = useCallback(
    (canonical: string): string => {
      const entry = GENRE_TRANSLATIONS[canonical.trim().toLowerCase()];
      return entry ? entry[lang] : canonical;
    },
    [lang],
  );

  const value = useMemo(() => ({ lang, locale, setLang, t, translateGenre }), [lang, locale, setLang, t, translateGenre]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}

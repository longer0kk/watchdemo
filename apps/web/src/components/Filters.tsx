import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, TrendingUp, Compass, User, X, RotateCcw, ChevronDown, Check, Loader2, Calendar, Star, BookmarkCheck, EyeOff, Dices } from 'lucide-react';
import { api } from '../services/api.js';
import { useI18n } from '../i18n.js';

export type CatalogSort = 'trending' | 'new' | 'recommendations';

export type ListStatusFilter =
  | 'all'
  | 'hide_watched'
  | 'hide_planned'
  | 'hide_both';

export interface ActorOption {
  name: string;
  avatarUrl?: string;
  knownFor?: string;
}

const POPULAR_ACTORS: ActorOption[] = [
  { name: 'Киану Ривз', avatarUrl: 'https://image.tmdb.org/t/p/w185/4D0PpNI0kmP58hgrwC3CVdHnxbt.jpg', knownFor: 'Матрица, Джон Уик' },
  { name: 'Леонардо ДиКаприо', avatarUrl: 'https://image.tmdb.org/t/p/w185/wo2Configuration.jpg', knownFor: 'Начало, Титаник, Волк с Уолл-стрит' },
  { name: 'Киллиан Мёрфи', avatarUrl: 'https://image.tmdb.org/t/p/w185/i8Zp6iYp9Wl1z9V6CkW813Yh1N9.jpg', knownFor: 'Оппенгеймер, Острые козырьки' },
  { name: 'Брэд Питт', avatarUrl: 'https://image.tmdb.org/t/p/w185/cckcYc2v0yh1tc9QjRelptsqqo.jpg', knownFor: 'Бойцовский клуб, Однажды в Голливуде' },
  { name: 'Том Круз', avatarUrl: 'https://image.tmdb.org/t/p/w185/8qB9PiZi4HS09N6oXfG94u86g0m.jpg', knownFor: 'Миссия невыполнима, Топ Ган' },
  { name: 'Мэттью Макконахи', avatarUrl: 'https://image.tmdb.org/t/p/w185/lCySuYjhXix3FzQdS4oceDDrXKI.jpg', knownFor: 'Интерстеллар, Джентльмены' },
  { name: 'Кристиан Бэйл', avatarUrl: 'https://image.tmdb.org/t/p/w185/b7fTC9WFkgq6o8nhbtaj85j84gG.jpg', knownFor: 'Темный рыцарь, Престиж' },
  { name: 'Роберт Дауни мл.', avatarUrl: 'https://image.tmdb.org/t/p/w185/im9SAqJPZKEbVZGmjXuLI4O7RvM.jpg', knownFor: 'Железный Человек, Мстители' },
  { name: 'Джонни Депп', avatarUrl: 'https://image.tmdb.org/t/p/w185/kbWValz8gMhN4CehY332m0oV7k5.jpg', knownFor: 'Пираты Карибского моря' },
  { name: 'Том Хэнкс', avatarUrl: 'https://image.tmdb.org/t/p/w185/xndWFsBlClOJFRdhSt4NBwiPq2o.jpg', knownFor: 'Форрест Гамп, Зеленая миля' },
  { name: 'Райан Гослинг', avatarUrl: 'https://image.tmdb.org/t/p/w185/lyUyVARQKhshaxy0601tPzY34Xo.jpg', knownFor: 'Бегущий по лезвию 2049, Ла-Ла Ленд' },
  { name: 'Хоакин Феникс', avatarUrl: 'https://image.tmdb.org/t/p/w185/nXMzvVFPLUFMIU6yPIS1wI9092Q.jpg', knownFor: 'Джокер, Гладиатор' },
  { name: 'Джейсон Стэйтем', avatarUrl: 'https://image.tmdb.org/t/p/w185/whNwkEQYWLFr0r0E5i2n9XU4W8g.jpg', knownFor: 'Перевозчик, Большой куш' },
  { name: 'Крис Хемсворт', avatarUrl: 'https://image.tmdb.org/t/p/w185/jpurJ9jAcLCYjgagfcBG057zS0U.jpg', knownFor: 'Тор, Мстители' },
  { name: 'Крис Эванс', avatarUrl: 'https://image.tmdb.org/t/p/w185/3bOGNsHlrswhyW79uvIHH1V43JI.jpg', knownFor: 'Мстители, Капитан Америка' },
  { name: 'Аль Пачино', avatarUrl: 'https://image.tmdb.org/t/p/w185/2Eeyq5z6hHqQv9J82s4wYc1m5jS.jpg', knownFor: 'Крестный отец, Лицо со шрамом' },
  { name: 'Роберт Де Ниро', avatarUrl: 'https://image.tmdb.org/t/p/w185/cT8htcckAL1Y2SdFT0Oy4jUZ2vc.jpg', knownFor: 'Таксист, Славные парни' },
  { name: 'Том Холланд', avatarUrl: 'https://image.tmdb.org/t/p/w185/bBRqqo86B52k2rTRn4nkW85Z7M5.jpg', knownFor: 'Человек-паук' },
  { name: 'Тимоти Шаламе', avatarUrl: 'https://image.tmdb.org/t/p/w185/BE2sdjpgsa2rNTFa66UL7a6t0q.jpg', knownFor: 'Дюна, Вонка' },
  { name: 'Педро Паскаль', avatarUrl: 'https://image.tmdb.org/t/p/w185/9VYK7oxcqhjd5LHxqqjD4NqD55R.jpg', knownFor: 'Одни из нас, Мандалорец' },
  { name: 'Скарлетт Йоханссон', avatarUrl: 'https://image.tmdb.org/t/p/w185/6NsMbJXRlDZuDzatJA4GHSva3sM.jpg', knownFor: 'Черная вдова, Мстители' },
  { name: 'Марго Робби', avatarUrl: 'https://image.tmdb.org/t/p/w185/euDPyqLnuUMBGJuYExPhNj9v042.jpg', knownFor: 'Барби, Волк с Уолл-стрит' },
  { name: 'Эмма Стоун', avatarUrl: 'https://image.tmdb.org/t/p/w185/cZ8147d32i8Vj2Z9v4z9q36L70W.jpg', knownFor: 'Ла-Ла Ленд, Бедные-несчастные' },
  { name: 'Зендея', avatarUrl: 'https://image.tmdb.org/t/p/w185/r3A7ev7kl5ZLOzkq032r0H905o9.jpg', knownFor: 'Дюна, Эйфория' },
  { name: 'Ана де Армас', avatarUrl: 'https://image.tmdb.org/t/p/w185/vko2q8S7Q2S1yM1j4M8y24y16G.jpg', knownFor: 'Достать ножи, Бегущий по лезвию' },
  { name: 'Дженнифер Лоуренс', avatarUrl: 'https://image.tmdb.org/t/p/w185/hvDbFp5A7M4y7l2p3V8u1K5Jt1z.jpg', knownFor: 'Голодные игры' },
  { name: 'Константин Хабенский', knownFor: 'Ночной дозор, Метод' },
  { name: 'Сергей Бодров', knownFor: 'Брат, Брат 2' },
  { name: 'Александр Петров', knownFor: 'Текст, Полицейский с Рублёвки' },
  { name: 'Юрий Борисов', knownFor: 'Анора, Серебряные коньки' },
  { name: 'Данила Козловский', knownFor: 'Духless, Легенда №17' },
  { name: 'Сергей Безруков', knownFor: 'Бригада, Мастер и Маргарита' },
  { name: 'Владимир Машков', knownFor: 'Ликвидация, Движение вверх' },
  { name: 'Дмитрий Нагиев', knownFor: 'Кухня, Физрук' },
  { name: 'Мадс Миккельсен', knownFor: 'Ганнибал, Еще по одной' },
  { name: 'Хью Джекман', knownFor: 'Росомаха, Престиж' },
  { name: 'Уилл Смит', knownFor: 'Люди в черном, Я — легенда' },
  { name: 'Морган Фриман', knownFor: 'Побег из Шоушенка, Семь' },
  { name: 'Энтони Хопкинс', knownFor: 'Молчание ягнят, Отец' },
  { name: 'Бенедикт Камбербэтч', knownFor: 'Шерлок, Доктор Стрэндж' },
];

interface FiltersProps {
  currentTab: CatalogSort;
  onTabChange: (tab: CatalogSort) => void;
  typeFilter: 'all' | 'movie' | 'tv';
  onTypeChange: (type: 'all' | 'movie' | 'tv') => void;
  selectedGenre: string;
  onGenreChange: (genre: string) => void;
  yearFrom: number | null;
  yearTo: number | null;
  onYearRangeChange: (from: number | null, to: number | null) => void;
  minRating: number | null;
  maxRating: number | null;
  onRatingRangeChange: (min: number | null, max: number | null) => void;
  listStatusFilter: ListStatusFilter;
  onListStatusFilterChange: (status: ListStatusFilter) => void;
  actorFilter: string;
  onActorChange: (actor: string) => void;
  onResetFilters: () => void;
  hasActiveFilters: boolean;
  onOpenRandomPicker?: () => void;
}

const GENRES = [
  'Все',
  'Фантастика',
  'Боевик',
  'Приключения',
  'Драма',
  'Комедия',
  'Триллер',
  'Криминал',
  'Анимация',
  'Детектив',
  'Ужасы',
  'Фэнтези',
  'Мелодрама',
  'Семейный',
  'Биография',
  'История',
  'Военный',
  'Документальный',
  'Вестерн',
];

const YEAR_PRESETS: Array<{ label: string; from: number | null; to: number | null }> = [
  { label: 'Все года', from: null, to: null },
  { label: '2026', from: 2026, to: 2026 },
  { label: '2025', from: 2025, to: 2025 },
  { label: '2024', from: 2024, to: 2024 },
  { label: '2023', from: 2023, to: 2023 },
  { label: '≥ 2020', from: 2020, to: null },
  { label: '2020–2025', from: 2020, to: 2025 },
  { label: '2010–2019', from: 2010, to: 2019 },
  { label: '2000–2009', from: 2000, to: 2009 },
  { label: '≤ 1999', from: null, to: 1999 },
];

const RATING_PRESETS: Array<{ label: string; min: number | null; max: number | null }> = [
  { label: 'Любой', min: null, max: null },
  { label: '★ ≥ 6.0', min: 6.0, max: null },
  { label: '★ ≥ 7.0', min: 7.0, max: null },
  { label: '★ ≥ 7.5', min: 7.5, max: null },
  { label: '★ ≥ 8.0', min: 8.0, max: null },
  { label: '★ ≥ 8.5', min: 8.5, max: null },
  { label: '6.5–8.0', min: 6.5, max: 8.0 },
  { label: '★ ≤ 6.5', min: null, max: 6.5 },
];

const LIST_STATUS_OPTIONS: Array<{ value: ListStatusFilter; label: string }> = [
  { value: 'all', label: 'Ничего' },
  { value: 'hide_watched', label: 'Скрыть просмотренные' },
  { value: 'hide_planned', label: 'Скрыть «Буду смотреть»' },
  { value: 'hide_both', label: 'Скрыть оба списка' },
];

export const Filters: React.FC<FiltersProps> = ({
  currentTab,
  onTabChange,
  typeFilter,
  onTypeChange,
  selectedGenre,
  onGenreChange,
  yearFrom,
  yearTo,
  onYearRangeChange,
  minRating,
  maxRating,
  onRatingRangeChange,
  listStatusFilter,
  onListStatusFilterChange,
  actorFilter,
  onActorChange,
  onResetFilters,
  hasActiveFilters,
  onOpenRandomPicker,
}) => {
  const { t, translateGenre } = useI18n();
  const [isActorDropdownOpen, setIsActorDropdownOpen] = useState(false);
  const [isYearPopoverOpen, setIsYearPopoverOpen] = useState(false);
  const [isRatingPopoverOpen, setIsRatingPopoverOpen] = useState(false);
  const [isListPopoverOpen, setIsListPopoverOpen] = useState(false);

  // Локальные текстовые состояния инпутов года и рейтинга для комфортного ввода
  const [exactYearInput, setExactYearInput] = useState<string>('');
  const [exactRatingInput, setExactRatingInput] = useState<string>('');

  const [actorOptions, setActorOptions] = useState<ActorOption[]>(POPULAR_ACTORS);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [isLoadingLiveActors, setIsLoadingLiveActors] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const yearPopoverRef = useRef<HTMLDivElement>(null);
  const ratingPopoverRef = useRef<HTMLDivElement>(null);
  const listPopoverRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (yearFrom !== null && yearTo !== null && yearFrom === yearTo) {
      setExactYearInput(String(yearFrom));
    } else {
      setExactYearInput('');
    }
  }, [yearFrom, yearTo]);

  useEffect(() => {
    if (minRating !== null && maxRating !== null && minRating === maxRating) {
      setExactRatingInput(String(minRating));
    } else {
      setExactRatingInput('');
    }
  }, [minRating, maxRating]);

  // Закрытие выпадающих списков при клике вне области
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (dropdownRef.current && !dropdownRef.current.contains(target)) {
        setIsActorDropdownOpen(false);
      }
      if (yearPopoverRef.current && !yearPopoverRef.current.contains(target)) {
        setIsYearPopoverOpen(false);
      }
      if (ratingPopoverRef.current && !ratingPopoverRef.current.contains(target)) {
        setIsRatingPopoverOpen(false);
      }
      if (listPopoverRef.current && !listPopoverRef.current.contains(target)) {
        setIsListPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Синхронизация списка актеров с полем ввода: локальный мгновенный фильтр + live TMDB
  useEffect(() => {
    const query = actorFilter.trim().toLowerCase();
    if (!query) {
      setActorOptions(POPULAR_ACTORS);
      setIsLoadingLiveActors(false);
      return;
    }

    // 1. Мгновенная локальная фильтрация по популярным актерам
    const localMatches = POPULAR_ACTORS.filter((a) =>
      a.name.toLowerCase().includes(query)
    );
    setActorOptions(localMatches);

    // 2. Живой поиск через API сервера / TMDB с debounce 220мс
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setIsLoadingLiveActors(true);
      api.media.getActors(query, controller.signal)
        .then((liveResults) => {
          if (!controller.signal.aborted && liveResults.length > 0) {
            const seen = new Set(liveResults.map((a) => a.name.toLowerCase()));
            const combined = [
              ...liveResults,
              ...localMatches.filter((l) => !seen.has(l.name.toLowerCase())),
            ];
            setActorOptions(combined);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsLoadingLiveActors(false);
          }
        });
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [actorFilter]);

  const handleSelectActor = (name: string) => {
    onActorChange(name);
    setIsActorDropdownOpen(false);
  };

  const handleActorKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isActorDropdownOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        setIsActorDropdownOpen(true);
        e.preventDefault();
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev < actorOptions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : actorOptions.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex >= 0 && highlightedIndex < actorOptions.length) {
        handleSelectActor(actorOptions[highlightedIndex].name);
      } else {
        setIsActorDropdownOpen(false);
      }
    } else if (e.key === 'Escape') {
      setIsActorDropdownOpen(false);
    }
  };

  // Форматирование текста на кнопке Года
  const hasYearFilter = yearFrom !== null || yearTo !== null;
  const yearButtonLabel = (() => {
    if (yearFrom === null && yearTo === null) return t('filters.yearAll');
    if (yearFrom !== null && yearTo !== null && yearFrom === yearTo) return t('filters.yearExact', { y: yearFrom });
    if (yearFrom !== null && yearTo !== null) return t('filters.yearRange', { from: yearFrom, to: yearTo });
    if (yearFrom !== null) return t('filters.yearFrom', { from: yearFrom });
    return t('filters.yearTo', { to: yearTo! });
  })();

  // Форматирование текста на кнопке Рейтинга
  const hasRatingFilter = minRating !== null || maxRating !== null;
  const ratingButtonLabel = (() => {
    if (minRating === null && maxRating === null) return t('filters.ratingAny');
    if (minRating !== null && maxRating !== null && minRating === maxRating) return `★ = ${minRating.toFixed(1)}`;
    if (minRating !== null && maxRating !== null) return `★ ${minRating.toFixed(1)}–${maxRating.toFixed(1)}`;
    if (minRating !== null) return `★ ≥ ${minRating.toFixed(1)}`;
    return `★ ≤ ${maxRating!.toFixed(1)}`;
  })();

  // Форматирование текста на кнопке Списков
  const hasListFilter = listStatusFilter !== 'all';
  const listButtonLabel = (() => {
    switch (listStatusFilter) {
      case 'hide_watched': return t('filters.hideWatched');
      case 'hide_planned': return t('filters.hidePlanned');
      case 'hide_both': return t('filters.hideBoth');
      default: return t('filters.myLists');
    }
  })();

  return (
    <div className="filters-bar" style={{
      display: 'flex',
      flexDirection: 'column',
      gap: '14px',
      marginBottom: '24px',
      width: '100%',
      maxWidth: '100%',
      minWidth: 0,
      boxSizing: 'border-box',
    }}>
      {/* Верхний ряд: Основные вкладки подборок */}
      <div className="filters-top-row" style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
        borderBottom: '1px solid var(--border-subtle)',
        paddingBottom: '14px',
        width: '100%',
        maxWidth: '100%',
        minWidth: 0,
        boxSizing: 'border-box',
      }}>
        {/* Вкладки: Популярное, Новинки, Для вас */}
        <div className="filters-tabs" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            onClick={() => onTabChange('trending')}
            className="filter-tab-btn"
            style={{
              padding: '8px 16px',
              borderRadius: 'var(--radius-md)',
              fontSize: '14px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              color: currentTab === 'trending' ? '#ffffff' : 'var(--text-secondary)',
              background: currentTab === 'trending' ? 'var(--accent)' : 'var(--bg-card)',
              border: `1px solid ${currentTab === 'trending' ? 'var(--accent)' : 'var(--border-subtle)'}`,
              cursor: 'pointer',
              transition: 'var(--transition)',
            }}
          >
            <TrendingUp size={16} />
            <span>{t('filters.popular')}</span>
          </button>

          <button
            onClick={() => onTabChange('new')}
            className="filter-tab-btn"
            style={{
              padding: '8px 16px',
              borderRadius: 'var(--radius-md)',
              fontSize: '14px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              color: currentTab === 'new' ? '#ffffff' : 'var(--text-secondary)',
              background: currentTab === 'new' ? 'var(--accent)' : 'var(--bg-card)',
              border: `1px solid ${currentTab === 'new' ? 'var(--accent)' : 'var(--border-subtle)'}`,
              cursor: 'pointer',
              transition: 'var(--transition)',
            }}
          >
            <Sparkles size={16} />
            <span>{t('filters.new')}</span>
          </button>

          <button
            onClick={() => onTabChange('recommendations')}
            className="filter-tab-btn"
            style={{
              padding: '8px 16px',
              borderRadius: 'var(--radius-md)',
              fontSize: '14px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              color: currentTab === 'recommendations' ? '#ffffff' : 'var(--text-secondary)',
              background: currentTab === 'recommendations' ? 'var(--accent)' : 'var(--bg-card)',
              border: `1px solid ${currentTab === 'recommendations' ? 'var(--accent)' : 'var(--border-subtle)'}`,
              cursor: 'pointer',
              transition: 'var(--transition)',
            }}
          >
            <Compass size={16} />
            <span>{t('filters.forYou')}</span>
          </button>

          {onOpenRandomPicker && (
            <button
              type="button"
              onClick={onOpenRandomPicker}
              className="filter-tab-btn"
              title={t('filters.randomPickTitle')}
              style={{
                padding: '8px 14px',
                borderRadius: 'var(--radius-md)',
                fontSize: '14px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                color: 'var(--accent-soft)',
                background: 'rgba(184, 50, 58, 0.12)',
                border: '1px solid rgba(184, 50, 58, 0.35)',
                cursor: 'pointer',
                transition: 'var(--transition)',
              }}
            >
              <Dices size={16} />
              <span>{t('filters.randomPick')}</span>
            </button>
          )}
        </div>

        {/* Правая часть: Актер, Год, Рейтинг, Тип и Сброс */}
        <div className="filters-controls" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {/* Поиск и выпадающий список актеров */}
          <div ref={dropdownRef} className="filter-actor-wrap" style={{ position: 'relative', display: 'flex', alignItems: 'center', minWidth: 0 }}>
            <User size={13} style={{ position: 'absolute', left: '10px', color: 'var(--text-muted)', pointerEvents: 'none', zIndex: 2 }} />
            <input
              ref={inputRef}
              type="text"
              value={actorFilter}
              onChange={(e) => {
                onActorChange(e.target.value);
                setIsActorDropdownOpen(true);
              }}
              onFocus={() => setIsActorDropdownOpen(true)}
              onKeyDown={handleActorKeyDown}
              placeholder={t('filters.actorPlaceholder')}
              style={{
                background: 'var(--bg-input)',
                border: `1px solid ${actorFilter.trim() || isActorDropdownOpen ? 'var(--accent)' : 'var(--border-subtle)'}`,
                borderRadius: 'var(--radius-sm)',
                color: 'var(--text-primary)',
                padding: '7px 52px 7px 28px',
                fontSize: '13px',
                fontWeight: 500,
                outline: 'none',
                width: '190px',
                transition: 'var(--transition)',
                boxShadow: isActorDropdownOpen ? '0 0 10px var(--accent-glow)' : 'none',
              }}
            />
            {/* Кнопки очистки (X) и стрелки выпадающего списка (ChevronDown) */}
            <div style={{ position: 'absolute', right: '6px', display: 'flex', alignItems: 'center', gap: '3px', zIndex: 2 }}>
              {actorFilter && (
                <button
                  type="button"
                  onClick={() => {
                    onActorChange('');
                    setActorOptions(POPULAR_ACTORS);
                  }}
                  title={t('filters.actorClear')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    padding: '2px',
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  <X size={13} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsActorDropdownOpen((prev) => !prev)}
                title={t('filters.actorShowList')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: isActorDropdownOpen ? 'var(--accent)' : 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: '2px',
                  display: 'flex',
                  alignItems: 'center',
                  transform: isActorDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.2s ease, color 0.2s ease',
                }}
              >
                <ChevronDown size={14} />
              </button>
            </div>

            {/* Выпадающее меню с актерами */}
            {isActorDropdownOpen && (
              <div style={{
                position: 'absolute',
                top: 'calc(100% + 6px)',
                left: 0,
                width: '275px',
                maxWidth: 'calc(100vw - 32px)',
                maxHeight: '320px',
                overflowY: 'auto',
                background: '#141419',
                border: '1px solid var(--border-highlight)',
                borderRadius: 'var(--radius-md)',
                boxShadow: '0 16px 40px rgba(0, 0, 0, 0.75)',
                zIndex: 100,
                padding: '6px',
                display: 'flex',
                flexDirection: 'column',
                gap: '2px',
                animation: 'fadeIn 0.15s ease',
              }}>
                <div style={{
                  padding: '6px 10px 4px',
                  fontSize: '11px',
                  fontWeight: 700,
                  color: 'var(--text-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  borderBottom: '1px solid var(--border-subtle)',
                  marginBottom: '4px',
                }}>
                  <span>{actorFilter.trim() ? 'Поиск актеров' : 'Популярные актеры'}</span>
                  {isLoadingLiveActors && <Loader2 size={12} className="spin" color="var(--accent)" />}
                </div>

                {actorOptions.length === 0 ? (
                  <div style={{ padding: '12px 10px', fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center' }}>
                    {isLoadingLiveActors ? 'Поиск...' : 'В списке нет точных совпадений.'}
                    {actorFilter.trim() && (
                      <div style={{ marginTop: '4px', color: 'var(--text-secondary)' }}>
                        Поиск в каталоге по «{actorFilter}»
                      </div>
                    )}
                  </div>
                ) : (
                  actorOptions.map((actor, idx) => {
                    const isSelected = actorFilter.trim().toLowerCase() === actor.name.toLowerCase();
                    const isHighlighted = idx === highlightedIndex;
                    return (
                      <button
                        key={`${actor.name}_${idx}`}
                        type="button"
                        onClick={() => handleSelectActor(actor.name)}
                        onMouseEnter={() => setHighlightedIndex(idx)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          padding: '6px 10px',
                          borderRadius: 'var(--radius-sm)',
                          background: isSelected
                            ? 'rgba(184, 50, 58, 0.2)'
                            : isHighlighted
                              ? 'var(--bg-card-hover)'
                              : 'transparent',
                          border: isSelected ? '1px solid rgba(184, 50, 58, 0.42)' : '1px solid transparent',
                          color: isSelected ? 'var(--accent)' : 'var(--text-primary)',
                          cursor: 'pointer',
                          textAlign: 'left',
                          width: '100%',
                          transition: 'background 0.15s ease',
                        }}
                      >
                        {actor.avatarUrl ? (
                          <img
                            src={actor.avatarUrl}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            style={{
                              width: '28px',
                              height: '28px',
                              borderRadius: '50%',
                              objectFit: 'cover',
                              flexShrink: 0,
                            }}
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                        ) : (
                          <div style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '50%',
                            background: 'rgba(255, 255, 255, 0.08)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            fontSize: '11px',
                            fontWeight: 700,
                            color: 'var(--text-secondary)',
                          }}>
                            {actor.name.charAt(0)}
                          </div>
                        )}

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{
                            fontSize: '13px',
                            fontWeight: isSelected ? 700 : 500,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}>
                            {actor.name}
                          </div>
                          {actor.knownFor && (
                            <div style={{
                              fontSize: '11px',
                              color: 'var(--text-muted)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}>
                              {actor.knownFor}
                            </div>
                          )}
                        </div>

                        {isSelected && <Check size={14} color="var(--accent)" style={{ flexShrink: 0 }} />}
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Гибкие фильтры Года, Рейтинга и Списков */}
          <div className="filters-selects" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {/* 1. Поповер Года: точное значение, промежуток или больше/меньше */}
            <div ref={yearPopoverRef} className="filter-popover-wrap" style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => {
                  setIsYearPopoverOpen((prev) => !prev);
                  setIsRatingPopoverOpen(false);
                  setIsListPopoverOpen(false);
                }}
                className="filter-select"
                style={{
                  background: 'var(--bg-input)',
                  border: `1px solid ${hasYearFilter || isYearPopoverOpen ? 'var(--accent)' : 'var(--border-subtle)'}`,
                  borderRadius: 'var(--radius-sm)',
                  color: hasYearFilter ? '#ffffff' : 'var(--text-primary)',
                  padding: '7px 11px',
                  fontSize: '13px',
                  fontWeight: hasYearFilter ? 600 : 500,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '7px',
                  cursor: 'pointer',
                  boxShadow: isYearPopoverOpen ? '0 0 10px var(--accent-glow)' : 'none',
                  whiteSpace: 'nowrap',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Calendar size={13} color={hasYearFilter ? 'var(--accent)' : 'var(--text-muted)'} />
                  <span>{yearButtonLabel}</span>
                </span>
                <ChevronDown
                  size={14}
                  style={{
                    color: hasYearFilter || isYearPopoverOpen ? 'var(--accent)' : 'var(--text-muted)',
                    transform: isYearPopoverOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.2s ease',
                  }}
                />
              </button>

              {isYearPopoverOpen && (
                <div className="filter-popover-panel" style={{
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  left: 0,
                  width: '286px',
                  maxWidth: 'calc(100vw - 28px)',
                  background: '#141419',
                  border: '1px solid var(--border-highlight)',
                  borderRadius: 'var(--radius-md)',
                  boxShadow: '0 18px 44px rgba(0, 0, 0, 0.8)',
                  zIndex: 120,
                  padding: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  animation: 'fadeIn 0.15s ease',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Фильтр по году
                    </span>
                    {hasYearFilter && (
                      <button
                        type="button"
                        onClick={() => onYearRangeChange(null, null)}
                        style={{ fontSize: '11px', fontWeight: 600, color: 'var(--accent)', cursor: 'pointer' }}
                      >
                        Сбросить
                      </button>
                    )}
                  </div>

                  {/* Точный год */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-secondary)', width: '88px', flexShrink: 0 }}>
                      Точный год:
                    </span>
                    <input
                      type="number"
                      min={1900}
                      max={2035}
                      placeholder="напр. 2024"
                      value={exactYearInput}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setExactYearInput(raw);
                        if (!raw.trim()) {
                          onYearRangeChange(null, null);
                          return;
                        }
                        const num = Number(raw);
                        if (!Number.isNaN(num) && num >= 1900 && num <= 2035) {
                          onYearRangeChange(num, num);
                        }
                      }}
                      style={{
                        flex: 1,
                        minWidth: 0,
                        background: 'var(--bg-input)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-sm)',
                        color: 'var(--text-primary)',
                        padding: '6px 9px',
                        fontSize: '13px',
                        outline: 'none',
                      }}
                    />
                  </div>

                  {/* Промежуток или больше / меньше */}
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '5px' }}>
                      Диапазон или больше / меньше:
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 600 }}>От (≥ больше)</span>
                        <input
                          type="number"
                          min={1900}
                          max={2035}
                          placeholder="1980"
                          value={yearFrom ?? ''}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (!raw.trim()) {
                              onYearRangeChange(null, yearTo);
                              return;
                            }
                            const num = Number(raw);
                            if (!Number.isNaN(num)) {
                              onYearRangeChange(num, yearTo);
                            }
                          }}
                          style={{
                            width: '100%',
                            background: 'var(--bg-input)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: 'var(--radius-sm)',
                            color: 'var(--text-primary)',
                            padding: '6px 9px',
                            fontSize: '13px',
                            outline: 'none',
                          }}
                        />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 600 }}>До (≤ меньше)</span>
                        <input
                          type="number"
                          min={1900}
                          max={2035}
                          placeholder="2026"
                          value={yearTo ?? ''}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (!raw.trim()) {
                              onYearRangeChange(yearFrom, null);
                              return;
                            }
                            const num = Number(raw);
                            if (!Number.isNaN(num)) {
                              onYearRangeChange(yearFrom, num);
                            }
                          }}
                          style={{
                            width: '100%',
                            background: 'var(--bg-input)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: 'var(--radius-sm)',
                            color: 'var(--text-primary)',
                            padding: '6px 9px',
                            fontSize: '13px',
                            outline: 'none',
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Быстрые пресеты */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', paddingTop: '4px', borderTop: '1px solid var(--border-subtle)' }}>
                    {YEAR_PRESETS.map((p) => {
                      const active = yearFrom === p.from && yearTo === p.to;
                      return (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => {
                            onYearRangeChange(p.from, p.to);
                            setIsYearPopoverOpen(false);
                          }}
                          style={{
                            padding: '4px 8px',
                            borderRadius: '6px',
                            fontSize: '11px',
                            fontWeight: 600,
                            color: active ? '#ffffff' : 'var(--text-secondary)',
                            background: active ? 'var(--accent)' : 'rgba(255, 255, 255, 0.05)',
                            border: `1px solid ${active ? 'var(--accent)' : 'var(--border-subtle)'}`,
                            cursor: 'pointer',
                          }}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* 2. Поповер Рейтинга: свое значение, промежуток или больше/меньше */}
            <div ref={ratingPopoverRef} className="filter-popover-wrap" style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => {
                  setIsRatingPopoverOpen((prev) => !prev);
                  setIsYearPopoverOpen(false);
                  setIsListPopoverOpen(false);
                }}
                className="filter-select"
                style={{
                  background: 'var(--bg-input)',
                  border: `1px solid ${hasRatingFilter || isRatingPopoverOpen ? 'var(--accent)' : 'var(--border-subtle)'}`,
                  borderRadius: 'var(--radius-sm)',
                  color: hasRatingFilter ? '#ffffff' : 'var(--text-primary)',
                  padding: '7px 11px',
                  fontSize: '13px',
                  fontWeight: hasRatingFilter ? 600 : 500,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '7px',
                  cursor: 'pointer',
                  boxShadow: isRatingPopoverOpen ? '0 0 10px var(--accent-glow)' : 'none',
                  whiteSpace: 'nowrap',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Star size={13} color={hasRatingFilter ? '#f59e0b' : 'var(--text-muted)'} />
                  <span>{ratingButtonLabel}</span>
                </span>
                <ChevronDown
                  size={14}
                  style={{
                    color: hasRatingFilter || isRatingPopoverOpen ? 'var(--accent)' : 'var(--text-muted)',
                    transform: isRatingPopoverOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.2s ease',
                  }}
                />
              </button>

              {isRatingPopoverOpen && (
                <div className="filter-popover-panel" style={{
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  left: 0,
                  width: '286px',
                  maxWidth: 'calc(100vw - 28px)',
                  background: '#141419',
                  border: '1px solid var(--border-highlight)',
                  borderRadius: 'var(--radius-md)',
                  boxShadow: '0 18px 44px rgba(0, 0, 0, 0.8)',
                  zIndex: 120,
                  padding: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  animation: 'fadeIn 0.15s ease',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Фильтр по рейтингу (0–10)
                    </span>
                    {hasRatingFilter && (
                      <button
                        type="button"
                        onClick={() => onRatingRangeChange(null, null)}
                        style={{ fontSize: '11px', fontWeight: 600, color: 'var(--accent)', cursor: 'pointer' }}
                      >
                        Сбросить
                      </button>
                    )}
                  </div>

                  {/* Точное значение рейтинга */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-secondary)', width: '88px', flexShrink: 0 }}>
                      Точный балл:
                    </span>
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      max={10}
                      placeholder="напр. 7.8"
                      value={exactRatingInput}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setExactRatingInput(raw);
                        if (!raw.trim()) {
                          onRatingRangeChange(null, null);
                          return;
                        }
                        const num = Number(raw);
                        if (!Number.isNaN(num) && num >= 0 && num <= 10) {
                          onRatingRangeChange(num, num);
                        }
                      }}
                      style={{
                        flex: 1,
                        minWidth: 0,
                        background: 'var(--bg-input)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-sm)',
                        color: 'var(--text-primary)',
                        padding: '6px 9px',
                        fontSize: '13px',
                        outline: 'none',
                      }}
                    />
                  </div>

                  {/* Диапазон или больше / меньше */}
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '5px' }}>
                      Диапазон или больше / меньше:
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 600 }}>От (≥ больше)</span>
                        <input
                          type="number"
                          step="0.1"
                          min={0}
                          max={10}
                          placeholder="6.5"
                          value={minRating ?? ''}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (!raw.trim()) {
                              onRatingRangeChange(null, maxRating);
                              return;
                            }
                            const num = Number(raw);
                            if (!Number.isNaN(num) && num >= 0 && num <= 10) {
                              onRatingRangeChange(num, maxRating);
                            }
                          }}
                          style={{
                            width: '100%',
                            background: 'var(--bg-input)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: 'var(--radius-sm)',
                            color: 'var(--text-primary)',
                            padding: '6px 9px',
                            fontSize: '13px',
                            outline: 'none',
                          }}
                        />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 600 }}>До (≤ меньше)</span>
                        <input
                          type="number"
                          step="0.1"
                          min={0}
                          max={10}
                          placeholder="9.5"
                          value={maxRating ?? ''}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (!raw.trim()) {
                              onRatingRangeChange(minRating, null);
                              return;
                            }
                            const num = Number(raw);
                            if (!Number.isNaN(num) && num >= 0 && num <= 10) {
                              onRatingRangeChange(minRating, num);
                            }
                          }}
                          style={{
                            width: '100%',
                            background: 'var(--bg-input)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: 'var(--radius-sm)',
                            color: 'var(--text-primary)',
                            padding: '6px 9px',
                            fontSize: '13px',
                            outline: 'none',
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Быстрые пресеты рейтинга */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', paddingTop: '4px', borderTop: '1px solid var(--border-subtle)' }}>
                    {RATING_PRESETS.map((p) => {
                      const active = minRating === p.min && maxRating === p.max;
                      return (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => {
                            onRatingRangeChange(p.min, p.max);
                            setIsRatingPopoverOpen(false);
                          }}
                          style={{
                            padding: '4px 8px',
                            borderRadius: '6px',
                            fontSize: '11px',
                            fontWeight: 600,
                            color: active ? '#ffffff' : 'var(--text-secondary)',
                            background: active ? 'var(--accent)' : 'rgba(255, 255, 255, 0.05)',
                            border: `1px solid ${active ? 'var(--accent)' : 'var(--border-subtle)'}`,
                            cursor: 'pointer',
                          }}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* 3. Фильтр по спискам «Буду смотреть» и «Просмотрено» */}
            <div ref={listPopoverRef} className="filter-popover-wrap" style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => {
                  setIsListPopoverOpen((prev) => !prev);
                  setIsYearPopoverOpen(false);
                  setIsRatingPopoverOpen(false);
                }}
                className="filter-select"
                style={{
                  background: 'var(--bg-input)',
                  border: `1px solid ${hasListFilter || isListPopoverOpen ? 'var(--accent)' : 'var(--border-subtle)'}`,
                  borderRadius: 'var(--radius-sm)',
                  color: hasListFilter ? '#ffffff' : 'var(--text-primary)',
                  padding: '7px 11px',
                  fontSize: '13px',
                  fontWeight: hasListFilter ? 600 : 500,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '7px',
                  cursor: 'pointer',
                  boxShadow: isListPopoverOpen ? '0 0 10px var(--accent-glow)' : 'none',
                  whiteSpace: 'nowrap',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  {listStatusFilter.startsWith('hide_') ? (
                    <EyeOff size={13} color="var(--accent)" />
                  ) : (
                    <BookmarkCheck size={13} color={hasListFilter ? 'var(--accent)' : 'var(--text-muted)'} />
                  )}
                  <span>{listButtonLabel}</span>
                </span>
                <ChevronDown
                  size={14}
                  style={{
                    color: hasListFilter || isListPopoverOpen ? 'var(--accent)' : 'var(--text-muted)',
                    transform: isListPopoverOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.2s ease',
                  }}
                />
              </button>

              {isListPopoverOpen && (
                <div className="filter-popover-panel" style={{
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  right: 0,
                  width: '265px',
                  maxWidth: 'calc(100vw - 28px)',
                  background: '#141419',
                  border: '1px solid var(--border-highlight)',
                  borderRadius: 'var(--radius-md)',
                  boxShadow: '0 18px 44px rgba(0, 0, 0, 0.8)',
                  zIndex: 120,
                  padding: '8px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '3px',
                  animation: 'fadeIn 0.15s ease',
                }}>
                  <div style={{
                    padding: '4px 8px 6px',
                    fontSize: '11px',
                    fontWeight: 700,
                    color: 'var(--text-muted)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                    borderBottom: '1px solid var(--border-subtle)',
                    marginBottom: '3px',
                  }}>
                    Буду смотреть и Просмотрено
                  </div>
                  {LIST_STATUS_OPTIONS.map((opt) => {
                    const active = listStatusFilter === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          onListStatusFilterChange(opt.value);
                          setIsListPopoverOpen(false);
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          padding: '7px 10px',
                          borderRadius: 'var(--radius-sm)',
                          fontSize: '12px',
                          fontWeight: active ? 700 : 500,
                          color: active ? '#ffffff' : 'var(--text-primary)',
                          background: active ? 'rgba(184, 50, 58, 0.22)' : 'transparent',
                          border: active ? '1px solid rgba(184, 50, 58, 0.45)' : '1px solid transparent',
                          cursor: 'pointer',
                          textAlign: 'left',
                          width: '100%',
                        }}
                      >
                        <span>{opt.value === 'all' ? t('filters.listNone') : opt.value === 'hide_watched' ? t('filters.listHideWatched') : opt.value === 'hide_planned' ? t('filters.listHidePlanned') : t('filters.listHideBoth')}</span>
                        {active && <Check size={14} color="var(--accent)" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Переключатель: Все / Фильмы / Сериалы */}
          <div className="filters-type-switch" style={{
            display: 'flex',
            background: 'var(--bg-input)',
            padding: '3px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-subtle)',
          }}>
            {(['all', 'movie', 'tv'] as const).map((mediaType) => (
              <button
                key={mediaType}
                onClick={() => onTypeChange(mediaType)}
                className="filter-type-btn"
                style={{
                  padding: '5px 12px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: 'none',
                  color: typeFilter === mediaType ? '#ffffff' : 'var(--text-secondary)',
                  background: typeFilter === mediaType ? 'rgba(255, 255, 255, 0.12)' : 'transparent',
                  transition: 'var(--transition)',
                }}
              >
                {mediaType === 'all' ? t('common.all') : mediaType === 'movie' ? t('common.movies') : t('common.tvShows')}
              </button>
            ))}
          </div>

          {/* Кнопка сброса всех фильтров */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              title={t('common.reset')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 10px',
                borderRadius: 'var(--radius-sm)',
                fontSize: '12px',
                fontWeight: 600,
                color: '#ef4444',
                background: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.28)',
                cursor: 'pointer',
                transition: 'var(--transition)',
              }}
            >
              <RotateCcw size={12} />
              <span>{t('common.reset')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Жанровые пилюли */}
      <div className="filters-genres" style={{
        display: 'flex',
        gap: '8px',
        overflowX: 'auto',
        paddingBottom: '4px',
        width: '100%',
        maxWidth: '100%',
        minWidth: 0,
        boxSizing: 'border-box',
      }}>
        {GENRES.map((g) => {
          const isSelected = selectedGenre === g;
          return (
            <button
              key={g}
              onClick={() => onGenreChange(g)}
              style={{
                padding: '5px 14px',
                borderRadius: 'var(--radius-full)',
                fontSize: '12px',
                fontWeight: 500,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
                color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                background: isSelected ? 'var(--bg-card-hover)' : 'var(--bg-card)',
                border: `1px solid ${isSelected ? 'var(--accent)' : 'var(--border-subtle)'}`,
                boxShadow: isSelected ? '0 0 10px var(--accent-glow)' : 'none',
                transition: 'var(--transition)',
              }}
            >
              {translateGenre(g)}
            </button>
          );
        })}
      </div>
    </div>
  );
};


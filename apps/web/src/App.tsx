import React, { useState, useEffect } from 'react';
import { Header } from './components/Header.js';
import { HeroBanner } from './components/HeroBanner.js';
import { Filters, CatalogSort, ListStatusFilter } from './components/Filters.js';
import { MediaCard } from './components/MediaCard.js';
import { MovieDetailsView } from './components/MovieDetailsView.js';
import { UserCabinetView } from './components/UserCabinetView.js';
import { ReleasesView } from './components/ReleasesView.js';
import { StatsView } from './components/StatsView.js';
import { CinemaSideRails } from './components/CinemaSideRails.js';
import { AuthModal } from './components/AuthModal.js';
import { AuthScreen } from './components/AuthScreen.js';
import { TrailerModal } from './components/TrailerModal.js';
import { MediaItem, MediaListStatus, User, UserLists } from './types.js';
import { Home, Clock as ClockIcon, Bookmark as BookmarkIcon, Sparkles, BarChart3 } from 'lucide-react';
import { api } from './services/api.js';
import { useI18n } from './i18n.js';
import { RandomPickerModal } from './components/RandomPickerModal.js';

// ===== Hash-роутинг: у каждой страницы свой URL, F5 не сбрасывает на главную =====
// #/ — каталог, #/m/<mediaId> — страница фильма, #/cabinet/<tab> — личный кабинет, #/releases — продолжения и премьеры, #/stats — статистика
type Route =
  | { view: 'catalog' }
  | { view: 'media'; mediaId: string }
  | { view: 'cabinet'; tab: string }
  | { view: 'releases' }
  | { view: 'stats' };

function parseHash(): Route {
  const h = window.location.hash;
  const mediaMatch = h.match(/^#\/m\/(.+)$/);
  const cabinetMatch = h.match(/^#\/cabinet\/(watching|planned|completed|dropped)$/);
  if (mediaMatch) return { view: 'media', mediaId: decodeURIComponent(mediaMatch[1]) };
  if (cabinetMatch) return { view: 'cabinet', tab: cabinetMatch[1] };
  if (h === '#/releases') return { view: 'releases' };
  if (h === '#/stats') return { view: 'stats' };
  return { view: 'catalog' };
}

function navigateTo(route: Route) {
  const hash = route.view === 'media'
    ? `#/m/${encodeURIComponent(route.mediaId)}`
    : route.view === 'cabinet'
      ? `#/cabinet/${route.tab}`
      : route.view === 'releases'
        ? '#/releases'
        : route.view === 'stats'
          ? '#/stats'
          : '#/';
  if (window.location.hash !== hash) {
    window.location.hash = hash;
  } else {
    // Если hash не изменился, hashchange не сработает — применяем вручную
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }
}

const LOGOUT_PENDING = 'watchdemo_logout_pending';

export const App: React.FC = () => {
  const { t } = useI18n();
  const [logout, setLogout] = useState<'idle' | 'pending' | 'failed'>(() => {
    try { return localStorage.getItem(LOGOUT_PENDING) ? 'failed' : 'idle'; }
    catch { return 'idle'; }
  });

  useEffect(() => {
    // Во всех вкладках браузера одна cookie. Скрываем данные и в соседних вкладках.
    const onStorage = (event: StorageEvent) => {
      if (event.key !== LOGOUT_PENDING) return;
      if (event.newValue) document.title = 'Watch Demo';
      setLogout(event.newValue ? 'failed' : 'idle');
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const handleLogout = async () => {
    setLogout('pending');
    try { localStorage.setItem(LOGOUT_PENDING, '1'); } catch {}
    document.title = 'Watch Demo';
    window.history.replaceState(null, '', '#/');
    try {
      await api.auth.logout();
      try { localStorage.removeItem(LOGOUT_PENDING); } catch {}
      setLogout('idle');
    } catch {
      setLogout('failed');
    }
  };

  if (logout === 'idle') return <Cinema onLogout={handleLogout} />;
  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeContent: 'center', textAlign: 'center', padding: 24 }}>
      {logout === 'pending' ? <p role="status">{t('logout.pending')}</p> : (
        <>
          <p role="alert">{t('logout.failed')}</p>
          <button className="btn-primary" style={{ margin: '16px auto' }} onClick={handleLogout}>{t('logout.retry')}</button>
        </>
      )}
    </main>
  );
};

const Cinema: React.FC<{ onLogout: () => void }> = ({ onLogout }) => {
  const { lang, t } = useI18n();
  const [user, setUser] = useState<User | null>(null);
  const [activeNavTab, setActiveNavTab] = useState<string>('catalog');
  const [catalogSort, setCatalogSort] = useState<CatalogSort>('trending');
  const [typeFilter, setTypeFilter] = useState<'all' | 'movie' | 'tv'>('all');
  const [selectedGenre, setSelectedGenre] = useState<string>('Все');
  const [yearFrom, setYearFrom] = useState<number | null>(null);
  const [yearTo, setYearTo] = useState<number | null>(null);
  const [minRating, setMinRating] = useState<number | null>(null);
  const [maxRating, setMaxRating] = useState<number | null>(null);
  const [listStatusFilter, setListStatusFilter] = useState<ListStatusFilter>('all');
  const [actorFilter, setActorFilter] = useState<string>('');
  const [debouncedActor, setDebouncedActor] = useState<string>('');
  const [debouncedYearRating, setDebouncedYearRating] = useState<{
    yearFrom: number | null;
    yearTo: number | null;
    minRating: number | null;
    maxRating: number | null;
  }>({ yearFrom: null, yearTo: null, minRating: null, maxRating: null });

  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [isLoadingMedia, setIsLoadingMedia] = useState(true);
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [releaseTarget, setReleaseTarget] = useState<{ mediaId: string; season: number; episode: number }>();
  const [page, setPage] = useState<number>(1);
  const [hasMore, setHasMore] = useState<boolean>(true);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);

  const [userLists, setUserLists] = useState<UserLists>({ watching: [], planned: [], completed: [], dropped: [] });

  // Модальные окна
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isRandomPickerOpen, setIsRandomPickerOpen] = useState(false);
  const [trailerKey, setTrailerKey] = useState<string | null>(null);
  // Сайт закрытый: пока сессия не проверена — показываем загрузку
  const [isAuthChecking, setIsAuthChecking] = useState(true);

  // Синхронизация состояния с URL (hashchange: навигация, Back/Forward, F5)
  const selectedMediaRef = React.useRef<MediaItem | null>(null);
  selectedMediaRef.current = selectedMedia;
  const mediaItemsRef = React.useRef<MediaItem[]>([]);
  mediaItemsRef.current = mediaItems;

  useEffect(() => {
    let navigation = 0;
    const applyRoute = async () => {
      const current = ++navigation;
      const route = parseHash();
      if (route.view !== 'media') setReleaseTarget(undefined);
      if (route.view === 'media') {
        if (selectedMediaRef.current?.id === route.mediaId) return;
        const known = mediaItemsRef.current.find((m) => m.id === route.mediaId);
        if (known) {
          setSelectedMedia(known);
        } else {
          try {
            const detailed = await api.media.getDetails(route.mediaId);
            if (current !== navigation) return;
            setSelectedMedia(detailed);
          } catch {
            if (current !== navigation) return;
            setSelectedMedia(null);
            navigateTo({ view: 'catalog' });
            return;
          }
        }
        setActiveNavTab('catalog');
      } else if (route.view === 'cabinet') {
        setSelectedMedia(null);
        setActiveNavTab(route.tab);
      } else if (route.view === 'releases') {
        setSelectedMedia(null);
        setActiveNavTab('releases');
      } else if (route.view === 'stats') {
        setSelectedMedia(null);
        setActiveNavTab('stats');
      } else {
        setSelectedMedia(null);
        setActiveNavTab('catalog');
      }
    };

    window.addEventListener('hashchange', applyRoute);
    applyRoute();
    return () => {
      navigation++;
      window.removeEventListener('hashchange', applyRoute);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // У каждой страницы — свой заголовок вкладки браузера
  useEffect(() => {
    if (selectedMedia) {
      document.title = t('title.media', { title: selectedMedia.titleRu, year: selectedMedia.releaseYear });
    } else if (activeNavTab === 'stats') {
      document.title = t('title.stats');
    } else if (activeNavTab === 'releases') {
      document.title = t('title.releases');
    } else if (activeNavTab === 'watching' || activeNavTab === 'planned') {
      document.title = t('title.lists');
    } else {
      document.title = t('title.home');
    }
  }, [selectedMedia, activeNavTab, t]);

  // Разовая чистка: прежний переключатель акцентной темы убран, остается фиолетовый
  useEffect(() => {
    document.documentElement.removeAttribute('data-accent');
    try { localStorage.removeItem('kinofil_accent'); } catch {}
  }, []);

  // Debounce поиска по актеру (380 мс)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedActor(actorFilter);
    }, 380);
    return () => clearTimeout(timer);
  }, [actorFilter]);

  // Debounce ввода года и рейтинга (240 мс)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedYearRating({ yearFrom, yearTo, minRating, maxRating });
    }, 240);
    return () => clearTimeout(timer);
  }, [yearFrom, yearTo, minRating, maxRating]);

  // 1. Проверка сессии при старте (сайт закрытый: без логина контент недоступен)
  useEffect(() => {
    api.auth.me()
      .then((res) => {
        setUser(res.user);
        loadUserLists();
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => {
        setIsAuthChecking(false);
      });
  }, []);

  // 2. Загрузка каталога и рекомендаций через Discover API (с отменой устаревших запросов при смене фильтров)
  useEffect(() => {
    if (!user) {
      setMediaItems([]);
      return;
    }
    const controller = new AbortController();
    setIsLoadingMedia(true);
    setPage(1);

    if (catalogSort === 'recommendations') {
      api.media.getRecommendations(controller.signal)
        .then((items) => {
          setMediaItems(items);
          setHasMore(false);
        })
        .catch((err) => {
          if (err?.name !== 'AbortError') {
            console.error('Ошибка загрузки рекомендаций:', err);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsLoadingMedia(false);
          }
        });
    } else {
      api.media.discover({
        type: typeFilter,
        filter: catalogSort,
        genre: selectedGenre,
        yearFrom: debouncedYearRating.yearFrom,
        yearTo: debouncedYearRating.yearTo,
        actor: debouncedActor,
        minRating: debouncedYearRating.minRating,
        maxRating: debouncedYearRating.maxRating,
        page: 1,
      }, controller.signal)
        .then((items) => {
          setMediaItems(items);
          setHasMore(items.length >= 16);
        })
        .catch((err) => {
          if (err?.name !== 'AbortError') {
            console.error('Ошибка загрузки каталога:', err);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsLoadingMedia(false);
          }
        });
    }

    return () => {
      controller.abort();
    };
  }, [user, lang, typeFilter, catalogSort, selectedGenre, debouncedYearRating, debouncedActor]);

  // Подгрузка следующей страницы ("Загрузить ещё")
  const handleLoadMore = async () => {
    if (isLoadingMore || !hasMore || catalogSort === 'recommendations') return;
    setIsLoadingMore(true);
    const nextPage = page + 1;
    try {
      const newItems = await api.media.discover({
        type: typeFilter,
        filter: catalogSort,
        genre: selectedGenre,
        yearFrom: debouncedYearRating.yearFrom,
        yearTo: debouncedYearRating.yearTo,
        actor: debouncedActor,
        minRating: debouncedYearRating.minRating,
        maxRating: debouncedYearRating.maxRating,
        page: nextPage,
      });

      if (newItems.length === 0) {
        setHasMore(false);
      } else {
        // Дедупликация по текущему каталогу: если страница состоит целиком из дублей,
        // останавливаем подгрузку и не сдвигаем страницу, иначе каждая следующая
        // попытка будет перепрыгивать через страницу и терять контент
        const existingIds = new Set(mediaItemsRef.current.map((i) => i.id));
        const unique = newItems.filter((i) => !existingIds.has(i.id));
        if (unique.length === 0) {
          setHasMore(false);
        } else {
          setMediaItems((prev) => [...prev, ...unique]);
          setPage(nextPage);
          if (newItems.length < 12) setHasMore(false);
        }
      }
    } catch (err) {
      console.error('Ошибка подгрузки следующей страницы:', err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  // Загрузка списков пользователя
  const listRequest = React.useRef(0);
  const loadUserLists = async () => {
    const request = ++listRequest.current;
    try {
      const lists = await api.tracking.getUserLists();
      if (request === listRequest.current) setUserLists(lists);
    } catch {
      // Игнорируем если не авторизован
    }
  };

  // Обновляем списки при входе в личный кабинет и при выходе со страницы просмотра в каталог
  useEffect(() => {
    if (user && !selectedMedia) {
      loadUserLists();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeNavTab, selectedMedia, user]);

  const handleBookmarkToggle = async (item: MediaItem) => {
    if (!user) {
      setIsAuthOpen(true);
      return;
    }
    try {
      await api.tracking.toggleBookmark(item.id, !plannedIdSet.has(item.id));
      await loadUserLists();
    } catch (err) {
      console.error('Ошибка переключения закладки:', err);
    }
  };

  // Сброс фильтров
  const hasActiveFilters =
    selectedGenre !== 'Все' ||
    yearFrom !== null ||
    yearTo !== null ||
    minRating !== null ||
    maxRating !== null ||
    listStatusFilter !== 'all' ||
    actorFilter.trim() !== '';

  const handleResetFilters = () => {
    setSelectedGenre('Все');
    setYearFrom(null);
    setYearTo(null);
    setMinRating(null);
    setMaxRating(null);
    setListStatusFilter('all');
    setActorFilter('');
  };

  // Статусы из личных списков — для плашек на карточках каталога
  const statusByMediaId = new Map<string, MediaListStatus>();
  (['watching', 'planned', 'completed', 'dropped'] as const).forEach((st) => {
    (userLists[st] || []).forEach((r) => statusByMediaId.set(r.mediaId, r.status));
  });

  const plannedIdSet = new Set((userLists.planned || []).map((r) => r.mediaId));
  const watchedIdSet = new Set((userLists.completed || []).map((r) => r.mediaId));

  // Применяем клиентскую фильтрацию (по спискам Буду смотреть / Просмотрено, а также фильтры для "Для вас" и режимов "Только в списке")
  const matchesLocalFilters = (item: MediaItem): boolean => {
    if (typeFilter !== 'all' && item.type !== typeFilter) return false;
    if (selectedGenre !== 'Все' && !(item.genres || []).some((g) => g.toLowerCase() === selectedGenre.toLowerCase())) {
      return false;
    }
    if (yearFrom !== null && item.releaseYear < yearFrom) return false;
    if (yearTo !== null && item.releaseYear > yearTo) return false;
    const ratingVal = Math.max(item.ratingKp || 0, item.ratingImdb || 0);
    if (minRating !== null && ratingVal < minRating) return false;
    if (maxRating !== null && ratingVal > maxRating) return false;
    if (actorFilter.trim()) {
      const q = actorFilter.trim().toLowerCase();
      const hasActor = (item.cast || []).some((c) => c.name.toLowerCase().includes(q));
      if (!hasActor && !item.titleRu.toLowerCase().includes(q)) return false;
    }
    return true;
  };

  const displayedItems: MediaItem[] = (() => {
    let list = catalogSort === 'recommendations'
      ? mediaItems.filter(matchesLocalFilters)
      : mediaItems;

    if (listStatusFilter === 'hide_watched') {
      list = list.filter((item) => !watchedIdSet.has(item.id));
    } else if (listStatusFilter === 'hide_planned') {
      list = list.filter((item) => !plannedIdSet.has(item.id));
    } else if (listStatusFilter === 'hide_both') {
      list = list.filter((item) => !watchedIdSet.has(item.id) && !plannedIdSet.has(item.id));
    }

    return list;
  })();

  // Главный баннер: топовый фильм из текущей подборки
  const featuredItem = displayedItems.length > 0 && !hasActiveFilters && catalogSort !== 'recommendations'
    ? displayedItems[0]
    : null;

  // «Просмотрено» на странице тайтла: сразу ставит completed (создав запись,
  // если ее нет), повторный клик снимает отметку
  const handleSetWatched = async (item: MediaItem) => {
    if (!user) {
      setIsAuthOpen(true);
      return;
    }
    try {
      if (statusByMediaId.get(item.id) === 'completed') {
        await api.tracking.removeRecord(item.id);
      } else {
        await api.tracking.setStatus(item.id, 'completed');
      }
      loadUserLists();
    } catch (err) {
      console.error('Ошибка отметки «Просмотрено»:', err);
    }
  };

  // Сайт закрытый: без авторизации показываем только экран входа
  if (isAuthChecking) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--text-muted)',
        fontSize: '14px',
      }}>
        {t('common.loading')}
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        onSuccess={(newUser) => {
          setUser(newUser);
          loadUserLists();
        }}
      />
    );
  }

  return (
    <div className="app-shell" style={{ minHeight: '100vh', paddingTop: '68px', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '100%', overflowX: 'hidden', position: 'relative' }}>
      {/* Декоративные 3D-кинопленки в боковых полях широких экранов */}
      <CinemaSideRails />

      {/* Хедер */}
      <Header
        user={user}
        activeTab={activeNavTab}
        setActiveTab={(tab) => {
          if (tab === 'watching' || tab === 'planned') {
            navigateTo({ view: 'cabinet', tab });
          } else if (tab === 'releases') {
            navigateTo({ view: 'releases' });
          } else if (tab === 'stats') {
            navigateTo({ view: 'stats' });
          } else {
            navigateTo({ view: 'catalog' });
          }
        }}
        onOpenAuth={() => setIsAuthOpen(true)}
        onSelectMedia={(item) => navigateTo({ view: 'media', mediaId: item.id })}
        onLogout={onLogout}
        watchingCount={userLists.watching?.length || 0}
      />

      {/* Основной контент */}
      <main className="page-main" style={{ flex: 1, maxWidth: '1440px', width: '100%', margin: '0 auto', padding: '24px', minWidth: 0, boxSizing: 'border-box', position: 'relative', zIndex: 2 }}>
        {/* 1. Если открыта детальная страница фильма */}
        {selectedMedia ? (
          <MovieDetailsView
            key={selectedMedia.id}
            media={selectedMedia}
            releaseTarget={releaseTarget?.mediaId === selectedMedia.id ? releaseTarget : undefined}
            onBack={() => navigateTo({ view: 'catalog' })}
            onOpenTrailer={(key) => setTrailerKey(key)}
            onOpenMedia={(mediaId) => navigateTo({ view: 'media', mediaId })}
            status={statusByMediaId.get(selectedMedia.id)}
            onSetWatched={() => handleSetWatched(selectedMedia)}
            onProgressUpdate={loadUserLists}
            isBookmarked={userLists.planned?.some((r) => r.mediaId === selectedMedia.id)}
            onToggleBookmark={() => handleBookmarkToggle(selectedMedia)}
          />
        ) : activeNavTab === 'stats' ? (
          /* 2. Личная статистика просмотров */
          <StatsView
            onSelectMedia={(mediaId) => navigateTo({ view: 'media', mediaId })}
          />
        ) : activeNavTab === 'releases' ? (
          /* 2. Продолжения из просмотренного и предстоящие новинки */
          <ReleasesView
            onSelectMedia={(item, target) => {
              setReleaseTarget(target && { mediaId: item.id, ...target });
              navigateTo({ view: 'media', mediaId: item.id });
            }}
            onBookmarkToggle={handleBookmarkToggle}
            plannedIds={plannedIdSet}
          />
        ) : ['watching', 'planned', 'completed', 'dropped'].includes(activeNavTab) ? (
          /* 2. Личный кабинет (все 4 списка) */
          <UserCabinetView
            activeTab={activeNavTab as any}
            onTabChange={(tab) => navigateTo({ view: 'cabinet', tab })}
            lists={userLists}
            onSelectMedia={(item) => navigateTo({ view: 'media', mediaId: item.id })}
            onRefreshLists={loadUserLists}
          />
        ) : (
          /* 3. Каталог в стиле Kinojump */
          <div>
            {/* Hero баннер для топового фильма */}
            {featuredItem && (
              <HeroBanner
                item={featuredItem}
                onWatch={() => navigateTo({ view: 'media', mediaId: featuredItem.id })}
                onTrailer={() => featuredItem.trailerYoutubeKey && setTrailerKey(featuredItem.trailerYoutubeKey)}
              />
            )}

            {/* Полка «Продолжить просмотр» */}
            {userLists.watching && userLists.watching.length > 0 && !hasActiveFilters && catalogSort !== 'recommendations' && (
              <div className="continue-watching-shelf" style={{
                marginBottom: '28px',
                padding: '18px 20px',
                background: 'linear-gradient(135deg, rgba(23, 23, 26, 0.96) 0%, rgba(17, 17, 19, 0.96) 100%)',
                borderRadius: 'var(--radius-lg)',
                border: '1px solid var(--border-subtle)',
                boxShadow: 'var(--shadow-card)',
              }}>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '14px',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ClockIcon size={18} color="var(--accent)" />
                    <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {t('home.continueWatching')}
                    </span>
                    <span style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      background: 'var(--accent)',
                      color: '#fff',
                      padding: '2px 7px',
                      borderRadius: 'var(--radius-full)',
                    }}>
                      {userLists.watching.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTo({ view: 'cabinet', tab: 'watching' })}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-secondary)',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'var(--transition)',
                    }}
                  >
                    {t('home.allInCabinet')}
                  </button>
                </div>

                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
                  gap: '12px',
                }}>
                  {userLists.watching.slice(0, 4).map((rec) => (
                    <div
                      key={rec.id}
                      onClick={() => navigateTo({ view: 'media', mediaId: rec.mediaId })}
                      style={{
                        display: 'flex',
                        gap: '12px',
                        alignItems: 'center',
                        background: 'var(--bg-input)',
                        borderRadius: 'var(--radius-md)',
                        padding: '10px',
                        border: '1px solid var(--border-subtle)',
                        cursor: 'pointer',
                        transition: 'var(--transition)',
                      }}
                    >
                      <div style={{
                        width: '46px',
                        height: '66px',
                        borderRadius: 'var(--radius-sm)',
                        overflow: 'hidden',
                        flexShrink: 0,
                        background: '#222',
                        position: 'relative',
                      }}>
                        {rec.media.posterUrl && (
                          <img
                            src={rec.media.posterUrl}
                            alt={rec.media.titleRu}
                            loading="lazy"
                            decoding="async"
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        )}
                      </div>
                      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <span style={{
                          fontSize: '13px',
                          fontWeight: 700,
                          color: 'var(--text-primary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}>
                          {rec.media.titleRu}
                        </span>
                        <span style={{
                          fontSize: '11px',
                          color: 'var(--text-muted)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}>
                          {rec.media.type === 'tv'
                            ? `${t('home.seasonEpisode', { s: rec.currentSeason, e: rec.currentEpisode })}${rec.translationName ? ` · ${rec.translationName}` : ''}`
                            : rec.remainingMinutes > 0
                              ? t('home.remainingMin', { m: rec.remainingMinutes })
                              : t('home.percentWatched', { p: rec.percent })}
                        </span>
                        <div style={{
                          height: '4px',
                          background: 'rgba(255, 255, 255, 0.1)',
                          borderRadius: '2px',
                          overflow: 'hidden',
                          marginTop: '2px',
                        }}>
                          <div style={{
                            height: '100%',
                            width: `${Math.max(5, rec.percent)}%`,
                            background: 'linear-gradient(90deg, var(--accent-dark) 0%, var(--accent-soft) 100%)',
                          }} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Фильтры и категории */}
            <Filters
              currentTab={catalogSort}
              onTabChange={(tab) => setCatalogSort(tab)}
              typeFilter={typeFilter}
              onTypeChange={(type) => setTypeFilter(type)}
              selectedGenre={selectedGenre}
              onGenreChange={(genre) => setSelectedGenre(genre)}
              yearFrom={yearFrom}
              yearTo={yearTo}
              onYearRangeChange={(from, to) => {
                setYearFrom(from);
                setYearTo(to);
              }}
              minRating={minRating}
              maxRating={maxRating}
              onRatingRangeChange={(min, max) => {
                setMinRating(min);
                setMaxRating(max);
              }}
              listStatusFilter={listStatusFilter}
              onListStatusFilterChange={(val) => setListStatusFilter(val)}
              actorFilter={actorFilter}
              onActorChange={(actor) => setActorFilter(actor)}
              onResetFilters={handleResetFilters}
              hasActiveFilters={hasActiveFilters}
              onOpenRandomPicker={() => setIsRandomPickerOpen(true)}
            />

            {/* Заголовок для вкладки рекомендаций */}
            {catalogSort === 'recommendations' && !isLoadingMedia && (
              <div style={{
                marginBottom: '18px',
                padding: '12px 16px',
                background: 'rgba(184, 50, 58, 0.10)',
                border: '1px solid rgba(184, 50, 58, 0.28)',
                borderRadius: 'var(--radius-md)',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                color: 'var(--text-primary)',
                fontSize: '13px',
                fontWeight: 600,
              }}>
                <span style={{ fontSize: '16px' }}>✨</span>
                <span>{t('home.recommendationsBanner', { count: displayedItems.length })}</span>
              </div>
            )}

            {/* Сетка постеров высокой плотности */}
            {isLoadingMedia ? (
              <div style={{ textAlign: 'center', padding: '80px', color: 'var(--text-muted)' }}>
                {t('home.loadingCatalog')}
              </div>
            ) : displayedItems.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '80px', color: 'var(--text-muted)' }}>
                {t('home.emptyCatalog')}
              </div>
            ) : (
              <>
                <div className="cards-grid">
                  {displayedItems.map((item) => {
                    const isBookmarked = userLists.planned?.some((r) => r.mediaId === item.id);
                    return (
                      <MediaCard
                        key={item.id}
                        item={item}
                        onClick={() => navigateTo({ view: 'media', mediaId: item.id })}
                        onBookmarkToggle={handleBookmarkToggle}
                        isBookmarked={isBookmarked}
                        status={statusByMediaId.get(item.id)}
                      />
                    );
                  })}
                </div>

                {/* Кнопка подгрузки следующей страницы */}
                {hasMore && catalogSort !== 'recommendations' && (
                  <div style={{ textAlign: 'center', marginTop: '36px', marginBottom: '24px' }}>
                    <button
                      type="button"
                      onClick={handleLoadMore}
                      disabled={isLoadingMore}
                      style={{
                        padding: '12px 32px',
                        borderRadius: 'var(--radius-full)',
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-highlight)',
                        color: 'var(--text-primary)',
                        fontSize: '14px',
                        fontWeight: 600,
                        cursor: isLoadingMore ? 'wait' : 'pointer',
                        boxShadow: 'var(--shadow-card)',
                        transition: 'var(--transition)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      {isLoadingMore ? (
                        <span>{t('home.loadingMore')}</span>
                      ) : (
                        <span>{t('home.loadMore')}</span>
                      )}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>

      {/* Мобильная нижняя навигация (на десктопе скрыта через CSS) */}
      {user && (
        <nav className="bottom-nav">
          <button
            type="button"
            className={`bnv-item ${activeNavTab === 'catalog' && !selectedMedia ? 'active' : ''}`}
            onClick={() => navigateTo({ view: 'catalog' })}
          >
            <div className="bnv-icon-wrap">
              <Home size={20} />
            </div>
            <span>{t('nav.catalog')}</span>
          </button>
          <button
            type="button"
            className={`bnv-item ${activeNavTab === 'watching' ? 'active' : ''}`}
            onClick={() => navigateTo({ view: 'cabinet', tab: 'watching' })}
          >
            <div className="bnv-icon-wrap">
              <ClockIcon size={20} />
              {(userLists.watching?.length || 0) > 0 && (
                <i className="bnv-badge">{userLists.watching!.length}</i>
              )}
            </div>
            <span>{t('nav.watchingShort')}</span>
          </button>
          <button
            type="button"
            className={`bnv-item ${['planned', 'completed', 'dropped'].includes(activeNavTab) ? 'active' : ''}`}
            onClick={() => navigateTo({ view: 'cabinet', tab: 'planned' })}
          >
            <div className="bnv-icon-wrap">
              <BookmarkIcon size={20} />
              {(userLists.planned?.length || 0) > 0 && (
                <i className="bnv-badge">{userLists.planned!.length}</i>
              )}
            </div>
            <span>{t('nav.planned')}</span>
          </button>
          <button
            type="button"
            className={`bnv-item ${activeNavTab === 'releases' ? 'active' : ''}`}
            onClick={() => navigateTo({ view: 'releases' })}
          >
            <div className="bnv-icon-wrap">
              <Sparkles size={20} />
            </div>
            <span>{t('nav.releases')}</span>
          </button>
          <button
            type="button"
            className={`bnv-item ${activeNavTab === 'stats' ? 'active' : ''}`}
            onClick={() => navigateTo({ view: 'stats' })}
          >
            <div className="bnv-icon-wrap">
              <BarChart3 size={20} />
            </div>
            <span>{t('nav.stats')}</span>
          </button>
        </nav>
      )}

      {/* Модалки */}
      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onSuccess={(newUser) => {
          setUser(newUser);
          loadUserLists();
        }}
      />

      <TrailerModal
        youtubeKey={trailerKey}
        onClose={() => setTrailerKey(null)}
      />

      <RandomPickerModal
        isOpen={isRandomPickerOpen}
        onClose={() => setIsRandomPickerOpen(false)}
        onSelectMedia={(item) => navigateTo({ view: 'media', mediaId: item.id })}
        plannedItems={userLists.planned || []}
        watchedIds={watchedIdSet}
      />
    </div>
  );
};

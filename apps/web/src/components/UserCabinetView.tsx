import React, { useState } from 'react';
import { Clock, Bookmark, CheckCircle, XCircle, Trash2, Pencil, Plus, X, Search, Star, RotateCcw, Film, Dices } from 'lucide-react';
import { UserLists, UserMediaRecord, MediaItem } from '../types.js';
import { api } from '../services/api.js';
import { useI18n } from '../i18n.js';

const CabinetPosterImg: React.FC<{ posterUrl?: string; title: string }> = ({ posterUrl, title }) => {
  const [failed, setFailed] = useState(false);

  if (!posterUrl || failed) {
    return (
      <div style={{
        width: '100%',
        height: '100%',
        background: 'linear-gradient(145deg, #1d1d22 0%, #111114 100%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '14px',
        textAlign: 'center',
        gap: '8px',
      }}>
        <div style={{
          width: '40px',
          height: '40px',
          borderRadius: '50%',
          background: 'rgba(184, 50, 58, 0.15)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
          <Film size={20} color="var(--accent)" />
        </div>
        <div style={{
          fontSize: '12px',
          fontWeight: 700,
          color: 'var(--text-secondary)',
          lineHeight: 1.3,
          wordBreak: 'break-word',
          display: '-webkit-box',
          WebkitLineClamp: 3,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
        }}>
          {title}
        </div>
      </div>
    );
  }

  return (
    <img
      src={posterUrl}
      alt={title}
      className="poster-img"
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
};

type ListStatus = 'watching' | 'planned' | 'completed' | 'dropped';
type CabinetTypeFilter = 'all' | 'movie' | 'tv';
type CabinetSortOption = 'default' | 'rating_desc' | 'rating_asc' | 'duration_desc' | 'duration_asc';

interface UserCabinetViewProps {
  initialTab?: ListStatus;
  activeTab?: ListStatus;
  onTabChange?: (tab: ListStatus) => void;
  lists: UserLists;
  onSelectMedia: (item: MediaItem) => void;
  onRefreshLists: () => Promise<void> | void;
  onOpenRandomPicker?: () => void;
}

const STATUS_LABELS: Record<ListStatus, string> = {
  watching: 'Смотрю',
  planned: 'Буду смотреть',
  completed: 'Просмотрено',
  dropped: 'Брошено',
};

export const UserCabinetView: React.FC<UserCabinetViewProps> = ({
  initialTab = 'watching',
  activeTab: controlledTab,
  onTabChange,
  lists,
  onSelectMedia,
  onRefreshLists,
  onOpenRandomPicker,
}) => {
  const { t } = useI18n();
  const [internalTab, setInternalTab] = useState<ListStatus>(initialTab);
  const statusLabel = (s: ListStatus) => t(`status.${s}`);
  const activeTab = controlledTab || internalTab;

  const handleTabClick = (tab: ListStatus) => {
    setInternalTab(tab);
    if (onTabChange) {
      onTabChange(tab);
    }
  };
  const [editingRecord, setEditingRecord] = useState<UserMediaRecord | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<MediaItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearch, setShowSearch] = useState(false);

  // Фильтры списка: фильмы / сериалы / всё и сортировка
  const [typeFilter, setTypeFilter] = useState<CabinetTypeFilter>('all');
  const [sortBy, setSortBy] = useState<CabinetSortOption>('default');

  const getListForTab = (): UserMediaRecord[] => {
    switch (activeTab) {
      case 'watching': return lists.watching || [];
      case 'planned': return lists.planned || [];
      case 'completed': return lists.completed || [];
      case 'dropped': return lists.dropped || [];
      default: return [];
    }
  };

  const baseRecords = getListForTab();

  // 1. Фильтрация по типу (фильмы / сериалы / всё)
  const filteredRecords = baseRecords.filter((record) => {
    if (!record.media) return false;
    if (typeFilter === 'movie') return record.media.type === 'movie';
    if (typeFilter === 'tv') return record.media.type === 'tv';
    return true;
  });

  // 2. Сортировка по рейтингу или продолжительности
  const sortedRecords = [...filteredRecords].sort((a, b) => {
    if (sortBy === 'rating_desc') {
      const aRating = a.media.ratingKp ?? a.media.ratingImdb ?? 0;
      const bRating = b.media.ratingKp ?? b.media.ratingImdb ?? 0;
      return bRating - aRating;
    }
    if (sortBy === 'rating_asc') {
      const aRating = a.media.ratingKp ?? a.media.ratingImdb ?? 0;
      const bRating = b.media.ratingKp ?? b.media.ratingImdb ?? 0;
      return aRating - bRating;
    }
    if (sortBy === 'duration_desc') {
      const aDur = a.media.durationMinutes || (a.durationSeconds ? Math.round(a.durationSeconds / 60) : 0);
      const bDur = b.media.durationMinutes || (b.durationSeconds ? Math.round(b.durationSeconds / 60) : 0);
      return bDur - aDur;
    }
    if (sortBy === 'duration_asc') {
      const aDur = a.media.durationMinutes || (a.durationSeconds ? Math.round(a.durationSeconds / 60) : 0);
      const bDur = b.media.durationMinutes || (b.durationSeconds ? Math.round(b.durationSeconds / 60) : 0);
      return aDur - bDur;
    }
    return 0;
  });

  const totalCount = baseRecords.length;
  const movieCount = baseRecords.filter((r) => r.media?.type === 'movie').length;
  const tvCount = baseRecords.filter((r) => r.media?.type === 'tv').length;

  const handleRemove = async (mediaId: string) => {
    try {
      if (activeTab === 'planned') {
        await api.tracking.toggleBookmark(mediaId, false);
      } else {
        await api.tracking.removeRecord(mediaId);
      }
      await onRefreshLists();
    } catch (err) {
      console.error('Ошибка удаления:', err);
    }
  };

  const handleSearch = async (q: string) => {
    setSearchQuery(q);
    if (q.trim().length < 2) {
      setSearchResults([]);
      setShowSearch(false);
      return;
    }
    setIsSearching(true);
    try {
      const results = await api.media.search(q.trim());
      setSearchResults(results.slice(0, 8));
      setShowSearch(true);
    } catch {
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleAddToCurrentList = async (item: MediaItem) => {
    try {
      await api.tracking.updateRecord(item.id, { status: activeTab });
      await onRefreshLists();
      setShowSearch(false);
      setSearchQuery('');
      setSearchResults([]);
    } catch (err) {
      console.error('Ошибка добавления:', err);
    }
  };

  const handleSaveEdit = async (data: {
    status: ListStatus;
    progressMinutes: number;
    durationMinutes: number;
    season: number;
    episode: number;
  }) => {
    if (!editingRecord) return;
    try {
      const oldProgress = Math.round((editingRecord.progressSeconds || 0) / 60);
      const oldDuration = Math.round((editingRecord.durationSeconds || 0) / 60) || editingRecord.media.durationMinutes || 0;
      // Поля формы округлены до минут. Нетронутые значения оставляем в базе с точностью до секунды.
      await api.tracking.updateRecord(editingRecord.mediaId, {
        status: data.status,
        progressSeconds: data.progressMinutes === oldProgress ? undefined : Math.round(data.progressMinutes * 60),
        durationSeconds: data.durationMinutes === oldDuration ? undefined : Math.round(data.durationMinutes * 60),
        season: data.season === editingRecord.currentSeason ? undefined : data.season,
        episode: data.episode === editingRecord.currentEpisode ? undefined : data.episode,
      });
      setEditingRecord(null);
      await onRefreshLists();
    } catch (err) {
      console.error('Ошибка сохранения:', err);
    }
  };

  return (
    <div style={{ animation: 'fadeIn 0.25s ease', paddingBottom: '60px' }}>
      {/* Заголовок личного кабинета */}
      <h1 style={{
        fontFamily: 'var(--font-heading)',
        fontSize: '32px',
        fontWeight: 800,
        marginBottom: '20px',
        color: '#ffffff',
      }}>
        {t('cabinet.title')}
      </h1>

      {/* Вкладки + поиск для добавления */}
      <div className="cab-header-bar" style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        borderBottom: '1px solid var(--border-subtle)',
        paddingBottom: '16px',
        marginBottom: '28px',
        flexWrap: 'wrap',
      }}>
        <div className="cab-status-tabs" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {(['watching', 'planned', 'completed', 'dropped'] as ListStatus[]).map((tab) => {
            const counts: Record<ListStatus, number> = {
              watching: lists.watching?.length || 0,
              planned: lists.planned?.length || 0,
              completed: lists.completed?.length || 0,
              dropped: lists.dropped?.length || 0,
            };
            return (
              <button
                key={tab}
                onClick={() => handleTabClick(tab)}
                className="cab-status-tab-btn"
                style={{
                  padding: '9px 16px',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '13px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: 'pointer',
                  color: activeTab === tab ? '#ffffff' : 'var(--text-secondary)',
                  background: activeTab === tab ? 'var(--accent)' : 'var(--bg-card)',
                  border: `1px solid ${activeTab === tab ? 'var(--accent)' : 'var(--border-subtle)'}`,
                }}
              >
                {tab === 'watching' && <Clock size={15} />}
                {tab === 'planned' && <Bookmark size={15} />}
                {tab === 'completed' && <CheckCircle size={15} />}
                {tab === 'dropped' && <XCircle size={15} />}
                <span>{statusLabel(tab)} ({counts[tab]})</span>
              </button>
            );
          })}
        </div>

        {/* Поиск для ручного добавления + кнопка случайного выбора в «Буду дивитись» */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {activeTab === 'planned' && onOpenRandomPicker && (
            <button
              type="button"
              onClick={onOpenRandomPicker}
              disabled={(lists.planned?.length || 0) === 0}
              title={t('filters.randomPickTitle')}
              style={{
                padding: '8px 14px',
                borderRadius: 'var(--radius-md)',
                fontSize: '13px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                color: '#ffffff',
                background: (lists.planned?.length || 0) === 0
                  ? 'var(--bg-card)'
                  : 'linear-gradient(135deg, var(--accent) 0%, var(--accent-dark) 100%)',
                border: `1px solid ${(lists.planned?.length || 0) === 0 ? 'var(--border-subtle)' : 'var(--accent)'}`,
                opacity: (lists.planned?.length || 0) === 0 ? 0.5 : 1,
                cursor: (lists.planned?.length || 0) === 0 ? 'not-allowed' : 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              <Dices size={16} />
              <span>{t('filters.randomPick')}</span>
            </button>
          )}
          <div className="cab-search-box" style={{ position: 'relative', minWidth: '240px' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            background: 'var(--bg-input)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-md)',
            padding: '8px 12px',
            gap: '8px',
          }}>
            <Search size={15} color="var(--text-muted)" />
            <input
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder={t('cabinet.addManualPlaceholder')}
              style={{ background: 'transparent', border: 'none', outline: 'none', color: 'var(--text-primary)', fontSize: '13px', width: '100%' }}
            />
            {searchQuery && (
              <button
                onClick={() => { setSearchQuery(''); setSearchResults([]); setShowSearch(false); }}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex' }}
              >
                <X size={14} />
              </button>
            )}
          </div>

          {showSearch && (
            <div style={{
              position: 'absolute',
              top: 'calc(100% + 6px)',
              left: 0,
              right: 0,
              zIndex: 30,
              background: 'var(--bg-card)',
              border: '1px solid var(--border-highlight)',
              borderRadius: 'var(--radius-md)',
              boxShadow: '0 16px 40px rgba(0, 0, 0, 0.7)',
              overflow: 'hidden',
            }}>
              {searchResults.length === 0 ? (
                <div style={{ padding: '14px', fontSize: '13px', color: 'var(--text-muted)' }}>
                  {isSearching ? t('cabinet.searching') : t('cabinet.nothingFound')}
                </div>
              ) : searchResults.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleAddToCurrentList(item)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    width: '100%',
                    padding: '10px 12px',
                    background: 'transparent',
                    border: 'none',
                    borderBottom: '1px solid var(--border-subtle)',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ width: '32px', height: '48px', borderRadius: '4px', overflow: 'hidden', flexShrink: 0, background: '#141417' }}>
                    <CabinetPosterImg posterUrl={item.posterUrl} title={item.titleRu} />
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {item.titleRu}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      {item.releaseYear > 0 ? `${item.releaseYear} • ` : ''}{item.type === 'tv' ? t('common.series') : t('common.movie')}
                    </div>
                  </div>
                  <Plus size={15} color="var(--accent)" />
                </button>
              ))}
              <div style={{ padding: '8px 12px', fontSize: '11px', color: 'var(--text-muted)' }}>
                {t('cabinet.addsToList', { list: statusLabel(activeTab) })}
              </div>
            </div>
          )}
        </div>
        </div>
      </div>

      {/* Панель фильтров и сортировки списка (фильмы / сериалы / рейтинг / продолжительность) */}
      {baseRecords.length > 0 && (
        <div className="cab-filter-bar" style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          marginBottom: '22px',
          padding: '10px 14px',
          background: 'var(--bg-card)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-md)',
          flexWrap: 'wrap',
        }}>
          {/* Переключатель: Все / Фильмы / Сериалы */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', marginRight: '2px' }}>
              {t('cabinet.typeLabel')}
            </span>
            <button
              type="button"
              onClick={() => setTypeFilter('all')}
              style={{
                padding: '5px 12px',
                borderRadius: 'var(--radius-sm)',
                fontSize: '12px',
                fontWeight: 600,
                color: typeFilter === 'all' ? '#ffffff' : 'var(--text-secondary)',
                background: typeFilter === 'all' ? 'var(--accent)' : 'transparent',
                border: `1px solid ${typeFilter === 'all' ? 'var(--accent)' : 'var(--border-subtle)'}`,
                cursor: 'pointer',
                transition: 'var(--transition)',
              }}
            >
              {t('common.all')} ({totalCount})
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter('movie')}
              style={{
                padding: '5px 12px',
                borderRadius: 'var(--radius-sm)',
                fontSize: '12px',
                fontWeight: 600,
                color: typeFilter === 'movie' ? '#ffffff' : 'var(--text-secondary)',
                background: typeFilter === 'movie' ? 'var(--accent)' : 'transparent',
                border: `1px solid ${typeFilter === 'movie' ? 'var(--accent)' : 'var(--border-subtle)'}`,
                cursor: 'pointer',
                transition: 'var(--transition)',
              }}
            >
              {t('common.movies')} ({movieCount})
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter('tv')}
              style={{
                padding: '5px 12px',
                borderRadius: 'var(--radius-sm)',
                fontSize: '12px',
                fontWeight: 600,
                color: typeFilter === 'tv' ? '#ffffff' : 'var(--text-secondary)',
                background: typeFilter === 'tv' ? 'var(--accent)' : 'transparent',
                border: `1px solid ${typeFilter === 'tv' ? 'var(--accent)' : 'var(--border-subtle)'}`,
                cursor: 'pointer',
                transition: 'var(--transition)',
              }}
            >
              {t('common.tvShows')} ({tvCount})
            </button>
          </div>

          {/* Сортировка по рейтингу и продолжительности */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)' }}>
              {t('cabinet.sortLabel')}
            </span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as CabinetSortOption)}
              style={{
                background: 'var(--bg-input)',
                border: `1px solid ${sortBy !== 'default' ? 'var(--accent)' : 'var(--border-subtle)'}`,
                borderRadius: 'var(--radius-sm)',
                color: 'var(--text-primary)',
                padding: '6px 10px',
                fontSize: '12px',
                fontWeight: 600,
                outline: 'none',
                cursor: 'pointer',
              }}
            >
              <option value="default" style={{ background: '#111113', color: '#ffffff' }}>{t('cabinet.sortDefault')}</option>
              <option value="rating_desc" style={{ background: '#111113', color: '#ffffff' }}>{t('cabinet.sortRatingDesc')}</option>
              <option value="rating_asc" style={{ background: '#111113', color: '#ffffff' }}>{t('cabinet.sortRatingAsc')}</option>
              <option value="duration_desc" style={{ background: '#111113', color: '#ffffff' }}>{t('cabinet.sortDurationDesc')}</option>
              <option value="duration_asc" style={{ background: '#111113', color: '#ffffff' }}>{t('cabinet.sortDurationAsc')}</option>
            </select>

            {/* Кнопка сброса при активных фильтрах списка */}
            {(typeFilter !== 'all' || sortBy !== 'default') && (
              <button
                type="button"
                onClick={() => {
                  setTypeFilter('all');
                  setSortBy('default');
                }}
                title="Сбросить фильтры списка"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '5px 8px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '11px',
                  fontWeight: 600,
                  color: '#ef4444',
                  background: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.25)',
                  cursor: 'pointer',
                }}
              >
                <RotateCcw size={12} />
                <span>{t('common.reset')}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Вывод списка карточек */}
      {baseRecords.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '60px 20px',
          background: 'var(--bg-card)',
          borderRadius: 'var(--radius-lg)',
          border: '1px dashed var(--border-highlight)',
          color: 'var(--text-muted)',
        }}>
          {t('cabinet.emptyList')}
        </div>
      ) : sortedRecords.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '50px 20px',
          background: 'var(--bg-card)',
          borderRadius: 'var(--radius-lg)',
          border: '1px dashed var(--border-highlight)',
          color: 'var(--text-muted)',
        }}>
          <p style={{ marginBottom: '14px', fontSize: '14px', color: 'var(--text-primary)' }}>
            {t('cabinet.emptyCategory', { list: statusLabel(activeTab), type: typeFilter === 'movie' ? t('common.movies') : t('common.tvShows') })}
          </p>
          <button
            type="button"
            onClick={() => setTypeFilter('all')}
            className="btn-primary"
            style={{ fontSize: '13px', padding: '8px 18px' }}
          >
            {t('cabinet.showAll', { count: totalCount })}
          </button>
        </div>
      ) : (
        <div className="cards-grid">
          {sortedRecords.map((record) => {
            const item = record.media;
            if (!item) return null;

            const progressMin = Math.round((record.progressSeconds || 0) / 60);
            const durationMin = item.durationMinutes || (record.durationSeconds ? Math.round(record.durationSeconds / 60) : 0);
            const voiceSuffix = record.translationName ? ` • ${record.translationName}` : '';
            const watchLabel = item.type === 'tv'
              ? `S${record.currentSeason}:E${record.currentEpisode}${progressMin > 0 ? ` • ${progressMin} ${t('common.min')}` : ` • ${t('cabinet.started')}`}${voiceSuffix}`
              : progressMin > 0
                ? (durationMin > 0 ? `${t('cabinet.watchedOf', { p: progressMin, d: durationMin })}${voiceSuffix}` : `${t('cabinet.watchedMin', { p: progressMin })}${voiceSuffix}`)
                : `${t('cabinet.started')}${voiceSuffix}`;

            return (
              <div
                key={record.id}
                className="cab-card"
                onClick={() => onSelectMedia(item)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  cursor: 'pointer',
                  userSelect: 'none',
                  position: 'relative',
                }}
              >
                {/* Постер 2:3 */}
                <div className="poster-container" style={{ border: '1px solid var(--border-subtle)' }}>
                  <CabinetPosterImg posterUrl={item.posterUrl} title={item.titleRu} />

                  {/* Рейтинг плашка в углу постера */}
                  {(item.ratingKp || item.ratingImdb) && (
                    <div style={{
                      position: 'absolute',
                      top: '8px',
                      left: '8px',
                      width: 'fit-content',
                      height: 'fit-content',
                      background: 'rgba(11, 11, 14, 0.88)',
                      backdropFilter: 'blur(8px)',
                      border: '1px solid rgba(234, 179, 8, 0.35)',
                      color: 'var(--imdb-color)',
                      borderRadius: '4px',
                      padding: '2px 6px',
                      fontSize: '11px',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '3px',
                      zIndex: 4,
                    }}>
                      <Star size={10} fill="currentColor" />
                      <span>{(item.ratingKp || item.ratingImdb)?.toFixed(1)}</span>
                    </div>
                  )}

                  {/* Кнопки управления: всегда видны — удалить / редактировать */}
                  <div className="cab-actions" style={{
                    position: 'absolute',
                    top: '8px',
                    right: '8px',
                    display: 'flex',
                    gap: '6px',
                    zIndex: 5,
                  }}>
                    <button
                      onClick={(e) => { e.stopPropagation(); setEditingRecord(record); }}
                      title={t('cabinet.edit')}
                      className="cab-act-btn cab-edit-btn"
                      style={{
                        width: '30px',
                        height: '30px',
                        borderRadius: '8px',
                        background: 'rgba(11, 11, 14, 0.85)',
                        border: '1px solid var(--border-highlight)',
                        color: 'var(--text-primary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleRemove(record.mediaId); }}
                      title={t('cabinet.remove')}
                      className="cab-act-btn cab-delete-btn"
                      style={{
                        width: '30px',
                        height: '30px',
                        borderRadius: '8px',
                        background: 'rgba(239, 68, 68, 0.85)',
                        border: '1px solid rgba(239, 68, 68, 0.6)',
                        color: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  {/* В разделе "Смотрю сейчас": прогресс внизу постера */}
                  {activeTab === 'watching' && (
                    <div style={{
                      position: 'absolute',
                      bottom: 0,
                      left: 0,
                      right: 0,
                      background: 'rgba(11, 11, 14, 0.92)',
                      padding: '7px 9px',
                      backdropFilter: 'blur(8px)',
                      borderTop: '1px solid var(--border-subtle)',
                    }}>
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '11px',
                        color: 'var(--text-secondary)',
                        marginBottom: '4px',
                        fontWeight: 600,
                        gap: '6px',
                      }}>
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0, flex: 1 }}>
                          {watchLabel}
                        </span>
                        <span style={{ flexShrink: 0, color: 'var(--accent)' }}>{record.percent || 0}%</span>
                      </div>
                      {/* Полоса прогресса */}
                      <div style={{
                        width: '100%',
                        height: '4px',
                        backgroundColor: 'rgba(255, 255, 255, 0.15)',
                        borderRadius: '2px',
                        overflow: 'hidden',
                      }}>
                        <div style={{
                          width: `${record.percent || 0}%`,
                          height: '100%',
                          background: 'linear-gradient(90deg, var(--accent-dark) 0%, var(--accent-soft) 100%)',
                          borderRadius: '2px',
                        }} />
                      </div>
                    </div>
                  )}
                </div>

                {/* Название, год, хронометраж и сезон/серия */}
                <div style={{ marginTop: '10px' }}>
                  <h4 style={{
                    fontSize: '14px',
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}>
                    {item.titleRu}
                  </h4>
                  <div style={{
                    fontSize: '12px',
                    color: 'var(--text-secondary)',
                    marginTop: '2px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    flexWrap: 'wrap',
                  }}>
                    <span>{item.releaseYear > 0 ? `${item.releaseYear} • ` : ''}{item.type === 'tv' ? t('common.series') : t('common.movie')}</span>
                    {durationMin > 0 && (
                      <span style={{ color: 'var(--text-muted)' }}>• {durationMin} {t('common.min')}</span>
                    )}
                    {item.type === 'tv' && (activeTab === 'watching' || activeTab === 'completed') && (
                      <span>• S{record.currentSeason}:E{record.currentEpisode}</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Модалка редактирования записи */}
      {editingRecord && (
        <EditRecordModal
          record={editingRecord}
          currentTab={activeTab}
          onClose={() => setEditingRecord(null)}
          onSave={handleSaveEdit}
        />
      )}
    </div>
  );
};

// Модальное окно редактирования записи списка
const EditRecordModal: React.FC<{
  record: UserMediaRecord;
  currentTab: ListStatus;
  onClose: () => void;
  onSave: (data: { status: ListStatus; progressMinutes: number; durationMinutes: number; season: number; episode: number }) => void;
}> = ({ record, currentTab, onClose, onSave }) => {
  const { t } = useI18n();
  const [status, setStatus] = useState<ListStatus>(currentTab);
  const [progressMinutes, setProgressMinutes] = useState(Math.round((record.progressSeconds || 0) / 60));
  const [durationMinutes, setDurationMinutes] = useState(Math.round((record.durationSeconds || 0) / 60) || record.media.durationMinutes || 0);
  const [season, setSeason] = useState(record.currentSeason || 1);
  const [episode, setEpisode] = useState(record.currentEpisode || 1);
  const isTv = record.media.type === 'tv';
  const overlayMouseDownRef = React.useRef(false);

  const inputStyle: React.CSSProperties = {
    width: '100%',
    background: 'var(--bg-input)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-md)',
    padding: '9px 12px',
    color: 'var(--text-primary)',
    fontSize: '14px',
    outline: 'none',
  };

  return (
    <div
      className="modal-overlay"
      onMouseDown={(e) => {
        overlayMouseDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (overlayMouseDownRef.current && e.target === e.currentTarget) {
          onClose();
        }
        overlayMouseDownRef.current = false;
      }}
    >
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px' }}>
          <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '20px', fontWeight: 700, color: '#ffffff' }}>
            {t('cabinet.editTitle', { title: record.media.titleRu })}
          </h2>
          <button onClick={onClose} className="btn-icon"><X size={18} /></button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              {t('cabinet.editStatus')}
            </label>
            <select value={status} onChange={(e) => setStatus(e.target.value as ListStatus)} style={inputStyle}>
              {(['watching', 'planned', 'completed', 'dropped'] as ListStatus[]).map((s) => (
                <option key={s} value={s}>{t(`status.${s}`)}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', gap: '12px' }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                {t('cabinet.editProgress')}
              </label>
              <input
                type="number"
                min={0}
                value={progressMinutes}
                onChange={(e) => setProgressMinutes(Math.max(0, parseInt(e.target.value || '0', 10)))}
                style={inputStyle}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                {t('cabinet.editDuration')}
              </label>
              <input
                type="number"
                min={0}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Math.max(0, parseInt(e.target.value || '0', 10)))}
                style={inputStyle}
              />
            </div>
          </div>

          {isTv && (
            <div style={{ display: 'flex', gap: '12px' }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  {t('cabinet.editSeason')}
                </label>
                <input
                  type="number"
                  min={1}
                  value={season}
                  onChange={(e) => setSeason(Math.max(1, parseInt(e.target.value || '1', 10)))}
                  style={inputStyle}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  {t('cabinet.editEpisode')}
                </label>
                <input
                  type="number"
                  min={1}
                  value={episode}
                  onChange={(e) => setEpisode(Math.max(1, parseInt(e.target.value || '1', 10)))}
                  style={inputStyle}
                />
              </div>
            </div>
          )}

          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            {t('cabinet.editProgressPercent', { p: durationMinutes > 0 ? Math.min(100, Math.round((progressMinutes / durationMinutes) * 100)) : 0 })}
          </div>

          <button
            onClick={() => onSave({ status, progressMinutes, durationMinutes, season, episode })}
            className="btn-primary"
            style={{ width: '100%', justifyContent: 'center', padding: '12px 0', marginTop: '6px' }}
          >
            {t('common.save')}
          </button>
        </div>
      </div>
    </div>
  );
};

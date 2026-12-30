import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Calendar,
  Play,
  Bookmark,
  Star,
  Film,
  Tv,
  Flame,
  Clock,
} from 'lucide-react';
import { MediaItem, PersonalReleaseItem, ReleasesData } from '../types.js';
import { api } from '../services/api.js';
import { useI18n } from '../i18n.js';

interface ReleasesViewProps {
  onSelectMedia: (item: MediaItem, target?: { season: number; episode: number }) => void;
  onBookmarkToggle: (item: MediaItem) => void;
  plannedIds: Set<string>;
}

type ReleasesTab = 'personal' | 'upcoming';
type UpcomingTypeFilter = 'all' | 'movie' | 'tv';
type UpcomingSort = 'popular' | 'date_asc';

function formatReleaseDate(dateStr?: string, fallbackYear?: number): string {
  if (!dateStr) return fallbackYear ? `${fallbackYear} г.` : 'Скоро';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return fallbackYear ? `${fallbackYear} г.` : 'Скоро';
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });
}

function getDaysUntil(dateStr?: string): string | null {
  if (!dateStr) return null;
  const target = new Date(dateStr).getTime();
  if (Number.isNaN(target)) return null;
  const diffDays = Math.ceil((target - Date.now()) / (24 * 60 * 60 * 1000));
  if (diffDays <= 0) return 'Уже вышло';
  if (diffDays === 1) return 'Завтра';
  if (diffDays <= 60) return `Через ${diffDays} дн.`;
  return null;
}

const ReleasePosterImg: React.FC<{ posterUrl?: string; title: string; type: 'movie' | 'tv' }> = ({ posterUrl, title, type }) => {
  const [failed, setFailed] = useState(false);
  if (!posterUrl || failed) {
    return (
      <div style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        textAlign: 'center',
        background: 'linear-gradient(135deg, #1e1e28 0%, #111116 100%)',
        gap: '10px',
      }}>
        {type === 'tv' ? <Tv size={32} color="var(--accent)" /> : <Film size={32} color="var(--accent)" />}
        <div style={{ fontSize: '13px', fontWeight: 700, color: '#ffffff', lineHeight: 1.3 }}>{title}</div>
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

export const ReleasesView: React.FC<ReleasesViewProps> = ({
  onSelectMedia,
  onBookmarkToggle,
  plannedIds,
}) => {
  const { lang, t } = useI18n();
  const [subTab, setSubTab] = useState<ReleasesTab>('personal');
  const [typeFilter, setTypeFilter] = useState<UpcomingTypeFilter>('all');
  const [sortBy, setSortBy] = useState<UpcomingSort>('popular');
  const [data, setData] = useState<ReleasesData>({
    availableNow: [],
    upcomingPersonal: [],
    upcomingCatalog: [],
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    api.media.getReleases('all', controller.signal)
      .then((res) => {
        // Дедупликация по media.id на клиенте (защита от повторных карточек одной вселенной)
        const dedup = (list: PersonalReleaseItem[]) => {
          const seen = new Set<string>();
          return (list || []).filter((item) => {
            const key = item.media?.id || item.id;
            if (seen.has(key)) return false;
            if (!item.media?.posterUrl && !item.releaseDate) return false;
            seen.add(key);
            return true;
          });
        };
        setData({
          availableNow: dedup(res.availableNow),
          upcomingPersonal: dedup(res.upcomingPersonal),
          upcomingCatalog: res.upcomingCatalog || [],
        });
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          console.error('Ошибка загрузки раздела премьер:', err);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [lang]);

  const handleOpenPersonalRelease = (rel: PersonalReleaseItem) => {
    if (rel.isAvailableNow && (rel.kind === 'new_season' || rel.kind === 'new_episode') && rel.targetSeason && rel.targetEpisode) {
      onSelectMedia(rel.media, { season: rel.targetSeason, episode: rel.targetEpisode });
      return;
    }
    onSelectMedia(rel.media);
  };

  const personalTotal = data.availableNow.length + data.upcomingPersonal.length;

  const filteredUpcoming = data.upcomingCatalog
    .filter((item) => (typeFilter === 'all' ? true : item.type === typeFilter))
    .slice()
    .sort((a, b) => {
      if (sortBy === 'date_asc') {
        const dA = a.releaseDate || `${a.releaseYear || 9999}-12-31`;
        const dB = b.releaseDate || `${b.releaseYear || 9999}-12-31`;
        return dA.localeCompare(dB);
      }
      return 0; // по умолчанию TMDB отдает по популярности/ожидаемости
    });

  return (
    <div style={{ animation: 'fadeIn 0.25s ease', paddingBottom: '60px' }}>
      {/* Заголовок страницы */}
      <div style={{ marginBottom: '20px' }}>
        <h1 style={{
          fontFamily: 'var(--font-heading)',
          fontSize: '30px',
          fontWeight: 800,
          color: '#ffffff',
          marginBottom: '6px',
        }}>
          {t('releases.title')}
        </h1>
        <p style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
          Новые сезоны, серии и сиквелы из ваших просмотренных тайтлов, а также самые ожидаемые мировые премьеры
        </p>
      </div>

      {/* Переключатель двух раздельных вкладок */}
      <div className="releases-tabs-bar" style={{
        display: 'flex',
        gap: '10px',
        borderBottom: '1px solid var(--border-subtle)',
        paddingBottom: '16px',
        marginBottom: '24px',
        flexWrap: 'wrap',
      }}>
        <button
          type="button"
          onClick={() => setSubTab('personal')}
          className="releases-tab-btn"
          style={{
            padding: '10px 18px',
            borderRadius: 'var(--radius-md)',
            fontSize: '13px',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            cursor: 'pointer',
            color: subTab === 'personal' ? '#ffffff' : 'var(--text-secondary)',
            background: subTab === 'personal'
              ? 'linear-gradient(135deg, var(--accent) 0%, var(--accent-dark) 100%)'
              : 'var(--bg-card)',
            border: `1px solid ${subTab === 'personal' ? 'var(--accent)' : 'var(--border-subtle)'}`,
            boxShadow: subTab === 'personal' ? 'var(--shadow-glow)' : 'none',
          }}
        >
          <Sparkles size={16} />
          <span>{t('releases.tabPersonal')}</span>
          {personalTotal > 0 && (
            <span style={{
              background: subTab === 'personal' ? 'rgba(255, 255, 255, 0.22)' : 'var(--accent)',
              color: '#ffffff',
              fontSize: '11px',
              fontWeight: 800,
              padding: '1px 7px',
              borderRadius: 'var(--radius-full)',
            }}>
              {personalTotal}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSubTab('upcoming')}
          className="releases-tab-btn"
          style={{
            padding: '10px 18px',
            borderRadius: 'var(--radius-md)',
            fontSize: '13px',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            cursor: 'pointer',
            color: subTab === 'upcoming' ? '#ffffff' : 'var(--text-secondary)',
            background: subTab === 'upcoming'
              ? 'linear-gradient(135deg, var(--accent) 0%, var(--accent-dark) 100%)'
              : 'var(--bg-card)',
            border: `1px solid ${subTab === 'upcoming' ? 'var(--accent)' : 'var(--border-subtle)'}`,
            boxShadow: subTab === 'upcoming' ? 'var(--shadow-glow)' : 'none',
          }}
        >
          <Calendar size={16} />
          <span>{t('releases.tabUpcoming')}</span>
          {data.upcomingCatalog.length > 0 && (
            <span style={{
              background: subTab === 'upcoming' ? 'rgba(255, 255, 255, 0.22)' : 'rgba(255, 255, 255, 0.08)',
              color: '#ffffff',
              fontSize: '11px',
              fontWeight: 700,
              padding: '1px 7px',
              borderRadius: 'var(--radius-full)',
            }}>
              {data.upcomingCatalog.length}
            </span>
          )}
        </button>
      </div>

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: '70px 20px', color: 'var(--text-muted)' }}>
          Проверяем выход новых сезонов, сиквелов и расписание премьер...
        </div>
      ) : subTab === 'personal' ? (
        /* ==================== Вкладка 1: Новое из просмотренного ==================== */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
          {/* Секция 1.1: Уже вышло и доступно к просмотру */}
          <div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '14px',
            }}>
              <Flame size={18} color="#10b981" />
              <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)' }}>
                Уже вышло — доступно для просмотра ({data.availableNow.length})
              </h2>
            </div>

            {data.availableNow.length === 0 ? (
              <div style={{
                padding: '36px 20px',
                textAlign: 'center',
                background: 'var(--bg-card)',
                borderRadius: 'var(--radius-lg)',
                border: '1px dashed var(--border-highlight)',
                color: 'var(--text-muted)',
                fontSize: '14px',
              }}>
                По вашим просмотренным фильмам и сериалам новых нерассмотренных сезонов или сиквелов пока нет.
              </div>
            ) : (
              <div className="cards-grid">
                {data.availableNow.map((rel) => {
                  const item = rel.media;
                  return (
                    <div
                      key={rel.id}
                      className="media-card"
                      onClick={() => handleOpenPersonalRelease(rel)}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        cursor: 'pointer',
                        userSelect: 'none',
                      }}
                    >
                      <div className="poster-container" style={{ border: '1px solid rgba(16, 185, 129, 0.4)' }}>
                        <ReleasePosterImg posterUrl={item.posterUrl} title={item.titleRu} type={item.type} />

                        {/* Плашка "Вышел сезон / Новый фильм" */}
                        <div style={{
                          position: 'absolute',
                          top: '8px',
                          left: '8px',
                          right: '8px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: '6px',
                          zIndex: 4,
                        }}>
                          <span style={{
                            background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                            color: '#ffffff',
                            fontSize: '10px',
                            fontWeight: 800,
                            padding: '3px 8px',
                            borderRadius: '5px',
                            boxShadow: '0 4px 12px rgba(16, 185, 129, 0.4)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}>
                            🔥 {rel.badgeText}
                          </span>
                        </div>

                        {/* Нижняя панель с причиной и кнопкой старта */}
                        <div style={{
                          position: 'absolute',
                          bottom: 0,
                          left: 0,
                          right: 0,
                          background: 'rgba(11, 11, 14, 0.93)',
                          backdropFilter: 'blur(8px)',
                          padding: '8px 10px',
                          borderTop: '1px solid var(--border-subtle)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '6px',
                        }}>
                          <span style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            color: 'var(--accent-soft)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '5px',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}>
                            <Play size={12} fill="currentColor" />
                            <span>
                              {rel.targetSeason && rel.targetEpisode
                                ? `Смотреть С${rel.targetSeason}:Э${rel.targetEpisode}`
                                : 'Смотреть онлайн'}
                            </span>
                          </span>
                          {(item.ratingKp || item.ratingImdb) > 0 && (
                            <span style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              color: 'var(--imdb-color)',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '3px',
                              flexShrink: 0,
                            }}>
                              <Star size={10} fill="currentColor" />
                              {(item.ratingKp || item.ratingImdb).toFixed(1)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="card-info" style={{ marginTop: '8px' }}>
                        <h4 style={{
                          fontSize: '14px',
                          fontWeight: 700,
                          color: 'var(--text-primary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}>
                          {item.titleRu}
                        </h4>
                        <div style={{
                          fontSize: '11px',
                          color: 'var(--text-secondary)',
                          marginTop: '3px',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                          lineHeight: 1.35,
                        }}>
                          {rel.reasonText}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Секция 1.2: Скоро выйдет по вашим просмотренным тайтлам */}
          {data.upcomingPersonal.length > 0 && (
            <div>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginBottom: '14px',
              }}>
                <Clock size={18} color="var(--accent)" />
                <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Скоро выйдет по вашим спискам ({data.upcomingPersonal.length})
                </h2>
              </div>

              <div className="cards-grid">
                {data.upcomingPersonal.map((rel) => {
                  const item = rel.media;
                  const daysLabel = getDaysUntil(rel.releaseDate);
                  return (
                    <div
                      key={rel.id}
                      className="media-card"
                      onClick={() => onSelectMedia(item)}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        cursor: 'pointer',
                        userSelect: 'none',
                      }}
                    >
                      <div className="poster-container" style={{ border: '1px solid var(--border-subtle)' }}>
                        <ReleasePosterImg posterUrl={item.posterUrl} title={item.titleRu} type={item.type} />

                        <div style={{
                          position: 'absolute',
                          top: '8px',
                          left: '8px',
                          background: 'rgba(184, 50, 58, 0.92)',
                          color: '#ffffff',
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '5px',
                          zIndex: 4,
                        }}>
                          {rel.badgeText}
                        </div>

                        <div style={{
                          position: 'absolute',
                          bottom: 0,
                          left: 0,
                          right: 0,
                          background: 'rgba(11, 11, 14, 0.92)',
                          padding: '7px 9px',
                          borderTop: '1px solid var(--border-subtle)',
                          fontSize: '11px',
                          fontWeight: 600,
                          color: 'var(--text-primary)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '4px',
                        }}>
                          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            📅 {formatReleaseDate(rel.releaseDate, item.releaseYear)}
                          </span>
                          {daysLabel && (
                            <span style={{ color: 'var(--accent-soft)', fontSize: '10px', flexShrink: 0 }}>{daysLabel}</span>
                          )}
                        </div>
                      </div>

                      <div className="card-info" style={{ marginTop: '8px' }}>
                        <h4 style={{
                          fontSize: '14px',
                          fontWeight: 700,
                          color: 'var(--text-primary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}>
                          {item.titleRu}
                        </h4>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                          {rel.reasonText}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ==================== Вкладка 2: Популярные предстоящие новинки ==================== */
        <div>
          {/* Панель фильтрации и сортировки ожидаемых новинок */}
          <div className="cab-filter-bar" style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            marginBottom: '20px',
            padding: '10px 14px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-md)',
            flexWrap: 'wrap',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', marginRight: '2px' }}>
                Формат:
              </span>
              {([
                { id: 'all', label: 'Все новинки' },
                { id: 'movie', label: 'Фильмы' },
                { id: 'tv', label: 'Сериалы' },
              ] as const).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTypeFilter(t.id)}
                  style={{
                    padding: '5px 12px',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '12px',
                    fontWeight: 600,
                    color: typeFilter === t.id ? '#ffffff' : 'var(--text-secondary)',
                    background: typeFilter === t.id ? 'var(--accent)' : 'transparent',
                    border: `1px solid ${typeFilter === t.id ? 'var(--accent)' : 'var(--border-subtle)'}`,
                    cursor: 'pointer',
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)' }}>
                Сортировка:
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as UpcomingSort)}
                style={{
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-sm)',
                  color: 'var(--text-primary)',
                  padding: '6px 10px',
                  fontSize: '12px',
                  fontWeight: 600,
                  outline: 'none',
                  cursor: 'pointer',
                }}
              >
                <option value="popular" style={{ background: '#121216', color: '#ffffff' }}>🔥 Самые ожидаемые</option>
                <option value="date_asc" style={{ background: '#121216', color: '#ffffff' }}>📅 Ближайшие по дате релиза</option>
              </select>
            </div>
          </div>

          {filteredUpcoming.length === 0 ? (
            <div style={{
              padding: '50px 20px',
              textAlign: 'center',
              background: 'var(--bg-card)',
              borderRadius: 'var(--radius-lg)',
              border: '1px dashed var(--border-highlight)',
              color: 'var(--text-muted)',
            }}>
              Предстоящие релизы в этой категории не найдены.
            </div>
          ) : (
            <div className="cards-grid">
              {filteredUpcoming.map((item) => {
                const isBookmarked = plannedIds.has(item.id);
                const daysLabel = getDaysUntil(item.releaseDate);
                return (
                  <div
                    key={item.id}
                    className="media-card"
                    onClick={() => onSelectMedia(item)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      cursor: 'pointer',
                      userSelect: 'none',
                    }}
                  >
                    <div className="poster-container" style={{ border: '1px solid var(--border-subtle)' }}>
                      <ReleasePosterImg posterUrl={item.posterUrl} title={item.titleRu} type={item.type} />

                      {/* Тип контента */}
                      <div style={{
                        position: 'absolute',
                        top: '8px',
                        left: '8px',
                        background: 'rgba(11, 11, 14, 0.85)',
                        backdropFilter: 'blur(8px)',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-primary)',
                        fontSize: '10px',
                        fontWeight: 700,
                        padding: '3px 7px',
                        borderRadius: '5px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        zIndex: 4,
                      }}>
                        {item.type === 'tv' ? <Tv size={11} color="var(--accent)" /> : <Film size={11} color="var(--accent)" />}
                        <span>{item.type === 'tv' ? 'Сериал' : 'Фильм'}</span>
                      </div>

                      {/* Кнопка «В закладки» */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onBookmarkToggle(item);
                        }}
                        title={isBookmarked ? 'Убрать из закладок' : 'Добавить в «Буду смотреть»'}
                        style={{
                          position: 'absolute',
                          top: '8px',
                          right: '8px',
                          width: '30px',
                          height: '30px',
                          borderRadius: '8px',
                          background: isBookmarked ? 'var(--accent)' : 'rgba(11, 11, 14, 0.82)',
                          border: `1px solid ${isBookmarked ? 'var(--accent)' : 'var(--border-highlight)'}`,
                          color: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          zIndex: 5,
                        }}
                      >
                        <Bookmark size={14} fill={isBookmarked ? 'currentColor' : 'none'} />
                      </button>

                      {/* Нижняя плашка с датой премьеры */}
                      <div style={{
                        position: 'absolute',
                        bottom: 0,
                        left: 0,
                        right: 0,
                        background: 'rgba(11, 11, 14, 0.92)',
                        backdropFilter: 'blur(8px)',
                        padding: '7px 9px',
                        borderTop: '1px solid var(--border-subtle)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '6px',
                        fontSize: '11px',
                        fontWeight: 600,
                      }}>
                        <span style={{ color: '#ffffff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          📅 {formatReleaseDate(item.releaseDate, item.releaseYear)}
                        </span>
                        {daysLabel && (
                          <span style={{
                            color: 'var(--accent-soft)',
                            fontSize: '10px',
                            fontWeight: 700,
                            flexShrink: 0,
                          }}>
                            {daysLabel}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="card-info" style={{ marginTop: '8px' }}>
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
                      <div className="card-subline" style={{
                        fontSize: '12px',
                        color: 'var(--text-muted)',
                        marginTop: '2px',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}>
                        {item.genres?.slice(0, 2).join(', ') || (item.type === 'tv' ? 'Сериал' : 'Фильм')}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

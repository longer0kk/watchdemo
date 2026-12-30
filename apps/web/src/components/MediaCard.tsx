import React, { useState } from 'react';
import { Bookmark, Play, Star, Film } from 'lucide-react';
import { MediaItem } from '../types.js';
import { useI18n } from '../i18n.js';

interface MediaCardProps {
  item: MediaItem;
  onClick: () => void;
  onBookmarkToggle?: (item: MediaItem) => void;
  isBookmarked?: boolean;
  status?: 'watching' | 'planned' | 'completed' | 'dropped';
}

const STATUS_BADGES: Record<NonNullable<MediaCardProps['status']>, { label: string; bg: string }> = {
  watching: { label: 'Смотрю', bg: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-dark) 100%)' },
  planned: { label: 'Буду смотреть', bg: 'linear-gradient(135deg, #0ea5e9 0%, #0369a1 100%)' },
  completed: { label: 'Просмотрено', bg: 'linear-gradient(135deg, #10b981 0%, #047857 100%)' },
  dropped: { label: 'Брошено', bg: 'linear-gradient(135deg, #6b7280 0%, #374151 100%)' },
};

export const MediaCard: React.FC<MediaCardProps> = ({
  item,
  onClick,
  onBookmarkToggle,
  isBookmarked = false,
  status,
}) => {
  const { t, translateGenre } = useI18n();
  const [isHovered, setIsHovered] = useState(false);
  const [imageError, setImageError] = useState(false);

  const handleBookmark = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onBookmarkToggle) {
      onBookmarkToggle(item);
    }
  };

  const bookmarked = isBookmarked;

  return (
    <div
      className="media-card"
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        display: 'flex',
        flexDirection: 'column',
        cursor: 'pointer',
        userSelect: 'none',
        width: '100%',
        maxWidth: '100%',
        minWidth: 0,
        boxSizing: 'border-box',
      }}
    >
      {/* Контейнер постера с фиксированной пропорцией 2:3 */}
      <div className="poster-container" style={{
        boxShadow: isHovered ? 'var(--shadow-hover)' : 'var(--shadow-card)',
        border: isHovered ? '1px solid var(--border-highlight)' : '1px solid var(--border-subtle)',
        transition: 'var(--transition)',
        backgroundColor: '#141417',
        position: 'relative',
      }}>
        {!imageError && item.posterUrl ? (
          <img
            src={item.posterUrl}
            alt={item.titleRu}
            className="poster-img"
            loading="lazy"
            decoding="async"
            onError={() => setImageError(true)}
          />
        ) : (
          /* Изящный fallback при ошибке сети/CDN */
          <div style={{
            width: '100%',
            height: '100%',
            background: 'linear-gradient(145deg, #1d1d22 0%, #111114 100%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            textAlign: 'center',
          }}>
            <div style={{
              width: '44px',
              height: '44px',
              borderRadius: '50%',
              background: 'rgba(184, 50, 58, 0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '10px',
            }}>
              <Film size={22} color="var(--accent)" />
            </div>
            <div style={{
              fontSize: '13px',
              fontWeight: 700,
              color: 'var(--text-primary)',
              lineHeight: 1.3,
            }}>
              {item.titleRu}
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
              {item.genres[0] ? translateGenre(item.genres[0]) : t('common.movie')}
            </div>
          </div>
        )}

        {/* Плашка статуса из личных списков — правый нижний угол */}
        {status && (
          <div className="badge-status" style={{
            position: 'absolute',
            bottom: '8px',
            right: '8px',
            zIndex: 2,
            background: STATUS_BADGES[status].bg,
            color: '#ffffff',
            fontSize: '10px',
            fontWeight: 700,
            padding: '3px 8px',
            borderRadius: '5px',
            letterSpacing: '0.3px',
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.45)',
            whiteSpace: 'nowrap',
          }}>
            {t(`status.${status}`)}
          </div>
        )}

        {/* Бейдж качества — только если оно известно (после резолва стрима в балансере) */}
        {item.quality ? (
          <div className="badge-quality">
            {item.quality}
          </div>
        ) : null}

        {/* Кнопка быстрого добавления в закладки (над оверлеем Play) */}
        <button
          onClick={handleBookmark}
          style={{
            position: 'absolute',
            top: '8px',
            right: '8px',
            width: '32px',
            height: '32px',
            borderRadius: '50%',
            background: bookmarked ? 'var(--accent)' : 'rgba(11, 11, 14, 0.75)',
            backdropFilter: 'blur(8px)',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            transition: 'var(--transition)',
            transform: isHovered || bookmarked ? 'scale(1)' : 'scale(0.85)',
            opacity: isHovered || bookmarked ? 1 : 0.6,
            zIndex: 2,
            cursor: 'pointer',
          }}
          title={bookmarked ? t('card.bookmarkAdded') : t('card.bookmarkAdd')}
        >
          <Bookmark size={15} fill={bookmarked ? '#ffffff' : 'none'} />
        </button>

        {/* Затемнение и кнопка Play при наведении (не перехватывает клики, пока скрыта) */}
        <div style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(circle at center, rgba(11, 11, 14, 0.3) 0%, rgba(11, 11, 14, 0.8) 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: isHovered ? 1 : 0,
          pointerEvents: isHovered ? 'auto' : 'none',
          transition: 'opacity 0.25s ease',
        }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '50%',
            background: 'var(--accent)',
            boxShadow: 'var(--shadow-glow)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            transform: isHovered ? 'scale(1)' : 'scale(0.7)',
            transition: 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
          }}>
            <Play size={20} fill="#ffffff" style={{ marginLeft: '3px' }} />
          </div>
        </div>

        {/* Тип контента внизу постера (Сериал/Фильм) — скрыт если есть статусная плашка, чтобы не накладываться) */}
        {!status && (
          <div className="badge-type" style={{
            position: 'absolute',
            bottom: '8px',
            left: '8px',
            background: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(4px)',
            padding: '2px 6px',
            borderRadius: '4px',
            fontSize: '11px',
            color: 'var(--text-secondary)',
            fontWeight: 600,
          }}>
            {item.type === 'tv' ? t('common.series') : t('common.movie')}
          </div>
        )}
      </div>

      {/* Информация под постером */}
      <div className="card-info" style={{ marginTop: '8px', width: '100%', maxWidth: '100%', minWidth: 0, overflow: 'hidden' }}>
        <h4 style={{
          fontSize: '14px',
          fontWeight: 600,
          lineHeight: 1.3,
          color: isHovered ? 'var(--accent-hover)' : 'var(--text-primary)',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          transition: 'color 0.2s ease',
          width: '100%',
          maxWidth: '100%',
          minWidth: 0,
        }}>
          {item.titleRu}
        </h4>

        <div className="card-subline" style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: '5px',
          fontSize: '12px',
          minHeight: '20px',
          width: '100%',
          maxWidth: '100%',
          minWidth: 0,
        }}>
          <span style={{
            color: 'var(--text-secondary)',
            display: 'inline-flex',
            alignItems: 'center',
            lineHeight: 1,
            fontWeight: 500,
            flexShrink: 0,
          }}>
            {item.releaseYear}
          </span>

          {/* Плашки рейтингов: КП/RT показываем только когда есть реальные данные */}
          <div className="card-ratings" style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
            {item.ratingKp != null && item.ratingKp > 0 && (
              <span className="badge-rating badge-kp" title={t('common.kp')}>
                {t('common.kpShort')} {item.ratingKp}
              </span>
            )}
            {item.ratingImdb > 0 && (
              <span className="badge-rating badge-imdb" title="IMDb">
                <Star size={10} fill="currentColor" />
                {item.ratingImdb}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

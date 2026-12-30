import React from 'react';
import { Play, Film, Star } from 'lucide-react';
import { MediaItem } from '../types.js';
import { useI18n } from '../i18n.js';

interface HeroBannerProps {
  item: MediaItem;
  onWatch: () => void;
  onTrailer: () => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({ item, onWatch, onTrailer }) => {
  const { t, translateGenre } = useI18n();
  return (
    <div className="hero-banner" style={{
      position: 'relative',
      width: '100%',
      maxWidth: '100%',
      minWidth: 0,
      minHeight: 'clamp(300px, 34vw, 440px)',
      borderRadius: 'var(--radius-lg)',
      overflow: 'hidden',
      marginBottom: '32px',
      display: 'flex',
      alignItems: 'flex-end',
      padding: 'clamp(22px, 3vw, 40px)',
      background: `url(${item.backdropUrl}) center/cover no-repeat`,
      boxShadow: 'var(--shadow-card)',
      border: '1px solid var(--border-subtle)',
      boxSizing: 'border-box',
    }}>
      {/* Градиентные затемнения для идеальной читаемости текста */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: 'linear-gradient(0deg, #09090b 10%, rgba(9, 9, 11, 0.76) 52%, rgba(9, 9, 11, 0.22) 100%)',
      }} />
      <div style={{
        position: 'absolute',
        inset: 0,
        background: 'linear-gradient(90deg, #09090b 0%, rgba(9, 9, 11, 0.82) 45%, transparent 100%)',
      }} />

      {/* Контент */}
      <div className="hero-content" style={{ position: 'relative', zIndex: 10, maxWidth: '640px', width: '100%', minWidth: 0 }}>
        {/* Бейджи */}
        <div className="hero-badges" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
          <span style={{
            background: 'var(--accent)',
            color: '#ffffff',
            fontSize: '11px',
            fontWeight: 700,
            padding: '3px 8px',
            borderRadius: '4px',
            letterSpacing: '0.5px',
          }}>
            {t('hero.freshRelease')}
          </span>

          {item.quality ? (
            <span style={{
              background: 'rgba(255, 255, 255, 0.1)',
              backdropFilter: 'blur(8px)',
              color: 'var(--text-primary)',
              fontSize: '12px',
              fontWeight: 600,
              padding: '3px 8px',
              borderRadius: '4px',
            }}>
              {item.quality}
            </span>
          ) : null}

          <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            {item.releaseYear} • {item.durationMinutes} {t('common.min')}
          </span>

          <div className="hero-ratings" style={{ display: 'flex', gap: '6px' }}>
            {item.ratingKp != null && item.ratingKp > 0 && (
              <span className="badge-rating badge-kp">
                {t('common.kpShort')} {item.ratingKp}
              </span>
            )}
            {item.ratingImdb > 0 && (
              <span className="badge-rating badge-imdb">
                <Star size={11} fill="currentColor" />
                IMDb {item.ratingImdb}
              </span>
            )}
            {item.ratingRt != null && item.ratingRt > 0 && (
              <span className="badge-rating badge-rt">
                RT {item.ratingRt}%
              </span>
            )}
          </div>
        </div>

        {/* Название */}
        <h1 className="hero-title" style={{
          fontFamily: 'var(--font-heading)',
          fontSize: 'clamp(24px, 2.8vw, 38px)',
          fontWeight: 800,
          color: '#ffffff',
          lineHeight: 1.15,
          marginBottom: '6px',
        }}>
          {item.titleRu}
        </h1>

        <div style={{ fontSize: '14px', color: 'var(--text-muted)', marginBottom: '14px' }}>
          {item.titleOrig} • {item.genres.map(translateGenre).join(', ')}
        </div>

        {/* Синопсис */}
        <p style={{
          fontSize: '14px',
          color: 'var(--text-secondary)',
          lineHeight: 1.6,
          marginBottom: '24px',
          display: '-webkit-box',
          WebkitLineClamp: 3,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
        }}>
          {item.overview}
        </p>

        {/* Кнопки */}
        <div className="hero-actions" style={{ display: 'flex', gap: '12px' }}>
          <button onClick={onWatch} className="btn-primary" style={{ padding: '12px 24px', fontSize: '15px' }}>
            <Play size={18} fill="currentColor" />
            <span>{t('common.watchOnline')}</span>
          </button>

          {item.trailerYoutubeKey && (
            <button onClick={onTrailer} className="btn-secondary" style={{ padding: '12px 20px', fontSize: '15px' }}>
              <Film size={18} />
              <span>{t('common.trailer')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

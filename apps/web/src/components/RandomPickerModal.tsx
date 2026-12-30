import React, { useState, useRef, useEffect } from 'react';
import { X, Dices, Film, Tv, Play, Star, RotateCw } from 'lucide-react';
import { MediaItem, UserMediaRecord } from '../types.js';
import { api } from '../services/api.js';
import { useI18n } from '../i18n.js';

interface RandomPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMedia: (item: MediaItem) => void;
  plannedItems: UserMediaRecord[];
  watchedIds: Set<string>;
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

const RATING_OPTIONS: Array<number | null> = [null, 6.5, 7.0, 7.5, 8.0];

export const RandomPickerModal: React.FC<RandomPickerModalProps> = ({
  isOpen,
  onClose,
  onSelectMedia,
  plannedItems,
  watchedIds,
}) => {
  const { t, translateGenre } = useI18n();
  const [mediaType, setMediaType] = useState<'movie' | 'tv'>('movie');
  const [source, setSource] = useState<'catalog' | 'planned'>('catalog');
  const [genre, setGenre] = useState<string>('Все');
  const [minRating, setMinRating] = useState<number | null>(null);
  const [excludeWatched, setExcludeWatched] = useState(true);

  const [picked, setPicked] = useState<MediaItem | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [posterFailed, setPosterFailed] = useState(false);

  const seenIdsRef = useRef<string[]>([]);
  const overlayMouseDownRef = useRef(false);

  useEffect(() => {
    seenIdsRef.current = [];
    setError(null);
    setPicked(null);
    setPosterFailed(false);
  }, [mediaType, source, genre, minRating, excludeWatched]);

  if (!isOpen) return null;

  const plannedForType = plannedItems.filter((r) => {
    if (!r.media) return false;
    return r.media.type === mediaType && (!excludeWatched || !watchedIds.has(r.mediaId));
  });

  const handlePick = async () => {
    setIsLoading(true);
    setError(null);
    setPosterFailed(false);

    try {
      if (source === 'planned') {
        let pool = plannedForType.filter((r) => !seenIdsRef.current.includes(r.mediaId));
        if (pool.length === 0 && plannedForType.length > 0) {
          seenIdsRef.current = [];
          pool = plannedForType;
        }
        if (pool.length === 0) {
          setPicked(null);
          setError(t('random.empty'));
          return;
        }
        const choice = pool[Math.floor(Math.random() * pool.length)].media;
        seenIdsRef.current = [...seenIdsRef.current.slice(-29), choice.id];
        setPicked(choice);
        return;
      }

      const item = await api.media.getRandom({
        type: mediaType,
        genre: genre !== 'Все' ? genre : undefined,
        minRating,
        excludeWatched,
        excludeIds: seenIdsRef.current.slice(-30),
      });

      if (!item) {
        setPicked(null);
        setError(t('random.empty'));
        return;
      }
      seenIdsRef.current = [...seenIdsRef.current.slice(-29), item.id];
      setPicked(item);
    } catch {
      setError(t('random.error'));
    } finally {
      setIsLoading(false);
    }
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
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '620px', maxHeight: '92vh', overflowY: 'auto' }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', marginBottom: '18px' }}>
          <div>
            <h2 style={{
              fontFamily: 'var(--font-heading)',
              fontSize: '22px',
              fontWeight: 800,
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}>
              <Dices size={22} color="var(--accent-soft)" />
              <span>{t('random.title')}</span>
            </h2>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>
              {t('random.subtitle')}
            </p>
          </div>
          <button onClick={onClose} className="btn-icon" aria-label={t('common.close')}>
            <X size={18} />
          </button>
        </div>

        {/* Mandatory Type Selector: Movie OR Series */}
        <div style={{ marginBottom: '14px' }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
            {t('random.typeLabel')}
          </div>
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '8px',
          }}>
            <button
              type="button"
              onClick={() => setMediaType('movie')}
              style={{
                padding: '11px 14px',
                borderRadius: 'var(--radius-md)',
                fontSize: '14px',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                color: mediaType === 'movie' ? '#ffffff' : 'var(--text-secondary)',
                background: mediaType === 'movie'
                  ? 'linear-gradient(135deg, var(--accent) 0%, var(--accent-dark) 100%)'
                  : 'var(--bg-card)',
                border: `1px solid ${mediaType === 'movie' ? 'var(--accent)' : 'var(--border-subtle)'}`,
              }}
            >
              <Film size={16} />
              <span>{t('common.movie')}</span>
            </button>
            <button
              type="button"
              onClick={() => setMediaType('tv')}
              style={{
                padding: '11px 14px',
                borderRadius: 'var(--radius-md)',
                fontSize: '14px',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                color: mediaType === 'tv' ? '#ffffff' : 'var(--text-secondary)',
                background: mediaType === 'tv'
                  ? 'linear-gradient(135deg, var(--accent) 0%, var(--accent-dark) 100%)'
                  : 'var(--bg-card)',
                border: `1px solid ${mediaType === 'tv' ? 'var(--accent)' : 'var(--border-subtle)'}`,
              }}
            >
              <Tv size={16} />
              <span>{t('common.series')}</span>
            </button>
          </div>
        </div>

        {/* Source Selector */}
        <div style={{ marginBottom: '14px' }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
            {t('random.sourceLabel')}
          </div>
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '6px',
            background: 'var(--bg-input)',
            padding: '4px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-subtle)',
          }}>
            <button
              type="button"
              onClick={() => setSource('catalog')}
              style={{
                padding: '8px 10px',
                borderRadius: 'var(--radius-sm)',
                fontSize: '12.5px',
                fontWeight: 600,
                color: source === 'catalog' ? '#ffffff' : 'var(--text-secondary)',
                background: source === 'catalog' ? 'rgba(255, 255, 255, 0.1)' : 'transparent',
              }}
            >
              {t('random.sourceCatalog')}
            </button>
            <button
              type="button"
              onClick={() => setSource('planned')}
              style={{
                padding: '8px 10px',
                borderRadius: 'var(--radius-sm)',
                fontSize: '12.5px',
                fontWeight: 600,
                color: source === 'planned' ? '#ffffff' : 'var(--text-secondary)',
                background: source === 'planned' ? 'rgba(255, 255, 255, 0.1)' : 'transparent',
              }}
            >
              {t('random.sourcePlanned', { count: plannedForType.length })}
            </button>
          </div>
        </div>

        {/* Optional Quick Filters (Catalog mode) */}
        {source === 'catalog' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '16px' }}>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 180px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '5px' }}>
                  {t('random.genreLabel')}
                </label>
                <select
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  style={{
                    width: '100%',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-sm)',
                    color: 'var(--text-primary)',
                    padding: '8px 10px',
                    fontSize: '13px',
                    outline: 'none',
                    cursor: 'pointer',
                  }}
                >
                  {GENRES.map((g) => (
                    <option key={g} value={g} style={{ background: '#111113', color: '#f5f5f7' }}>
                      {translateGenre(g)}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ flex: '1 1 200px' }}>
                <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '5px' }}>
                  {t('random.ratingLabel')}
                </div>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {RATING_OPTIONS.map((val) => {
                    const active = minRating === val;
                    return (
                      <button
                        key={String(val)}
                        type="button"
                        onClick={() => setMinRating(val)}
                        style={{
                          padding: '7px 9px',
                          borderRadius: 'var(--radius-sm)',
                          fontSize: '12px',
                          fontWeight: 600,
                          color: active ? '#ffffff' : 'var(--text-secondary)',
                          background: active ? 'rgba(184, 50, 58, 0.24)' : 'var(--bg-input)',
                          border: `1px solid ${active ? 'var(--accent)' : 'var(--border-subtle)'}`,
                        }}
                      >
                        {val === null ? t('random.ratingAny') : `${val.toFixed(1)}+`}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <label style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '13px',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              userSelect: 'none',
            }}>
              <input
                type="checkbox"
                checked={excludeWatched}
                onChange={(e) => setExcludeWatched(e.target.checked)}
                style={{ accentColor: 'var(--accent)', width: '15px', height: '15px', cursor: 'pointer' }}
              />
              <span>{t('random.hideWatched')}</span>
            </label>
          </div>
        )}

        {/* Result Card */}
        {error && (
          <div style={{
            padding: '12px 14px',
            borderRadius: 'var(--radius-md)',
            background: 'rgba(184, 50, 58, 0.12)',
            border: '1px solid rgba(184, 50, 58, 0.35)',
            color: 'var(--accent-soft)',
            fontSize: '13px',
            marginBottom: '14px',
          }}>
            {error}
          </div>
        )}

        {picked && (
          <div
            className="random-result-card"
            style={{
              display: 'flex',
              gap: '16px',
              padding: '14px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-highlight)',
              marginBottom: '16px',
              animation: 'fadeIn 0.25s ease',
            }}
          >
            <div style={{
              width: '120px',
              flexShrink: 0,
              aspectRatio: '2 / 3',
              borderRadius: 'var(--radius-sm)',
              overflow: 'hidden',
              background: '#141417',
              border: '1px solid var(--border-subtle)',
            }}>
              {!posterFailed && picked.posterUrl ? (
                <img
                  src={picked.posterUrl}
                  alt={picked.titleRu}
                  onError={() => setPosterFailed(true)}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              ) : (
                <div style={{
                  width: '100%',
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '8px',
                  textAlign: 'center',
                }}>
                  <Film size={24} color="var(--accent)" />
                </div>
              )}
            </div>

            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div>
                <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#ffffff', lineHeight: 1.25 }}>
                  {picked.titleRu}
                </h3>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '3px' }}>
                  {[
                    picked.titleOrig && picked.titleOrig !== picked.titleRu ? picked.titleOrig : null,
                    picked.releaseYear > 0 ? String(picked.releaseYear) : null,
                    picked.genres?.slice(0, 3).map(translateGenre).join(', ') || null,
                  ].filter(Boolean).join(' • ')}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                {picked.quality && (
                  <span style={{
                    fontSize: '10.5px',
                    fontWeight: 700,
                    padding: '2px 7px',
                    borderRadius: '4px',
                    background: 'rgba(255, 255, 255, 0.1)',
                    color: '#ffffff',
                  }}>
                    {picked.quality}
                  </span>
                )}
                {picked.ratingKp != null && picked.ratingKp > 0 && (
                  <span className="badge-rating badge-kp">{t('common.kpShort')} {picked.ratingKp}</span>
                )}
                {picked.ratingImdb > 0 && (
                  <span className="badge-rating badge-imdb">
                    <Star size={10} fill="currentColor" />
                    IMDb {picked.ratingImdb}
                  </span>
                )}
                {picked.ratingRt != null && picked.ratingRt > 0 && (
                  <span className="badge-rating badge-rt">RT {picked.ratingRt}%</span>
                )}
              </div>

              {picked.overview && (
                <p style={{
                  fontSize: '12.5px',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.5,
                  display: '-webkit-box',
                  WebkitLineClamp: 3,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}>
                  {picked.overview}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Actions */}
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          {picked ? (
            <>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  onSelectMedia(picked);
                  onClose();
                }}
                style={{ flex: 1, justifyContent: 'center', padding: '12px 18px' }}
              >
                <Play size={17} fill="currentColor" />
                <span>{t('random.watchBtn')}</span>
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={handlePick}
                disabled={isLoading}
                style={{ flex: 1, justifyContent: 'center', padding: '12px 18px' }}
              >
                {isLoading ? <RotateCw size={16} className="spin" /> : <Dices size={17} />}
                <span>{isLoading ? t('random.picking') : t('random.rollAgain')}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn-primary"
              onClick={handlePick}
              disabled={isLoading}
              style={{ width: '100%', justifyContent: 'center', padding: '12px 20px' }}
            >
              {isLoading ? <RotateCw size={16} className="spin" /> : <Dices size={18} />}
              <span>{isLoading ? t('random.picking') : t('random.pickBtn')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

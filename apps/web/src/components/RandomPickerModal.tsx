import React, { useState, useRef, useEffect, useMemo } from 'react';
import { X, Dices, Film, Tv, Play, Star } from 'lucide-react';
import { MediaItem, UserMediaRecord } from '../types.js';
import { useI18n } from '../i18n.js';

interface RandomPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMedia: (item: MediaItem) => void;
  plannedItems: UserMediaRecord[];
  watchedIds?: Set<string>;
}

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
  const [genre, setGenre] = useState<string>('Все');
  const [minRating, setMinRating] = useState<number | null>(null);

  const [picked, setPicked] = useState<MediaItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [posterFailed, setPosterFailed] = useState(false);

  const seenIdsRef = useRef<string[]>([]);
  const overlayMouseDownRef = useRef(false);

  const movieCount = useMemo(
    () => plannedItems.filter((r) => r.media?.type === 'movie').length,
    [plannedItems],
  );
  const tvCount = useMemo(
    () => plannedItems.filter((r) => r.media?.type === 'tv').length,
    [plannedItems],
  );

  // When opening, auto-pick whichever type actually has items if the current type is empty
  useEffect(() => {
    if (!isOpen) return;
    if (mediaType === 'movie' && movieCount === 0 && tvCount > 0) {
      setMediaType('tv');
    } else if (mediaType === 'tv' && tvCount === 0 && movieCount > 0) {
      setMediaType('movie');
    }
  }, [isOpen, movieCount, tvCount, mediaType]);

  const availableGenres = useMemo(() => {
    const set = new Set<string>();
    for (const r of plannedItems) {
      if (r.media?.type !== mediaType) continue;
      for (const g of r.media.genres || []) {
        if (g) set.add(g);
      }
    }
    return ['Все', ...Array.from(set)];
  }, [plannedItems, mediaType]);

  useEffect(() => {
    if (genre !== 'Все' && !availableGenres.includes(genre)) {
      setGenre('Все');
    }
  }, [availableGenres, genre]);

  useEffect(() => {
    seenIdsRef.current = [];
    setError(null);
    setPicked(null);
    setPosterFailed(false);
  }, [mediaType, genre, minRating]);

  if (!isOpen) return null;

  const filteredPool = plannedItems.filter((r) => {
    const m = r.media;
    if (!m || m.type !== mediaType) return false;
    if (watchedIds && watchedIds.has(r.mediaId)) return false;
    if (genre !== 'Все' && !(m.genres || []).some((g) => g.toLowerCase() === genre.toLowerCase())) {
      return false;
    }
    if (minRating !== null) {
      const ratingVal = Math.max(m.ratingKp || 0, m.ratingImdb || 0);
      if (ratingVal < minRating) return false;
    }
    return true;
  });

  const handlePick = () => {
    setError(null);
    setPosterFailed(false);

    if (filteredPool.length === 0) {
      setPicked(null);
      setError(t('random.empty'));
      return;
    }

    let pool = filteredPool.filter((r) => !seenIdsRef.current.includes(r.mediaId));
    if (pool.length === 0) {
      seenIdsRef.current = [];
      pool = filteredPool;
    }

    const choice = pool[Math.floor(Math.random() * pool.length)].media;
    seenIdsRef.current = [...seenIdsRef.current.slice(-29), choice.id];
    setPicked(choice);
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
        style={{ maxWidth: '580px', maxHeight: '92vh', overflowY: 'auto' }}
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
              {t('random.subtitle')} ({t('status.planned')})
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
              disabled={movieCount === 0}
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
                opacity: movieCount === 0 ? 0.45 : 1,
                cursor: movieCount === 0 ? 'not-allowed' : 'pointer',
              }}
            >
              <Film size={16} />
              <span>{t('common.movie')} ({movieCount})</span>
            </button>
            <button
              type="button"
              disabled={tvCount === 0}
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
                opacity: tvCount === 0 ? 0.45 : 1,
                cursor: tvCount === 0 ? 'not-allowed' : 'pointer',
              }}
            >
              <Tv size={16} />
              <span>{t('common.series')} ({tvCount})</span>
            </button>
          </div>
        </div>

        {/* Optional Quick Filters within Plan to Watch */}
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '16px' }}>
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
              {availableGenres.map((g) => (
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
                style={{ flex: 1, justifyContent: 'center', padding: '12px 18px' }}
              >
                <Dices size={17} />
                <span>{t('random.rollAgain')}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn-primary"
              onClick={handlePick}
              disabled={filteredPool.length === 0}
              style={{
                width: '100%',
                justifyContent: 'center',
                padding: '12px 20px',
                opacity: filteredPool.length === 0 ? 0.5 : 1,
                cursor: filteredPool.length === 0 ? 'not-allowed' : 'pointer',
              }}
            >
              <Dices size={18} />
              <span>{t('random.pickBtn')} ({filteredPool.length})</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

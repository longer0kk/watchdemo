import React, { useState, useEffect, useRef } from 'react';
import { Film, Search, Bookmark, Clock, Sparkles, BarChart3, User as UserIcon, LogOut, X } from 'lucide-react';
import { User, MediaItem } from '../types.js';
import { api } from '../services/api.js';
import { useI18n } from '../i18n.js';
import { LanguageSwitcher } from './LanguageSwitcher.js';

interface HeaderProps {
  user: User | null;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenAuth: () => void;
  onSelectMedia: (item: MediaItem) => void;
  onLogout: () => void;
  watchingCount?: number;
}

export const Header: React.FC<HeaderProps> = ({
  user,
  activeTab,
  setActiveTab,
  onOpenAuth,
  onSelectMedia,
  onLogout,
  watchingCount = 0,
}) => {
  const { t } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<MediaItem[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Debounced search с отменой устаревших запросов (AbortController)
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setShowDropdown(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const results = await api.media.search(searchQuery, controller.signal);
        setSearchResults(results);
        setShowDropdown(true);
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          console.error('Ошибка поиска:', err);
        }
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  // Закрытие дропдауна при клике вне
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="app-header" style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      zIndex: 500,
      backgroundColor: 'rgba(9, 9, 11, 0.94)',
      backdropFilter: 'blur(18px)',
      WebkitBackdropFilter: 'blur(18px)',
      borderBottom: '1px solid var(--border-subtle)',
      padding: '0 24px',
      height: '68px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '16px',
    }}>
      {/* Логотип и навигация */}
      <div className="header-left" style={{ display: 'flex', alignItems: 'center', gap: '20px', minWidth: 0, flex: '0 1 auto' }}>
        <div
          onClick={() => { setActiveTab('catalog'); }}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            cursor: 'pointer',
            userSelect: 'none',
            flexShrink: 0,
            whiteSpace: 'nowrap',
          }}
        >
          <div style={{
            width: '38px',
            height: '38px',
            borderRadius: '10px',
            background: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-dark) 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: 'var(--shadow-glow)',
            flexShrink: 0,
          }}>
            <Film size={22} color="#ffffff" />
          </div>
          <span className="header-logo-text" style={{
            fontFamily: 'var(--font-heading)',
            fontSize: '22px',
            fontWeight: 800,
            letterSpacing: '-0.5px',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}>
            <span style={{ color: '#ffffff' }}>Watch</span>{' '}
            <span style={{ color: 'var(--accent-soft)' }}>Demo</span>
          </span>
        </div>

        {/* Навигационные табы */}
        <nav className="header-nav" style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'nowrap', minWidth: 0 }}>
          <button
            onClick={() => setActiveTab('catalog')}
            style={{
              padding: '8px 14px',
              borderRadius: 'var(--radius-sm)',
              fontSize: '14px',
              fontWeight: 500,
              color: activeTab === 'catalog' ? '#ffffff' : 'var(--text-secondary)',
              background: activeTab === 'catalog' ? 'rgba(255, 255, 255, 0.08)' : 'transparent',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            {t('nav.catalog')}
          </button>

          {user && (
            <>
              <button
                className="nav-tab"
                onClick={() => setActiveTab('watching')}
                style={{
                  padding: '8px 14px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '14px',
                  fontWeight: 500,
                  color: activeTab === 'watching' ? '#ffffff' : 'var(--text-secondary)',
                  background: activeTab === 'watching' ? 'rgba(255, 255, 255, 0.08)' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                <Clock size={16} />
                <span className="nav-label">{t('nav.watching')}</span>
                {watchingCount > 0 && (
                  <span style={{
                    background: 'var(--accent)',
                    color: '#ffffff',
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '1px 6px',
                    borderRadius: '10px',
                  }}>
                    {watchingCount}
                  </span>
                )}
              </button>

              <button
                className="nav-tab"
                onClick={() => setActiveTab('planned')}
                style={{
                  padding: '8px 14px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '14px',
                  fontWeight: 500,
                  color: activeTab === 'planned' ? '#ffffff' : 'var(--text-secondary)',
                  background: activeTab === 'planned' ? 'rgba(255, 255, 255, 0.08)' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                <Bookmark size={16} />
                <span className="nav-label">{t('nav.planned')}</span>
              </button>

              <button
                className="nav-tab"
                onClick={() => setActiveTab('releases')}
                style={{
                  padding: '8px 14px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '14px',
                  fontWeight: 500,
                  color: activeTab === 'releases' ? '#ffffff' : 'var(--text-secondary)',
                  background: activeTab === 'releases' ? 'rgba(255, 255, 255, 0.08)' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                <Sparkles size={16} />
                <span className="nav-label">{t('nav.releases')}</span>
              </button>

              <button
                className="nav-tab"
                onClick={() => setActiveTab('stats')}
                style={{
                  padding: '8px 14px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '14px',
                  fontWeight: 500,
                  color: activeTab === 'stats' ? '#ffffff' : 'var(--text-secondary)',
                  background: activeTab === 'stats' ? 'rgba(255, 255, 255, 0.08)' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                <BarChart3 size={16} />
                <span className="nav-label">{t('nav.stats')}</span>
              </button>
            </>
          )}
        </nav>
      </div>

      {/* Живой поисковик */}
      <div className="header-search" ref={searchContainerRef} style={{ flex: '1 1 220px', width: '100%', maxWidth: '380px', minWidth: '160px', position: 'relative' }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          background: 'var(--bg-input)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-md)',
          padding: '8px 14px',
          gap: '10px',
          transition: 'var(--transition)',
        }}>
          <Search size={18} color="var(--text-muted)" />
          <input
            type="text"
            placeholder={t('nav.searchPlaceholder')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => { if (searchResults.length > 0) setShowDropdown(true); }}
            style={{
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--text-primary)',
              fontSize: '14px',
              width: '100%',
              fontFamily: 'inherit',
            }}
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} style={{ color: 'var(--text-muted)' }}>
              <X size={16} />
            </button>
          )}
        </div>

        {/* Выпадающий список результатов */}
        {showDropdown && searchResults.length > 0 && (
          <div style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            left: 0,
            right: 0,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-highlight)',
            borderRadius: 'var(--radius-md)',
            boxShadow: '0 16px 36px rgba(0, 0, 0, 0.85)',
            maxHeight: '380px',
            overflowY: 'auto',
            zIndex: 600,
            padding: '6px',
          }}>
            {searchResults.map((item) => (
              <div
                key={item.id}
                onClick={() => {
                  onSelectMedia(item);
                  setShowDropdown(false);
                  setSearchQuery('');
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '8px 10px',
                  borderRadius: 'var(--radius-sm)',
                  cursor: 'pointer',
                  transition: 'background 0.15s ease',
                }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-card-hover)'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
              >
                <img
                  src={item.posterUrl}
                  alt={item.titleRu}
                  loading="lazy"
                  decoding="async"
                  style={{ width: '38px', height: '54px', objectFit: 'cover', borderRadius: '4px', flexShrink: 0 }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {item.titleRu}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'flex', gap: '8px', marginTop: '2px' }}>
                    <span>{item.releaseYear}</span>
                    <span>•</span>
                    <span style={{ color: 'var(--imdb-color)', fontWeight: 600 }}>IMDb {item.ratingImdb}</span>
                    <span>•</span>
                    <span>{item.type === 'tv' ? t('common.series') : t('common.movie')}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Профиль / Вход */}
      <div className="header-right" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', flex: '0 0 auto', flexShrink: 0 }}>
        <LanguageSwitcher />
        {user ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #374151 0%, #1f2937 100%)',
                border: '1px solid var(--border-highlight)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                fontWeight: 600,
                fontSize: '14px',
                flexShrink: 0,
              }}>
                {user.username.charAt(0).toUpperCase()}
              </div>
              <div className="header-profile-name" style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                  {user.username}
                </span>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  {t('nav.profile')}
                </span>
              </div>
            </div>

            <button
              onClick={onLogout}
              className="btn-icon"
              title={t('nav.logout')}
            >
              <LogOut size={16} />
            </button>
          </div>
        ) : (
          <button onClick={onOpenAuth} className="btn-primary" style={{ padding: '8px 16px', fontSize: '14px' }}>
            <UserIcon size={16} />
            <span>{t('nav.signIn')}</span>
          </button>
        )}
      </div>
    </header>
  );
};

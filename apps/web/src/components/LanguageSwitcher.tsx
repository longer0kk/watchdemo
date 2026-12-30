import React, { useState, useRef, useEffect } from 'react';
import { Globe, Check } from 'lucide-react';
import { UI_LANGUAGES, useI18n } from '../i18n.js';

export const LanguageSwitcher: React.FC = () => {
  const { lang, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const current = UI_LANGUAGES.find((l) => l.code === lang) ?? UI_LANGUAGES[0];

  return (
    <div ref={ref} style={{ position: 'relative', flexShrink: 0 }}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        title={t('common.language')}
        aria-label={t('common.language')}
        style={{
          height: '36px',
          padding: '0 10px',
          borderRadius: 'var(--radius-sm)',
          background: open ? 'rgba(184, 50, 58, 0.14)' : 'var(--bg-card)',
          border: `1px solid ${open ? 'var(--accent)' : 'var(--border-subtle)'}`,
          color: 'var(--text-primary)',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          fontSize: '12px',
          fontWeight: 700,
          letterSpacing: '0.3px',
          cursor: 'pointer',
          whiteSpace: 'nowrap',
        }}
      >
        <Globe size={14} color="var(--accent-soft)" />
        <span>{current.shortLabel}</span>
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            right: 0,
            minWidth: '150px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-highlight)',
            borderRadius: 'var(--radius-md)',
            boxShadow: '0 14px 34px rgba(0, 0, 0, 0.78)',
            padding: '6px',
            zIndex: 700,
            display: 'flex',
            flexDirection: 'column',
            gap: '2px',
          }}
        >
          {UI_LANGUAGES.map((opt) => {
            const active = opt.code === lang;
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => {
                  setLang(opt.code);
                  setOpen(false);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '8px 10px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '13px',
                  fontWeight: active ? 700 : 500,
                  color: active ? '#ffffff' : 'var(--text-secondary)',
                  background: active ? 'rgba(184, 50, 58, 0.22)' : 'transparent',
                  border: active ? '1px solid rgba(184, 50, 58, 0.42)' : '1px solid transparent',
                  cursor: 'pointer',
                  textAlign: 'left',
                  width: '100%',
                }}
              >
                <span>{opt.label}</span>
                {active && <Check size={14} color="var(--accent-soft)" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

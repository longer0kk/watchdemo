import React, { useState } from 'react';
import { Lock, User as UserIcon, Key, Clapperboard } from 'lucide-react';
import { api } from '../services/api.js';
import { User } from '../types.js';
import { useI18n } from '../i18n.js';
import { LanguageSwitcher } from './LanguageSwitcher.js';

interface AuthScreenProps {
  onSuccess: (user: User) => void;
}

// Полноэкранный вход: сайт закрытый, доступ только у авторизованных
export const AuthScreen: React.FC<AuthScreenProps> = ({ onSuccess }) => {
  const { t } = useI18n();
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      if (tab === 'login') {
        const res = await api.auth.login(username, password);
        onSuccess(res.user);
      } else {
        const res = await api.auth.register(username, password, inviteCode);
        onSuccess(res.user);
      }
    } catch (err: any) {
      setError(err.message || t('auth.errorDefault'));
    } finally {
      setIsLoading(false);
    }
  };

  const inputBoxStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    background: 'var(--bg-input)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-md)',
    padding: '12px 14px',
    gap: '10px',
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'radial-gradient(circle at 30% 20%, #191214 0%, var(--bg-main) 62%)',
      padding: '24px',
      position: 'relative',
    }}>
      <div style={{ position: 'absolute', top: '20px', right: '20px' }}>
        <LanguageSwitcher />
      </div>
      <div style={{
        width: '100%',
        maxWidth: '420px',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-lg)',
        padding: '36px 32px',
        boxShadow: '0 24px 80px rgba(0, 0, 0, 0.55)',
      }}>
        {/* Логотип */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginBottom: '8px' }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: 'var(--radius-md)',
            background: 'linear-gradient(135deg, var(--accent) 0%, var(--accent-dark) 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <Clapperboard size={22} color="#ffffff" />
          </div>
          <span style={{ fontFamily: 'var(--font-heading)', fontSize: '26px', fontWeight: 800 }}>
            <span style={{ color: '#ffffff' }}>Watch</span>{' '}
            <span style={{ color: 'var(--accent-soft)' }}>Demo</span>
          </span>
        </div>
        <div style={{ textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)', marginBottom: '26px' }}>
          {t('auth.subtitle')}
        </div>

        {/* Переключатель вкладок */}
        <div style={{
          display: 'flex',
          background: 'var(--bg-input)',
          borderRadius: 'var(--radius-md)',
          padding: '4px',
          marginBottom: '20px',
        }}>
          <button
            type="button"
            onClick={() => { setTab('login'); setError(null); }}
            style={{
              flex: 1,
              padding: '9px 0',
              borderRadius: 'var(--radius-sm)',
              fontSize: '13px',
              fontWeight: 600,
              color: tab === 'login' ? '#ffffff' : 'var(--text-secondary)',
              background: tab === 'login' ? 'var(--accent)' : 'transparent',
              cursor: 'pointer',
            }}
          >
            {t('auth.loginTab')}
          </button>
          <button
            type="button"
            onClick={() => { setTab('register'); setError(null); }}
            style={{
              flex: 1,
              padding: '9px 0',
              borderRadius: 'var(--radius-sm)',
              fontSize: '13px',
              fontWeight: 600,
              color: tab === 'register' ? '#ffffff' : 'var(--text-secondary)',
              background: tab === 'register' ? 'var(--accent)' : 'transparent',
              cursor: 'pointer',
            }}
          >
            {t('auth.registerTab')}
          </button>
        </div>

        {/* Ошибка */}
        {error && (
          <div style={{
            background: 'rgba(239, 68, 68, 0.15)',
            border: '1px solid rgba(239, 68, 68, 0.4)',
            color: '#f87171',
            padding: '10px 14px',
            borderRadius: 'var(--radius-md)',
            fontSize: '13px',
            marginBottom: '16px',
          }}>
            {error}
          </div>
        )}

        {/* Форма */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              {t('auth.username')}
            </label>
            <div style={inputBoxStyle}>
              <UserIcon size={16} color="var(--text-muted)" />
              <input
                type="text"
                required
                autoComplete="username"
                placeholder={t('auth.usernamePlaceholder')}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                style={{ background: 'transparent', border: 'none', outline: 'none', color: 'var(--text-primary)', fontSize: '14px', width: '100%' }}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              {t('auth.password')}
            </label>
            <div style={inputBoxStyle}>
              <Lock size={16} color="var(--text-muted)" />
              <input
                type="password"
                required
                autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                placeholder={tab === 'login' ? t('auth.passwordPlaceholder') : t('auth.passwordMinPlaceholder')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ background: 'transparent', border: 'none', outline: 'none', color: 'var(--text-primary)', fontSize: '14px', width: '100%' }}
              />
            </div>
          </div>

          {tab === 'register' && (
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                {t('auth.inviteCode')}
              </label>
              <div style={inputBoxStyle}>
                <Key size={16} color="var(--accent)" />
                <input
                  type="text"
                  required
                  placeholder="WATCHDEMO-XXXX-XXXX"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  style={{ background: 'transparent', border: 'none', outline: 'none', color: 'var(--text-primary)', fontSize: '14px', width: '100%', textTransform: 'uppercase' }}
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="btn-primary"
            style={{ width: '100%', justifyContent: 'center', padding: '12px 0', marginTop: '10px' }}
          >
            {isLoading ? t('auth.checking') : tab === 'login' ? t('auth.submitLogin') : t('auth.submitRegister')}
          </button>
        </form>
      </div>
    </div>
  );
};

// Watch Demo Control — Main Application

import { api } from './api.js';
import {
  escapeHtml,
  formatBytes,
  formatSeconds,
  formatDate,
  formatDateTime,
  formatRelative,
  getAvatarHue,
  icon,
  toast,
  copyToClipboard,
  openModal,
  closeModal,
  confirmDialog,
} from './dom.js';
import {
  createTimelineChart,
  createDonutChart,
  createHourlyBarChart,
} from './charts.js';

// Состояние приложения
const state = {
  currentAdmin: null,
  activeTab: 'dashboard',
  overview: null,
  healthServices: null,
  healthCheckedAt: null,
  timelineDays: 7,
  timelineData: null,
  activeTimelineMetric: 'all',
  users: [],
  userSearch: '',
  userFilter: 'all', // all | admin | banned | online
  userSort: { field: 'createdAt', desc: true },
  invites: [],
  inviteFilter: 'all', // all | active | used
  inviteSearch: '',
  mediaTotal: 0,
  mediaMovies: 0,
  mediaTv: 0,
  mediaItems: [],
  mediaSearch: '',
  mediaTypeFilter: 'all', // all | movie | tv
  stats: null,
  activityGroup: 'all',
  activityEvents: [],
};

const appContainer = document.getElementById('app');

// ---------------------------------------------------------------------------
// Инициализация
// ---------------------------------------------------------------------------
async function init() {
  try {
    const res = await api.getMe();
    state.currentAdmin = res.user;
    renderLayout();
    loadTab(state.activeTab);
  } catch (err) {
    renderLockout(err.message || 'Доступ заблокирован');
  }
}

function renderLockout(message) {
  appContainer.innerHTML = `
    <div class="lockout">
      <div class="lockout-card card">
        <div class="registration-icon">
          ${icon('shield', 28)}
        </div>
        <h2 style="margin: 0; font-size: 20px;">Доступ ограничен</h2>
        <p style="margin: 0; color: var(--text-muted); font-size: 13px;">${escapeHtml(message)}</p>
        <a href="/" class="btn btn-primary" style="margin-top: 10px;">
          На главную
        </a>
      </div>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// Главный каркас (Sidebar + Main Content Area)
// ---------------------------------------------------------------------------
function renderLayout() {
  const adminName = state.currentAdmin?.username || 'Admin';
  const adminHue = getAvatarHue(adminName);

  appContainer.innerHTML = `
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-logo">
          ${icon('shield', 22)}
        </div>
        <div class="brand-text">
          <div class="brand-title">Watch Demo</div>
          <div class="brand-sub">Control Center</div>
        </div>
      </div>

      <nav class="nav">
        <button class="nav-item ${state.activeTab === 'dashboard' ? 'is-active' : ''}" data-tab="dashboard">
          ${icon('dashboard', 18)}
          <span class="nav-label">Дашборд</span>
        </button>
        <button class="nav-item ${state.activeTab === 'users' ? 'is-active' : ''}" data-tab="users">
          ${icon('users', 18)}
          <span class="nav-label">Пользователи</span>
        </button>
        <button class="nav-item ${state.activeTab === 'invites' ? 'is-active' : ''}" data-tab="invites">
          ${icon('key', 18)}
          <span class="nav-label">Инвайты</span>
        </button>
        <button class="nav-item ${state.activeTab === 'media' ? 'is-active' : ''}" data-tab="media">
          ${icon('film', 18)}
          <span class="nav-label">Медиабаза</span>
        </button>
        <button class="nav-item ${state.activeTab === 'stats' ? 'is-active' : ''}" data-tab="stats">
          ${icon('barChart', 18)}
          <span class="nav-label">Статистика</span>
        </button>
      </nav>

      <div class="sidebar-footer">
        <div class="admin-chip">
          <div class="avatar" style="--avatar-hue: ${adminHue};">
            ${escapeHtml(adminName.charAt(0).toUpperCase())}
          </div>
          <div style="flex: 1; min-width: 0;">
            <div class="admin-chip-name" style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
              ${escapeHtml(adminName)}
            </div>
            <div class="admin-chip-role">Администратор</div>
          </div>
          <a href="/" class="btn btn-ghost btn-icon" title="Перейти на сайт">
            ${icon('externalLink', 16)}
          </a>
        </div>
      </div>
    </aside>

    <main class="main" id="main-content">
      <div class="boot-loader"><span class="spinner"></span></div>
    </main>
  `;

  // Обработчики клика по вкладкам
  appContainer.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      if (tab === state.activeTab) return;
      appContainer.querySelectorAll('.nav-item').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      state.activeTab = tab;
      loadTab(tab);
    });
  });
}

// Переключение вкладок
async function loadTab(tab) {
  const main = document.getElementById('main-content');
  main.innerHTML = '<div class="boot-loader"><span class="spinner"></span></div>';

  try {
    if (tab === 'dashboard') {
      await renderDashboardTab(main);
    } else if (tab === 'users') {
      await renderUsersTab(main);
    } else if (tab === 'invites') {
      await renderInvitesTab(main);
    } else if (tab === 'media') {
      await renderMediaTab(main);
    } else if (tab === 'stats') {
      await renderStatsTab(main);
    }
  } catch (err) {
    main.innerHTML = `
      <div class="card" style="text-align:center; padding: 40px;">
        <p style="color:var(--danger); font-weight:600;">Ошибка загрузки данных</p>
        <p style="color:var(--text-muted); font-size:13px;">${escapeHtml(err.message)}</p>
        <button class="btn btn-primary" id="retry-tab-btn" style="margin-top:12px;">Повторить</button>
      </div>
    `;
    main.querySelector('#retry-tab-btn')?.addEventListener('click', () => loadTab(tab));
  }
}

// ---------------------------------------------------------------------------
// 1. ВКЛАДКА: ДАШБОРД
// ---------------------------------------------------------------------------
async function renderDashboardTab(container) {
  const [overview, timelineRes] = await Promise.all([
    api.getOverview(),
    api.getTimeline(7),
  ]);
  state.overview = overview;
  state.timelineData = timelineRes.timeline;

  const isRegOpen = overview.registrationEnabled;
  const liveSessions = overview.liveSessions || [];

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Обзор системы</h1>
        <p class="page-subtitle">Оперативный мониторинг аккаунтов, активных сессий, интеграций и параметров сервера</p>
      </div>
      <div class="header-actions">
        <button class="btn btn-ghost" id="refresh-dashboard-btn" title="Обновить">
          ${icon('refresh', 16)}
          <span>Обновить</span>
        </button>
      </div>
    </div>

    <!-- Крупный баннер статуса регистрации -->
    <div class="registration-card ${isRegOpen ? 'is-open' : ''}">
      <div class="registration-icon">
        ${icon(isRegOpen ? 'unlock' : 'lock', 26)}
      </div>
      <div class="registration-text">
        <div class="registration-title">
          ${isRegOpen ? 'Регистрация по инвайт-ключам ВКЛЮЧЕНА' : 'Регистрация ПОЛНОСТЬЮ ЗАКРЫТА'}
        </div>
        <div class="registration-desc">
          ${isRegOpen
            ? 'Новые пользователи могут регистрироваться только при наличии валидного инвайт-кода.'
            : 'Регистрация заблокирована для всех. Никто не может создать аккаунт, даже при наличии инвайт-кода.'}
        </div>
      </div>
      <button class="toggle ${isRegOpen ? 'is-on' : ''}" id="quick-toggle-reg" title="Переключить регистрацию"></button>
    </div>

    <!-- Сетка ключевых показателей (KPI) -->
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Всего пользователей</span>
          <div class="kpi-icon">${icon('users', 18)}</div>
        </div>
        <div class="kpi-value">${overview.users.total}</div>
        <div class="kpi-sub">+${overview.users.new7d} за последние 7 дней</div>
      </div>

      <div class="kpi-card tone-success">
        <div class="kpi-top">
          <span class="kpi-label">Онлайн прямо сейчас</span>
          <div class="kpi-icon">${icon('zap', 18)}</div>
        </div>
        <div class="kpi-value">${overview.users.onlineNow}</div>
        <div class="kpi-sub">${overview.users.active24h} активны за 24 ч</div>
      </div>

      <div class="kpi-card tone-info">
        <div class="kpi-top">
          <span class="kpi-label">Инвайты</span>
          <div class="kpi-icon">${icon('key', 18)}</div>
        </div>
        <div class="kpi-value">${overview.invites.active}</div>
        <div class="kpi-sub">активных / ${overview.invites.used} использовано</div>
      </div>

      <div class="kpi-card tone-warning">
        <div class="kpi-top">
          <span class="kpi-label">Просмотры сегодня</span>
          <div class="kpi-icon">${icon('clock', 18)}</div>
        </div>
        <div class="kpi-value">${formatSeconds(overview.watch.todaySeconds)}</div>
        <div class="kpi-sub">${overview.watch.visitorsToday} чел. смотрели сегодня</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Кэш медиа</span>
          <div class="kpi-icon">${icon('film', 18)}</div>
        </div>
        <div class="kpi-value">${overview.media.cached}</div>
        <div class="kpi-sub">${overview.media.trackedRecords} отметок в списках</div>
      </div>

      <div class="kpi-card ${overview.security.failedLogins24h > 5 ? 'tone-danger' : ''}">
        <div class="kpi-top">
          <span class="kpi-label">База данных</span>
          <div class="kpi-icon">${icon('database', 18)}</div>
        </div>
        <div class="kpi-value">${formatBytes(overview.system.dbSizeBytes)}</div>
        <div class="kpi-sub">RAM: ${overview.system.memoryMb} МБ · Uptime: ${Math.round(overview.system.uptimeSeconds / 3600)} ч</div>
      </div>
    </div>

    <!-- Блок 3: «Смотрят прямо сейчас» (Live Sessions) -->
    <div class="card section-block">
      <div class="card-header">
        <div>
          <h3 class="card-title">
            ${icon('play', 18)}
            <span>Смотрят прямо сейчас</span>
            <span class="badge badge-success">${liveSessions.length}</span>
          </h3>
          <div class="card-hint">Активные сессии воспроизведения и недавние пульсы плеера (за последние 30 минут)</div>
        </div>
        <button class="btn btn-sm btn-ghost" id="btn-refresh-live">
          ${icon('refresh', 14)} Обновить сессии
        </button>
      </div>
      <div id="live-sessions-box">
        ${renderLiveSessionsHtml(liveSessions)}
      </div>
    </div>

    <!-- Блок 1: Диагностика внешних API и балансеров (Health Check) -->
    <div class="card section-block">
      <div class="card-header">
        <div>
          <h3 class="card-title">
            ${icon('activity', 18)}
            <span>Статус внешних API и балансеров</span>
          </h3>
          <div class="card-hint" id="health-checked-hint">
            ${state.healthCheckedAt ? `Последняя проверка: ${formatDateTime(state.healthCheckedAt)}` : 'Проверка доступности Alloha, TMDB, Kinopoisk Unofficial и OMDb'}
          </div>
        </div>
        <button class="btn btn-sm btn-primary" id="btn-run-health">
          ${icon('zap', 14)} Проверить соединение
        </button>
      </div>
      <div id="health-services-box">
        ${renderHealthServicesHtml(state.healthServices)}
      </div>
    </div>

    <!-- График за 7 дней и быстрые действия -->
    <div class="grid grid-3">
      <div class="card span-2">
        <div class="card-header">
          <h3 class="card-title">${icon('barChart', 18)} Активность за 7 дней</h3>
          <div class="chips">
            <button class="chip ${state.activeTimelineMetric === 'all' ? 'is-active' : ''}" data-metric="all">Все</button>
            <button class="chip ${state.activeTimelineMetric === 'visitors' ? 'is-active' : ''}" data-metric="visitors">Посетители</button>
            <button class="chip ${state.activeTimelineMetric === 'watchHours' ? 'is-active' : ''}" data-metric="watchHours">Часы</button>
            <button class="chip ${state.activeTimelineMetric === 'registrations' ? 'is-active' : ''}" data-metric="registrations">Регистрации</button>
          </div>
        </div>
        <div id="dashboard-timeline-chart"></div>
      </div>

      <!-- Быстрые действия сервера -->
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">${icon('shield', 18)} Управление системой</h3>
        </div>
        <div class="stack">
          <div class="text-secondary" style="font-size:13px;">
            Быстрые административные операции. Применяются сразу для всего сервиса.
          </div>

          <button class="btn btn-action-row" id="action-clear-cache">
            ${icon('refresh', 18)}
            <div>
              <div style="font-weight:600; color:var(--text);">Очистить весь кэш медиа</div>
              <div class="text-muted text-xs" style="font-weight:normal;">Перезагрузить карточки фильмов из TMDB</div>
            </div>
          </button>

          <button class="btn btn-action-row" id="action-logout-all">
            ${icon('logOut', 18)}
            <div>
              <div style="font-weight:600; color:var(--text);">Сбросить сессии пользователей</div>
              <div class="text-muted text-xs" style="font-weight:normal;">Выйти из всех аккаунтов (кроме вашего)</div>
            </div>
          </button>

          <button class="btn btn-primary" id="action-create-invite">
            ${icon('key', 16)}
            <span>Создать новый инвайт</span>
          </button>
        </div>
      </div>
    </div>
  `;

  // Авто-запуск первой проверки здоровья API в фоне, если еще не проверяли
  if (!state.healthServices) {
    triggerHealthCheck(container);
  }

  // Отрисовка графика
  createTimelineChart(
    container.querySelector('#dashboard-timeline-chart'),
    state.timelineData,
    state.activeTimelineMetric
  );

  // Обработчики метрик графика
  container.querySelectorAll('.chip[data-metric]').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.activeTimelineMetric = chip.dataset.metric;
      container.querySelectorAll('.chip[data-metric]').forEach((c) => c.classList.remove('is-active'));
      chip.classList.add('is-active');
      createTimelineChart(
        container.querySelector('#dashboard-timeline-chart'),
        state.timelineData,
        state.activeTimelineMetric
      );
    });
  });

  // Обновление Live-сессий
  const refreshLiveBtn = container.querySelector('#btn-refresh-live');
  refreshLiveBtn?.addEventListener('click', async () => {
    refreshLiveBtn.disabled = true;
    try {
      const res = await api.getLive();
      const box = container.querySelector('#live-sessions-box');
      if (box) {
        box.innerHTML = renderLiveSessionsHtml(res.sessions || []);
        bindLiveSessionClicks(box);
      }
      toast.info('Список активных сессий обновлен');
    } catch (err) {
      toast.error(err.message);
    } finally {
      refreshLiveBtn.disabled = false;
    }
  });
  bindLiveSessionClicks(container.querySelector('#live-sessions-box'));

  // Кнопка проверки соединения с внешними API
  container.querySelector('#btn-run-health')?.addEventListener('click', () => {
    triggerHealthCheck(container, true);
  });

  // Быстрый тумблер регистрации
  const toggleBtn = container.querySelector('#quick-toggle-reg');
  toggleBtn.addEventListener('click', async () => {
    const nextState = !state.overview.registrationEnabled;
    toggleBtn.disabled = true;
    try {
      await api.setRegistration(nextState);
      state.overview.registrationEnabled = nextState;
      toast.success(nextState ? 'Регистрация открыта (по инвайтам)' : 'Регистрация полностью закрыта');
      renderDashboardTab(container);
    } catch (err) {
      toast.error(err.message);
      toggleBtn.disabled = false;
    }
  });

  // Кнопка обновления
  container.querySelector('#refresh-dashboard-btn').addEventListener('click', () => renderDashboardTab(container));

  // Очистка кэша медиа
  container.querySelector('#action-clear-cache').addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Очистка кэша медиа',
      message: 'Все карточки фильмов в базе SQLite будут удалены. Пользовательские закладки и прогресс сохранятся. Карточки заново загрузятся из TMDB по мере запросов.',
      confirmText: 'Очистить кэш',
      danger: true,
    });
    if (!ok) return;

    try {
      const res = await api.clearCache();
      toast.success(`Кэш очищен. Удалено ${res.removed} карточек.`);
      renderDashboardTab(container);
    } catch (err) {
      toast.error(err.message);
    }
  });

  // Сброс всех сессий
  container.querySelector('#action-logout-all').addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Сброс сессий',
      message: 'Все пользователи будут принудительно разлогинены на всех своих устройствах. Ваша текущая админ-сессия останется активной.',
      confirmText: 'Разлогинить всех',
      danger: true,
    });
    if (!ok) return;

    try {
      await api.logoutAll();
      toast.success('Сессии всех пользователей сброшены');
    } catch (err) {
      toast.error(err.message);
    }
  });

  // Создать инвайт
  container.querySelector('#action-create-invite').addEventListener('click', async () => {
    try {
      const res = await api.createInvites({ count: 1 });
      const code = res.codes[0];
      toast.success(`Инвайт создан: ${code}`);
      copyToClipboard(code);
    } catch (err) {
      toast.error(err.message);
    }
  });
}

function renderLiveSessionsHtml(sessions = []) {
  if (!sessions || sessions.length === 0) {
    return '<div class="empty">Сейчас никто не смотрит фильмы или сериалы в реальном времени</div>';
  }

  return `
    <div class="live-grid">
      ${sessions.map((s) => {
        const pct = s.durationSeconds > 0
          ? Math.min(100, Math.round((s.progressSeconds / s.durationSeconds) * 100))
          : 0;
        const epTag = s.type === 'tv' ? ` · С${s.season || 1}:Э${s.episode || 1}` : '';
        return `
          <div class="live-card is-clickable" data-live-user="${escapeHtml(s.userId)}" title="Открыть профиль ${escapeHtml(s.username)}">
            ${s.posterUrl ? `<img src="${escapeHtml(s.posterUrl)}" class="poster" alt="">` : `<div class="poster"></div>`}
            <div class="live-body">
              <div class="live-user-row">
                <span class="live-username">
                  <span class="health-dot is-ok" style="margin:0; width:8px; height:8px;"></span>
                  ${escapeHtml(s.username)}
                </span>
                <span class="text-muted text-xs">${formatRelative(s.updatedAt)}</span>
              </div>
              <div class="live-media-title">${escapeHtml(s.title || s.mediaId)}</div>
              <div class="live-meta">
                <span>${s.type === 'tv' ? 'Сериал' : 'Фильм'}${epTag}${s.quality ? ` · ${escapeHtml(s.quality)}` : ''}</span>
                <b>${pct}% (${formatSeconds(s.progressSeconds)})</b>
              </div>
              <div class="progress">
                <div class="progress-fill" style="width:${pct}%;"></div>
              </div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function bindLiveSessionClicks(box) {
  if (!box) return;
  box.querySelectorAll('[data-live-user]').forEach((card) => {
    card.addEventListener('click', () => {
      openUserDetailsModal(card.dataset.liveUser);
    });
  });
}

function renderHealthServicesHtml(services) {
  if (!services) {
    return `
      <div class="health-grid">
        <div class="health-item"><div class="skeleton" style="width:100%; height:44px;"></div></div>
        <div class="health-item"><div class="skeleton" style="width:100%; height:44px;"></div></div>
        <div class="health-item"><div class="skeleton" style="width:100%; height:44px;"></div></div>
        <div class="health-item"><div class="skeleton" style="width:100%; height:44px;"></div></div>
      </div>
    `;
  }

  return `
    <div class="health-grid">
      ${services.map((srv) => {
        const dotClass = srv.status === 'ok' ? 'is-ok' : srv.status === 'error' ? 'is-error' : 'is-disabled';
        const statusBadge = srv.status === 'ok'
          ? '<span class="badge badge-success">ОК</span>'
          : srv.status === 'error'
          ? '<span class="badge badge-danger">Ошибка</span>'
          : '<span class="badge badge-warning">Не задан</span>';

        return `
          <div class="health-item">
            <div class="health-dot ${dotClass}"></div>
            <div class="health-info">
              <div class="health-top">
                <span class="health-name">${escapeHtml(srv.name)}</span>
                ${statusBadge}
              </div>
              <div class="health-details">${escapeHtml(srv.details)}</div>
              ${srv.latencyMs != null ? `<div class="health-ping" style="margin-top:4px;">Отклик: ${srv.latencyMs} мс</div>` : ''}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

async function triggerHealthCheck(container, showNotification = false) {
  const btn = container.querySelector('#btn-run-health');
  const box = container.querySelector('#health-services-box');
  const hint = container.querySelector('#health-checked-hint');
  if (btn) btn.disabled = true;

  try {
    const res = await api.getHealth();
    state.healthServices = res.services || [];
    state.healthCheckedAt = res.checkedAt || Date.now();
    if (box) box.innerHTML = renderHealthServicesHtml(state.healthServices);
    if (hint) hint.textContent = `Последняя проверка: ${formatDateTime(state.healthCheckedAt)}`;
    if (showNotification) toast.success('Диагностика внешних API завершена');
  } catch (err) {
    if (showNotification) toast.error(err.message);
  } finally {
    if (btn) btn.disabled = false;
  }
}

// ---------------------------------------------------------------------------
// 2. ВКЛАДКА: ПОЛЬЗОВАТЕЛИ
// ---------------------------------------------------------------------------
async function renderUsersTab(container) {
  const res = await api.getUsers();
  state.users = res.users || [];

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Пользователи</h1>
        <p class="page-subtitle">Всего зарегистрировано: <b>${state.users.length}</b>. Кликните по строке для детального просмотра и управления.</p>
      </div>
      <div class="header-actions">
        <div class="search-box">
          ${icon('search', 16)}
          <input type="text" class="input" id="users-search-input" placeholder="Поиск по логину или инвайту..." value="${escapeHtml(state.userSearch)}">
        </div>
        <div class="chips">
          <button class="chip ${state.userFilter === 'all' ? 'is-active' : ''}" data-ufilter="all">Все (${state.users.length})</button>
          <button class="chip ${state.userFilter === 'online' ? 'is-active' : ''}" data-ufilter="online">Онлайн</button>
          <button class="chip ${state.userFilter === 'admin' ? 'is-active' : ''}" data-ufilter="admin">Админы</button>
          <button class="chip ${state.userFilter === 'banned' ? 'is-active' : ''}" data-ufilter="banned">Заблокированные</button>
        </div>
      </div>
    </div>

    <div class="card card-flush">
      <div class="table-wrap">
        <table class="table" id="users-table">
          <thead>
            <tr>
              <th class="is-sortable" data-sort="username">Пользователь <span class="sort-arrow"></span></th>
              <th class="is-sortable" data-sort="role">Роль <span class="sort-arrow"></span></th>
              <th class="is-sortable" data-sort="createdAt">Регистрация <span class="sort-arrow"></span></th>
              <th class="is-sortable" data-sort="lastSeenAt">Онлайн <span class="sort-arrow"></span></th>
              <th class="is-sortable" data-sort="watchSeconds">Просмотры <span class="sort-arrow"></span></th>
              <th>Инвайт</th>
              <th>Фильмов</th>
              <th>Статус</th>
            </tr>
          </thead>
          <tbody id="users-tbody"></tbody>
        </table>
      </div>
    </div>
  `;

  const tbody = container.querySelector('#users-tbody');
  const searchInput = container.querySelector('#users-search-input');

  const updateTable = () => {
    const q = state.userSearch.trim().toLowerCase();
    const now = Date.now();
    const ONLINE_MS = 5 * 60 * 1000;

    let filtered = state.users.filter((u) => {
      if (q) {
        const matchName = u.username.toLowerCase().includes(q);
        const matchInvite = (u.inviteCode || '').toLowerCase().includes(q);
        if (!matchName && !matchInvite) return false;
      }
      if (state.userFilter === 'admin' && u.role !== 'admin') return false;
      if (state.userFilter === 'banned' && !u.isBanned) return false;
      if (state.userFilter === 'online' && (!u.lastSeenAt || now - u.lastSeenAt > ONLINE_MS)) return false;
      return true;
    });

    filtered.sort((a, b) => {
      const field = state.userSort.field;
      let va = a[field] ?? 0;
      let vb = b[field] ?? 0;
      if (typeof va === 'string') va = va.toLowerCase();
      if (typeof vb === 'string') vb = vb.toLowerCase();
      if (va < vb) return state.userSort.desc ? 1 : -1;
      if (va > vb) return state.userSort.desc ? -1 : 1;
      return 0;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="empty">Пользователи не найдены</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map((u) => {
      const hue = getAvatarHue(u.username);
      const isOnline = Boolean(u.lastSeenAt && now - u.lastSeenAt < ONLINE_MS);
      const watchHours = Math.round(((u.watchSeconds || 0) / 3600) * 10) / 10;

      return `
        <tr class="is-clickable" data-user-id="${escapeHtml(u.id)}">
          <td>
            <div class="cell-user">
              <div class="avatar" style="--avatar-hue: ${hue};">
                ${escapeHtml(u.username.charAt(0).toUpperCase())}
                ${isOnline ? '<span class="online-dot" title="Онлайн"></span>' : ''}
              </div>
              <div>
                <div style="font-weight:600; color:var(--text);">${escapeHtml(u.username)}</div>
                <div class="cell-muted" style="font-size:11px;">ID: ${escapeHtml(u.id.slice(0, 8))}…</div>
              </div>
            </div>
          </td>
          <td>
            ${u.role === 'admin'
              ? '<span class="badge badge-accent">Администратор</span>'
              : '<span class="badge">Пользователь</span>'}
          </td>
          <td class="cell-muted" title="${formatDateTime(u.createdAt)}">
            ${formatDate(u.createdAt)}
          </td>
          <td class="cell-muted" title="${formatDateTime(u.lastSeenAt)}">
            ${isOnline ? '<span style="color:var(--success); font-weight:600;">онлайн</span>' : formatRelative(u.lastSeenAt)}
          </td>
          <td>
            <span style="font-weight:600;">${watchHours} ч</span>
          </td>
          <td>
            ${u.inviteCode ? `<span class="cell-mono">${escapeHtml(u.inviteCode)}</span>` : '<span class="cell-muted">—</span>'}
          </td>
          <td>
            <span class="badge">${u.recordsCount || 0}</span>
          </td>
          <td>
            ${u.isBanned
              ? '<span class="badge badge-danger">Заблокирован</span>'
              : '<span class="badge badge-success">Активен</span>'}
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('tr[data-user-id]').forEach((row) => {
      row.addEventListener('click', () => {
        openUserDetailsModal(row.dataset.userId);
      });
    });
  };

  updateTable();

  let searchTimer;
  searchInput.addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.userSearch = e.target.value;
      updateTable();
    }, 200);
  });

  container.querySelectorAll('.chip[data-ufilter]').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.userFilter = chip.dataset.ufilter;
      container.querySelectorAll('.chip[data-ufilter]').forEach((c) => c.classList.remove('is-active'));
      chip.classList.add('is-active');
      updateTable();
    });
  });

  container.querySelectorAll('th.is-sortable').forEach((th) => {
    th.addEventListener('click', () => {
      const field = th.dataset.sort;
      if (state.userSort.field === field) {
        state.userSort.desc = !state.userSort.desc;
      } else {
        state.userSort.field = field;
        state.userSort.desc = true;
      }
      container.querySelectorAll('th.is-sortable').forEach((t) => {
        t.classList.remove('is-sorted');
        t.querySelector('.sort-arrow').innerHTML = '';
      });
      th.classList.add('is-sorted');
      th.querySelector('.sort-arrow').innerHTML = state.userSort.desc ? '↓' : '↑';
      updateTable();
    });
  });
}

// Карточка пользователя (модалка с полной информацией и действиями)
async function openUserDetailsModal(userId) {
  openModal({
    title: 'Загрузка профиля...',
    body: '<div style="padding: 40px; text-align:center;"><span class="spinner"></span></div>',
  });

  try {
    const details = await api.getUserDetails(userId);
    const u = details.user;
    const isSelf = u.id === state.currentAdmin?.id;
    const hue = getAvatarHue(u.username);
    const now = Date.now();
    const isOnline = Boolean(u.lastSeenAt && now - u.lastSeenAt < 5 * 60 * 1000);

    const bodyHtml = `
      <div class="flex-row" style="gap: 18px;">
        <div class="avatar avatar-lg" style="--avatar-hue: ${hue};">
          ${escapeHtml(u.username.charAt(0).toUpperCase())}
          ${isOnline ? '<span class="online-dot" style="width:16px; height:16px;" title="Онлайн"></span>' : ''}
        </div>
        <div style="flex: 1; min-width: 0;">
          <div class="flex-row" style="gap: 10px;">
            <h2 style="margin: 0; font-size: 22px;">${escapeHtml(u.username)}</h2>
            ${u.isBanned ? '<span class="badge badge-danger">Заблокирован</span>' : '<span class="badge badge-success">Активен</span>'}
            ${u.role === 'admin' ? '<span class="badge badge-accent">Администратор</span>' : '<span class="badge">Пользователь</span>'}
          </div>
          <div class="cell-mono text-muted" style="margin-top:4px;">
            ID: ${escapeHtml(u.id)}
          </div>
        </div>
      </div>

      <!-- Кнопки быстрых действий над пользователем -->
      ${isSelf ? `
        <div class="card" style="background:var(--accent-soft); border-color:rgba(139,108,255,0.3); padding:12px 16px;">
          <span style="font-weight:600; color:#fff;">Это ваш собственный аккаунт.</span> Административные действия над собой отключены в целях безопасности.
        </div>
      ` : `
        <div class="action-bar">
          <button class="btn ${u.isBanned ? 'btn-success' : 'btn-danger'}" id="m-btn-ban">
            ${icon(u.isBanned ? 'check' : 'ban', 16)}
            <span>${u.isBanned ? 'Разблокировать' : 'Заблокировать'}</span>
          </button>

          <button class="btn btn-ghost" id="m-btn-role">
            ${icon('shield', 16)}
            <span>${u.role === 'admin' ? 'Понизить до User' : 'Повысить до Admin'}</span>
          </button>

          <button class="btn btn-ghost" id="m-btn-reset-pw">
            ${icon('key', 16)}
            <span>Сбросить пароль</span>
          </button>

          <button class="btn btn-ghost" id="m-btn-logout">
            ${icon('logOut', 16)}
            <span>Выйти из всех сессий</span>
          </button>

          <button class="btn btn-danger btn-ghost" id="m-btn-delete" style="margin-left:auto;">
            ${icon('trash', 16)}
            <span>Удалить аккаунт</span>
          </button>
        </div>
      `}

      <!-- Сетка основных метаданных -->
      <div class="info-grid">
        <div class="info-cell">
          <div class="info-label">Дата регистрации</div>
          <div class="info-value">${formatDateTime(u.createdAt)}</div>
        </div>
        <div class="info-cell">
          <div class="info-label">Последний онлайн</div>
          <div class="info-value">${isOnline ? '<span style="color:var(--success);">Онлайн</span>' : formatDateTime(u.lastSeenAt)}</div>
        </div>
        <div class="info-cell">
          <div class="info-label">Последний вход</div>
          <div class="info-value">${formatDateTime(u.lastLoginAt)}</div>
        </div>
        <div class="info-cell">
          <div class="info-label">Последний IP</div>
          <div class="info-value cell-mono">${escapeHtml(u.lastIp || '—')}</div>
        </div>
        <div class="info-cell">
          <div class="info-label">Часов просмотра</div>
          <div class="info-value" style="color:var(--accent); font-size:16px;">${Math.round(((u.watchSeconds || 0) / 3600) * 10) / 10} ч</div>
        </div>
        <div class="info-cell">
          <div class="info-label">Инвайт-код</div>
          <div class="info-value cell-mono">${escapeHtml(details.invite?.code || '—')}</div>
        </div>
        <div class="info-cell">
          <div class="info-label">Пригласил</div>
          <div class="info-value">${escapeHtml(details.invite?.createdBy || 'Система')}</div>
        </div>
        <div class="info-cell">
          <div class="info-label">Создал инвайтов</div>
          <div class="info-value">${details.invitesCreated || 0}</div>
        </div>
      </div>

      <!-- Тепловая карта просмотров за 30 дней -->
      <div>
        <h4 class="section-title">Активность за последние 30 дней (просмотры)</h4>
        <div class="heatmap">
          ${details.daily.map((d) => {
            const mins = d.watchMinutes;
            let lvl = '';
            if (mins > 120) lvl = 'lvl-4';
            else if (mins > 60) lvl = 'lvl-3';
            else if (mins > 20) lvl = 'lvl-2';
            else if (mins > 0 || d.isVisited) lvl = 'lvl-1';
            return `<div class="heatmap-cell ${lvl}" title="${escapeHtml(d.day)}: ${mins} мин"></div>`;
          }).join('')}
        </div>
      </div>

      <!-- Фильмы и сериалы пользователя -->
      <div>
        <h4 class="section-title">Медиатека пользователя (${details.records.length})</h4>
        ${details.records.length === 0 ? '<div class="empty">Списки просмотров пусты</div>' : `
          <div style="max-height: 260px; overflow-y: auto;" class="table-wrap">
            <table class="table" style="font-size:13px;">
              <thead>
                <tr>
                  <th>Медиа</th>
                  <th>Статус</th>
                  <th>Позиция</th>
                  <th>Прогресс</th>
                  <th>Обновлено</th>
                </tr>
              </thead>
              <tbody>
                ${details.records.map((r) => {
                  const pct = r.durationSeconds > 0 ? Math.min(100, Math.round((r.progressSeconds / r.durationSeconds) * 100)) : 0;
                  const statusMap = {
                    watching: '<span class="badge badge-accent">Смотрит</span>',
                    completed: '<span class="badge badge-success">Просмотрено</span>',
                    planned: '<span class="badge badge-info">Будет смотреть</span>',
                    dropped: '<span class="badge badge-danger">Брошено</span>',
                  };
                  return `
                    <tr>
                      <td>
                        <div class="flex-row" style="gap:10px; flex-wrap:nowrap;">
                          ${r.posterUrl ? `<img src="${escapeHtml(r.posterUrl)}" class="poster" alt="">` : ''}
                          <div>
                            <div style="font-weight:600;">${escapeHtml(r.title || r.mediaId)}</div>
                            <div class="cell-muted" style="font-size:11px;">${r.type === 'tv' ? 'Сериал' : 'Фильм'}${r.year ? ` · ${r.year}` : ''}</div>
                          </div>
                        </div>
                      </td>
                      <td>${statusMap[r.status] || r.status}</td>
                      <td>${r.type === 'tv' ? `С${r.season} : Э${r.episode}` : '—'}</td>
                      <td style="min-width: 110px;">
                        <div>${pct}% <span class="cell-muted" style="font-size:11px;">(${formatSeconds(r.progressSeconds)})</span></div>
                        <div class="progress"><div class="progress-fill" style="width:${pct}%;"></div></div>
                      </td>
                      <td class="cell-muted">${formatRelative(r.updatedAt)}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>

      <!-- Последние события входа / действий -->
      <div>
        <h4 class="section-title">Журнал последних действий (${details.recentEvents.length})</h4>
        ${details.recentEvents.length === 0 ? '<div class="empty">Событий нет</div>' : `
          <div style="max-height: 180px; overflow-y: auto;" class="table-wrap">
            <table class="table" style="font-size:12px;">
              <thead>
                <tr>
                  <th>Событие</th>
                  <th>IP</th>
                  <th>Детали</th>
                  <th>Время</th>
                </tr>
              </thead>
              <tbody>
                ${details.recentEvents.map((e) => `
                  <tr>
                    <td><span class="badge">${escapeHtml(e.type)}</span></td>
                    <td class="cell-mono">${escapeHtml(e.ip || '—')}</td>
                    <td class="cell-details">${escapeHtml(e.details || '—')}</td>
                    <td class="cell-muted">${formatDateTime(e.createdAt)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>
    `;

    closeModal();
    const modal = openModal({
      title: `Пользователь: ${u.username}`,
      body: bodyHtml,
      size: 'lg',
    });

    if (!isSelf) {
      modal.querySelector('#m-btn-ban')?.addEventListener('click', async () => {
        const next = !u.isBanned;
        try {
          await api.banUser(u.id, next);
          toast.success(next ? 'Пользователь заблокирован' : 'Пользователь разблокирован');
          closeModal();
          if (state.activeTab === 'users') renderUsersTab(document.getElementById('main-content'));
        } catch (err) {
          toast.error(err.message);
        }
      });

      modal.querySelector('#m-btn-role')?.addEventListener('click', async () => {
        const nextRole = u.role === 'admin' ? 'user' : 'admin';
        const ok = await confirmDialog({
          title: 'Смена роли',
          message: `Вы уверены, что хотите назначить роль "${nextRole}" пользователю ${u.username}?`,
          confirmText: 'Изменить роль',
        });
        if (!ok) return;

        try {
          await api.setRole(u.id, nextRole);
          toast.success(`Роль обновлена на: ${nextRole}`);
          closeModal();
          if (state.activeTab === 'users') renderUsersTab(document.getElementById('main-content'));
        } catch (err) {
          toast.error(err.message);
        }
      });

      modal.querySelector('#m-btn-reset-pw')?.addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: 'Сброс пароля',
          message: `Пароль пользователя ${u.username} будет сброшен и все его сессии будут завершены. Будет сгенерирован временный пароль.`,
          confirmText: 'Сбросить пароль',
          danger: true,
        });
        if (!ok) return;

        try {
          const res = await api.resetPassword(u.id);
          const tempPw = res.temporaryPassword;

          openModal({
            title: 'Новый временный пароль',
            body: `
              <p style="margin:0 0 12px; color:var(--text-secondary);">
                Пароль для пользователя <b>${escapeHtml(u.username)}</b> успешно изменен. Скопируйте и передайте его пользователю:
              </p>
              <div class="secret-box">
                <span id="temp-pw-val">${escapeHtml(tempPw)}</span>
                <button class="btn btn-sm btn-primary" id="copy-temp-pw-btn">
                  ${icon('copy', 14)} Копировать
                </button>
              </div>
            `,
            footer: '<button class="btn btn-primary modal-close-btn">Готово</button>',
            size: 'sm',
          });

          document.querySelector('#copy-temp-pw-btn')?.addEventListener('click', (e) => {
            copyToClipboard(tempPw, e.currentTarget);
          });
          document.querySelector('.modal-close-btn')?.addEventListener('click', closeModal);
        } catch (err) {
          toast.error(err.message);
        }
      });

      modal.querySelector('#m-btn-logout')?.addEventListener('click', async () => {
        try {
          await api.logoutUser(u.id);
          toast.success('Все активные сессии пользователя завершены');
        } catch (err) {
          toast.error(err.message);
        }
      });

      modal.querySelector('#m-btn-delete')?.addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: 'Удаление аккаунта',
          message: `ВНИМАНИЕ: Аккаунт ${u.username} будет навсегда удален вместе со всей историей просмотров, закладками и метками! Это действие нельзя отменить.`,
          confirmText: 'УДАЛИТЬ АККАУНТ',
          danger: true,
        });
        if (!ok) return;

        try {
          await api.deleteUser(u.id);
          toast.success(`Пользователь ${u.username} удален`);
          closeModal();
          if (state.activeTab === 'users') renderUsersTab(document.getElementById('main-content'));
        } catch (err) {
          toast.error(err.message);
        }
      });
    }
  } catch (err) {
    closeModal();
    toast.error(err.message);
  }
}

// ---------------------------------------------------------------------------
// 3. ВКЛАДКА: ИНВАЙТЫ
// ---------------------------------------------------------------------------
async function renderInvitesTab(container) {
  const res = await api.getInvites();
  state.invites = res.invites || [];
  const isRegOpen = Boolean(res.registrationEnabled);

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Инвайты и регистрация</h1>
        <p class="page-subtitle">Генерация ключей доступа, аудит активаций и глобальное управление регистрацией</p>
      </div>
    </div>

    <!-- Крупный тумблер регистрации -->
    <div class="registration-card ${isRegOpen ? 'is-open' : ''}">
      <div class="registration-icon">
        ${icon(isRegOpen ? 'unlock' : 'lock', 26)}
      </div>
      <div class="registration-text">
        <div class="registration-title">
          ${isRegOpen ? 'Регистрация по инвайт-ключам РАЗРЕШЕНА' : 'Регистрация ПОЛНОСТЬЮ ЗАКРЫТА'}
        </div>
        <div class="registration-desc">
          ${isRegOpen
            ? 'Пользователи могут зарегистрироваться, если у них есть неиспользованный инвайт-код.'
            : 'Создание новых аккаунтов заблокировано на уровне сервера. Ни один инвайт не сработает.'}
        </div>
      </div>
      <button class="toggle ${isRegOpen ? 'is-on' : ''}" id="toggle-reg-mode"></button>
    </div>

    <!-- Блок генерации новых инвайтов -->
    <div class="card section-block">
      <div class="card-header">
        <h3 class="card-title">${icon('key', 18)} Создать новые инвайты</h3>
      </div>
      <div class="flex-row">
        <button class="btn btn-primary" id="btn-gen-1">
          ${icon('zap', 16)} Создать 1 инвайт
        </button>
        <button class="btn btn-ghost" id="btn-gen-5">
          + Сгенерировать 5 штук
        </button>
        <button class="btn btn-ghost" id="btn-gen-10">
          + Сгенерировать 10 штук
        </button>
        <div class="divider-v"></div>
        <div class="flex-row" style="flex: 1; min-width: 240px; flex-wrap: nowrap;">
          <input type="text" class="input" id="custom-invite-input" placeholder="Или введите свой код (например: VIP-FRIEND)..." maxlength="32" style="text-transform:uppercase;">
          <button class="btn btn-ghost" id="btn-create-custom">Создать</button>
        </div>
      </div>
    </div>

    <!-- Таблица инвайтов с фильтрацией -->
    <div class="card card-flush">
      <div class="card-toolbar">
        <div class="chips">
          <button class="chip ${state.inviteFilter === 'all' ? 'is-active' : ''}" data-ifilter="all">Все (${state.invites.length})</button>
          <button class="chip ${state.inviteFilter === 'active' ? 'is-active' : ''}" data-ifilter="active">Активные</button>
          <button class="chip ${state.inviteFilter === 'used' ? 'is-active' : ''}" data-ifilter="used">Использованные</button>
        </div>
        <div class="search-box">
          ${icon('search', 16)}
          <input type="text" class="input" id="invites-search" placeholder="Поиск по коду или логину..." value="${escapeHtml(state.inviteSearch)}">
        </div>
      </div>

      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Инвайт-код</th>
              <th>Статус</th>
              <th>Создан</th>
              <th>Кем создан</th>
              <th>Кем использован</th>
              <th>Дата активации</th>
              <th style="text-align:right;">Действия</th>
            </tr>
          </thead>
          <tbody id="invites-tbody"></tbody>
        </table>
      </div>
    </div>
  `;

  const tbody = container.querySelector('#invites-tbody');
  const searchInput = container.querySelector('#invites-search');

  const updateInvitesTable = () => {
    const q = state.inviteSearch.trim().toLowerCase();
    let filtered = state.invites.filter((inv) => {
      if (q) {
        const matchCode = inv.code.toLowerCase().includes(q);
        const matchUser = (inv.usedBy || '').toLowerCase().includes(q);
        const matchCreator = (inv.createdBy || '').toLowerCase().includes(q);
        if (!matchCode && !matchUser && !matchCreator) return false;
      }
      if (state.inviteFilter === 'active' && inv.isUsed) return false;
      if (state.inviteFilter === 'used' && !inv.isUsed) return false;
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty">Инвайт-коды не найдены</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map((inv) => {
      const isUsed = Boolean(inv.isUsed);
      return `
        <tr>
          <td>
            <div class="flex-row" style="gap: 8px; flex-wrap: nowrap;">
              <span class="cell-mono" style="font-weight:700; color:var(--text); font-size:13.5px;">${escapeHtml(inv.code)}</span>
              <button class="btn btn-ghost btn-sm btn-icon copy-invite-btn" data-code="${escapeHtml(inv.code)}" title="Копировать код">
                ${icon('copy', 14)}
              </button>
            </div>
          </td>
          <td>
            ${isUsed
              ? '<span class="badge">Использован</span>'
              : '<span class="badge badge-success">Активен</span>'}
          </td>
          <td class="cell-muted">${formatDate(inv.createdAt)}</td>
          <td>${escapeHtml(inv.createdBy || 'Система')}</td>
          <td>
            ${inv.usedBy
              ? `<span style="font-weight:600; color:var(--text);">${escapeHtml(inv.usedBy)}</span>`
              : '<span class="cell-muted">—</span>'}
          </td>
          <td class="cell-muted">${inv.usedAt ? formatDateTime(inv.usedAt) : '—'}</td>
          <td style="text-align:right;">
            ${!isUsed ? `
              <button class="btn btn-ghost btn-sm btn-danger del-invite-btn" data-code="${escapeHtml(inv.code)}" title="Отозвать код">
                ${icon('trash', 14)} Отозвать
              </button>
            ` : '—'}
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('.copy-invite-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        copyToClipboard(btn.dataset.code, e.currentTarget);
      });
    });

    tbody.querySelectorAll('.del-invite-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const code = btn.dataset.code;
        try {
          await api.deleteInvite(code);
          toast.success(`Инвайт ${code} удален`);
          renderInvitesTab(container);
        } catch (err) {
          toast.error(err.message);
        }
      });
    });
  };

  updateInvitesTable();

  searchInput.addEventListener('input', (e) => {
    state.inviteSearch = e.target.value;
    updateInvitesTable();
  });

  container.querySelectorAll('.chip[data-ifilter]').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.inviteFilter = chip.dataset.ifilter;
      container.querySelectorAll('.chip[data-ifilter]').forEach((c) => c.classList.remove('is-active'));
      chip.classList.add('is-active');
      updateInvitesTable();
    });
  });

  const toggleBtn = container.querySelector('#toggle-reg-mode');
  toggleBtn.addEventListener('click', async () => {
    const nextState = !isRegOpen;
    toggleBtn.disabled = true;
    try {
      await api.setRegistration(nextState);
      toast.success(nextState ? 'Регистрация открыта' : 'Регистрация закрыта');
      renderInvitesTab(container);
    } catch (err) {
      toast.error(err.message);
      toggleBtn.disabled = false;
    }
  });

  const handleGenerate = async (count) => {
    try {
      const res = await api.createInvites({ count });
      if (count === 1) {
        copyToClipboard(res.codes[0]);
        toast.success(`Инвайт создан и скопирован: ${res.codes[0]}`);
      } else {
        toast.success(`Создано ${res.codes.length} инвайт-кодов`);
      }
      renderInvitesTab(container);
    } catch (err) {
      toast.error(err.message);
    }
  };

  container.querySelector('#btn-gen-1').addEventListener('click', () => handleGenerate(1));
  container.querySelector('#btn-gen-5').addEventListener('click', () => handleGenerate(5));
  container.querySelector('#btn-gen-10').addEventListener('click', () => handleGenerate(10));

  const customInput = container.querySelector('#custom-invite-input');
  container.querySelector('#btn-create-custom').addEventListener('click', async () => {
    const code = customInput.value.trim().toUpperCase();
    if (!code || code.length < 4) {
      toast.error('Код должен быть от 4 символов');
      return;
    }
    try {
      await api.createInvites({ code });
      toast.success(`Инвайт создан: ${code}`);
      copyToClipboard(code);
      renderInvitesTab(container);
    } catch (err) {
      toast.error(err.message);
    }
  });
}

// ---------------------------------------------------------------------------
// 4. ВКЛАДКА: МЕДИАБАЗА (КЭШ КАТАЛОГА SQLite — Блок 2)
// ---------------------------------------------------------------------------
async function renderMediaTab(container) {
  const res = await api.getMedia({
    search: state.mediaSearch,
    type: state.mediaTypeFilter,
    limit: 120,
  });

  state.mediaTotal = res.totalCached || 0;
  state.mediaMovies = res.moviesCached || 0;
  state.mediaTv = res.tvCached || 0;
  state.mediaItems = res.items || [];

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Медиабаза и кэш каталога</h1>
        <p class="page-subtitle">
          В кэше SQLite: <b>${state.mediaTotal}</b> тайтлов (Фильмов: <b>${state.mediaMovies}</b> · Сериалов: <b>${state.mediaTv}</b>).
          Принудительное обновление метаданных, рейтингов КП/IMDb и качества потока.
        </p>
      </div>
    </div>

    <!-- Добавление / обновление карточки по TMDB ID -->
    <div class="card section-block">
      <div class="card-header">
        <div>
          <h3 class="card-title">${icon('plus', 18)} Добавить или обновить тайтл по TMDB ID</h3>
          <div class="card-hint">Загружает карточку из TMDB, синхронизирует реальные рейтинги Кинопоиска / IMDb / RT и проверяет плеер Alloha</div>
        </div>
      </div>
      <div class="flex-row">
        <select class="select" id="add-media-type" style="width: 160px;">
          <option value="movie">Фильм (movie)</option>
          <option value="tv">Сериал (tv)</option>
        </select>
        <input
          type="number"
          class="input"
          id="add-media-tmdbid"
          placeholder="Введите TMDB ID (например: 693134 или 106379)..."
          style="flex: 1; min-width: 240px;"
        >
        <button class="btn btn-primary" id="btn-fetch-tmdb">
          ${icon('refresh', 16)}
          <span>Загрузить и обновить метаданные</span>
        </button>
      </div>
    </div>

    <!-- Таблица кэша медиа -->
    <div class="card card-flush">
      <div class="card-toolbar">
        <div class="chips">
          <button class="chip ${state.mediaTypeFilter === 'all' ? 'is-active' : ''}" data-mtype="all">Все (${state.mediaTotal})</button>
          <button class="chip ${state.mediaTypeFilter === 'movie' ? 'is-active' : ''}" data-mtype="movie">Фильмы (${state.mediaMovies})</button>
          <button class="chip ${state.mediaTypeFilter === 'tv' ? 'is-active' : ''}" data-mtype="tv">Сериалы (${state.mediaTv})</button>
        </div>
        <div class="search-box">
          ${icon('search', 16)}
          <input type="text" class="input" id="media-search-input" placeholder="Поиск по названию, TMDB, KP или IMDb ID..." value="${escapeHtml(state.mediaSearch)}">
        </div>
      </div>

      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Тайтл</th>
              <th>Тип / Год</th>
              <th>Внешние ID</th>
              <th>Рейтинги</th>
              <th>Качество</th>
              <th>В списках</th>
              <th>Обновлено</th>
              <th style="text-align:right;">Действия</th>
            </tr>
          </thead>
          <tbody id="media-tbody">
            ${renderMediaRowsHtml(state.mediaItems)}
          </tbody>
        </table>
      </div>
    </div>
  `;

  bindMediaTableEvents(container);

  // Поиск по кэшу медиа
  const searchInput = container.querySelector('#media-search-input');
  let searchTimer;
  searchInput.addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(async () => {
      state.mediaSearch = e.target.value;
      try {
        const updated = await api.getMedia({
          search: state.mediaSearch,
          type: state.mediaTypeFilter,
          limit: 120,
        });
        state.mediaItems = updated.items || [];
        const tbody = container.querySelector('#media-tbody');
        if (tbody) {
          tbody.innerHTML = renderMediaRowsHtml(state.mediaItems);
          bindMediaRowButtons(container);
        }
      } catch (err) {
        toast.error(err.message);
      }
    }, 250);
  });

  // Фильтр по типу (все / фильмы / сериалы)
  container.querySelectorAll('.chip[data-mtype]').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.mediaTypeFilter = chip.dataset.mtype;
      renderMediaTab(container);
    });
  });

  // Ручное добавление / обновление по TMDB ID
  const fetchBtn = container.querySelector('#btn-fetch-tmdb');
  const tmdbInput = container.querySelector('#add-media-tmdbid');
  const typeSelect = container.querySelector('#add-media-type');

  fetchBtn.addEventListener('click', async () => {
    const tmdbId = Number(tmdbInput.value.trim());
    const type = typeSelect.value;
    if (!tmdbId || tmdbId <= 0) {
      toast.error('Укажите корректный числовой TMDB ID');
      return;
    }

    fetchBtn.disabled = true;
    try {
      const res = await api.refreshMedia({ tmdbId, type });
      toast.success(`Синхронизировано: ${res.item.titleRu} (${res.item.releaseYear})`);
      tmdbInput.value = '';
      renderMediaTab(container);
    } catch (err) {
      toast.error(err.message);
    } finally {
      fetchBtn.disabled = false;
    }
  });
}

function renderMediaRowsHtml(items = []) {
  if (!items || items.length === 0) {
    return '<tr><td colspan="8" class="empty">Карточки в кэше не найдены</td></tr>';
  }

  return items.map((m) => {
    const kpBadge = m.ratingKp ? `<span class="rating-pill kp" title="Кинопоиск">КП ${m.ratingKp}</span>` : '';
    const imdbBadge = m.ratingImdb ? `<span class="rating-pill imdb">${escapeHtml(m.ratingSource || 'Оценка')} ${m.ratingImdb}</span>` : '';
    const rtBadge = m.ratingRt ? `<span class="rating-pill rt" title="Rotten Tomatoes">RT ${m.ratingRt}%</span>` : '';

    return `
      <tr>
        <td>
          <div class="flex-row" style="gap: 12px; flex-wrap: nowrap;">
            ${m.posterUrl ? `<img src="${escapeHtml(m.posterUrl)}" class="poster" alt="">` : '<div class="poster"></div>'}
            <div style="max-width: 280px;">
              <div style="font-weight:650; color:var(--text); overflow:hidden; text-overflow:ellipsis;">${escapeHtml(m.titleRu)}</div>
              <div class="cell-muted" style="font-size:11.5px; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(m.titleOrig || m.id)}</div>
            </div>
          </div>
        </td>
        <td>
          <span class="badge ${m.type === 'tv' ? 'badge-accent' : 'badge-info'}">${m.type === 'tv' ? 'Сериал' : 'Фильм'}</span>
          <span class="cell-muted" style="margin-left:6px;">${m.releaseYear || '—'}</span>
        </td>
        <td class="cell-mono" style="font-size:11.5px;">
          <div>TMDB: <b>${m.tmdbId || '—'}</b></div>
          <div class="text-muted">KP: ${m.kpId || '—'} · ${escapeHtml(m.imdbId || '—')}</div>
        </td>
        <td>
          <div class="rating-pills">
            ${kpBadge || imdbBadge || rtBadge ? `${kpBadge}${imdbBadge}${rtBadge}` : '<span class="cell-muted">Нет рейтингов</span>'}
          </div>
        </td>
        <td>
          ${m.quality
            ? `<span class="badge ${m.quality.includes('2160') ? 'badge-success' : ''}">${escapeHtml(m.quality)}</span>`
            : '<span class="cell-muted">—</span>'}
        </td>
        <td>
          <span class="badge">${m.usersCount || 0} чел.</span>
        </td>
        <td class="cell-muted">${formatRelative(m.updatedAt)}</td>
        <td style="text-align:right;">
          <div class="flex-row" style="justify-content:flex-end; gap:6px; flex-wrap:nowrap;">
            <button class="btn btn-ghost btn-sm refresh-media-btn" data-id="${escapeHtml(m.id)}" title="Обновить метаданные, рейтинги и качество">
              ${icon('refresh', 14)} Обновить
            </button>
            <button class="btn btn-ghost btn-sm btn-danger delete-media-btn" data-id="${escapeHtml(m.id)}" title="Удалить из кэша">
              ${icon('trash', 14)}
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function bindMediaTableEvents(container) {
  bindMediaRowButtons(container);
}

function bindMediaRowButtons(container) {
  const tbody = container.querySelector('#media-tbody');
  if (!tbody) return;

  tbody.querySelectorAll('.refresh-media-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      btn.disabled = true;
      btn.classList.add('is-spinning');
      try {
        const res = await api.refreshMedia({ id });
        toast.success(`Обновлено: ${res.item.titleRu}`);
        renderMediaTab(container);
      } catch (err) {
        toast.error(err.message);
        btn.disabled = false;
        btn.classList.remove('is-spinning');
      }
    });
  });

  tbody.querySelectorAll('.delete-media-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      try {
        await api.deleteMedia(id);
        toast.success(`Карточка ${id} удалена из кэша`);
        renderMediaTab(container);
      } catch (err) {
        toast.error(err.message);
      }
    });
  });
}

// ---------------------------------------------------------------------------
// 5. ВКЛАДКА: СТАТИСТИКА
// ---------------------------------------------------------------------------
async function renderStatsTab(container) {
  const [stats, timelineRes, activityRes] = await Promise.all([
    api.getStats(),
    api.getTimeline(state.timelineDays),
    api.getActivity(state.activityGroup),
  ]);
  state.stats = stats;
  state.timelineData = timelineRes.timeline;
  state.activityEvents = activityRes.events || [];

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Аналитика и статистика</h1>
        <p class="page-subtitle">Динамика просмотров, популярность медиа и системный журнал безопасности</p>
      </div>
      <div class="header-actions">
        <div class="chips">
          <button class="chip ${state.timelineDays === 7 ? 'is-active' : ''}" data-days="7">7 дней</button>
          <button class="chip ${state.timelineDays === 30 ? 'is-active' : ''}" data-days="30">30 дней</button>
          <button class="chip ${state.timelineDays === 90 ? 'is-active' : ''}" data-days="90">90 дней</button>
        </div>
      </div>
    </div>

    <!-- Большой график динамики -->
    <div class="card section-block">
      <div class="card-header">
        <h3 class="card-title">${icon('barChart', 18)} Динамика аудитории и просмотров</h3>
        <div class="chips">
          <button class="chip ${state.activeTimelineMetric === 'all' ? 'is-active' : ''}" data-statmetric="all">Все</button>
          <button class="chip ${state.activeTimelineMetric === 'visitors' ? 'is-active' : ''}" data-statmetric="visitors">Посетители</button>
          <button class="chip ${state.activeTimelineMetric === 'watchHours' ? 'is-active' : ''}" data-statmetric="watchHours">Часы просмотра</button>
          <button class="chip ${state.activeTimelineMetric === 'registrations' ? 'is-active' : ''}" data-statmetric="registrations">Регистрации</button>
          <button class="chip ${state.activeTimelineMetric === 'logins' ? 'is-active' : ''}" data-statmetric="logins">Входы</button>
          <button class="chip ${state.activeTimelineMetric === 'failedLogins' ? 'is-active' : ''}" data-statmetric="failedLogins">Ошибки входа</button>
        </div>
      </div>
      <div id="stats-timeline-chart"></div>
    </div>

    <!-- Топ медиа и распределение по статусам -->
    <div class="grid grid-2">
      <!-- Топ фильмов/сериалов -->
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">${icon('film', 18)} Топ-10 контента по добавлениям</h3>
        </div>
        ${stats.topMedia.length === 0 ? '<div class="empty">Пока нет данных о просмотрах</div>' : `
          <div class="list">
            ${stats.topMedia.map((m, idx) => `
              <div class="list-row">
                <div class="list-rank">${idx + 1}</div>
                ${m.posterUrl ? `<img src="${escapeHtml(m.posterUrl)}" class="poster" alt="">` : ''}
                <div class="list-main">
                  <div class="list-title">${escapeHtml(m.title || m.mediaId)}</div>
                  <div class="list-sub">${m.type === 'tv' ? 'Сериал' : 'Фильм'}${m.year ? ` · ${m.year}` : ''}</div>
                </div>
                <div style="text-align:right;">
                  <div class="list-value">${m.users} чел.</div>
                  <div class="list-sub">${m.completed || 0} досмотрели</div>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </div>

      <!-- Donut диаграмма статусов и активность по часам -->
      <div class="stack">
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">${icon('clock', 18)} Распределение статусов медиа</h3>
          </div>
          <div id="status-donut-chart"></div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">${icon('zap', 18)} Активность входов по часам суток (30 дней)</h3>
          </div>
          <div id="hourly-activity-chart"></div>
        </div>
      </div>
    </div>

    <!-- Журнал событий (Activity Log) -->
    <div class="card card-flush">
      <div class="card-toolbar">
        <h3 class="card-title" style="margin: 0;">${icon('shield', 18)} Журнал системных событий</h3>
        <div class="chips">
          <button class="chip ${state.activityGroup === 'all' ? 'is-active' : ''}" data-agroup="all">Все</button>
          <button class="chip ${state.activityGroup === 'auth' ? 'is-active' : ''}" data-agroup="auth">Входы / Регистрации</button>
          <button class="chip ${state.activityGroup === 'security' ? 'is-active' : ''}" data-agroup="security">Безопасность</button>
          <button class="chip ${state.activityGroup === 'admin' ? 'is-active' : ''}" data-agroup="admin">Действия админа</button>
        </div>
      </div>

      <div class="table-wrap">
        <table class="table" style="font-size:12.5px;">
          <thead>
            <tr>
              <th>Событие</th>
              <th>Пользователь</th>
              <th>IP-адрес</th>
              <th>Подробности</th>
              <th>Время</th>
            </tr>
          </thead>
          <tbody id="activity-tbody">
            ${state.activityEvents.length === 0 ? '<tr><td colspan="5" class="empty">Событий не найдено</td></tr>' : state.activityEvents.map((ev) => {
              const isSecurity = ev.type === 'login_failed' || ev.type === 'login_blocked';
              const isAdmin = ev.type.startsWith('admin_');
              const badgeClass = isSecurity ? 'badge-danger' : isAdmin ? 'badge-accent' : 'badge';

              return `
                <tr>
                  <td><span class="badge ${badgeClass}">${escapeHtml(ev.type)}</span></td>
                  <td>
                    ${ev.username ? `<b>${escapeHtml(ev.username)}</b>` : '<span class="cell-muted">—</span>'}
                  </td>
                  <td class="cell-mono">${escapeHtml(ev.ip || '—')}</td>
                  <td class="cell-details">${escapeHtml(ev.details || '—')}</td>
                  <td class="cell-muted">${formatDateTime(ev.createdAt)}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  // Отрисовка графиков
  createTimelineChart(
    container.querySelector('#stats-timeline-chart'),
    state.timelineData,
    state.activeTimelineMetric
  );

  // Статусы контента для Donut
  const statusColorMap = {
    watching: { label: 'Смотрят сейчас', color: '#8b6cff' },
    completed: { label: 'Просмотрено', color: '#2fd6a3' },
    planned: { label: 'В планах', color: '#4fc3ff' },
    dropped: { label: 'Брошено', color: '#ff5f7e' },
  };
  const donutSegments = (stats.statuses || []).map((s) => ({
    label: statusColorMap[s.status]?.label || s.status,
    value: s.count,
    color: statusColorMap[s.status]?.color || '#a3a3b8',
  }));
  createDonutChart(container.querySelector('#status-donut-chart'), donutSegments);

  // Почасовая активность
  createHourlyBarChart(container.querySelector('#hourly-activity-chart'), stats.loginsByHour || []);

  // Переключение периода (7, 30, 90 дней)
  container.querySelectorAll('.chip[data-days]').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.timelineDays = Number(chip.dataset.days);
      renderStatsTab(container);
    });
  });

  // Переключение метрик графика
  container.querySelectorAll('.chip[data-statmetric]').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.activeTimelineMetric = chip.dataset.statmetric;
      container.querySelectorAll('.chip[data-statmetric]').forEach((c) => c.classList.remove('is-active'));
      chip.classList.add('is-active');
      createTimelineChart(
        container.querySelector('#stats-timeline-chart'),
        state.timelineData,
        state.activeTimelineMetric
      );
    });
  });

  // Фильтр журнала активности
  container.querySelectorAll('.chip[data-agroup]').forEach((chip) => {
    chip.addEventListener('click', async () => {
      state.activityGroup = chip.dataset.agroup;
      container.querySelectorAll('.chip[data-agroup]').forEach((c) => c.classList.remove('is-active'));
      chip.classList.add('is-active');
      try {
        const res = await api.getActivity(state.activityGroup);
        state.activityEvents = res.events || [];
        const tbody = container.querySelector('#activity-tbody');
        if (state.activityEvents.length === 0) {
          tbody.innerHTML = '<tr><td colspan="5" class="empty">Событий не найдено</td></tr>';
        } else {
          tbody.innerHTML = state.activityEvents.map((ev) => {
            const isSecurity = ev.type === 'login_failed' || ev.type === 'login_blocked';
            const isAdmin = ev.type.startsWith('admin_');
            const badgeClass = isSecurity ? 'badge-danger' : isAdmin ? 'badge-accent' : 'badge';
            return `
              <tr>
                <td><span class="badge ${badgeClass}">${escapeHtml(ev.type)}</span></td>
                <td>${ev.username ? `<b>${escapeHtml(ev.username)}</b>` : '<span class="cell-muted">—</span>'}</td>
                <td class="cell-mono">${escapeHtml(ev.ip || '—')}</td>
                <td class="cell-details">${escapeHtml(ev.details || '—')}</td>
                <td class="cell-muted">${formatDateTime(ev.createdAt)}</td>
              </tr>
            `;
          }).join('');
        }
      } catch (err) {
        toast.error(err.message);
      }
    });
  });
}

// Запуск приложения
init();

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  Film,
  Flame,
  History,
  PlayCircle,
  TrendingUp,
  Tv,
} from 'lucide-react';
import { api } from '../services/api.js';
import { useI18n } from '../i18n.js';
import { DailyStatPoint, SeriesForecastItem, UserStatsData } from '../types.js';

interface StatsViewProps {
  onSelectMedia: (mediaId: string) => void;
}

type PeriodDays = 7 | 14 | 30 | 'all';
type PaceMode = 'auto' | 1 | 2 | 3;

const DAY_MS = 24 * 60 * 60 * 1000;

function pluralize(count: number, one: string, few: string, many: string): string {
  const abs = Math.abs(count) % 100;
  const mod10 = abs % 10;
  if (abs >= 11 && abs <= 19) return many;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}

function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  if (safe < 60) return `${safe} сек`;
  const totalMinutes = Math.round(safe / 60);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins} мин`;
  if (mins === 0) return `${hours} ч`;
  return `${hours} ч ${mins} мин`;
}

function formatMinutesShort(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins} мин`;
  if (mins === 0) return `${hours} ч`;
  return `${hours} ч ${mins} мин`;
}

function formatTimecode(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const MONTH_LABELS = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];

function getHeatmapLevelClass(point: DailyStatPoint): string {
  const sec = point.watchSeconds;
  if (sec <= 0 && point.episodesCount === 0 && point.moviesCount === 0) return 'level-0';
  if (sec < 1800) return 'level-1';
  if (sec < 5400) return 'level-2';
  if (sec < 10800) return 'level-3';
  return 'level-4';
}

function formatDayHeader(dayKey: string): string {
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const yesterdayDate = new Date(now.getTime() - DAY_MS);
  const yesterdayKey = `${yesterdayDate.getFullYear()}-${String(yesterdayDate.getMonth() + 1).padStart(2, '0')}-${String(yesterdayDate.getDate()).padStart(2, '0')}`;

  if (dayKey === todayKey) return 'Сегодня';
  if (dayKey === yesterdayKey) return 'Вчера';

  const d = new Date(`${dayKey}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dayKey;
  return d.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

function formatForecastDate(dayKey: string): string {
  const d = new Date(`${dayKey}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dayKey;
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}

function formatClockTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

function toLocalDayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const PosterThumb: React.FC<{
  posterUrl?: string;
  title: string;
  type: 'movie' | 'tv';
  width: number;
  height: number;
}> = ({ posterUrl, title, type, width, height }) => {
  const [failed, setFailed] = useState(false);
  if (!posterUrl || failed) {
    return (
      <div style={{
        width: `${width}px`,
        height: `${height}px`,
        borderRadius: 'var(--radius-sm)',
        background: 'linear-gradient(135deg, #1f1f2b 0%, #121218 100%)',
        border: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}>
        {type === 'tv' ? <Tv size={18} color="var(--accent)" /> : <Film size={18} color="var(--accent)" />}
      </div>
    );
  }
  return (
    <img
      src={posterUrl}
      alt={title}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      style={{
        width: `${width}px`,
        height: `${height}px`,
        objectFit: 'cover',
        borderRadius: 'var(--radius-sm)',
        border: '1px solid var(--border-subtle)',
        flexShrink: 0,
      }}
    />
  );
};

export const StatsView: React.FC<StatsViewProps> = ({ onSelectMedia }) => {
  const { t } = useI18n();
  const [days, setDays] = useState<PeriodDays>(30);
  const [paceModes, setPaceModes] = useState<Record<string, PaceMode>>({});
  const [hoveredDay, setHoveredDay] = useState<DailyStatPoint | null>(null);
  const [data, setData] = useState<UserStatsData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const heatmapScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);
    api.tracking.getStats(days, controller.signal)
      .then((res) => {
        setData(res);
        setHoveredDay(res.heatmap?.[res.heatmap.length - 1] ?? res.daily[res.daily.length - 1] ?? null);
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          setError(err?.message || 'Не удалось загрузить статистику');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [days]);

  useEffect(() => {
    if (heatmapScrollRef.current && data?.heatmap?.length) {
      heatmapScrollRef.current.scrollLeft = heatmapScrollRef.current.scrollWidth;
    }
  }, [data?.heatmap]);

  const heatmapWeeks = useMemo(() => {
    const list = data?.heatmap ?? [];
    const weeks: DailyStatPoint[][] = [];
    for (let i = 0; i < list.length; i += 7) {
      weeks.push(list.slice(i, i + 7));
    }
    return weeks;
  }, [data?.heatmap]);

  const monthLabelsByWeek = useMemo(() => {
    const map = new Map<number, string>();
    let prevMonth = -1;
    heatmapWeeks.forEach((week, idx) => {
      if (!week[0]) return;
      const m = new Date(`${week[0].day}T12:00:00`).getMonth();
      if (idx === 0) {
        const nextMonth = heatmapWeeks[1]?.[0]
          ? new Date(`${heatmapWeeks[1][0].day}T12:00:00`).getMonth()
          : m;
        if (m === nextMonth) {
          map.set(idx, MONTH_LABELS[m]);
        }
        prevMonth = m;
      } else if (m !== prevMonth) {
        map.set(idx, MONTH_LABELS[m]);
        prevMonth = m;
      }
    });
    return map;
  }, [heatmapWeeks]);

  const activeYearDays = useMemo(() => {
    return (data?.heatmap ?? []).filter((d) => d.watchSeconds > 0 || d.episodesCount > 0 || d.moviesCount > 0).length;
  }, [data?.heatmap]);

  const computeForecast = (item: SeriesForecastItem) => {
    const mode: PaceMode = paceModes[item.mediaId] ?? 'auto';
    if (item.remainingEpisodes === 0) {
      return {
        mode,
        daysLeft: 0,
        finishDate: null as string | null,
        paceLabel: 'Все вышедшие серии просмотрены',
      };
    }

    if (mode !== 'auto') {
      if (item.remainingMinutes !== null && item.remainingMinutes > 0) {
        const minutesPerDay = mode * item.avgEpisodeMinutes;
        const daysLeft = Math.max(1, Math.ceil(item.remainingMinutes / minutesPerDay));
        return {
          mode,
          daysLeft,
          finishDate: toLocalDayKey(Date.now() + daysLeft * DAY_MS),
          paceLabel: `При темпе ${mode} ${pluralize(mode, 'серия', 'серии', 'серий')}/день (~${formatMinutesShort(minutesPerDay)}/день)`,
        };
      }
      return {
        mode,
        daysLeft: null,
        finishDate: null,
        paceLabel: 'Нет данных о количестве серий',
      };
    }

    const paceLabel = item.watchMinutesPerDay
      ? `По вашему среднему времени: ~${formatMinutesShort(item.watchMinutesPerDay)}/день${item.episodesPerDay ? ` (~${item.episodesPerDay} сер./день)` : ''}`
      : 'Недостаточно истории — выберите темп ниже';

    return {
      mode,
      daysLeft: item.estimatedDaysLeft,
      finishDate: item.estimatedFinishDate,
      paceLabel,
    };
  };

  if (isLoading && !data) {
    return (
      <div style={{ textAlign: 'center', padding: '80px 20px', color: 'var(--text-muted)' }}>
        Подсчитываем вашу статистику просмотров...
      </div>
    );
  }

  if (error && !data) {
    return (
      <div style={{
        textAlign: 'center',
        padding: '60px 20px',
        background: 'var(--bg-card)',
        borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--border-subtle)',
        color: 'var(--text-secondary)',
      }}>
        {error}
      </div>
    );
  }

  if (!data) return null;

  const { summary, heatmap, seriesForecasts, historyDays } = data;
  const activeDay = hoveredDay ?? heatmap[heatmap.length - 1] ?? null;

  return (
    <div className="stats-page" style={{ animation: 'fadeIn 0.25s ease', paddingBottom: '64px' }}>
      {/* Заголовок и переключатель периода */}
      <div className="stats-header" style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '16px',
        flexWrap: 'wrap',
        marginBottom: '24px',
      }}>
        <div>
          <h1 className="stats-title" style={{
            fontFamily: 'var(--font-heading)',
            fontSize: '30px',
            fontWeight: 800,
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
          }}>
            <BarChart3 size={28} color="var(--accent)" />
            <span>{t('stats.title')}</span>
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            История просмотров, точки остановки, темп по дням и прогноз окончания сериалов
          </p>
        </div>

        <div className="stats-period-tabs" style={{
          display: 'inline-flex',
          background: 'var(--bg-card)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-md)',
          padding: '4px',
          gap: '4px',
        }}>
          {([
            { value: 7, label: '7 дней' },
            { value: 14, label: '14 дней' },
            { value: 30, label: '30 дней' },
            { value: 'all', label: t('stats.allTime') },
          ] as Array<{ value: PeriodDays; label: string }>).map((opt) => {
            const active = days === opt.value;
            return (
              <button
                key={String(opt.value)}
                type="button"
                className="stats-period-btn"
                onClick={() => setDays(opt.value)}
                style={{
                  padding: '7px 14px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '13px',
                  fontWeight: 600,
                  background: active ? 'var(--accent)' : 'transparent',
                  color: active ? '#ffffff' : 'var(--text-secondary)',
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI-карточки */}
      <div className="stats-kpi-grid">
        <div className="stats-kpi-card">
          <div className="stats-kpi-label">
            <PlayCircle size={15} color="var(--accent)" />
            <span>Сегодня</span>
          </div>
          <div className="stats-kpi-value">
            {summary.todayEpisodes > 0
              ? `${summary.todayEpisodes} ${pluralize(summary.todayEpisodes, 'серия', 'серии', 'серий')}`
              : summary.todayWatchSeconds > 0
                ? formatDuration(summary.todayWatchSeconds)
                : '0 мин'}
          </div>
          <div className="stats-kpi-sub">
            {summary.todayEpisodes > 0
              ? `${formatDuration(summary.todayWatchSeconds)}${summary.todayMovies > 0 ? ` · ${summary.todayMovies} ${pluralize(summary.todayMovies, 'фильм', 'фильма', 'фильмов')}` : ''}`
              : summary.todayWatchSeconds > 0
                ? (summary.todayMovies > 0
                    ? `${summary.todayMovies} ${pluralize(summary.todayMovies, 'фильм', 'фильма', 'фильмов')} · Активный день`
                    : 'Активный день (серии фиксируются с нового эпизода)')
                : 'Сегодня просмотров ещё не было'}
          </div>
        </div>

        <div className="stats-kpi-card">
          <div className="stats-kpi-label">
            <Clock size={15} color="var(--green)" />
            <span>{summary.days === 'all' ? 'За всё время' : `За ${summary.days} дней`}</span>
          </div>
          <div className="stats-kpi-value">
            {formatDuration(summary.periodWatchSeconds)}
          </div>
          <div className="stats-kpi-sub">
            {summary.periodEpisodes} {pluralize(summary.periodEpisodes, 'серия', 'серии', 'серий')}
            {summary.periodMovies > 0 ? ` · ${summary.periodMovies} ${pluralize(summary.periodMovies, 'фильм', 'фильма', 'фильмов')}` : ''}
            {summary.activeDaysInPeriod > 0 ? ` · ${summary.activeDaysInPeriod} акт. дн.` : ''}
          </div>
        </div>

        <div className="stats-kpi-card">
          <div className="stats-kpi-label">
            <TrendingUp size={15} color="var(--imdb-color)" />
            <span>Средний темп</span>
          </div>
          <div className="stats-kpi-value">
            {summary.avgDailyWatchSeconds > 0 ? `${formatDuration(summary.avgDailyWatchSeconds)} / дн` : '—'}
          </div>
          <div className="stats-kpi-sub">
            {summary.avgEpisodesPerActiveDay > 0
              ? `~${summary.avgEpisodesPerActiveDay} ${pluralize(Math.round(summary.avgEpisodesPerActiveDay), 'серия', 'серии', 'серий')} в день просмотра`
              : 'Появится после первых просмотров'}
          </div>
        </div>

        <div className="stats-kpi-card">
          <div className="stats-kpi-label">
            <Flame size={15} color="var(--kp-color)" />
            <span>Всего просмотрено</span>
          </div>
          <div className="stats-kpi-value">
            {formatDuration(summary.totalWatchSeconds)}
          </div>
          <div className="stats-kpi-sub">
            {summary.streakDays > 0
              ? `Серия: ${summary.streakDays} ${pluralize(summary.streakDays, 'день', 'дня', 'дней')} подряд`
              : 'Начните смотреть для серии дней'}
          </div>
        </div>
      </div>

      {/* Теплокарта активности по дням (как на GitHub) */}
      <section className="stats-section-card" style={{ marginBottom: '24px' }}>
        <div className="stats-section-header">
          <div>
            <h2 className="stats-section-title">
              <Calendar size={18} color="var(--accent)" />
              <span>Активность за год</span>
            </h2>
            {activeDay && (
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                <strong style={{ color: 'var(--text-primary)' }}>{formatForecastDate(activeDay.day)}</strong>
                {' · '}
                {activeDay.watchSeconds > 0 ? formatDuration(activeDay.watchSeconds) : '0 мин'}
                {' · '}
                {activeDay.episodesCount} {pluralize(activeDay.episodesCount, 'серия', 'серии', 'серий')}
                {activeDay.moviesCount > 0 ? ` · ${activeDay.moviesCount} ${pluralize(activeDay.moviesCount, 'фильм', 'фильма', 'фильмов')}` : ''}
              </div>
            )}
          </div>
        </div>

        <div className="stats-heatmap-scroll" ref={heatmapScrollRef}>
          <div className="stats-heatmap-body">
            <div className="stats-hm-weekdays">
              <span>Пн</span>
              <span />
              <span>Ср</span>
              <span />
              <span>Пт</span>
              <span />
              <span />
            </div>

            <div className="stats-hm-grid-wrap">
              <div
                className="stats-hm-months"
                style={{ gridTemplateColumns: `repeat(${Math.max(1, heatmapWeeks.length)}, minmax(0, 1fr))` }}
              >
                {heatmapWeeks.map((_, idx) => (
                  <span key={idx} className="stats-hm-month-label">
                    {monthLabelsByWeek.get(idx) ?? ''}
                  </span>
                ))}
              </div>

              <div
                className="stats-hm-weeks"
                style={{ gridTemplateColumns: `repeat(${Math.max(1, heatmapWeeks.length)}, minmax(0, 1fr))` }}
              >
                {heatmapWeeks.map((week, wIdx) => (
                  <div key={wIdx} className="stats-hm-week">
                    {week.map((point) => {
                      const levelClass = getHeatmapLevelClass(point);
                      const isSelected = activeDay?.day === point.day;
                      const timeLabel = point.watchSeconds > 0 ? formatDuration(point.watchSeconds) : '0 мин';
                      const epLabel = `${point.episodesCount} ${pluralize(point.episodesCount, 'серия', 'серии', 'серий')}`;
                      const moviesLabel = point.moviesCount > 0
                        ? `, ${point.moviesCount} ${pluralize(point.moviesCount, 'фильм', 'фильма', 'фильмов')}`
                        : '';
                      const tooltip = `${formatForecastDate(point.day)}: ${timeLabel}, ${epLabel}${moviesLabel}`;

                      return (
                        <button
                          key={point.day}
                          type="button"
                          onMouseEnter={() => setHoveredDay(point)}
                          onFocus={() => setHoveredDay(point)}
                          onClick={() => setHoveredDay(point)}
                          className={`stats-hm-cell ${levelClass} ${isSelected ? 'selected' : ''}`}
                          title={tooltip}
                          aria-label={tooltip}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="stats-hm-footer">
          <span>
            Активных дней за год: <strong style={{ color: 'var(--text-primary)' }}>{activeYearDays}</strong>
            {summary.streakDays > 0 && (
              <> · Текущая серия: <strong style={{ color: 'var(--accent)' }}>{summary.streakDays} {pluralize(summary.streakDays, 'день', 'дня', 'дней')}</strong></>
            )}
          </span>

          <div className="stats-hm-legend">
            <span>Меньше</span>
            <span className="stats-hm-legend-box level-0" />
            <span className="stats-hm-legend-box level-1" />
            <span className="stats-hm-legend-box level-2" />
            <span className="stats-hm-legend-box level-3" />
            <span className="stats-hm-legend-box level-4" />
            <span>Больше</span>
          </div>
        </div>
      </section>

      {/* Прогноз окончания сериалов */}
      <section className="stats-section-card" style={{ marginBottom: '24px' }}>
        <div className="stats-section-header">
          <div>
            <h2 className="stats-section-title">
              <Tv size={18} color="var(--accent)" />
              <span>Прогноз окончания сериалов</span>
            </h2>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '3px' }}>
              Расчёт по вашему среднему времени просмотра и оставшемуся хронометражу серий из списка «Смотрю»
            </p>
          </div>
        </div>

        {seriesForecasts.length === 0 ? (
          <div style={{
            padding: '28px 16px',
            textAlign: 'center',
            color: 'var(--text-muted)',
            fontSize: '13px',
            border: '1px dashed var(--border-highlight)',
            borderRadius: 'var(--radius-md)',
          }}>
            Сейчас нет сериалов в списке «Смотрю». Начните просмотр любого сериала, и здесь появится прогноз окончания.
          </div>
        ) : (
          <div className="stats-forecast-grid">
            {seriesForecasts.map((item) => {
              const forecast = computeForecast(item);
              const stopText = item.durationSeconds > 0
                ? `${formatTimecode(item.progressSeconds)} / ${formatTimecode(item.durationSeconds)}`
                : item.progressSeconds > 0
                  ? formatTimecode(item.progressSeconds)
                  : 'Начато';

              return (
                <div key={item.mediaId} className="stats-forecast-card">
                  <div className="stats-forecast-top" style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                    <div onClick={() => onSelectMedia(item.mediaId)} style={{ cursor: 'pointer' }}>
                      <PosterThumb posterUrl={item.posterUrl} title={item.titleRu} type="tv" width={58} height={86} />
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        onClick={() => onSelectMedia(item.mediaId)}
                        style={{
                          fontSize: '15px',
                          fontWeight: 700,
                          color: 'var(--text-primary)',
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {item.titleRu}
                      </div>

                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '3px' }}>
                        Остановились: <strong style={{ color: '#ffffff' }}>С{item.currentSeason}:Э{item.currentEpisode}</strong>
                        {' · '}
                        {stopText}
                        {item.translationName ? ` · ${item.translationName}` : ''}
                      </div>

                      {item.totalEpisodes !== null && item.completedEpisodes !== null && item.remainingEpisodes !== null ? (
                        <div style={{ marginTop: '10px' }}>
                          <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: '12px',
                            color: 'var(--text-secondary)',
                            marginBottom: '5px',
                            gap: '8px',
                          }}>
                            <span>
                              Пройдено {item.completedEpisodes} из {item.totalEpisodes} серий
                              {item.remainingEpisodes > 0 && item.remainingMinutes !== null
                                ? ` · осталось ${item.remainingEpisodes} (~${formatMinutesShort(item.remainingMinutes)})`
                                : ''}
                            </span>
                            <span style={{ color: 'var(--accent)', fontWeight: 700 }}>
                              {item.seriesProgressPercent}%
                            </span>
                          </div>
                          <div style={{
                            width: '100%',
                            height: '5px',
                            background: 'rgba(255, 255, 255, 0.1)',
                            borderRadius: '3px',
                            overflow: 'hidden',
                          }}>
                            <div style={{
                              width: `${item.seriesProgressPercent ?? 0}%`,
                              height: '100%',
                              background: 'linear-gradient(90deg, var(--accent-dark) 0%, var(--accent-soft) 100%)',
                              borderRadius: '3px',
                            }} />
                          </div>
                        </div>
                      ) : (
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '8px' }}>
                          Количество сезонов и серий пока не загружено — откройте страницу сериала для синхронизации.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Прогноз и симулятор темпа */}
                  <div className="stats-forecast-bottom" style={{
                    marginTop: '12px',
                    paddingTop: '12px',
                    borderTop: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    flexWrap: 'wrap',
                  }}>
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: 700, color: '#ffffff' }}>
                        {forecast.daysLeft === 0
                          ? 'Сериал досмотрен до последней вышедшей серии'
                          : forecast.finishDate && forecast.daysLeft
                            ? `Закончите ~${formatForecastDate(forecast.finishDate)} (через ${forecast.daysLeft} ${pluralize(forecast.daysLeft, 'день', 'дня', 'дней')})`
                            : 'Прогноз пока недоступен'}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {forecast.paceLabel}
                      </div>
                    </div>

                    {item.remainingEpisodes !== 0 && item.remainingMinutes !== null && (
                      <div className="stats-pace-buttons" style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                        {([
                          { key: 'auto', label: 'Авто' },
                          { key: 1, label: '1 сер/д' },
                          { key: 2, label: '2 сер/д' },
                          { key: 3, label: '3 сер/д' },
                        ] as Array<{ key: PaceMode; label: string }>).map((opt) => {
                          const selected = forecast.mode === opt.key;
                          return (
                            <button
                              key={String(opt.key)}
                              type="button"
                              onClick={() => setPaceModes((prev) => ({ ...prev, [item.mediaId]: opt.key }))}
                              style={{
                                padding: '4px 8px',
                                borderRadius: 'var(--radius-sm)',
                                fontSize: '11px',
                                fontWeight: 600,
                                background: selected ? 'var(--accent)' : 'var(--bg-input)',
                                color: selected ? '#ffffff' : 'var(--text-secondary)',
                                border: `1px solid ${selected ? 'var(--accent)' : 'var(--border-subtle)'}`,
                              }}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Детальная история просмотров по дням */}
      <section className="stats-section-card">
        <div className="stats-section-header">
          <div>
            <h2 className="stats-section-title">
              <History size={18} color="var(--accent)" />
              <span>История просмотров</span>
            </h2>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '3px' }}>
              {summary.days === 'all'
                ? 'Что, когда и до какого момента вы смотрели за всё время'
                : `Что, когда и до какого момента вы смотрели за последние ${summary.days} дней`}
            </p>
          </div>
        </div>

        {historyDays.length === 0 ? (
          <div style={{
            padding: '32px 16px',
            textAlign: 'center',
            color: 'var(--text-muted)',
            fontSize: '13px',
            border: '1px dashed var(--border-highlight)',
            borderRadius: 'var(--radius-md)',
          }}>
            {summary.days === 'all'
              ? 'За всё время записей в истории пока нет. Запустите любой фильм или сериал в плеере — прогресс появится здесь автоматически.'
              : `За последние ${summary.days} дней записей в истории пока нет. Запустите любой фильм или сериал в плеере — прогресс появится здесь автоматически.`}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {historyDays.map((group) => (
              <div key={group.day}>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  marginBottom: '10px',
                  paddingBottom: '6px',
                  borderBottom: '1px solid var(--border-subtle)',
                  flexWrap: 'wrap',
                }}>
                  <span style={{ fontSize: '14px', fontWeight: 700, color: '#ffffff' }}>
                    {formatDayHeader(group.day)}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    {group.episodesCount > 0 && (
                      <span>{group.episodesCount} {pluralize(group.episodesCount, 'серия', 'серии', 'серий')}</span>
                    )}
                    {group.moviesCount > 0 && (
                      <span>{group.moviesCount} {pluralize(group.moviesCount, 'фильм', 'фильма', 'фильмов')}</span>
                    )}
                    {group.totalWatchSeconds > 0 && (
                      <span style={{ color: 'var(--accent)', fontWeight: 600 }}>
                        {formatDuration(group.totalWatchSeconds)}
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {group.items.map((entry, index) => {
                    const stopLabel = entry.durationSeconds > 0
                        ? `Остановились на ${formatTimecode(entry.progressSeconds)} / ${formatTimecode(entry.durationSeconds)} (${entry.percent}%)`
                        : entry.progressSeconds > 0
                          ? `Остановились на ${formatTimecode(entry.progressSeconds)}`
                          : entry.isCompleted ? 'Время просмотра неизвестно' : 'Начато';

                    return (
                      <div
                        key={`${group.day}_${entry.mediaId}_${entry.season}_${entry.episode}_${index}`}
                        className="stats-history-row"
                        onClick={() => onSelectMedia(entry.mediaId)}
                      >
                        <PosterThumb
                          posterUrl={entry.posterUrl}
                          title={entry.titleRu}
                          type={entry.type}
                          width={42}
                          height={62}
                        />

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="stats-history-title-row" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{
                              fontSize: '14px',
                              fontWeight: 700,
                              color: 'var(--text-primary)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              maxWidth: '100%',
                            }}>
                              {entry.titleRu}
                            </span>

                            <span style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              padding: '2px 7px',
                              borderRadius: '4px',
                              background: entry.type === 'tv' ? 'rgba(184, 50, 58, 0.16)' : 'rgba(255, 255, 255, 0.08)',
                              color: entry.type === 'tv' ? 'var(--accent-soft)' : 'var(--text-secondary)',
                              flexShrink: 0,
                            }}>
                              {entry.type === 'tv' ? `S${entry.season}:E${entry.episode}` : t('common.movie')}
                            </span>

                            {entry.isCompleted && (
                              <span style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                fontSize: '11px',
                                fontWeight: 700,
                                color: 'var(--green)',
                              }}>
                                <CheckCircle2 size={12} />
                                <span>Завершено</span>
                              </span>
                            )}
                          </div>

                          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '3px' }}>
                            {stopLabel}
                          </div>

                          <div style={{
                            marginTop: '6px',
                            width: '100%',
                            maxWidth: '280px',
                            height: '3px',
                            background: 'rgba(255, 255, 255, 0.08)',
                            borderRadius: '2px',
                            overflow: 'hidden',
                          }}>
                            <div style={{
                              width: `${entry.percent}%`,
                              height: '100%',
                              background: entry.isCompleted ? 'var(--green)' : 'var(--accent)',
                              borderRadius: '2px',
                            }} />
                          </div>
                        </div>

                        <div className="stats-history-meta">
                          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>
                            {formatClockTime(entry.lastWatchedAt)}
                          </span>
                          {entry.watchSeconds > 0 && (
                            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                              +{formatDuration(entry.watchSeconds)}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

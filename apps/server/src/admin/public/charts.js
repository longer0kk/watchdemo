// Watch Demo Control — Pure SVG Charts (Zero Dependencies, CSP-compliant)

import { escapeHtml } from './dom.js';

function getBezierPath(points) {
  if (points.length < 2) return '';
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? 0 : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function createTimelineChart(container, data = [], selectedMetric = 'all') {
  if (!container) return;
  container.innerHTML = '';

  if (!data || data.length === 0) {
    container.innerHTML = '<div class="empty">Нет данных за выбранный период</div>';
    return;
  }

  const width = 820;
  const height = 250;
  const padding = { top: 22, right: 20, bottom: 36, left: 48 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  // Определение метрик для отрисовки
  const METRIC_CONFIG = {
    visitors: { label: 'Посетители', color: '#8b6cff', unit: '' },
    watchHours: { label: 'Часов просмотра', color: '#2fd6a3', unit: ' ч' },
    registrations: { label: 'Регистрации', color: '#ffb84d', unit: '' },
    logins: { label: 'Входы', color: '#4f9dff', unit: '' },
    failedLogins: { label: 'Ошибки входа', color: '#ff5f7e', unit: '' },
  };

  const activeMetrics = selectedMetric === 'all'
    ? ['visitors', 'watchHours', 'registrations']
    : [selectedMetric];

  // Поиск максимума для шкалы Y
  let maxY = 1;
  data.forEach((row) => {
    activeMetrics.forEach((m) => {
      const val = Number(row[m]) || 0;
      if (val > maxY) maxY = val;
    });
  });
  maxY = Math.max(4, Math.ceil((maxY * 1.15) / 4) * 4);

  const getX = (i) => padding.left + (i / Math.max(1, data.length - 1)) * chartW;
  const getY = (val) => padding.top + chartH - (val / maxY) * chartH;

  const chartEl = document.createElement('div');
  chartEl.className = 'chart';

  // SVG сетка и оси
  let svg = `
    <svg viewBox="0 0 ${width} ${height}">
      <defs>
        ${activeMetrics.map((m) => `
          <linearGradient id="grad-${m}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${METRIC_CONFIG[m].color}" stop-opacity="0.32"/>
            <stop offset="100%" stop-color="${METRIC_CONFIG[m].color}" stop-opacity="0.0"/>
          </linearGradient>
        `).join('')}
      </defs>
      <g class="chart-grid">
  `;

  // 4 горизонтальные линии сетки с контрастными подписями
  const gridSteps = 4;
  for (let i = 0; i <= gridSteps; i++) {
    const yVal = Math.round((maxY / gridSteps) * i);
    const yPos = getY(yVal);
    svg += `
      <line x1="${padding.left}" y1="${yPos}" x2="${width - padding.right}" y2="${yPos}" />
      <text x="${padding.left - 10}" y="${yPos + 4}" text-anchor="end" fill="#b4b4c8" class="chart-axis">${yVal}</text>
    `;
  }

  // Подписи дат по X (каждые N точек)
  const step = Math.max(1, Math.floor(data.length / 7));
  for (let i = 0; i < data.length; i += step) {
    const xPos = getX(i);
    const dateStr = data[i].day.slice(5); // MM-DD
    svg += `
      <text x="${xPos}" y="${height - 10}" text-anchor="middle" fill="#b4b4c8" class="chart-axis">${dateStr}</text>
    `;
  }
  svg += '</g>';

  // Линии и площади
  activeMetrics.forEach((m) => {
    const points = data.map((row, i) => ({ x: getX(i), y: getY(Number(row[m]) || 0) }));
    const curvePath = getBezierPath(points);
    const areaPath = `${curvePath} L ${points[points.length - 1].x} ${padding.top + chartH} L ${points[0].x} ${padding.top + chartH} Z`;

    svg += `
      <path d="${areaPath}" fill="url(#grad-${m})" class="chart-area" />
      <path d="${curvePath}" stroke="${METRIC_CONFIG[m].color}" class="chart-line" />
    `;
  });

  // Вертикальный маркер тултипа
  svg += `
      <line id="guide-line" x1="0" y1="${padding.top}" x2="0" y2="${padding.top + chartH}" class="chart-guide" />
      ${activeMetrics.map((m) => `<circle id="dot-${m}" r="4.5" fill="${METRIC_CONFIG[m].color}" stroke="#0b0b0e" stroke-width="2" class="chart-dot" />`).join('')}
    </svg>
    <div class="chart-tooltip" id="chart-tooltip"></div>
  `;

  chartEl.innerHTML = svg;
  container.appendChild(chartEl);

  // Интерактивный тултип
  const guideLine = chartEl.querySelector('#guide-line');
  const tooltip = chartEl.querySelector('#chart-tooltip');
  const dots = activeMetrics.map((m) => chartEl.querySelector(`#dot-${m}`));

  const onMouseMove = (e) => {
    const rect = chartEl.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const relX = ((mouseX - (padding.left / width) * rect.width) / ((chartW / width) * rect.width));
    const idx = Math.max(0, Math.min(data.length - 1, Math.round(relX * (data.length - 1))));

    const row = data[idx];
    if (!row) return;

    chartEl.classList.add('is-hovering');

    const svgX = getX(idx);
    guideLine.setAttribute('x1', svgX);
    guideLine.setAttribute('x2', svgX);

    activeMetrics.forEach((m, mi) => {
      const svgY = getY(Number(row[m]) || 0);
      dots[mi].setAttribute('cx', svgX);
      dots[mi].setAttribute('cy', svgY);
      dots[mi].classList.add('is-current');
    });

    // Формирование содержимого тултипа
    tooltip.innerHTML = `
      <div class="chart-tooltip-title">${escapeHtml(row.day)}</div>
      ${activeMetrics.map((m) => `
        <div class="chart-tooltip-row">
          <span class="legend-swatch" style="background:${METRIC_CONFIG[m].color}"></span>
          <span>${METRIC_CONFIG[m].label}:</span>
          <b>${row[m]}${METRIC_CONFIG[m].unit}</b>
        </div>
      `).join('')}
    `;

    // Позиционирование тултипа
    const ttWidth = 160;
    const pxX = (svgX / width) * rect.width;
    let left = pxX - ttWidth / 2;
    if (left < 10) left = 10;
    if (left + ttWidth > rect.width - 10) left = rect.width - ttWidth - 10;
    tooltip.style.left = `${left}px`;
    tooltip.style.top = '10px';
  };

  const onMouseLeave = () => {
    chartEl.classList.remove('is-hovering');
    dots.forEach((d) => d.classList.remove('is-current'));
  };

  chartEl.addEventListener('mousemove', onMouseMove);
  chartEl.addEventListener('mouseleave', onMouseLeave);
}

// Donut Chart для статусов медиа
export function createDonutChart(container, segments = []) {
  if (!container) return;
  container.innerHTML = '';

  const total = segments.reduce((sum, s) => sum + (Number(s.value) || 0), 0);
  if (total === 0) {
    container.innerHTML = '<div class="empty">Нет данных о просмотрах</div>';
    return;
  }

  const size = 160;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let accumulated = 0;
  let circlesSvg = '';

  segments.forEach((seg) => {
    const val = Number(seg.value) || 0;
    if (val <= 0) return;

    const fraction = val / total;
    const dashLength = fraction * circumference;
    const offset = -accumulated * circumference;

    circlesSvg += `
      <circle
        cx="${size / 2}" cy="${size / 2}" r="${radius}"
        fill="transparent"
        stroke="${seg.color}"
        stroke-width="${strokeWidth}"
        stroke-dasharray="${dashLength.toFixed(2)} ${(circumference - dashLength).toFixed(2)}"
        stroke-dashoffset="${offset.toFixed(2)}"
        class="donut-segment"
        data-label="${escapeHtml(seg.label)}"
        data-val="${val}"
      />
    `;
    accumulated += fraction;
  });

  const wrap = document.createElement('div');
  wrap.className = 'donut-wrap';

  wrap.innerHTML = `
    <div class="chart donut-chart-box">
      <svg viewBox="0 0 ${size} ${size}" class="donut-svg">
        ${circlesSvg}
      </svg>
      <div class="donut-center-overlay">
        <div>
          <div class="donut-total-num">${total}</div>
          <div class="donut-total-sub">всего</div>
        </div>
      </div>
    </div>
    <div class="donut-legend">
      ${segments.map((seg) => {
        const val = Number(seg.value) || 0;
        const pct = Math.round((val / total) * 100);
        return `
          <div class="donut-legend-row">
            <span class="legend-swatch" style="background:${seg.color};"></span>
            <span class="text-secondary">${escapeHtml(seg.label)}</span>
            <span class="text-muted text-xs">(${pct}%)</span>
            <b>${val}</b>
          </div>
        `;
      }).join('')}
    </div>
  `;

  container.appendChild(wrap);
}

// Bar Chart (активность по 24 часам суток)
export function createHourlyBarChart(container, hoursData = []) {
  if (!container) return;
  container.innerHTML = '';

  const maxVal = Math.max(1, ...hoursData);
  const width = 600;
  const height = 150;
  const padding = { top: 16, right: 12, bottom: 28, left: 12 };
  const barWidth = (width - padding.left - padding.right) / 24;

  let svg = `
    <svg viewBox="0 0 ${width} ${height}">
      <g>
  `;

  hoursData.forEach((val, hour) => {
    const x = padding.left + hour * barWidth;
    const barH = Math.max(3, (val / maxVal) * (height - padding.top - padding.bottom));
    const y = height - padding.bottom - barH;

    svg += `
      <rect
        x="${x + 2}" y="${y}" width="${barWidth - 4}" height="${barH}"
        rx="3" fill="#8b6cff" opacity="${val > 0 ? 0.8 : 0.16}"
        class="chart-bar"
      >
        <title>${hour}:00 — ${val} входов</title>
      </rect>
    `;

    // Подписи каждые 3 часа
    if (hour % 3 === 0) {
      svg += `
        <text x="${x + barWidth / 2}" y="${height - 8}" text-anchor="middle" fill="#b4b4c8" class="chart-axis">${hour}:00</text>
      `;
    }
  });

  svg += `
      </g>
    </svg>
  `;

  container.innerHTML = svg;
}


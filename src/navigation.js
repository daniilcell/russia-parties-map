// navigation.js — плавный Zoom & Pan, интерактивная миникарта (Minimap),
// телепорт по эпохам, автофокус камеры при поиске.

import * as d3 from 'd3';
import { ERAS } from '../data/eras.js';
import { x as xScale, CHART_W, CHART_H } from './layoutEngine.js';

export function setupNavigation(svgEl, root, layout, parties, containerEl) {
  const svg = d3.select(svgEl);
  const zoom = d3.zoom()
    .scaleExtent([0.25, 8])
    .on('zoom', (ev) => {
      root.attr('transform', ev.transform);
      syncMinimapViewport(ev.transform);
    });
  svg.call(zoom);

  const containerW = () => containerEl.clientWidth || 1200;
  const containerH = () => containerEl.clientHeight || 700;

  function flyToTransform(tx, ty, k, duration = 900) {
    svg.transition().duration(duration).ease(d3.easeCubicInOut)
      .call(zoom.transform, d3.zoomIdentity.translate(tx, ty).scale(k));
  }

  // Показать диапазон лет целиком по ширине.
  function fitYears(from, to, duration = 900) {
    const x0 = xScale(from), x1 = xScale(to);
    const k = Math.min(3, (containerW() - 40) / Math.max(1, x1 - x0));
    const tx = 20 - x0 * k;
    const ty = (containerH() - CHART_H * k) / 2;
    flyToTransform(tx, ty, k, duration);
  }

  // Перелет к точке (год, y).
  function flyTo(year, y, k = 1.6, duration = 900) {
    const px = xScale(year);
    const tx = containerW() / 2 - px * k;
    const ty = containerH() / 2 - y * k;
    flyToTransform(tx, ty, k, duration);
  }

  function resetView(duration = 700) {
    const k = (containerW() - 20) / CHART_W;
    flyToTransform(10, 10, k, duration);
  }

  // --- Миникарта ---
  const mini = d3.select('#minimap');
  const MW = 1100, MH = 110;
  mini.attr('viewBox', `0 0 ${MW} ${MH}`).attr('width', '100%').attr('height', MH);
  const sx = d3.scaleLinear().domain([0, CHART_W]).range([0, MW]);
  const sy = d3.scaleLinear().domain([0, CHART_H]).range([0, MH]);
  const mg = mini.append('g');
  // Упрощённые полосы.
  for (const p of parties) {
    const as = layout.anchors.get(p.id) || [];
    if (as.length < 2) continue;
    const pts = as.map((a) => `${sx(a.x)},${sy(a.y)}`).join(' ');
    mg.append('polyline')
      .attr('points', pts).attr('fill', 'none')
      .attr('stroke', p.color).attr('stroke-width', 2.5).attr('stroke-opacity', 0.75);
  }
  // Линия власти.
  mg.append('line')
    .attr('x1', 0).attr('x2', MW).attr('y1', sy(500)).attr('y2', sy(500))
    .attr('stroke', 'var(--ink)').attr('stroke-width', 1).attr('stroke-dasharray', '4 3');
  const vp = mg.append('rect').attr('class', 'minimap-viewport');

  function syncMinimapViewport(t) {
    const cw = containerW(), ch = containerH();
    const x0 = -t.x / t.k, y0 = -t.y / t.k;
    const w = cw / t.k, h = ch / t.k;
    vp.attr('x', sx(x0)).attr('y', sy(y0)).attr('width', sx(x0 + w) - sx(x0)).attr('height', sy(y0 + h) - sy(y0));
  }

  // Клик/перетаскивание по миникарте — панорама.
  const drag = d3.drag()
    .on('start drag', (ev) => {
      const mx = sx.invert(ev.x), my = sy.invert(ev.y);
      const t = d3.zoomTransform(svgEl);
      const cw = containerW(), ch = containerH();
      const w = cw / t.k, h = ch / t.k;
      const nx = Math.max(0, Math.min(CHART_W - w, mx - w / 2));
      const ny = Math.max(0, Math.min(CHART_H - h, my - h / 2));
      svg.transition().duration(120).call(zoom.transform, d3.zoomIdentity.translate(-nx * t.k, -ny * t.k).scale(t.k));
    });
  mini.call(drag);

  // Кнопки эпох.
  d3.select('#era-buttons').selectAll('button')
    .data(ERAS)
    .join('button')
    .attr('class', 'era-btn')
    .text((d) => d.name)
    .on('click', (ev, d) => {
      fitYears(d.from, d.to);
      d3.selectAll('.era-btn').classed('active', false);
      d3.select(ev.currentTarget).classed('active', true);
    });

  d3.select('#reset-view').on('click', () => resetView());
  d3.select('#zoom-in').on('click', () => svg.transition().duration(400).call(zoom.scaleBy, 1.4));
  d3.select('#zoom-out').on('click', () => svg.transition().duration(400).call(zoom.scaleBy, 1 / 1.4));

  // Начальный вид: вся карта по ширине.
  resetView(0);
  // Синхронизация после ресайза.
  new ResizeObserver(() => {
    const t = d3.zoomTransform(svgEl);
    syncMinimapViewport(t);
  }).observe(containerEl);

  return { flyTo, fitYears, resetView, zoom };
}

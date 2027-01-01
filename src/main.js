// main.js — точка входа: связывает данные, раскладку, рендерер, навигацию и UI.

import { PARTIES } from '../data/parties.js';
import { computeLayout } from './layoutEngine.js';
import { renderChart } from './chartRenderer.js';
import { setupNavigation } from './navigation.js';
import { setupUI } from './ui.js';

const svgEl = document.getElementById('map');
const containerEl = document.getElementById('chart-container');

const layout = computeLayout(PARTIES);

// UI создаётся первым, чтобы дать рендереру колбэки.
const ui = setupUI({ parties: PARTIES, layout, svgEl });
const renderer = renderChart(svgEl, layout, PARTIES, ui.callbacks);
const nav = setupNavigation(svgEl, renderer.root, layout, PARTIES, containerEl);

// Передаём реальные renderer/nav в UI.
ui.setRenderer(renderer);
ui.setNav(nav);

// Легенда партий.
const legend = document.getElementById('legend');
PARTIES.forEach((p) => {
  const b = document.createElement('button');
  b.className = 'legend-item';
  b.innerHTML = `<span class="sw" style="background:${p.color}"></span>${p.short}`;
  b.addEventListener('click', () => {
    ui.openDossier(p.id);
    const as = layout.anchors.get(p.id) || [];
    if (as.length) nav.flyTo(as[Math.floor(as.length / 2)].year, as[Math.floor(as.length / 2)].y, 1.8);
  });
  legend.appendChild(b);
});

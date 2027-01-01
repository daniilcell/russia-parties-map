// ui.js — боковая панель досье, поиск, фильтры по идеологиям,
// сравнение партий, тултипы, экспорт схемы в SVG/PNG, смена темы.

import * as d3 from 'd3';
import { ELECTIONS } from '../data/elections.js';
import { LINEAGE } from '../data/lineage.js';

const IDEOLOGIES = ['либерализм', 'консерватизм', 'социализм', 'коммунизм', 'национализм', 'социал-демократия', 'центризм'];

export function setupUI({ parties, layout, svgEl }) {
  let renderer = null;
  let nav = null;
  const partyMap = new Map(parties.map((p) => [p.id, p]));
  const tip = document.getElementById('tip');
  const drawer = document.getElementById('drawer');
  const drawerBody = document.getElementById('drawer-body');
  const compareTray = document.getElementById('compare-tray');
  const compareSet = new Set();
  let pinned = null; // закреплённая подсветка (клик)
  let hovered = null;

  const fmtPct = (v) => `${String(Math.round(v * 10) / 10).replace('.', ',')}%`;

  function showTip(html, ev) {
    tip.innerHTML = html;
    tip.classList.add('show');
    const pad = 14;
    const x = Math.min(ev.clientX + pad, window.innerWidth - 300);
    const y = Math.min(ev.clientY + pad, window.innerHeight - 160);
    tip.style.left = `${x}px`;
    tip.style.top = `${y}px`;
  }
  function hideTip() { tip.classList.remove('show'); }

  // --- Цепочка преемственности (Trace Lineage) ---
  function lineageSet(id) {
    const set = new Set([id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const l of LINEAGE) {
        if (set.has(l.from) && !set.has(l.to)) { set.add(l.to); changed = true; }
        if (set.has(l.to) && !set.has(l.from)) { set.add(l.from); changed = true; }
      }
    }
    return [...set];
  }

  function applyHighlight() {
    const id = pinned || hovered;
    renderer.setHighlight(id ? lineageSet(id) : null);
  }

  // --- Досье ---
  function openDossier(id) {
    const p = partyMap.get(id);
    if (!p) return;
    const results = [];
    for (const e of ELECTIONS) {
      const r = e.results.find((v) => v.party === id);
      if (r) results.push({ e, r });
    }
    const link = (pid) => {
      const q = partyMap.get(pid);
      return q ? `<button class="link-chip" data-open="${pid}"><span class="sw" style="background:${q.color}"></span>${q.short}</button>` : '';
    };
    const rows = results.map(({ e, r }) =>
      `<tr><td>${Math.round(e.year)} · ${e.convocation}</td><td>${fmtPct(r.pct)}</td><td>${r.seats}</td><td>${r.place}</td></tr>`).join('');
    drawerBody.innerHTML = `
      <div class="dossier-head">
        <span class="sw big" style="background:${p.color}"></span>
        <div>
          <h3>${p.name}</h3>
          <div class="dossier-meta">${p.ideology} · ${p.founded ?? '?'}–${p.dissolved ?? 'н.в.'}</div>
        </div>
      </div>
      <p class="dossier-desc">${p.description}</p>
      <h4>Лидеры</h4>
      <ul class="leaders">${p.leaders.map((l) => `<li><b>${l.name}</b> <span>${l.years}</span></li>`).join('')}</ul>
      ${results.length ? `<h4>Выборы</h4><table class="elections-table"><thead><tr><th>Созыв</th><th>%</th><th>Мест</th><th>Место</th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="muted">Парламентских выборов не участвовала.</p>'}
      ${(p.predecessors.length || p.successors.length) ? `
      <h4>Преемственность</h4>
      <div class="links">${p.predecessors.map(link).join('')}${p.successors.map(link).join('')}</div>` : ''}
      <div class="dossier-actions">
        <button id="btn-compare" class="chip">+ Сравнить</button>
        <button id="btn-focus" class="chip">Фокус на карте</button>
      </div>`;
    drawer.classList.add('open');
    drawerBody.querySelectorAll('[data-open]').forEach((b) =>
      b.addEventListener('click', () => openDossier(b.getAttribute('data-open'))));
    drawerBody.querySelector('#btn-compare').addEventListener('click', () => toggleCompare(id));
    drawerBody.querySelector('#btn-focus').addEventListener('click', () => focusParty(id));
  }

  function focusParty(id) {
    const as = layout.anchors.get(id) || [];
    if (!as.length) return;
    const mid = as[Math.floor(as.length / 2)];
    nav.flyTo(mid.year, mid.y, 1.8);
  }

  // --- Сравнение партий ---
  function toggleCompare(id) {
    if (compareSet.has(id)) compareSet.delete(id);
    else if (compareSet.size < 3) compareSet.add(id);
    renderCompare();
  }
  function renderCompare() {
    if (compareSet.size === 0) { compareTray.innerHTML = ''; compareTray.classList.remove('show'); return; }
    const ids = [...compareSet];
    const rows = ELECTIONS.map((e) => {
      const cells = ids.map((id) => {
        const r = e.results.find((v) => v.party === id);
        return r ? `<td>${fmtPct(r.pct)} · ${r.seats}</td>` : '<td class="muted">—</td>';
      }).join('');
      return `<tr><td>${Math.round(e.year)}</td>${cells}</tr>`;
    }).join('');
    compareTray.innerHTML = `
      <div class="compare-head">Сравнение: ${ids.map((id) => {
        const p = partyMap.get(id);
        return `<button class="link-chip" data-rm="${id}"><span class="sw" style="background:${p.color}"></span>${p.short} ✕</button>`;
      }).join('')}</div>
      <table class="elections-table"><thead><tr><th>Год</th>${ids.map((id) => `<th>${partyMap.get(id).short}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`;
    compareTray.classList.add('show');
    compareTray.querySelectorAll('[data-rm]').forEach((b) =>
      b.addEventListener('click', () => toggleCompare(b.getAttribute('data-rm'))));
  }

  // --- Поиск ---
  const searchInput = document.getElementById('search');
  const searchList = document.getElementById('search-list');
  const haystack = parties.flatMap((p) => [
    { label: p.name, id: p.id, kind: 'Партия' },
    { label: p.short, id: p.id, kind: 'Партия' },
    ...p.leaders.map((l) => ({ label: l.name, id: p.id, kind: 'Лидер' })),
  ]);
  searchInput.addEventListener('input', () => {
    const q = searchInput.value.trim().toLowerCase();
    if (q.length < 2) { searchList.innerHTML = ''; searchList.classList.remove('show'); return; }
    const hits = haystack.filter((h) => h.label.toLowerCase().includes(q)).slice(0, 8);
    searchList.innerHTML = hits.map((h) =>
      `<button class="search-item" data-id="${h.id}"><span class="kind">${h.kind}</span>${h.label}</button>`).join('');
    searchList.classList.toggle('show', hits.length > 0);
    searchList.querySelectorAll('.search-item').forEach((b) =>
      b.addEventListener('click', () => {
        const id = b.getAttribute('data-id');
        searchList.classList.remove('show');
        searchInput.value = '';
        openDossier(id);
        focusParty(id);
      }));
  });

  // --- Фильтры по идеологиям ---
  const filterBox = document.getElementById('ideology-filters');
  IDEOLOGIES.forEach((ideo) => {
    const b = document.createElement('button');
    b.className = 'chip filter-chip';
    b.textContent = ideo;
    b.addEventListener('click', () => {
      b.classList.toggle('on');
      const active = [...filterBox.querySelectorAll('.on')].map((x) => x.textContent);
      if (active.length === 0) { renderer.setHighlight(null); return; }
      const ids = parties.filter((p) => active.includes(p.ideology)).map((p) => p.id);
      renderer.setHighlight(ids);
    });
    filterBox.appendChild(b);
  });

  // --- Тема ---
  const themeBtn = document.getElementById('theme-toggle');
  themeBtn.addEventListener('click', () => {
    const html = document.documentElement;
    const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', next);
    themeBtn.textContent = next === 'dark' ? '☀ Светлая тема' : '☾ Тёмная тема';
  });

  // --- Экспорт SVG/PNG ---
  // Клон для экспорта: сброс зума/подсветки, фон, встроенные стили с разрешёнными var().
  function serializeExport() {
    const clone = svgEl.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', layout.width);
    clone.setAttribute('height', layout.height);
    clone.removeAttribute('style');
    clone.querySelector('#viewport')?.removeAttribute('transform');
    clone.querySelectorAll('.dim, .lit').forEach((el) => el.classList.remove('dim', 'lit'));
    const cs = getComputedStyle(document.documentElement);
    const v = (n) => cs.getPropertyValue(n).trim();
    const SVGNS = 'http://www.w3.org/2000/svg';
    const style = document.createElementNS(SVGNS, 'style');
    style.textContent = `
      .band-fill{stroke:${v('--halo')};stroke-width:2.5px;stroke-linejoin:round}
      .badge-text{font-size:8.5px;font-weight:700;fill:${v('--ink')};font-family:system-ui,sans-serif}
      .badge-text.thin{font-size:6px}
      .band-label{font-size:11px;font-weight:600;fill:${v('--ink')};font-family:system-ui,sans-serif}
      .ban-mark{font-size:14px;font-weight:700;fill:${v('--accent')}}
      .gov-line-el{stroke:${v('--ink')};stroke-width:2.5}
      .gov-label,.opp-label{font-size:11px;font-weight:800;letter-spacing:.18em;fill:${v('--ink')}
      .election-line{stroke:${v('--ink-2')};stroke-width:1;stroke-dasharray:3 5;opacity:.45}
      .election-chip{fill:${v('--sheet')};stroke:${v('--ink')};stroke-width:1}
      .election-chip-text{font-size:10px;font-weight:700;fill:${v('--ink')}}
      .axis-label{font-size:11px;fill:${v('--ink-2')}}
      .era-label{font-size:11px;font-weight:700;fill:${v('--ink')}}
      .shade-label{font-size:10px;font-style:italic;fill:${v('--accent')}}
      .track-label{font-size:10px;font-weight:800;letter-spacing:.12em;fill:${v('--ink-2')}}
      .ruler-label{font-size:10px;font-weight:600}
      text{font-family:system-ui,sans-serif}`;
    const bg = document.createElementNS(SVGNS, 'rect');
    bg.setAttribute('x', 0); bg.setAttribute('y', 0);
    bg.setAttribute('width', layout.width); bg.setAttribute('height', layout.height);
    bg.setAttribute('fill', v('--paper'));
    clone.insertBefore(bg, clone.firstChild);
    clone.insertBefore(style, clone.firstChild);
    let str = new XMLSerializer().serializeToString(clone);
    for (const name of ['--paper', '--paper-2', '--sheet', '--ink', '--ink-2', '--accent', '--line', '--track-empty', '--chip-bg', '--tooltip-bg', '--halo']) {
      str = str.split(`var(${name})`).join(v(name));
    }
    return str;
  }
  document.getElementById('export-svg').addEventListener('click', () => {
    const blob = new Blob([serializeExport()], { type: 'image/svg+xml' });
    download(URL.createObjectURL(blob), 'parties-map.svg');
  });
  document.getElementById('export-png').addEventListener('click', () => {
    const str = serializeExport();
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = layout.width; c.height = layout.height;
      c.getContext('2d').drawImage(img, 0, 0);
      c.toBlob((b) => download(URL.createObjectURL(b), 'parties-map.png'));
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(str);
  });
  function download(url, name) {
    const a = document.createElement('a');
    a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  // --- Закрытие досье ---
  document.getElementById('drawer-close').addEventListener('click', () => drawer.classList.remove('open'));

  // --- Колбэки рендерера ---
  const callbacks = {
    onPartyHover(ev, id) { hovered = id; applyHighlight(); },
    onPartyLeave() { hovered = null; applyHighlight(); },
    onPartyClick(id) {
      pinned = pinned === id ? null : id;
      applyHighlight();
      openDossier(id);
    },
    onBadgeHover(ev, b) {
      const p = partyMap.get(b.partyId);
      const e = b.election;
      showTip(`<div class="th"><span class="sw" style="background:${p.color}"></span>${p.short} — ${fmtPct(b.result.pct)}</div>
        <div class="ty">${e.convocation} · ${Math.round(e.year)}${e.threshold ? ` · барьер ${e.threshold}%` : ''}</div>
        <div class="tr">Мандатов: ${b.result.seats} · место: ${b.result.place}</div>
        ${e.turnout ? `<div class="tn">Явка: ${String(e.turnout).replace('.', ',')}%</div>` : ''}`, ev);
    },
    onBadgeLeave: hideTip,
    onElectionHover(ev, e) {
      showTip(`<div class="th">${e.convocation} · ${Math.round(e.year)}</div>
        <div class="tr">${e.note}</div>
        ${e.turnout ? `<div class="tn">Явка: ${String(e.turnout).replace('.', ',')}%${e.threshold ? ` · барьер ${e.threshold}%` : ''}</div>` : ''}`, ev);
    },
    onElectionLeave: hideTip,
    onElectionClick(e) {
      drawerBody.innerHTML = `<div class="dossier-head"><div><h3>${e.convocation} · ${Math.round(e.year)}</h3>
        <div class="dossier-meta">${e.pctBasis === 'seats' ? 'Доля мест (итоги по округам)' : 'Процент голосов по федеральному списку'}${e.turnout ? ` · явка ${String(e.turnout).replace('.', ',')}%` : ''}${e.threshold ? ` · барьер ${e.threshold}%` : ''}</div></div></div>
        <p class="dossier-desc">${e.note}</p>
        <table class="elections-table"><thead><tr><th>Партия</th><th>%</th><th>Мест</th><th>Место</th></tr></thead><tbody>
        ${e.results.map((r) => { const p = partyMap.get(r.party); return `<tr><td><span class="sw" style="background:${p?.color || '#999'}"></span> ${p?.short || r.party}</td><td>${fmtPct(r.pct)}</td><td>${r.seats}</td><td>${r.place}</td></tr>`; }).join('')}
        </tbody></table>`;
      drawer.classList.add('open');
    },
    onRulerHover(ev, r, track) {
      showTip(`<div class="th">${r.name}</div><div class="ty">${track}</div><div class="tr">${r.note}</div>`, ev);
    },
    onRulerLeave: hideTip,
  };

  return {
    callbacks,
    openDossier,
    setRenderer: (r) => { renderer = r; },
    setNav: (n) => { nav = n; },
  };
}

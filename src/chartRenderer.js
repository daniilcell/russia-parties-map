// chartRenderer.js — главный SVG-рендерер на D3.js в стиле UsefulCharts.
//
// Визуальный язык:
//  • Полосы партий: парламентские 26px, внепарламентские 10px.
//  • Смена позиции — строгая S-связка из двух дуг 90° (quarter-donut arcs)
//    с абсолютно постоянной шириной полосы на изгибе (концентрические дуги).
//  • Кружки процентов на вертикалях выборов внутри полос.
//  • Z-order: поднимающиеся партии поверх опускающихся + halo-обводка 2.5px.
//  • Линия «Власть / Оппозиция», штриховка периодов без большинства,
//    пунктир запретов, двойной трек правителей в шапке.

import * as d3 from 'd3';
import { ERAS } from '../data/eras.js';
import { HEADS_OF_STATE, HEADS_OF_GOVERNMENT } from '../data/rulers.js';
import { ELECTIONS } from '../data/elections.js';
import { GOV_Y, BAND_H, x as xScale } from './layoutEngine.js';

const R_MAX = 20; // максимальный радиус дуги изгиба

// ---------- Геометрия quarter-donut ----------
// Строит параметры сегментов между якорями (центр линии).
function buildSegments(pts) {
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const dy = b.y - a.y;
    const w0 = a.h / 2, w1 = b.h / 2;
    if (Math.abs(dy) < 0.5) {
      segs.push({ a, b, dy: 0, s: 0, r: 0, tx: 0, w0, w1 });
      continue;
    }
    const s = Math.sign(dy);
    const gap = b.x - a.x;
    const r = Math.min(R_MAX, Math.abs(dy) / 2, gap * 0.45);
    // Слишком близкие якоря (например, 1917.85 и 1917.9): прямая вместо дуг,
    // иначе внутренний радиус дуги вырождается.
    if (r <= Math.max(w0, w1) + 0.5 || gap < 24) {
      segs.push({ a, b, dy: 0, s: 0, r: 0, tx: 0, w0, w1 });
      continue;
    }
    const tx = (a.x + b.x) / 2 - r;
    segs.push({ a, b, dy, s, r, tx, w0, w1 });
  }
  return segs;
}

// Контур полосы (заполняемый путь) по якорям-центрам.
export function bandOutline(pts) {
  if (pts.length === 0) return '';
  if (pts.length === 1) {
    const p = pts[0];
    return `M ${p.x - 10} ${p.y - p.h / 2} H ${p.x + 10} V ${p.y + p.h / 2} H ${p.x - 10} Z`;
  }
  const segs = buildSegments(pts);
  let d = '';
  const p0 = pts[0];
  d += `M ${p0.x} ${p0.y - p0.h / 2}`;
  // Верхний (передний) край.
  for (const sg of segs) {
    const { a, b, s, r, tx, w0, w1 } = sg;
    if (s === 0) {
      d += ` L ${b.x} ${b.y - w1}`;
    } else {
      const sweep1 = s > 0 ? 1 : 0;
      const sweep2 = s > 0 ? 0 : 1;
      const R1 = r + s * w0;
      const R2 = r - s * w1;
      d += ` L ${tx} ${a.y - w0}`;
      d += ` A ${R1} ${R1} 0 0 ${sweep1} ${tx + r + s * w0} ${a.y + s * r}`;
      d += ` L ${tx + r + s * w1} ${b.y - s * r}`;
      d += ` A ${R2} ${R2} 0 0 ${sweep2} ${tx + 2 * r} ${b.y - w1}`;
      d += ` L ${b.x} ${b.y - w1}`;
    }
  }
  // Правый торец.
  const pN = pts[pts.length - 1];
  d += ` L ${pN.x} ${pN.y + pN.h / 2}`;
  // Нижний (задний) край в обратном порядке.
  for (let i = segs.length - 1; i >= 0; i--) {
    const sg = segs[i];
    const { a, b, s, r, tx, w0, w1 } = sg;
    if (s === 0) {
      d += ` L ${a.x} ${a.y + w0}`;
    } else {
      const sweep1 = s > 0 ? 1 : 0;
      const sweep2 = s > 0 ? 0 : 1;
      const R2b = r + s * w1;
      const R1b = r - s * w0;
      d += ` L ${tx + 2 * r} ${b.y + w1}`;
      d += ` A ${R2b} ${R2b} 0 0 ${1 - sweep2} ${tx + r - s * w1} ${b.y - s * r}`;
      d += ` L ${tx + r - s * w0} ${a.y + s * r}`;
      d += ` A ${R1b} ${R1b} 0 0 ${1 - sweep1} ${tx} ${a.y + w0}`;
      d += ` L ${a.x} ${a.y + w0}`;
    }
  }
  d += ' Z';
  return d;
}

// Центральная линия (для пунктирных запретов).
export function centerline(pts) {
  if (pts.length < 2) return '';
  const segs = buildSegments(pts);
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (const sg of segs) {
    const { a, b, s, r, tx } = sg;
    if (s === 0) {
      d += ` L ${b.x} ${b.y}`;
    } else {
      const sweep1 = s > 0 ? 1 : 0;
      const sweep2 = s > 0 ? 0 : 1;
      d += ` L ${tx} ${a.y}`;
      d += ` A ${r} ${r} 0 0 ${sweep1} ${tx + r} ${a.y + s * r}`;
      d += ` L ${tx + r} ${b.y - s * r}`;
      d += ` A ${r} ${r} 0 0 ${sweep2} ${tx + 2 * r} ${b.y}`;
      d += ` L ${b.x} ${b.y}`;
    }
  }
  return d;
}

// Разбивает якоря на сплошные и запрещённые отрезки.
function splitRuns(anchors) {
  const solid = [], dashed = [];
  let curSolid = [];
  let curDash = null;
  const flushSolid = () => { if (curSolid.length) solid.push(curSolid); curSolid = []; };
  const flushDash = () => { if (curDash && curDash.length >= 2) dashed.push(curDash); curDash = null; };
  for (const a of anchors) {
    if (a.status === 'banned') {
      if (curSolid.length) {
        const L = curSolid[curSolid.length - 1];
        // Граничная точка: сплошная полоса доходит до x начала запрета
        // на прежней высоте, пунктир стартует оттуда же вниз.
        if (Math.abs(L.x - a.x) > 1) {
          const B = { ...L, x: a.x, year: a.year };
          curSolid.push(B);
          flushSolid();
          curDash = [B, a];
          continue;
        }
        flushSolid();
      }
      if (!curDash) curDash = [];
      curDash.push(a);
    } else {
      flushDash();
      curSolid.push(a);
    }
  }
  flushSolid();
  flushDash();
  return { solid, dashed };
}

const fmtPct = (v) => `${String(Math.round(v * 10) / 10).replace('.', ',')}%`;

// ---------- Главный рендер ----------
export function renderChart(svgEl, layout, parties, callbacks = {}) {
  const partyMap = new Map(parties.map((p) => [p.id, p]));
  const svg = d3.select(svgEl)
    .attr('width', layout.width)
    .attr('height', layout.height)
    .attr('viewBox', `0 0 ${layout.width} ${layout.height}`);

  // --- defs: диагональная штриховка ---
  const defs = svg.append('defs');
  const pat = defs.append('pattern')
    .attr('id', 'hatch').attr('width', 10).attr('height', 10)
    .attr('patternUnits', 'userSpaceOnUse').attr('patternTransform', 'rotate(45)');
  pat.append('rect').attr('width', 10).attr('height', 10).attr('fill', 'rgba(168,50,38,0.06)');
  pat.append('line').attr('x1', 0).attr('y1', 0).attr('x2', 0).attr('y2', 10)
    .attr('stroke', 'rgba(168,50,38,0.35)').attr('stroke-width', 2);

  const root = svg.append('g').attr('id', 'viewport');

  // --- Эпохи (фон) ---
  const eraG = root.append('g').attr('class', 'eras');
  for (const era of ERAS) {
    eraG.append('rect')
      .attr('x', xScale(era.from)).attr('y', 118)
      .attr('width', xScale(era.to) - xScale(era.from)).attr('height', 24)
      .attr('fill', era.color).attr('fill-opacity', 0.14)
      .attr('stroke', era.color).attr('stroke-opacity', 0.35);
    eraG.append('text')
      .attr('x', xScale(era.from) + 8).attr('y', 134)
      .attr('class', 'era-label').text(era.name);
  }

  // --- Штриховка периодов без абсолютного большинства ---
  const shadeG = root.append('g').attr('class', 'shaded-zones');
  for (const z of layout.shaded) {
    shadeG.append('rect')
      .attr('x', xScale(z.from)).attr('y', 150)
      .attr('width', xScale(z.to) - xScale(z.from))
      .attr('height', layout.height - 210)
      .attr('fill', 'url(#hatch)');
    shadeG.append('text')
      .attr('x', xScale(z.from) + 8).attr('y', 168)
      .attr('class', 'shade-label').text(z.note);
  }

  // --- Двойной трек правителей ---
  const rulersG = root.append('g').attr('class', 'rulers');
  const drawTrack = (list, y, label) => {
    rulersG.append('text').attr('x', 8).attr('y', y + 30).attr('class', 'track-label').text(label);
    for (const r of list) {
      const x0 = xScale(r.from), x1 = xScale(r.to);
      const w = x1 - x0;
      const party = r.party ? partyMap.get(r.party) : null;
      const g = rulersG.append('g').attr('class', 'ruler')
        .on('mouseenter', (ev) => callbacks.onRulerHover?.(ev, r, label))
        .on('mouseleave', () => callbacks.onRulerLeave?.());
      g.append('rect')
        .attr('x', x0).attr('y', y).attr('width', Math.max(2, w)).attr('height', 44)
        .attr('fill', party ? party.color : 'var(--track-empty)')
        .attr('fill-opacity', party ? 0.85 : 0.5)
        .attr('stroke', 'var(--paper)').attr('stroke-width', 1);
      if (w > 46) {
        const maxChars = Math.floor((w - 10) / 6.2);
        const txt = r.name.length > maxChars ? r.name.slice(0, maxChars - 1) + '…' : r.name;
        g.append('text')
          .attr('x', x0 + 5).attr('y', y + 27)
          .attr('class', 'ruler-label')
          .attr('fill', party && isLight(party.color) ? '#2b2620' : '#fff')
          .text(txt);
      }
    }
  };
  drawTrack(HEADS_OF_STATE, 14, 'Глава государства');
  drawTrack(HEADS_OF_GOVERNMENT, 66, 'Глава правительства');

  // --- Вертикали выборов ---
  const elecG = root.append('g').attr('class', 'elections');
  for (const e of ELECTIONS) {
    const ex = xScale(e.year);
    elecG.append('line')
      .attr('x1', ex).attr('x2', ex).attr('y1', 150).attr('y2', layout.height - 70)
      .attr('class', 'election-line');
    const lbl = elecG.append('g').attr('class', 'election-marker')
      .on('click', () => callbacks.onElectionClick?.(e))
      .on('mouseenter', (ev) => callbacks.onElectionHover?.(ev, e))
      .on('mouseleave', () => callbacks.onElectionLeave?.());
    lbl.append('rect')
      .attr('x', ex - 34).attr('y', layout.height - 62).attr('width', 68).attr('height', 20)
      .attr('class', 'election-chip');
    lbl.append('text')
      .attr('x', ex).attr('y', layout.height - 48)
      .attr('text-anchor', 'middle').attr('class', 'election-chip-text')
      .text(`${e.convocation.split(' ')[0]} · ${Math.round(e.year)}`);
  }

  // --- Линия власти ---
  const govG = root.append('g').attr('class', 'gov-line');
  govG.append('line')
    .attr('x1', xScale(1905)).attr('x2', xScale(2027)).attr('y1', GOV_Y).attr('y2', GOV_Y)
    .attr('class', 'gov-line-el');
  govG.append('text').attr('x', xScale(1905) + 4).attr('y', GOV_Y - 10).attr('class', 'gov-label').text('ВЛАСТЬ');
  govG.append('text').attr('x', xScale(1905) + 4).attr('y', GOV_Y + 22).attr('class', 'opp-label').text('ОППОЗИЦИЯ');

  // --- Полосы партий ---
  const bandsG = root.append('g').attr('class', 'bands');
  // Порядок отрисовки: внепарламентские → оппозиция (снизу вверх) → власть (поверх).
  const order = [...parties].sort((a, b) => {
    const ga = maxStatus(a.id, layout), gb = maxStatus(b.id, layout);
    const rank = { extra: 0, opp: 1, gov: 2, banned: 0 };
    return (rank[ga] ?? 0) - (rank[gb] ?? 0);
  });

  for (const p of order) {
    const anchors = layout.anchors.get(p.id) || [];
    if (anchors.length === 0) continue;
    const { solid, dashed } = splitRuns(anchors);
    const g = bandsG.append('g')
      .attr('class', 'party-band').attr('data-party', p.id)
      .on('mouseenter', (ev) => callbacks.onPartyHover?.(ev, p.id))
      .on('mouseleave', () => callbacks.onPartyLeave?.())
      .on('click', () => callbacks.onPartyClick?.(p.id));

    for (const run of solid) {
      g.append('path')
        .attr('d', bandOutline(run))
        .attr('fill', p.color)
        .attr('class', 'band-fill');
    }
    for (const run of dashed) {
      g.append('path')
        .attr('d', centerline(run))
        .attr('fill', 'none').attr('stroke', p.color)
        .attr('stroke-width', 3).attr('stroke-dasharray', '7 5')
        .attr('class', 'band-banned');
      // Маркер закрытия × в конце запрета.
      const last = run[run.length - 1];
      g.append('text')
        .attr('x', last.x + 6).attr('y', last.y + 4)
        .attr('class', 'ban-mark').text('×');
    }
    // Подпись слева.
    const first = anchors[0];
    const lbl = g.append('text')
      .attr('x', first.x + 8).attr('y', first.y + 4)
      .attr('class', 'band-label')
      .text(p.short);
    // Тень-подложка для читаемости.
    lbl.attr('paint-order', 'stroke').attr('stroke', 'var(--paper)').attr('stroke-width', 3);
  }

  // --- Кружки процентов на выборах ---
  const badgeG = root.append('g').attr('class', 'badges');
  for (const b of layout.badges) {
    const p = partyMap.get(b.partyId);
    if (!p) continue;
    const r = b.parliamentary ? 13 : 7;
    const g = badgeG.append('g')
      .attr('class', 'badge').attr('data-party', b.partyId)
      .on('mouseenter', (ev) => callbacks.onBadgeHover?.(ev, b))
      .on('mouseleave', () => callbacks.onBadgeLeave?.())
      .on('click', (ev) => { ev.stopPropagation(); callbacks.onPartyClick?.(b.partyId); });
    g.append('circle')
      .attr('cx', b.x).attr('cy', b.y).attr('r', r)
      .attr('fill', 'var(--paper)').attr('stroke', p.color).attr('stroke-width', 2.5);
    g.append('text')
      .attr('x', b.x).attr('y', b.y + (b.parliamentary ? 3 : 2.5))
      .attr('text-anchor', 'middle')
      .attr('class', b.parliamentary ? 'badge-text' : 'badge-text thin')
      .text(fmtPct(b.result.pct));
  }

  // --- Ось годов ---
  const axisG = root.append('g').attr('class', 'axis');
  for (let yr = 1910; yr <= 2020; yr += 10) {
    axisG.append('text')
      .attr('x', xScale(yr)).attr('y', layout.height - 18)
      .attr('text-anchor', 'middle').attr('class', 'axis-label').text(yr);
  }

  // --- Подсветка / затемнение ---
  function setHighlight(ids) {
    const set = ids ? new Set(ids) : null;
    bandsG.selectAll('.party-band').classed('dim', (d) => false);
    bandsG.selectAll('.party-band').each(function () {
      const id = this.getAttribute('data-party');
      const on = !set || set.has(id);
      d3.select(this).classed('dim', !on).classed('lit', !!set && on);
    });
    badgeG.selectAll('.badge').each(function () {
      const id = this.getAttribute('data-party');
      const on = !set || set.has(id);
      d3.select(this).classed('dim', !on);
    });
  }

  return { root, setHighlight, svg };
}

function maxStatus(partyId, layout) {
  const as = layout.anchors.get(partyId) || [];
  if (as.some((a) => a.status === 'gov')) return 'gov';
  if (as.some((a) => a.status === 'opp')) return 'opp';
  return 'extra';
}

function isLight(hex) {
  const c = hex.replace('#', '');
  const r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150;
}

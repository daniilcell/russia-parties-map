// layoutEngine.js — расчёт позиций партий по уровням (власть / оппозиция /
// внепарламентские) и сортировка по мандатам.
//
// Модель: для каждой партии строятся «якоря» (anchors) в ключевые годы
// (выборы, начало/конец жизни партии, границы правящих коалиций).
// Статус якоря: 'gov' (над линией власти), 'opp' (парламентская оппозиция,
// сортировка по мандатам сверху вниз), 'extra' (внепарламентские, тонкая полоса),
// 'banned' (запрет — пунктир).

import { ELECTIONS, GOVERNMENT, SHADED_ZONES } from '../data/elections.js';
import { BANS } from '../data/lineage.js';

export const PX_PER_YEAR = 58;
export const YEAR_MIN = 1905;
export const YEAR_MAX = 2027;
export const MARGIN_L = 120;
export const MARGIN_R = 140;
export const CHART_W = MARGIN_L + (YEAR_MAX - YEAR_MIN) * PX_PER_YEAR + MARGIN_R;
export const CHART_H = 1420;

export const GOV_Y = 500;            // линия «Власть / Оппозиция»
export const BAND_H = 26;            // высота парламентской полосы
export const BAND_H_THIN = 10;       // высота внепарламентской полосы
export const SLOT_PITCH = 34;        // шаг слотов (26 + 8 зазор)
export const MAX_OPP_SLOTS = 12;
export const EXTRA_TOP = GOV_Y + 8 + BAND_H / 2 + MAX_OPP_SLOTS * SLOT_PITCH + 28;
export const EXTRA_PITCH = 17;
export const MAX_EXTRA = 24;

export const x = (year) => MARGIN_L + (year - YEAR_MIN) * PX_PER_YEAR;

const partyById = new Map();
const electionById = new Map(ELECTIONS.map((e) => [e.id, e]));

// Результат партии на выборах (или null).
function resultAt(partyId, election) {
  return election.results.find((r) => r.party === partyId) || null;
}

// Ближайшие выборы <= year, где партия участвовала.
function lastResult(partyId, year) {
  let best = null;
  for (const e of ELECTIONS) {
    if (e.year <= year + 1e-9) {
      const r = resultAt(partyId, e);
      if (r) best = { election: e, result: r };
    }
  }
  return best;
}

function govAt(partyId, year) {
  return GOVERNMENT.find((g) => year >= g.from - 1e-9 && year < g.to - 1e-9 && g.parties.includes(partyId)) || null;
}

function bannedAt(partyId, year) {
  return BANS.some((b) => b.party === partyId && year >= b.from - 1e-9 && year < b.to - 1e-9);
}

function statusAt(party, year) {
  if (bannedAt(party.id, year)) return 'banned';
  if (govAt(party.id, year)) return 'gov';
  const last = lastResult(party.id, year);
  if (last && last.result.seats > 0) return 'opp';
  return 'extra';
}

// Ключевые годы для партии.
function keyYears(party) {
  const years = new Set();
  // Партии, основанные до 1905 г. (ПСР, РСДРП и др.), начинаются у левого края окна.
  const start = Math.max(party.founded ?? YEAR_MIN, YEAR_MIN);
  const end = party.dissolved ?? YEAR_MAX;
  years.add(start);
  years.add(end);
  for (const e of ELECTIONS) {
    if (e.year >= start - 1e-9 && e.year <= end + 1e-9) years.add(e.year);
  }
  for (const g of GOVERNMENT) {
    if (g.parties.includes(party.id)) {
      if (g.from >= start && g.from <= end) years.add(g.from);
      if (g.to >= start && g.to <= end) years.add(g.to);
    }
  }
  for (const b of BANS) {
    if (b.party === party.id) {
      if (b.from >= start && b.from <= end) years.add(b.from);
      if (b.to >= start && b.to <= end) years.add(b.to);
    }
  }
  return [...years].sort((a, b) => a - b);
}

// Главный расчёт раскладки. Возвращает { anchors: Map<partyId, Anchor[]>, ... }.
export function computeLayout(parties) {
  partyById.clear();
  parties.forEach((p) => partyById.set(p.id, p));

  // 1) Сырые якоря со статусами.
  const raw = new Map();
  for (const p of parties) {
    const endYear = p.dissolved ?? YEAR_MAX;
    const anchors = keyYears(p).map((year) => {
      let status = statusAt(p, year);
      // Финальный якорь в год роспуска: если запрет длится до самого конца,
      // статус остаётся 'banned' (пунктир до маркера ×), а не «воскресает» в opp/extra.
      if (Math.abs(year - endYear) < 1e-9 && status !== 'banned' && bannedAt(p.id, endYear - 1e-6)) {
        status = 'banned';
      }
      const last = lastResult(p.id, year);
      return {
        year,
        status,
        seats: last ? last.result.seats : 0,
        pct: last ? last.result.pct : 0,
        election: last ? last.election : null,
      };
    });
    raw.set(p.id, anchors);
  }

  // 2) Назначить y по слотам в каждом ключевом году.
  // Собираем все годы, где есть якоря, и сортируем партии в каждом году.
  const allYears = new Set();
  raw.forEach((as) => as.forEach((a) => allYears.add(a.year)));
  const sortedYears = [...allYears].sort((a, b) => a - b);

  const yByPartyYear = new Map(); // "id@year" -> y
  for (const year of sortedYears) {
    const active = [];
    for (const p of parties) {
      const a = raw.get(p.id).find((v) => Math.abs(v.year - year) < 1e-9);
      if (!a) continue;
      active.push({ p, a });
    }
    const gov = active.filter((v) => v.a.status === 'gov').sort((a, b) => b.a.seats - a.a.seats || a.p.id.localeCompare(b.p.id));
    const opp = active.filter((v) => v.a.status === 'opp').sort((a, b) => b.a.seats - a.a.seats || a.p.id.localeCompare(b.p.id));
    const extra = active.filter((v) => v.a.status === 'extra' || v.a.status === 'banned').sort((a, b) => b.a.pct - a.a.pct || a.p.id.localeCompare(b.p.id));

    gov.forEach((v, i) => {
      yByPartyYear.set(`${v.p.id}@${year}`, GOV_Y - 8 - BAND_H / 2 - i * SLOT_PITCH);
    });
    opp.forEach((v, i) => {
      yByPartyYear.set(`${v.p.id}@${year}`, GOV_Y + 8 + BAND_H / 2 + i * SLOT_PITCH);
    });
    extra.forEach((v, i) => {
      yByPartyYear.set(`${v.p.id}@${year}`, EXTRA_TOP + i * EXTRA_PITCH);
    });
  }

  // 3) Финальные якоря с координатами и высотой полосы.
  const anchors = new Map();
  for (const p of parties) {
    const list = raw.get(p.id).map((a) => {
      const y = yByPartyYear.get(`${p.id}@${a.year}`);
      const h = a.status === 'extra' || a.status === 'banned' ? BAND_H_THIN : BAND_H;
      return { ...a, x: x(a.year), y, h };
    });
    anchors.set(p.id, list);
  }

  // 4) Кружки выборов: для каждого результата — якорь в год выборов.
  const badges = [];
  for (const e of ELECTIONS) {
    for (const r of e.results) {
      const list = anchors.get(r.party);
      if (!list) continue;
      const a = list.find((v) => Math.abs(v.year - e.year) < 1e-9);
      if (!a) continue;
      badges.push({
        election: e, result: r, partyId: r.party,
        x: a.x, y: a.y, h: a.h,
        parliamentary: r.seats > 0,
      });
    }
  }

  return {
    anchors,
    badges,
    shaded: SHADED_ZONES,
    govLineY: GOV_Y,
    extraTop: EXTRA_TOP,
    width: CHART_W,
    height: CHART_H,
    x,
  };
}

// Центр линии партии в произвольный год (для тултипов/поиска).
export function centerAt(anchors, year) {
  const list = anchors;
  if (!list || list.length === 0) return null;
  if (year <= list[0].year) return list[0];
  if (year >= list[list.length - 1].year) return list[list.length - 1];
  for (let i = 0; i < list.length - 1; i++) {
    const a = list[i], b = list[i + 1];
    if (year >= a.year && year <= b.year) {
      const t = (year - a.year) / Math.max(1e-9, b.year - a.year);
      return { year, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, h: a.h + (b.h - a.h) * t, status: t < 0.5 ? a.status : b.status };
    }
  }
  return list[list.length - 1];
}

export { electionById };

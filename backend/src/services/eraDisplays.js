import db from "../db/index.js";
import { sealedForSet } from "./sealedPrices.js";
import { slugOfSet } from "./setSlugs.js";
import { priceSource } from "./sealedMovers.js";

// Analyse "Displays je Ära" (Justus 03.12.2026: "ein Graph, wie die Booster-Boxen einer gesamten Ära abschneiden,
// also Karmesin & Purpur, Mega-Entwicklung usw."). Je Ära (card_sets.series) ein Korb: EIN Display jedes Sets.
// - Nur Displays, die die Set-Seite als Displaypreis führt (plausibel gegen den Booster) UND deren Katalog-Produkt
//   Tageswerte hat (sealed_catalog_prices, seit 09.11.2026). total = Sets mit Displaypreis, damit sichtbar ist, wie
//   viel der Ära der Verlauf abdeckt. Unter MIN_DISPLAYS Displays sagt ein Korb nichts über die Ära.
// - Verlauf als Kettenindex (wie setTotalValue.js): von Tag zu Tag zählen nur Displays mit Wert an beiden Tagen,
//   sonst ließe jedes neue Set den Korb springen.
// - Wechselt die Preisquelle eines Displays (Mittelwert <-> nur Cardmarket <-> nur TCGplayer), zählt dieser Tag für
//   das Display nicht: der Sprung kommt aus der Rechenweise, nicht vom Markt.
// - Displays, deren Preis sich in den letzten 30 Tageswerten (mindestens FROZEN_DAYS) nie bewegt hat, werden kaum
//   gehandelt (alte Serien, nur Cardmarket). Sie zählen mit (Justus 04.12.2026: ältere Ären vergleichen), sind aber
//   markiert; überwiegt das in einer Ära, ist sie thinTrade und ihr Verlauf sagt wenig.
// - Mindestens MIN_COVERAGE der Displays einer Ära müssen einen Verlauf haben (seit 04.12.2026 findet XY sein
//   Cardmarket-Gegenstück, siehe SERIES_PREFIX in sealedCatalog.js).
const MIN_DISPLAYS = 2;
const MIN_COVERAGE = 0.5;
const FROZEN_DAYS = 14;
const CARRY_DAYS = 14;
const CHANGE_DAYS = [30, 90, 180, 365];
const DAY_MS = 24 * 60 * 60 * 1000;

const setsStmt = db.prepare(`SELECT id, name, series, release_date FROM card_sets`);
const pricesStmt = db.prepare(`SELECT day, price_cents, cm_cents, tcg_cents FROM sealed_catalog_prices WHERE catalog_id = ? ORDER BY day`);


// Werte je Tag des Rasters; Lücken (ausgefallene Nacht) bis CARRY_DAYS mit dem letzten Wert gefüllt
function onGrid(prices, index, length) {
  const out = new Array(length).fill(null);
  for (const p of prices) if (index.has(p.day)) out[index.get(p.day)] = { v: p.price_cents / 100, src: priceSource(p) };
  let last = null;
  let age = 0;
  for (let i = 0; i < length; i++) {
    if (out[i]) {
      last = out[i];
      age = 0;
    } else if (last && ++age <= CARRY_DAYS) out[i] = last;
  }
  return out;
}

// Ø Displaypreis je Tag, vom letzten Tag aus rückwärts verkettet
function chain(series, length) {
  const end = length - 1;
  const now = series.filter((s) => s[end]);
  const out = new Array(length).fill(null);
  if (!now.length) return out;
  out[end] = now.reduce((a, s) => a + s[end].v, 0) / now.length;
  for (let i = end - 1; i >= 0; i--) {
    const both = series.filter((s) => s[i] && s[i + 1]);
    if (!both.length) break;
    const same = both.filter((s) => s[i].src === s[i + 1].src);
    const a = same.reduce((x, s) => x + s[i].v, 0);
    const b = same.reduce((x, s) => x + s[i + 1].v, 0);
    out[i] = a > 0 && b > 0 ? out[i + 1] * (a / b) : out[i + 1];
  }
  return out;
}

// Veränderung in % gegen den Wert vor so vielen Tagen (Verlauf kürzer: gegen den ersten Wert)
function changes(values, days) {
  const end = values.length - 1;
  const res = {};
  for (const d of CHANGE_DAYS) {
    const from = new Date(Date.parse(days[end]) - d * DAY_MS).toISOString().slice(0, 10);
    const i = values.findIndex((v, k) => v != null && days[k] >= from);
    res[d] = i < 0 || i === end || values[end] == null ? null : Math.round((values[end] / values[i] - 1) * 1000) / 10;
  }
  return res;
}

export function buildEraDisplays() {
  const eras = new Map();
  for (const s of setsStmt.all()) {
    const display = s.series ? sealedForSet(s.id)?.display : null;
    if (!display) continue;
    if (!eras.has(s.series)) eras.set(s.series, { series: s.series, total: 0, newest: "", items: [] });
    const era = eras.get(s.series);
    era.total++;
    if ((s.release_date || "") > era.newest) era.newest = s.release_date;
    const prices = display.catalogId ? pricesStmt.all(display.catalogId) : [];
    const recent = prices.slice(-30);
    const frozen = recent.length >= FROZEN_DAYS && recent.every((p) => p.price_cents === recent[0].price_cents);
    if (prices.length) era.items.push({ set: s, display, prices, frozen });
  }

  // Alle Ären auf demselben Tagesraster (erster bis letzter gespeicherter Tag)
  const all = [...eras.values()].flatMap((e) => e.items.flatMap((x) => x.prices.map((p) => p.day))).sort();
  if (!all.length) return [];
  const days = [];
  for (let t = Date.parse(all[0]); t <= Date.parse(all[all.length - 1]); t += DAY_MS) days.push(new Date(t).toISOString().slice(0, 10));
  const index = new Map(days.map((d, i) => [d, i]));
  const end = days.length - 1;

  const out = [];
  for (const era of eras.values()) {
    const items = era.items.map((x) => ({ ...x, grid: onGrid(x.prices, index, days.length) })).filter((x) => x.grid[end]);
    if (items.length < MIN_DISPLAYS || items.length < era.total * MIN_COVERAGE) continue;
    const frozenCount = items.filter((x) => x.frozen).length;
    const avg = chain(
      items.map((x) => x.grid),
      days.length
    );
    out.push({
      series: era.series,
      newest: era.newest,
      total: era.total,
      count: items.length,
      frozen: frozenCount, // Displays ohne Preisbewegung (kaum gehandelt)
      thinTrade: frozenCount * 2 >= items.length, // Ära überwiegend ohne Bewegung: Verlauf sagt wenig
      average: Math.round(avg[end] * 100) / 100,
      sum: Math.round(items.reduce((a, x) => a + x.grid[end].v, 0) * 100) / 100,
      change: changes(avg, days),
      history: days.map((day, i) => ({ day, value: avg[i] })).filter((p) => p.value != null).map((p) => ({ ...p, value: Math.round(p.value * 100) / 100 })),
      sets: items
        .map((x) => ({
          id: x.set.id,
          slug: slugOfSet(x.set.id),
          name: x.set.name,
          release_date: x.set.release_date,
          catalogId: x.display.catalogId,
          image: x.display.image ?? null,
          price: x.grid[end].v,
          frozen: x.frozen,
          change: changes(chain([x.grid], days.length), days),
        }))
        .sort((a, b) => (b.release_date || "").localeCompare(a.release_date || "")),
    });
  }
  return out.sort((a, b) => b.newest.localeCompare(a.newest));
}

import db from "../db/index.js";
import { variantSeries } from "./cardService.js";
import { hasReliableSeries } from "./marketStats.js";
import { slugOfCard } from "./cardSlugs.js";

// Analyse "Budget-Finder" (Justus 18./20.12.2026: "Vorschläge für 5, 20, 50, 100, 250, 1000 €", "mehr Karten"):
// Karten, die gerade 4 bis 30 % weniger kosten als im Schnitt ihrer 30 Tage davor. Bewusst KEINE Kaufempfehlung und
// keine Prognose (Nutzungsbedingungen Ziff. 4: keine Anlage-, Kauf- oder Verkaufsberatung) - nur Fakten, Regel offen
// genannt und jede Nacht an den eigenen Daten geprüft (buildCheck).
// Warum diese Regel: Test am 18.12.2026 an ca. 530 zufälligen Karten, zwei Stichtage: 30 Tage später teurer waren 54 %
// der Karten unter ihrem Schnitt, 44 % aller und 30 % der Karten über ihrem Schnitt. Die Zusatzregel "seit 7 Tagen
// stabil" schnitt in einem der beiden Monate schlechter ab und fiel deshalb weg.
export const BUDGETS = [5, 20, 50, 100, 250, 1000];
const MIN_PRICE = 2;
const MIN_DIP = 4;
export const MAX_DIP = 30; // darüber stimmen oft die Preisdaten nicht
const MIN_DAYS = 15; // Tageswerte im 30-Tage-Fenster
const PAGE = 24;
const DAY_MS = 86400000;

const cardsStmt = db.prepare(`
  SELECT c.id, c.external_id, c.name, c.number, c.rarity, c.set_id, c.set_name, c.image_small, c.cardmarket_pid_conflict
  FROM cards c WHERE c.game_id = (SELECT id FROM games WHERE slug = 'pokemon')
`);
const ms = (p) => Date.parse(p.fetched_at);
const round2 = (n) => Math.round(n * 100) / 100;

// Abstand des Preises an Punkt i zum Schnitt der 30 Tage davor, in Prozent (null = zu wenig Verlauf)
export function versusAverage(points, i) {
  const from = ms(points[i]) - 30 * DAY_MS;
  let sum = 0;
  let n = 0;
  for (let k = i - 1; k >= 0 && ms(points[k]) >= from; k--) {
    sum += points[k].price;
    n++;
  }
  if (n < MIN_DAYS || !(sum > 0)) return null;
  return { avg: sum / n, pct: (points[i].price / (sum / n) - 1) * 100 };
}

// Rückblick: dieselbe Regel auf den Stand vor 30 Tagen angewendet - wie viele Karten sind heute teurer?
function pastCheck(points) {
  const cutoff = ms(points[points.length - 1]) - 30 * DAY_MS;
  let i = -1;
  while (i + 1 < points.length && ms(points[i + 1]) <= cutoff) i++;
  if (i < 0 || cutoff - ms(points[i]) > 3 * DAY_MS || points[i].price < MIN_PRICE) return null;
  const v = versusAverage(points, i);
  return v && { pct: v.pct, change: (points[points.length - 1].price / points[i].price - 1) * 100 };
}
function summary(list) {
  if (!list.length) return null;
  const sorted = list.map((x) => x.change).sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return {
    count: list.length,
    upPct: Math.round((sorted.filter((c) => c > 0).length / sorted.length) * 100),
    median: Math.round((sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2) * 10) / 10,
  };
}

export function buildBudgetFinder() {
  const now = Date.now();
  const bySet = new Map(); // Preise je Set, für den Platz im Set
  const hits = [];
  const past = [];
  const checked = Object.fromEntries(BUDGETS.map((b) => [b, 0]));
  for (const c of cardsStmt.all()) {
    const points = variantSeries(c.id, "normal");
    if (!points.length) continue;
    const last = points[points.length - 1];
    if (!bySet.has(c.set_id)) bySet.set(c.set_id, []);
    bySet.get(c.set_id).push(last.price);
    if (now - ms(last) > 3 * DAY_MS) continue;
    const p = pastCheck(points);
    if (p) past.push(p);

    const budget = BUDGETS.find((b) => last.price <= b);
    if (!budget || last.price < MIN_PRICE) continue;
    const v = versusAverage(points, points.length - 1);
    if (!v) continue;
    checked[budget]++;
    if (v.pct > -MIN_DIP || v.pct < -MAX_DIP) continue;
    const since = new Date(ms(last) - 30 * DAY_MS).toISOString();
    if (!hasReliableSeries(c.id, c.cardmarket_pid_conflict, 30, since, last.fetched_at)) continue;
    const recent = points.filter((x) => ms(x) >= ms(last) - 60 * DAY_MS);
    hits.push({
      budget,
      setId: c.set_id,
      external_id: c.external_id,
      slug: slugOfCard(c.external_id),
      name: c.name,
      number: c.number,
      rarity: c.rarity,
      set_name: c.set_name,
      image_small: c.image_small,
      price: last.price,
      avg: round2(v.avg),
      dip: Math.round(-v.pct * 10) / 10,
      since: recent[0].fetched_at.slice(0, 10),
      points: recent.map((x) => round2(x.price)),
    });
  }
  for (const list of bySet.values()) list.sort((a, b) => b - a);
  const groups = Object.fromEntries(BUDGETS.map((b) => [b, []]));
  for (const { budget, setId, ...h } of hits) groups[budget].push({ ...h, rank: bySet.get(setId).indexOf(h.price) + 1 });
  return {
    groups,
    checked,
    check: {
      day: new Date(now - 30 * DAY_MS).toISOString().slice(0, 10),
      below: summary(past.filter((x) => x.pct <= -MIN_DIP && x.pct >= -MAX_DIP)),
      all: summary(past),
      above: summary(past.filter((x) => x.pct >= MIN_DIP)),
    },
  };
}

// Für "Meine Watchlist" (watchlistAnalysis.js): eine einzelne Karte gegen ihren 30-Tage-Schnitt, mit denselben
// Schutzregeln wie oben. dip > 0 = unter dem Schnitt, null = kein verlässlicher Vergleich (note sagt warum).
const conflictStmt = db.prepare(`SELECT cardmarket_pid_conflict AS pid FROM cards WHERE id = ?`);
export function priceVersusAverage(cardId) {
  const points = variantSeries(cardId, "normal");
  if (!points.length) return { price: null, avg: null, dip: null, note: "noch kein Preis", since: null, points: [] };
  const last = points[points.length - 1];
  const recent = points.filter((x) => ms(x) >= ms(last) - 60 * DAY_MS);
  const base = { price: last.price, avg: null, dip: null, note: null, since: recent[0].fetched_at.slice(0, 10), points: recent.map((x) => round2(x.price)) };
  const v = Date.now() - ms(last) > 3 * DAY_MS ? null : versusAverage(points, points.length - 1);
  if (!v) return { ...base, note: "zu wenig Preisverlauf" };
  const since = new Date(ms(last) - 30 * DAY_MS).toISOString();
  if (v.pct < -MAX_DIP || !hasReliableSeries(cardId, conflictStmt.get(cardId)?.pid, 30, since, last.fetched_at)) {
    return { ...base, note: "Preis schwankt stark" };
  }
  return { ...base, avg: round2(v.avg), dip: Math.round(-v.pct * 10) / 10 };
}

const SORTS = {
  rank: (a, b) => a.rank - b.rank || b.price - a.price,
  dip: (a, b) => b.dip - a.dip || a.rank - b.rank,
  price: (a, b) => b.price - a.price || a.rank - b.rank,
};
export function budgetPage(data, query) {
  const budget = BUDGETS.includes(Number(query.budget)) ? Number(query.budget) : 50;
  const sort = Object.hasOwn(SORTS, query.sort) ? query.sort : "rank";
  const offset = Math.max(0, Math.floor(Number(query.offset)) || 0);
  const list = data.groups[budget];
  return {
    budget,
    total: list.length,
    checked: data.checked[budget],
    check: data.check,
    cards: [...list].sort(SORTS[sort]).slice(offset, offset + PAGE),
  };
}

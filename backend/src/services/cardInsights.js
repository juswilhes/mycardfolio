import db from "../db/index.js";
import { latestTrend, variantSeries } from "./cardService.js";
import { slugOfCard } from "./cardSlugs.js";
import { slugOfSet } from "./setSlugs.js";
import { analysis } from "./analysisCache.js";

// Eigene Fakten je Karte für Kartenseite und Suchmaschinen (Justus 04.12.2026: "wir bekommen keinen Traffic"):
// Google zeigte 21.000 fast gleiche Kartenseiten kaum noch. Diese Angaben unterscheiden jede Seite von den
// anderen und kommen nur aus unseren eigenen Daten: Platz im Set nach Wert, Höchst-/Tiefstwert im Jahr,
// Veränderung über 30/90/365 Tage und weitere Karten desselben Pokémon. Platz und Preise aller Karten
// rechnet der Nachtlauf (analysisCache "cardRanks"), der Verlauf kommt je Seitenaufruf aus derselben Reihe
// wie der Graph (variantSeries) - so stimmen Text, Zahl und Graph überein.

const DAY_MS = 86400000;
const allCardsStmt = db.prepare(`
  SELECT c.id, c.external_id, c.set_id FROM cards c
  WHERE c.game_id = (SELECT id FROM games WHERE slug = 'pokemon')
`);

// Nachtlauf: aktueller Preis (wie Kartenseite) jeder Karte + Platz im Set
export function buildCardRanks() {
  const bySet = new Map();
  const prices = {};
  for (const c of allCardsStmt.all()) {
    const price = latestTrend(c.id)?.price;
    if (price == null) continue;
    prices[c.external_id] = price;
    if (!bySet.has(c.set_id)) bySet.set(c.set_id, []);
    bySet.get(c.set_id).push([c.external_id, price]);
  }
  const ranks = {};
  for (const list of bySet.values()) {
    list.sort((a, b) => b[1] - a[1]);
    list.forEach(([id], i) => (ranks[id] = [i + 1, list.length]));
  }
  return { prices, ranks };
}

const sameDexStmt = db.prepare(`
  SELECT c.external_id, c.name, c.name_de, c.set_name, c.number, c.image_small, s.release_date
  FROM cards c LEFT JOIN card_sets s ON s.id = c.set_id
  WHERE c.national_pokedex = ? AND c.external_id != ?
`);
const sameNameStmt = db.prepare(`
  SELECT c.external_id, c.name, c.name_de, c.set_name, c.number, c.image_small, s.release_date
  FROM cards c LEFT JOIN card_sets s ON s.id = c.set_id
  WHERE c.name = ? AND c.external_id != ?
`);
const cardRowStmt = db.prepare(`SELECT id, external_id, set_id, national_pokedex, name FROM cards WHERE external_id = ?`);

// Veränderung gegen den letzten Wert vor N Tagen (nur wenn der Verlauf so weit zurückreicht)
function changeOver(points, days) {
  const last = points[points.length - 1];
  const cutoff = Date.parse(last.fetched_at) - days * DAY_MS;
  let base = null;
  for (const p of points) {
    if (Date.parse(p.fetched_at) <= cutoff) base = p;
    else break;
  }
  if (!base || !(base.price > 0) || Date.parse(base.fetched_at) < cutoff - 7 * DAY_MS) return null;
  return (last.price / base.price - 1) * 100;
}

export function cardInsights(externalId) {
  const c = cardRowStmt.get(externalId);
  if (!c) return null;
  const { prices, ranks } = analysis("cardRanks") ?? { prices: {}, ranks: {} };
  const out = {};

  const rank = ranks[externalId];
  if (rank) out.rank = { position: rank[0], of: rank[1], setSlug: slugOfSet(c.set_id) };

  const points = variantSeries(c.id, "normal");
  if (points.length >= 2) {
    const last = points[points.length - 1];
    const yearAgo = Date.parse(last.fetched_at) - 365 * DAY_MS;
    const year = points.filter((p) => Date.parse(p.fetched_at) >= yearAgo);
    let high = year[0];
    let low = year[0];
    for (const p of year) {
      if (p.price > high.price) high = p;
      if (p.price < low.price) low = p;
    }
    out.since = points[0].fetched_at.slice(0, 10);
    out.high = { price: high.price, day: high.fetched_at.slice(0, 10) };
    out.low = { price: low.price, day: low.fetched_at.slice(0, 10) };
    out.change = { 30: changeOver(points, 30), 90: changeOver(points, 90), 365: changeOver(points, 365) };
  }

  // Weitere Karten desselben Pokémon (über die Pokédex-Nummer, sonst gleicher Name), die wertvollsten zuerst
  const dex = c.national_pokedex && c.national_pokedex !== "[]" ? c.national_pokedex : null;
  const others = (dex ? sameDexStmt.all(dex, externalId) : sameNameStmt.all(c.name, externalId))
    .map((r) => ({ ...r, price: prices[r.external_id] ?? null }))
    .filter((r) => r.price != null)
    .sort((a, b) => b.price - a.price);
  out.related = {
    total: others.length,
    cards: others.slice(0, 6).map((r) => ({
      external_id: r.external_id,
      slug: slugOfCard(r.external_id),
      name: r.name,
      name_de: r.name_de,
      set_name: r.set_name,
      number: r.number,
      image_small: r.image_small,
      year: r.release_date ? r.release_date.slice(0, 4) : null,
      price: r.price,
    })),
  };
  return out;
}

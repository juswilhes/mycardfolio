import db from "../db/index.js";
import { listWatchlist, listSealedWatchlist } from "./watchlistService.js";
import { priceVersusAverage, versusAverage, MAX_DIP } from "./budgetFinder.js";
import { priceSource } from "./sealedMovers.js";
import { analysis } from "./analysisCache.js";

// Analyse "Meine Watchlist" (Justus 20.12.2026): Was von der Merkliste ist gerade günstig? Karten gegen den Schnitt
// ihrer 30 Tage davor (Regel wie Budget-Finder), Sealed genauso und zusätzlich gegen den Inhalt (fertige
// Nacht-Auswertung). Je Nutzer beim Aufruf gerechnet, aber nur aus gespeicherten Nachtpreisen und nur für die wenigen
// gemerkten Einträge.
const cheapestFirst = (value) => (a, b) => (value(a) == null) - (value(b) == null) || value(b) - value(a);

// Sealed-Produkt gegen seinen 30-Tage-Schnitt, gleiche Form wie priceVersusAverage. Es zählen nur Tage mit derselben
// Preisquelle wie heute: wechselt sie, springt der Wert ohne Marktbewegung (priceSource, sealedMovers.js).
const MAX_DAY_FACTOR = 1.5; // wie bei den Karten: größere Sprünge an einem Tag sind fast nie echt
const sealedSeriesStmt = db.prepare(`
  SELECT day, price_cents, cm_cents, tcg_cents FROM sealed_catalog_prices
  WHERE catalog_id = ? AND day >= date('now', '-60 day') ORDER BY day
`);
function sealedVersusAverage(catalogId) {
  const rows = sealedSeriesStmt.all(catalogId);
  const last = rows[rows.length - 1];
  if (!last) return { avg: null, dip: null, note: "noch kein Preis", since: null, points: [] };
  const points = rows.filter((r) => priceSource(r) === priceSource(last)).map((r) => ({ fetched_at: r.day, price: r.price_cents / 100 }));
  const base = { avg: null, dip: null, note: null, since: points[0].fetched_at, points: points.map((p) => p.price) };
  const fresh = Date.now() - Date.parse(last.day) <= 4 * 86400000;
  const v = fresh ? versusAverage(points, points.length - 1) : null;
  if (!v) return { ...base, note: "zu wenig Preisverlauf" };
  const jump = points.some((p, i) => i > 0 && Math.max(p.price / points[i - 1].price, points[i - 1].price / p.price) > MAX_DAY_FACTOR);
  if (jump || v.pct < -MAX_DIP) return { ...base, note: "Preis schwankt stark" };
  return { ...base, avg: Math.round(v.avg * 100) / 100, dip: Math.round(-v.pct * 10) / 10 };
}

export function analyseWatchlist(userId) {
  const contents = new Map(analysis("sealedVsContents").map((p) => [p.id, p]));
  const cards = listWatchlist(userId).map((c) => ({
    external_id: c.external_id,
    slug: c.slug,
    name: c.name,
    number: c.number,
    rarity: c.rarity,
    set_name: c.set_name,
    image_small: c.image_small,
    ...priceVersusAverage(c.card_id),
  }));
  const sealed = listSealedWatchlist(userId).map((p) => {
    const found = contents.get(p.catalog_id);
    // Gilt im Katalog ein anderer Preis als der aus dem Vergleich (Quellen zu weit auseinander), passte die Rechnung
    // nicht zum angezeigten Preis: dann kein Vergleich mit dem Inhalt.
    const c = found && Math.abs(found.priceCents - p.price_cents) <= p.price_cents * 0.01 ? found : null;
    return {
      id: p.catalog_id,
      name: p.name,
      image: p.image,
      setName: p.set_name,
      priceCents: p.price_cents,
      contentsCents: c?.contentsCents ?? null,
      diffCents: c?.diffCents ?? null,
      check: c?.check ?? null,
      ...sealedVersusAverage(p.catalog_id),
    };
  });
  return { cards: cards.sort(cheapestFirst((c) => c.dip)), sealed: sealed.sort(cheapestFirst((p) => p.dip)) };
}

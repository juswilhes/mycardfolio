import { listWatchlist, listSealedWatchlist } from "./watchlistService.js";
import { priceVersusAverage } from "./budgetFinder.js";
import { analysis } from "./analysisCache.js";

// Analyse "Meine Watchlist" (Justus 20.12.2026): Was von der Merkliste ist gerade günstig? Karten gegen den Schnitt
// ihrer 30 Tage davor (Regel wie Budget-Finder), Sealed gegen den Inhalt (fertige Nacht-Auswertung). Je Nutzer beim
// Aufruf gerechnet, aber nur aus gespeicherten Nachtpreisen und nur für die wenigen gemerkten Einträge.
const cheapestFirst = (value) => (a, b) => (value(a) == null) - (value(b) == null) || value(b) - value(a);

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
    const c = contents.get(p.catalog_id);
    return {
      id: p.catalog_id,
      name: p.name,
      image: p.image,
      setName: p.set_name,
      // mit Vergleich der Preis aus denselben Quellen wie der Inhalt (siehe sealedVsContents.js), sonst der Katalogpreis
      priceCents: c?.priceCents ?? p.price_cents,
      contentsCents: c?.contentsCents ?? null,
      diffCents: c?.diffCents ?? null,
      pct: c?.pct ?? null,
      check: c?.check ?? null,
    };
  });
  // uneinige Preisquellen ("split") stehen zwischen günstiger und teurer, nicht über wirklich Günstigem
  return { cards: cards.sort(cheapestFirst((c) => c.dip)), sealed: sealed.sort(cheapestFirst((p) => (p.check === "split" ? 0 : p.pct))) };
}

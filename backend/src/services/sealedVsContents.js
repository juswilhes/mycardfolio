import db from "../db/index.js";
import { slugOfSet } from "./setSlugs.js";
import { sealedBreakdowns } from "./sealedCatalog.js";

// Analyse "Sealed vs. Inhalt" (Justus 20.12.2026, Idee aus einem TikTok: Top-Trainer-Boxen gegen die Preise der
// Booster und der Promo-Karte gerechnet): Was kostet ein Sealed-Produkt, und was kosten seine Booster und
// Promo-Karten einzeln? Gegen Scheinschnäppchen:
//  - nur Produkte, bei denen feststeht, aus welchem Set JEDER Booster stammt (boosterBreakdown, sealedContents.js)
//  - Produkt und Booster immer aus DERSELBEN Preisquelle: Cardmarkets Liste mittelt über alle Sprachen, TCGplayer ist
//    nur englisch - ein TCGplayer-Produkt gegen Cardmarket-Booster ergäbe einen Unterschied, den es nicht gibt.
//    Beide Quellen vorhanden = Mittelwert; zeigen sie in verschiedene Richtungen, gilt das Ergebnis als offen ("split").
//  - Promo-Karten nur, wenn bekannt (promoValue, vorsichtig), Zubehör zählt nie: der Inhalt ist eher zu niedrig.
//  - Mehr als MAX_PCT über dem Preis ist bei so dünn gehandelter Ware fast immer ein falscher Preis: fehlt.
const MAX_PCT = 60;
const MIN_PCT = -75;
const MAX_PROMO_SHARE = 0.8;

const productsStmt = db.prepare(`
  SELECT id, set_id, name, image, price_cents, cm_cents, tcg_cents, booster_count, promo_value_cents
  FROM sealed_catalog
  WHERE set_id != '' AND booster_count > 0 AND price_cents > 0 AND updated_at >= date('now', '-3 day')
`);
const setsStmt = db.prepare(`
  SELECT id, name, series, release_date, auto_booster_cm_cents AS cm, auto_booster_tcg_cents AS tcg FROM card_sets
`);

// Produktart für den Filter, Reihenfolge zählt
const KINDS = [
  ["etb", /elite trainer box/i],
  ["display", /booster box/i],
  ["bundle", /booster bundle|art bundle/i],
  ["blister", /blister/i],
  ["tin", /\btins?\b/i],
];
const kindOf = (name) => KINDS.find(([, re]) => re.test(name))?.[0] ?? "other";

export function buildSealedVsContents() {
  const sets = new Map(setsStmt.all().map((s) => [s.id, s]));
  const breakdowns = sealedBreakdowns();
  const items = [];
  for (const p of productsStmt.all()) {
    const parts = breakdowns[p.id];
    if (!parts) continue;
    // einzelne Booster sind kein Produkt mit Inhalt
    if (p.booster_count === 1 && !/blister/i.test(p.name)) continue;
    const promo = p.promo_value_cents && p.promo_value_cents < p.price_cents * MAX_PROMO_SHARE ? p.promo_value_cents : 0;

    const viewOf = (src, priceCents) => {
      if (!priceCents || parts.some(([id]) => !sets.get(id)?.[src])) return null;
      const boosters = parts.reduce((sum, [id, n]) => sum + n * sets.get(id)[src], 0);
      return { price: priceCents, boosters, pct: ((boosters + promo) / priceCents - 1) * 100 };
    };
    const views = [viewOf("cm", p.cm_cents), viewOf("tcg", p.tcg_cents)].filter(Boolean);
    if (!views.length) continue;
    const avg = (k) => Math.round(views.reduce((s, v) => s + v[k], 0) / views.length);
    const price = avg("price");
    const boosters = avg("boosters");
    const contents = boosters + promo;
    const pct = (contents / price - 1) * 100;
    if (pct > MAX_PCT || pct < MIN_PCT || views.some((v) => v.pct > MAX_PCT * 2)) continue;
    const own = sets.get(p.set_id);
    items.push({
      id: p.id,
      name: p.name,
      image: p.image,
      kind: kindOf(p.name),
      setId: p.set_id,
      setSlug: slugOfSet(p.set_id),
      setName: own.name,
      release_date: own.release_date,
      priceCents: price,
      boosters: parts.map(([id, n]) => {
        const s = sets.get(id);
        const used = [p.cm_cents && s.cm, p.tcg_cents && s.tcg].filter(Boolean);
        return { set: s.name, count: n, cents: Math.round(used.reduce((a, b) => a + b, 0) / used.length) };
      }),
      boosterCents: boosters,
      promoCents: promo || null,
      contentsCents: contents,
      diffCents: contents - price,
      pct: Math.round(pct * 10) / 10,
      // both = beide Quellen zeigen dieselbe Richtung, split = sie widersprechen sich, one = nur eine Quelle
      check: views.length < 2 ? "one" : Math.sign(views[0].pct) === Math.sign(views[1].pct) ? "both" : "split",
    });
  }
  return items.sort((a, b) => b.pct - a.pct);
}

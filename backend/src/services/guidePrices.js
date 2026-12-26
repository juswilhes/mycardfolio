import db from "../db/index.js";
import { recordPrices } from "./cardService.js";
import { cardmarketRows, AVG30_BAND } from "./priceProvider.js";
import { loadGuide, expansionOfProduct, resolveInExpansion, guessExpansion } from "./cardmarketGuide.js";
import { robustPrice, usdToEur } from "./priceProvider.js";
import { tcgJson, groupKey, TCG_GROUP_ALIAS } from "./sealedPrices.js";
import { rebuildAnalysisCache } from "./analysisCache.js";

// Der Hauptweg für die Nacht-Preise: Cardmarkets öffentliche Preisliste (eine Datei mit
// allen Produkten, täglich neu) statt ~20.000 Einzelabfragen bei TCGdex. Jede Karte
// bekommt ihr Cardmarket-Produkt aus unserer Datenbank (kam ursprünglich von TCGdex);
// wo das fehlt oder mehreren Karten desselben Sets zugeordnet ist, wird das richtige
// Produkt über Name + Angriffe gesucht (cardmarketGuide.js). Karten, die sich so nicht
// eindeutig zuordnen lassen, übernimmt weiter der Einzelabruf in priceFetcher.js.
const cardsStmt = db.prepare(`
  SELECT id, external_id, name, number, set_id, rarity, abilities, attacks,
         cardmarket_product_id AS pid, cardmarket_pid_locked AS locked, variant_flags, price_valid_from
  FROM cards WHERE game_id = (SELECT id FROM games WHERE slug = 'pokemon')
`);

const recentSetsStmt = db.prepare(`SELECT id FROM card_sets WHERE release_date >= ?`);

// Gleiche Karte zweimal im Set (Justus 29.10.2026: Pikachu Cosmic Eclipse #66 Common und #241 Secret Rare,
// Vaporeon Skyridge #33 und H31): Cardmarket führt beide unter EXAKT demselben Namen, die Suche über Name +
// Angriffe findet also keinen eindeutigen Treffer, und TCGdex gibt oft beiden das teure Produkt. Folge waren
// falsch festgeschriebene Produkte (Pikachu Common 184 EUR) und Preise im Wechsel. Zuordnung hier: die
// gewöhnlichere Karte bekommt das günstigere Produkt - aber nur bei Common < Uncommon < Rare < Rare Holo
// (darüber stimmt die Reihenfolge nicht immer: Special Illustration Rare oft teurer als Mega Hyper Rare);
// bleibt danach genau eine seltenere Karte übrig, bekommt sie das letzte Produkt. Nur wenn alles eindeutig ist:
// gleich viele Produkte wie Karten, Trend, Tiefstpreis und 30-Tage-Schnitt in derselben Reihenfolge, jedes
// Produkt mind. 1,5x teurer als das vorige, und der TCGplayer-Wert der Karte widerspricht nicht.
// Geprüft am 29.10.2026 an 1.871 Karten gegen TCGplayer.
// Seit 26.12.2026 auch die normale EX-/GX-Karte gegen ihre Full-Art/Secret-Fassung (Justus: Togepi & Cleffa &
// Igglybuff-GX #143a stand bei 32 statt ca. 450 EUR - beide hatten das Produkt der normalen #143). Geprüft an
// 254 Karten: bei 194 stimmte die Zuordnung mit dem bisherigen Preis überein, von den übrigen lagen 44 näher an
// TCGplayer, 12 weiter weg (meist nur der Abstand Europa/USA). NICHT für V/VMAX: in den Trainer Galleries ist die
// "Rare Holo VMAX" oft die teurere Karte (Pikachu VMAX TG17).
const BASE_RANK = { common: 1, uncommon: 2, rare: 3, "rare holo": 4, "rare holo gx": 5, "rare holo ex": 5 };
const lastTcgplayerStmt = db.prepare(`
  SELECT price FROM price_snapshots
  WHERE card_id = ? AND source = 'tcgplayer' AND price_type IN ('xcheck', 'xcheck_off') AND variant = 'normal'
    AND fetched_at >= COALESCE((SELECT price_valid_from FROM cards WHERE id = ?), '')
  ORDER BY fetched_at DESC LIMIT 1
`);
const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const parseList = (json) => {
  try {
    return JSON.parse(json) ?? [];
  } catch {
    return [];
  }
};
const productSig = (name) => {
  const m = name.match(/^(.*?)\s*(?:\[(.*)\])?\s*$/);
  return `${norm(m[1])}|${(m[2] ?? "").split("|").map(norm).filter(Boolean).sort().join(",")}`;
};
const cardSig = (c) =>
  `${norm(c.name)}|${[...parseList(c.abilities), ...parseList(c.attacks)].map((a) => norm(a.name)).filter(Boolean).sort().join(",")}`;
const factor = (a, b) => Math.max(a, b) / Math.min(a, b);
const sameOrder = (a, b) => a.length === b.length && a.every((p, i) => p.id === b[i].id);

export function pairIdenticalProducts(guide, cards, setExpansion) {
  const groups = new Map();
  for (const c of cards) {
    const key = `${c.set_id}#${cardSig(c)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(c);
  }
  const result = new Map();
  for (const [key, list] of groups) {
    if (list.length < 2) continue;
    const expansion = setExpansion.get(list[0].set_id);
    if (!expansion) continue;
    const sig = key.slice(key.indexOf("#") + 1);
    const products = (guide.byExpansion.get(expansion) ?? [])
      .filter((p) => productSig(p.name) === sig)
      .map((p) => ({ id: p.id, ...guide.prices.get(p.id) }))
      .filter((p) => p.trend > 0);
    if (products.length !== list.length) continue;

    const rarities = list.map((c) => (c.rarity ?? "").toLowerCase());
    if (rarities.some((r) => !r || r === "none" || r === "promo")) continue;
    const base = list.filter((c) => BASE_RANK[(c.rarity ?? "").toLowerCase()] != null);
    if (new Set(base.map((c) => c.rarity.toLowerCase())).size !== base.length) continue; // zwei gleiche Stufen: unklar
    // mehrere seltenere Karten: nur die gewöhnlichen bekommen die günstigsten Produkte, die anderen bleiben offen
    const rest = list.length - base.length;
    if (!base.length) continue;

    const byTrend = [...products].sort((a, b) => a.trend - b.trend);
    const byLow = products.filter((p) => p.low > 0).sort((a, b) => a.low - b.low);
    const byAvg = products.filter((p) => p.avg30 > 0).sort((a, b) => a.avg30 - b.avg30);
    if (!sameOrder(byTrend, byLow) || !sameOrder(byTrend, byAvg)) continue;
    if (!byTrend.every((p, i) => i === 0 || p.trend >= byTrend[i - 1].trend * 1.5)) continue;

    const sorted = [...base].sort((a, b) => BASE_RANK[a.rarity.toLowerCase()] - BASE_RANK[b.rarity.toLowerCase()]);
    const assign = sorted.map((c, i) => [c, byTrend[i]]);
    if (rest === 1) assign.push([list.find((c) => !base.includes(c)), byTrend[byTrend.length - 1]]);
    // Kaputter Eintrag bei Cardmarket (Blissey Aquapolis: Rare für 0,02 EUR): dann lieber gar nicht zuordnen
    if (assign.some(([c, p]) => BASE_RANK[(c.rarity ?? "").toLowerCase()] !== 1 && p.trend < 0.1)) continue;
    const veto = assign.some(([c, p]) => {
      const ref = lastTcgplayerStmt.get(c.id, c.id)?.price;
      return ref > 0 && factor(p.trend, ref) > 2.5 && byTrend.some((q) => q.id !== p.id && factor(q.trend, ref) <= 2.5);
    });
    if (veto) continue;
    for (const [c, p] of assign) result.set(c.id, p.id);
  }
  return result;
}

// Neue Sets: dieselbe Karte in mehreren Fassungen (Double Rare, Illustration Rare, Special Illustration Rare ...).
// Justus 09.11.2026: Mega Rayquaza ex Delta Reign #138 stand bei 6 EUR statt ca. 350 EUR - TCGdex gibt allen
// Fassungen das Produkt der günstigsten. Cardmarket vergibt die Produktnummern aber in der Reihenfolge der
// Kartennummern (Delta Reign: #84 -> 918912, #138 -> 918982, #141 -> 918985). Zuordnung daher: Karten nach Nummer,
// Produkte nach Produktnummer (Gruppe = gleicher Kartenname). Nur wenn es genau so viele Produkte wie Karten gibt und jede Zuordnung zum
// TCGplayer-Preis derselben Karte passt (höchstens 3x Abstand, Werte unter 1 EUR zählen nicht); sonst bleibt die
// Gruppe offen. Gruppen, deren Karten schon fest verschiedenen Produkten zugeordnet sind, bleiben unangetastet.
const setNameStmt = db.prepare(`SELECT name FROM card_sets WHERE id = ?`);
const tcgCache = new Map(); // "Tag|Set" -> Map Nummer -> EUR
const cardNo = (n) => String(n ?? "").split("/")[0].replace(/^0+(?=\d)/, "").toLowerCase();
async function tcgplayerCardPrices(setId) {
  const key = `${new Date().toISOString().slice(0, 10)}|${setId}`;
  if (tcgCache.has(key)) return tcgCache.get(key);
  const out = new Map();
  try {
    const name = setNameStmt.get(setId)?.name;
    const alias = TCG_GROUP_ALIAS[setId];
    const hits = (await tcgJson("/groups")).filter((g) => (alias ? g.name === alias : groupKey(g.name) === groupKey(name)));
    if (hits.length === 1) {
      const [products, prices] = [await tcgJson(`/${hits[0].groupId}/products`), await tcgJson(`/${hits[0].groupId}/prices`)];
      const rate = await usdToEur();
      const bySub = new Map();
      for (const r of prices) if (r.marketPrice > 0) bySub.set(`${r.productId}|${r.subTypeName}`, r.marketPrice);
      for (const p of products) {
        const no = (p.extendedData ?? []).find((e) => e.name === "Number")?.value;
        if (!no) continue;
        const usd = ["Normal", "Holofoil", "Reverse Holofoil"].map((t) => bySub.get(`${p.productId}|${t}`)).find((v) => v > 0);
        if (usd) out.set(cardNo(no), usd * rate);
      }
    }
  } catch (e) {
    console.warn(`[preisliste] TCGplayer-Abgleich ${setId}: ${e.message}`);
  }
  tcgCache.set(key, out);
  return out;
}

async function pairByNumberOrder(guide, cards, setExpansion) {
  const result = new Map();
  const groups = new Map();
  for (const c of cards) {
    const k = `${c.set_id}#${norm(c.name)}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(c);
  }
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    if (list.every((c) => c.locked != null) && new Set(list.map((c) => c.locked)).size === list.length) continue;
    const expansion = setExpansion.get(list[0].set_id);
    if (!expansion) continue;
    // nur über den Namen: bei neuen Sets übersetzen TCGplayer und Cardmarket die Angriffe verschieden
    // ("Ruler's Roar" / "Roar of the Ruler") - die TCGplayer-Probe unten sichert die Zuordnung ab
    const products = (guide.byExpansion.get(expansion) ?? [])
      .filter((p) => norm(p.name.split(" [")[0]) === norm(list[0].name))
      .sort((a, b) => a.id - b.id);
    if (products.length !== list.length) continue;
    // Sondernummern (RC22, TG05, 143a) stehen bei Cardmarket nicht verlässlich in Nummernfolge
    if (list.some((c) => !/^\d+$/.test(String(c.number ?? "").split("/")[0]))) continue;
    const sorted = [...list].sort((a, b) => (parseInt(a.number, 10) || 0) - (parseInt(b.number, 10) || 0));
    if (new Set(sorted.map((c) => parseInt(c.number, 10))).size !== sorted.length) continue;
    const tcg = await tcgplayerCardPrices(list[0].set_id);
    let checked = 0;
    const ok = sorted.every((c, i) => {
      const cm = robustPrice(guide.prices.get(products[i].id) ?? {});
      const t = tcg.get(cardNo(c.number));
      if (!(cm > 0 && t > 0) || Math.max(cm, t) < 1) return true;
      checked++;
      return factor(cm, t) <= 3;
    });
    if (!ok || !checked) continue;
    sorted.forEach((c, i) => result.set(c.id, products[i].id));
  }
  return result;
}

const relockStmt = db.prepare(`
  UPDATE cards SET cardmarket_pid_locked = ?, cardmarket_product_id = ?, cardmarket_pid_conflict = NULL WHERE id = ?
`);
// Produkt gewechselt: alle älteren Werte stammen vom falschen Produkt -> ausblenden (auch über ein früheres Datum hinweg)
const resetValidFromStmt = db.prepare(`UPDATE cards SET price_valid_from = ? WHERE id = ?`);
const lastTrendStmt = db.prepare(`
  SELECT price FROM price_snapshots
  WHERE card_id = ? AND source = 'cardmarket' AND price_type = 'trend' AND variant = 'normal'
    AND fetched_at >= COALESCE((SELECT price_valid_from FROM cards WHERE id = ?), '')
  ORDER BY fetched_at DESC LIMIT 1
`);

export async function refreshPricesFromGuide({ onlySetIds = null } = {}) {
  const guide = await loadGuide();
  const cards = cardsStmt.all().filter((c) => !onlySetIds || onlySetIds.includes(c.set_id));

  // Wie oft kommt ein Produkt in einem Set vor? (>1 = TCGdex hat es mehrfach vergeben)
  const uses = new Map();
  // Erweiterung je Set = die häufigste unter den Produkten seiner Karten
  const expCounts = new Map();
  for (const c of cards) {
    if (!c.pid) continue;
    const key = `${c.set_id}|${c.pid}`;
    uses.set(key, (uses.get(key) ?? 0) + 1);
    const exp = expansionOfProduct(guide, c.pid);
    if (!exp) continue;
    const m = expCounts.get(c.set_id) ?? new Map();
    m.set(exp, (m.get(exp) ?? 0) + 1);
    expCounts.set(c.set_id, m);
  }
  const setExpansion = new Map(
    [...expCounts].map(([setId, m]) => [setId, [...m].sort((a, b) => b[1] - a[1])[0][0]])
  );
  // Neue Sets ohne ein einziges Produkt (tcgplayerSetImport.js): Erweiterung über Name + Angriffe suchen
  const recent = new Set(recentSetsStmt.all(new Date(Date.now() - 210 * 86400000).toISOString().slice(0, 10).replace(/-/g, "/")).map((r) => r.id));
  // Gleiche Karte mehrfach im neuen Set (Pincurchin Common + Illustration Rare), bei Cardmarket aber (noch) seltener
  // geführt: der "eindeutige" Treffer gehört dann oft zur anderen Karte und würde fest zugeordnet - lieber kein Preis
  const sigCount = new Map();
  for (const c of cards) if (recent.has(c.set_id)) sigCount.set(`${c.set_id}|${cardSig(c)}`, (sigCount.get(`${c.set_id}|${cardSig(c)}`) ?? 0) + 1);
  const productCount = (expansion, sig) => (guide.byExpansion.get(expansion) ?? []).filter((p) => productSig(p.name) === sig).length;
  for (const setId of recent) {
    if (setExpansion.has(setId)) continue;
    const exp = guessExpansion(guide, cards.filter((c) => c.set_id === setId));
    if (exp) setExpansion.set(setId, exp);
  }

  // Gleiche Karte zweimal im Set: Zuordnung vorab festschreiben, auch über eine frühere (falsche) feste Zuordnung
  // hinweg; wechselt das Produkt, gelten die alten Werte nicht mehr (corrected -> price_valid_from)
  // Nicht bei Sets unter 30 Tagen: die Zuordnung folgt der Preis-Reihenfolge, und die ist kurz nach Erscheinen
  // noch Zufall (kaum Verkäufe) - festgeschrieben bliebe sie aber für immer
  const young = new Set(recentSetsStmt.all(new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10).replace(/-/g, "/")).map((r) => r.id));
  const pairs = pairIdenticalProducts(guide, cards.filter((c) => !young.has(c.set_id)), setExpansion);
  // seit 26.12.2026 für alle Sets (Justus: Marshadow & Machamp-GX Unbroken Bonds #199 stand bei 1,48 statt ca. 260 EUR):
  // auch ältere Sets nummerieren bei Cardmarket in Kartenreihenfolge; Test an 72 Karten, die TCGplayer-Probe sichert ab
  for (const [id, pid] of await pairByNumberOrder(guide, cards, setExpansion)) {
    if (!pairs.has(id)) pairs.set(id, pid);
  }
  const changed = new Set();
  const wrongBefore = new Set(); // bisheriger Preis lag daneben -> Verlauf ab heute
  db.transaction(() => {
    for (const c of cards) {
      const pid = pairs.get(c.id);
      if (pid == null || c.locked === pid) continue;
      // neu: anderes Produkt als bisher, oder das Produkt war im Set geteilt (dann kamen die Werte über Umwege)
      if (c.locked != null || c.pid !== pid || uses.get(`${c.set_id}|${pid}`) > 1) {
        changed.add(c.id);
        // Verlauf nur verwerfen, wenn der bisherige Preis wirklich daneben lag (mehr als 2x) - kamen die Werte schon
        // über den Einzelabruf richtig, bleibt der Graph erhalten
        const before = lastTrendStmt.get(c.id, c.id)?.price;
        const now = guide.prices.get(pid)?.trend;
        if (!(before > 0 && now > 0 && Math.max(before, now) / Math.min(before, now) <= 2)) {
          wrongBefore.add(c.id);
          resetValidFromStmt.run(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`, c.id);
        }
      }
      relockStmt.run(pid, pid, c.id);
      c.locked = pid;
    }
  })();

  const stats = { gesetzt: 0, korrigiert: 0, offen: 0, festOhnePreis: 0, paare: pairs.size, paareUmgestellt: changed.size };
  db.transaction(() => {
    for (const c of cards) {
      // Feste Zuordnung: kein Neu-Suchen, kein Einzelabruf - fehlt das Produkt heute in der Liste, bleibt der Tag leer
      if (c.locked != null) {
        const row = guide.prices.get(c.locked);
        const flags = c.variant_flags ? JSON.parse(c.variant_flags) : null;
        const rows = row ? cardmarketRows(row, flags?.reverse ? "reverse" : "holo") : [];
        if (!rows.length) {
          stats.festOhnePreis++;
          continue;
        }
        recordPrices(c.id, rows, { basis: "cardmarket", productId: c.locked, updated: guide.updated, lockable: true, corrected: wrongBefore.has(c.id) });
        stats.gesetzt++;
        continue;
      }
      let pid = c.pid;
      const shared = pid && uses.get(`${c.set_id}|${pid}`) > 1;
      let corrected = false;
      // Sicher (darf festgeschrieben werden): eigenes, im Set eindeutiges Produkt einer nie korrigierten Karte
      // oder ein EINDEUTIGER Treffer über Name + Angriffe. Geraten (ältestes passendes Produkt) ist nicht sicher.
      let sure = !!pid && !shared && !c.price_valid_from;

      if (!pid || shared || c.price_valid_from) {
        const expansion = (pid && expansionOfProduct(guide, pid)) || setExpansion.get(c.set_id);
        const twins = sigCount.get(`${c.set_id}|${cardSig(c)}`) ?? 1;
        if (twins > 1 && productCount(expansion, cardSig(c)) < twins) {
          stats.offen++;
          continue;
        }
        const unique = resolveInExpansion(guide, c, expansion);
        // Raten (ältestes passendes Produkt) nur, wenn die Karte im Set nur einmal vorkommt - sonst bekäme die
        // Illustration Rare den Preis der gewöhnlichen Karte (Delta Reign: Aarune SIR = Ultra Rare = 0,18 EUR)
        const hit = unique ?? (!pid && twins === 1 ? resolveInExpansion(guide, c, expansion, { preferOldest: true }) : null);
        if (hit) {
          pid = hit.idProduct;
          corrected = !!(shared || c.price_valid_from);
          sure = !!unique;
        } else if (shared || !pid) {
          stats.offen++; // nicht eindeutig: Einzelabruf (TCGdex / pokemontcg.io)
          continue;
        }
      }

      const row = guide.prices.get(pid);
      const flags = c.variant_flags ? JSON.parse(c.variant_flags) : null;
      const rows = row ? cardmarketRows(row, flags?.reverse ? "reverse" : "holo") : [];
      if (!rows.length) {
        stats.offen++;
        continue;
      }
      // Eine geratene Zuordnung (Karte ohne Produkt, ältestes passendes genommen) wird nicht gespeichert: sonst gilt
      // das Produkt in der nächsten Nacht als "geteilt", die Karte fällt durch - und das im Zwei-Tage-Takt (Darkrai-EX).
      const guessed = !c.pid && !sure;
      recordPrices(c.id, rows, { basis: "cardmarket", productId: guessed ? null : pid, updated: guide.updated, corrected, lockable: sure });
      stats.gesetzt++;
      if (corrected) stats.korrigiert++;
    }
  })();

  console.log(
    `[preisliste] ${stats.gesetzt} Karten bepreist (${stats.korrigiert} davon korrigiert), ${stats.offen} für den Einzelabruf übrig, ` +
      `${stats.festOhnePreis} fest zugeordnete heute ohne Preis. Gleiche Karte zweimal im Set: ${stats.paare} zugeordnet, ` +
      `${stats.paareUmgestellt} davon auf ein anderes Produkt umgestellt.`
  );
  return stats;
}

// Einmalig (Marker price_wobbly_cleanup_v1): Karten, deren Cardmarket-Reihe in den letzten 3 Wochen
// mehrfach über Faktor 2,5 gesprungen ist (wechselnde Produkt-Zuordnung), zeigen ihre bisherigen Werte
// nicht mehr - ab dem nächsten Nachtlauf beginnt die Reihe mit der festen Zuordnung neu.
export function cleanUpWobblySeries() {
  if (db.prepare(`SELECT value FROM app_meta WHERE key = 'price_wobbly_cleanup_v1'`).get()) return;
  const rows = db.prepare(`
    SELECT card_id, price FROM price_snapshots
    WHERE source = 'cardmarket' AND price_type = 'trend' AND variant = 'normal' AND fetched_at > datetime('now', '-21 days')
    ORDER BY card_id, fetched_at
  `).all();
  const wobbly = [];
  let prev = null;
  let jumps = 0;
  for (const r of [...rows, { card_id: null }]) {
    if (!prev || r.card_id !== prev.card_id) {
      if (prev && jumps >= 2) wobbly.push(prev.card_id);
      jumps = 0;
    } else if (prev.price > 0.5 && r.price > 0.5 && Math.max(prev.price / r.price, r.price / prev.price) > 2.5) {
      jumps++;
    }
    prev = r;
  }
  const now = new Date().toISOString();
  const mark = db.prepare(`UPDATE cards SET price_valid_from = ? WHERE id = ? AND (price_valid_from IS NULL OR price_valid_from < ?)`);
  db.transaction(() => {
    for (const id of wobbly) mark.run(now, id, now);
    db.prepare(`INSERT OR REPLACE INTO app_meta (key, value) VALUES ('price_wobbly_cleanup_v1', ?)`).run(String(wobbly.length));
  })();
  console.log(`[preisliste] ${wobbly.length} wackelige Preisreihen neu begonnen (Altwerte ausgeblendet).`);
}

// Einmalig (Marker price_band_history_v1): die gespeicherten Cardmarket-Werte der Vergangenheit auf dieselbe
// Grenze bringen wie robustPrice (±30 % um Ø 30 Tage desselben Tages), damit Graph und Preisbewegungen nicht
// die alten Ausreißer zeigen. An Tagen mit Gegenprobe (Mittel aus Cardmarket und TCGplayer) wird der
// Cardmarket-Anteil herausgerechnet, begrenzt und neu gemittelt. Vorher gesichert: nächtliche Sicherung.
export async function capHistoryToAvg30Band() {
  if (db.prepare(`SELECT value FROM app_meta WHERE key = 'price_band_history_v1'`).get()) return;
  // In Portionen zu 300 Karten mit Pause dazwischen: am Stück dauert das gut eine Minute, so lange wäre die Seite
  // sonst nicht erreichbar (better-sqlite3 arbeitet synchron)
  const rowsStmt = db.prepare(`
    SELECT t.id, t.price, a.price AS avg30,
      (SELECT x.price FROM price_snapshots x WHERE x.card_id = t.card_id AND x.variant = t.variant AND x.price_type = 'xcheck'
         AND substr(x.fetched_at, 1, 10) = substr(t.fetched_at, 1, 10) LIMIT 1) AS tcg
    FROM price_snapshots t
    JOIN price_snapshots a ON a.card_id = t.card_id AND a.variant = t.variant AND a.source = 'cardmarket'
      AND a.price_type = 'avg30' AND substr(a.fetched_at, 1, 10) = substr(t.fetched_at, 1, 10) AND a.price > 0
    WHERE t.card_id BETWEEN ? AND ? AND t.source = 'cardmarket' AND t.price_type = 'trend'
  `);
  const update = db.prepare(`UPDATE price_snapshots SET price = ? WHERE id = ?`);
  const clamp = (v, avg) => Math.min(Math.max(v, avg / AVG30_BAND), avg * AVG30_BAND);
  const maxId = db.prepare(`SELECT MAX(id) AS m FROM cards`).get().m ?? 0;
  let n = 0;
  for (let from = 0; from <= maxId; from += 300) {
    db.transaction(() => {
      for (const r of rowsStmt.all(from, from + 299)) {
        const cm = r.tcg > 0 ? 2 * r.price - r.tcg : r.price;
        if (!(cm > 0)) continue;
        const capped = clamp(cm, r.avg30);
        if (Math.abs(capped - cm) < 0.005) continue;
        update.run(Math.round((r.tcg > 0 ? (capped + r.tcg) / 2 : capped) * 100) / 100, r.id);
        n++;
      }
    })();
    await new Promise((r) => setTimeout(r, 20));
  }
  db.prepare(`INSERT OR REPLACE INTO app_meta (key, value) VALUES ('price_band_history_v1', ?)`).run(String(n));
  console.log(`[preisliste] ${n} gespeicherte Werte auf ±30 % um den 30-Tage-Schnitt begrenzt.`);
  rebuildAnalysisCache();
}

// Einmal nach dem Deploy im Hintergrund, damit die Preise nicht bis zum nächsten
// Nachtlauf warten müssen (Marker erst nach Abschluss gesetzt); danach macht das der
// Nachtlauf um 1 Uhr.
export function catchUpGuidePrices() {
  if (db.prepare(`SELECT value FROM app_meta WHERE key = 'guide_prices_v6'`).get()) return;
  setTimeout(async () => {
    try {
      await refreshPricesFromGuide();
      db.prepare(`INSERT OR REPLACE INTO app_meta (key, value) VALUES ('guide_prices_v6', '1')`).run();
      rebuildAnalysisCache();
    } catch (e) {
      console.error("[preisliste] Nachholen fehlgeschlagen (wird nachts erneut versucht):", e.message);
    }
  }, 45_000);
}

// Einmal nach dem Deploy (Marker): Fassungen derselben Karte in neueren Sets nach Kartennummer zuordnen
// (pairByNumberOrder), damit falsche Preise nicht bis zum nächsten Nachtlauf stehen bleiben
export function catchUpNumberPairs() {
  if (db.prepare(`SELECT value FROM app_meta WHERE key = 'number_pairs_v1'`).get()) return;
  setTimeout(async () => {
    try {
      const since = new Date(Date.now() - 210 * 86400000).toISOString().slice(0, 10).replace(/-/g, "/");
      await refreshPricesFromGuide({ onlySetIds: recentSetsStmt.all(since).map((r) => r.id) });
      db.prepare(`INSERT OR REPLACE INTO app_meta (key, value) VALUES ('number_pairs_v1', '1')`).run();
      rebuildAnalysisCache();
    } catch (e) {
      console.error("[preisliste] Nachholen (Fassungen) fehlgeschlagen:", e.message);
    }
  }, 120_000);
}

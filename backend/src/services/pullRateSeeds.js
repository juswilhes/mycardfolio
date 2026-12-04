import db from "../db/index.js";

// Pull Rates, die Justus im Chat geschickt hat, per Deploy eintragen (Claude hat keinen Zugriff auf die
// Server-Datenbank; sonst pflegt der Betreiber sie unter Analyse > "Pull Rates pflegen"). Jeder Eintrag läuft genau
// einmal (eigener Marker) und füllt nur Seltenheiten, die für das Set noch fehlen - später von Hand geänderte Werte
// bleiben unberührt. anyDenominator = "1 pro X Packs irgendeine Karte dieser Seltenheit", specificDenominator =
// "1 pro Y Packs eine bestimmte Karte".
const SEEDS = [
  {
    marker: "pull_rates_me6_v1", // Delta Reign, Justus 04.12.2026
    setId: "me6",
    rates: [
      { rarity: "Double Rare", any: 5, specific: 50 },
      { rarity: "Illustration Rare", any: 9, specific: 126 },
      { rarity: "Ultra Rare", any: 12, specific: 204 },
      { rarity: "Special Illustration Rare", any: 80, specific: 480 },
      { rarity: "Mega Hyper Rare", any: 1000, specific: 1000 },
    ],
  },
];

const insertStmt = db.prepare(`
  INSERT INTO pull_rates (set_id, rarity, any_denominator, specific_denominator)
  VALUES (?, ?, ?, ?)
  ON CONFLICT(set_id, rarity) DO NOTHING
`);

// Vor dem ersten Rechnen der Auswertungen aufrufen (server.js), dann sind die Werte gleich in der Analyse
export function seedPullRates() {
  for (const seed of SEEDS) {
    if (db.prepare(`SELECT 1 FROM app_meta WHERE key = ?`).get(seed.marker)) continue;
    if (!db.prepare(`SELECT 1 FROM card_sets WHERE id = ?`).get(seed.setId)) continue; // Set (noch) nicht da: später erneut
    const tx = db.transaction(() => {
      let n = 0;
      for (const r of seed.rates) n += insertStmt.run(seed.setId, r.rarity, r.any, r.specific).changes;
      db.prepare(`INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, '1')`).run(seed.marker);
      return n;
    });
    console.log(`[pull-rates] ${seed.setId}: ${tx()} Seltenheiten eingetragen.`);
  }
}

import db from "../db/index.js";

// Inhalt versiegelter Produkte aus der TCGplayer-Beschreibung (Justus 09.11.2026): welche Sets stecken in den
// Boostern (Produkt erscheint dann auf allen diesen Set-Seiten) und welche Promo-Karten liegen dabei.
// Bewusst STRENG - lieber nichts als etwas Falsches:
//  - Set-Namen zählen nur in Sätzen, in denen "booster" vorkommt, und nicht, wenn der Name zugleich eine Serie ist
//    ("Scarlet & Violet", "Sun & Moon", "Mega Evolution", "Platinum" ...: "Mega Evolution—Ascended Heroes" meint
//    nur Ascended Heroes); Namen unter 8 Zeichen ("Dragon") sind zu mehrdeutig; längster Name zuerst, damit
//    "Dragon Majesty" nicht auch als "Dragon" zählt.
//  - Bei Produkten mit eigenem Set kommen weitere Sets nur dazu, wenn EIN Satz mindestens zwei verschiedene nennt
//    ("1 Plasma Storm, Plasma Freeze & Plasma Blast"); eine einzelne Erwähnung ist oft ein Tippfehler.
//  - Promo-Karten: "promo card(s) featuring X, Y or Z" -> Karte gleichen Namens in einem Promo-Set derselben Serie,
//    nur wenn es genau eine solche Karte gibt (Pikachu gibt es dutzendfach: dann bleibt es unbekannt).
// Apostrophe fallen weg ("Team Rocket's Mewtwo" ist nicht das Set "Team Rocket"; "Champion's Path" = "Champions Path")
const norm = (s) =>
  String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/['’‘]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
// Ein-Wort-Set-Namen, die in normalem Text vorkommen ("Mega Evolutions") und deshalb nie als Set zählen
const NOT_A_SET = new Set(["evolutions"]);
const strip = (html) => String(html ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/&nbsp;/g, " ").replace(/<[^>]+>/g, " ");

let ctx = null;
const promoSetOf = new Map(); // external_id einer Promo-Karte -> ihr Set
function context() {
  if (ctx) return ctx;
  const sets = db.prepare(`SELECT id, name, series FROM card_sets`).all();
  const seriesNames = new Set(sets.map((s) => norm(s.series)).filter(Boolean));
  const usable = sets
    .map((s) => ({ id: s.id, series: s.series, key: norm(s.name) }))
    .filter((s) => s.key.length >= 8 && !seriesNames.has(s.key) && !NOT_A_SET.has(s.key))
    .sort((a, b) => b.key.length - a.key.length);
  const promoCards = new Map(); // normalisierter Kartenname -> [{ external_id, number, series }]
  const rows = db
    .prepare(
      `SELECT c.external_id, c.name, c.number, c.set_id, s.series FROM cards c JOIN card_sets s ON s.id = c.set_id WHERE s.name LIKE '%Promo%'`
    )
    .all();
  for (const r of rows) {
    promoSetOf.set(r.external_id, r.set_id);
    const k = norm(r.name);
    if (!promoCards.has(k)) promoCards.set(k, []);
    promoCards.get(k).push(r);
  }
  const seriesOf = new Map(sets.map((s) => [s.id, s.series]));
  ctx = { usable, promoCards, seriesOf };
  return ctx;
}
// Nach einem Import neuer Sets/Karten neu aufbauen lassen
export const resetContentsContext = () => (ctx = null);

// Set-IDs, die in einem Text vorkommen (längster Name zuerst, Treffer werden entfernt)
function setsInText(text) {
  let t = ` ${norm(text)} `;
  const found = [];
  for (const s of context().usable) {
    const k = ` ${s.key} `;
    if (t.includes(k)) {
      found.push(s.id);
      t = t.split(k).join(" ");
    }
  }
  return found;
}

const boosterSentences = (desc) =>
  strip(desc)
    .split(/\n|(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => /booster/i.test(s));

// -> { sets: [setId, ...] (ohne ownSetId), primary: setId|null }
// ownSetId gesetzt: nur Sätze mit >= 2 Sets zählen (siehe oben). Ohne eigenes Set (Sammelgruppen): erstes Set im
// Produktnamen, sonst das erste in den Booster-Sätzen; alle weiteren sind "auch in".
export function setsFor(name, desc, ownSetId = null) {
  const sentences = boosterSentences(desc);
  if (ownSetId) {
    const extra = new Set();
    for (const s of sentences) {
      const ids = setsInText(s);
      if (ids.length >= 2) ids.forEach((id) => id !== ownSetId && extra.add(id));
    }
    return { primary: ownSetId, sets: [...extra] };
  }
  const all = [];
  for (const id of [...setsInText(name), ...sentences.flatMap((s) => setsInText(s))]) if (!all.includes(id)) all.push(id);
  return { primary: all[0] ?? null, sets: all.slice(1) };
}

// --- Promo-Karten (Justus 17.11.2026: "die Promo bei Mega Evolution Enhanced Booster Box ist falsch, bitte alle
// prüfen"). Fehlerquellen der reinen Namenssuche und die Regeln dagegen:
//  - "stamped ... promo card featuring Bulbasaur" = abgestempelte Set-Karte, keine Karte aus dem Promo-Set (gefunden
//    wurde die spätere 30-Jahre-Promo Bulbasaur mep-037) -> Zeilen mit "stamped" zählen nicht.
//  - "ex" (ab 2023) ist nicht "-EX" (2012-2016): "Black Kyurem ex" traf Black Kyurem-EX -> Endung muss passen.
//  - "A or B" (eine von beiden): fehlt eine davon bei uns, ist die gefundene oft die falsche (Mega Charizard Tin X
//    bekam Mega Charizard Y ex) -> nur, wenn ALLE Namen der Zeile eindeutig gefunden werden.
//  - Gleicher Name Jahre später neu als Promo (Mimikyu ex svp-4 von 2023 im Produkt von 2025): die Promo-Karte muss
//    bei TCGplayer ungefähr gleichzeitig gelistet worden sein (Produktnummern steigen mit der Zeit; Promo höchstens
//    PROMO_MAX_EARLIER Nummern vor dem Produkt, ca. 10 Monate). Spät nachgetragene alte Produkte fallen so auch
//    heraus - gewollt, lieber keine Promo als eine falsche.
//  - Produkte ohne Set: alle Promo-Karten aus derselben Serie, sonst gar keine (Melmetal ex Box bekam die
//    Sun-&-Moon-Promo Meltan).
// Nachgebessert 03.12.2026 (alle Zuordnungen gegen die Beschreibungen gelesen):
//  - Die Zeitprüfung darf nur ABLEHNEN, nie eindeutig machen: sonst bleibt von mehreren Karten gleichen Namens
//    zufällig eine übrig (Charizard ex Case -> svp-196, Tapu Koko Box -> SM30a, First Partner Pack -> Litten 2026).
//  - Übergroße Karten ("oversize"/"jumbo promo") sind andere Karten als die kleinen Promos.
//  - Auch viel SPÄTER gelistete Promos passen nicht (PROMO_MAX_LATER).
//  - UNSURE_PRODUCTS: Beschreibung passt, aber welche Fassung der Karte beiliegt, ist nicht belegbar.
const PROMO_MAX_EARLIER = 60000;
const PROMO_MAX_LATER = 60000;
const UNSURE_PRODUCTS = new Set([668632]); // Unova Heavy Hitters: Victini wohl nicht die Illustration svp-208
// Handliste (Justus 11.12.2026: "Ascended Heroes ETB ohne Promo-Karte"): Produkte, bei denen die Beschreibung die
// Karte nicht nennt (Ascended Heroes), der Name im Promo-Set mehrdeutig ist (zwei Alakazam, zwei Fennekin) oder die
// Zeile mit \r endet (siehe promoGroups). Belegt über Händlerangaben und die zeitgleich gelistete Promo-Karte mit
// ihrer "(Pokemon Center Exclusive)"-Fassung bei TCGplayer. Ab Perfect Order haben normale ETBs KEINE Promo mehr
// (Beschreibung ohne Promo-Zeile) - dort fehlt nichts. Chaos Rising PC-ETB: nur Fennekin, die zweite Karte ist
// widersprüchlich belegt (Fennekin mit Logo oder Mega Greninja).
const ETB_ME = [{ count: 1, ids: ["mep-009", "mep-010"] }]; // Alakazam oder Riolu
const KNOWN_PROMOS = new Map([
  [644279, ETB_ME], // Mega Evolution ETB [Mega Gardevoir]
  [648394, ETB_ME], // Mega Evolution ETB [Mega Lucario]
  [644727, ETB_ME], // Mega Evolution ETB Case
  [644282, [...ETB_ME, ...ETB_ME]], // Mega Evolution Pokemon Center ETB [Mega Lucario]: mit und ohne Logo
  [648415, [...ETB_ME, ...ETB_ME]], // Mega Evolution Pokemon Center ETB [Mega Gardevoir]
  [668496, [{ count: 1, ids: ["mep-031"] }]], // Ascended Heroes ETB: N's Zekrom
  [679558, [{ count: 1, ids: ["mep-031"] }]], // Ascended Heroes ETB Case
  [668497, [{ count: 2, ids: ["mep-031"] }]], // Ascended Heroes Pokemon Center ETB: N's Zekrom mit und ohne Logo
  [684450, [{ count: 1, ids: ["mep-080"] }]], // Chaos Rising ETB: Fennekin 080 (nicht 059)
  [684451, [{ count: 1, ids: ["mep-080"] }]], // Chaos Rising ETB Case
  [684452, [{ count: 1, ids: ["mep-080"] }]], // Chaos Rising Pokemon Center ETB
  [704143, [{ count: 1, ids: ["mep-101"] }]], // 30th Celebration ETB: Nidorina
  [709036, [{ count: 1, ids: ["mep-101"] }]], // 30th Celebration ETB Case
]);
const OVERSIZE = /\b(?:oversized?|jumbo)\b[^,;•]*?\bpromo(?:tional)?\b/gi;
const listedTooFarApart = (externalId, productId) => {
  const listed = promoListings.get(externalId);
  return listed != null && (listed < productId - PROMO_MAX_EARLIER || listed > productId + PROMO_MAX_LATER);
};
let promoListings = new Map(); // external_id -> früheste TCGplayer-Produktnummer dieser Promo-Karte
export function setPromoListings(map) {
  promoListings = map;
}
// "037" -> "37", "SM05" -> "SM5", "BW004" -> "BW4"
export const promoNumberKey = (n) => String(n ?? "").toUpperCase().replace(/^([A-Z]*)0*(\d+)$/, "$1$2");

const EX_NEW = /\bex$/; // "Black Kyurem ex" (klein geschrieben)
const EX_OLD = /(?:-|\s)EX$/; // "Black Kyurem-EX"
const suffixClash = (wanted, cardName) =>
  (EX_NEW.test(wanted) && EX_OLD.test(cardName)) || (EX_OLD.test(wanted) && EX_NEW.test(cardName));

// "1 foil promo card featuring Mega Emboar ex" -> je Zeile { count, ids }: wie viele Promo-Karten die Zeile nennt
// ("1 ... featuring A or B" = eine von zwei) und welche Karten (external_id) in Promo-Sets der Serie dazu passen.
// Aufzählungszeilen zuerst: sie tragen die Stückzahl, der Fließtext wiederholt dieselben Karten nur.
// productId = TCGplayer-Produktnummer des Sealed-Produkts (für die Zeitprüfung, siehe oben)
function promoGroups(desc, seriesHint = null, productId = null) {
  if (UNSURE_PRODUCTS.has(productId)) return [];
  const { promoCards } = context();
  if (KNOWN_PROMOS.has(productId)) {
    // nur Karten, die es bei uns gibt
    return KNOWN_PROMOS.get(productId)
      .map((g) => ({ count: g.count, ids: g.ids.filter((id) => promoSetOf.has(id)) }))
      .filter((g) => g.ids.length);
  }
  // ACHTUNG: Zeilen mit \r am Ende treffen "featuring (.+)$" nicht und fallen weg. Beheben (split(/\r?\n/)) brächte ca. 130
  // weitere Produkte, darunter falsche (Hidden Fates ETB -> Moltres, "A or B" bei Varianten) - nur mit Prüfung aller neuen.
  const lines = strip(desc).split("\n").filter((l) => /promo/i.test(l) && !/stamped/i.test(l));
  const isBullet = (l) => /^\s*[•*-]/.test(l);
  const groups = [];
  for (const line of [...lines.filter(isBullet), ...lines.filter((l) => !isBullet(l))]) {
    const m = line.match(/featuring\s+(.+)$/i);
    if (!m) continue;
    // vor "featuring" nur übergroße Promos genannt: keine kleine Promo-Karte
    const lead0 = line.slice(0, m.index);
    if (/promo/i.test(lead0) && !/promo/i.test(lead0.replace(OVERSIZE, ""))) continue;
    // "Mega Emboar ex, oversize lenticular ..." -> beim ersten Gedankenstrich/Punkt/Zusatz abschneiden
    const list = m[1].split(/\s+(?:along with|plus|with)\s+|[.;:•]/i)[0];
    const oneOf = /\bor\b|\beither\b/i.test(list);
    const ids = [];
    let missing = false;
    for (const part of list.replace(/^\s*either\s+/i, "").split(/\s*,\s*(?:or\s+|and\s+)?|\s+or\s+|\s+and\s+|\s*&\s*/i)) {
      const number = part.match(/\(([A-Za-z]{0,6}\d+[A-Za-z]?)\)/)?.[1] ?? null;
      const n = part.replace(/\(.*?\)/g, "").replace(/^(?:a |an |the |shiny )/i, "").trim();
      if (n.length < 3) continue;
      let cands = (promoCards.get(norm(n)) ?? []).filter((c) => !suffixClash(n, c.name));
      if (number) cands = cands.filter((c) => norm(c.number) === norm(number));
      if (seriesHint) cands = cands.filter((c) => !c.series || c.series === seriesHint);
      if (cands.length === 1 && !(productId && listedTooFarApart(cands[0].external_id, productId))) {
        if (!ids.includes(cands[0].external_id)) ids.push(cands[0].external_id);
      } else missing = true;
    }
    if (oneOf && missing) continue;
    const lead = line.match(/^\s*[•*-]?\s*(\d{1,2}|one|two|three|four|five|six)\b/i);
    if (ids.length) groups.push({ count: lead ? toNum(lead[1]) : 1, ids });
  }
  // Ohne Set-Angabe: Karten aus verschiedenen Serien = mindestens eine ist falsch zugeordnet -> keine
  if (!seriesHint) {
    const { seriesOf } = context();
    const series = new Set(groups.flatMap((g) => g.ids).map((id) => seriesOf.get(promoSetOf.get(id))));
    if (series.size > 1) return [];
  }
  return groups;
}

export const promosFor = (desc, seriesHint = null, productId = null) => [
  ...new Set(promoGroups(desc, seriesHint, productId).flatMap((g) => g.ids)),
];

// Wert der beiliegenden Promo-Karten (priceOf: external_id -> aktueller Preis oder 0), VORSICHTIG gerechnet:
// je Zeile höchstens so viele Karten, wie sie nennt, und zwar die günstigsten ("A or B" = die billigere);
// jede Karte zählt nur einmal. Lieber zu wenig abziehen als ein Produkt schönrechnen.
export function promoValue(desc, seriesHint, priceOf, productId = null) {
  const seen = new Set();
  let total = 0;
  for (const g of promoGroups(desc, seriesHint, productId)) {
    const fresh = g.ids.filter((id) => !seen.has(id));
    fresh.forEach((id) => seen.add(id));
    const prices = fresh.map(priceOf).filter((p) => p > 0).sort((x, y) => x - y);
    for (const p of prices.slice(0, g.count)) total += p;
  }
  return total;
}

export const seriesOfSet = (setId) => context().seriesOf.get(setId) ?? null;

// --- Anzahl der Booster in einem Produkt (Analyse "Preis pro Booster", Justus 13.11.2026) ------------------
// Aus der Beschreibung ("• 9 Pokémon TCG: ... booster packs", "Each tin contains ... four booster packs"), sonst
// aus dem Produktnamen (Booster Box = 36, Booster Bundle = 6 ...). STRENG: Sammelpackungen (Display mehrerer
// Produkte, Case, "Set of N", Händler-Bündel) bekommen keine Zahl - dort nennt die Beschreibung den Inhalt EINES
// Teils und der Preis pro Booster wäre falsch. Unbekannt = null (das Produkt fehlt dann in der Analyse).
const NUM_WORD = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, eighteen: 18, twenty: 20, "thirty-six": 36,
};
const NUM_RE = /\b(\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|eighteen|twenty|thirty-six)\b/i;
const toNum = (t) => NUM_WORD[t.toLowerCase()] ?? Number(t);
// Mehrere Produkte in einem (Preis gilt für alle zusammen, die Beschreibung aber für eins)
const MULTI_UNIT = /\bcase\b|\bdisplay\b|\+|\b\d+[- ]pack\b(?![- ]?(?:booster )?blister)|\bcostco\b|sam'?s club|\bstadium\b/i;

// Summe der Booster in EINEM Satz: je Teilsatz ("three X booster packs, and one Y booster pack") die erste Zahl
// vor "booster pack". "151" ist ein Set-Name, keine Anzahl.
function boostersInSentence(sentence) {
  let sum = 0;
  for (const clause of sentence.replace(/\b151\b/g, " ").split(/[,;(•]|\band\b|\bplus\b/i)) {
    const at = clause.search(/\bbooster\s+packs?\b/i);
    if (at < 0) continue;
    const m = clause.slice(0, at).match(NUM_RE);
    if (m) sum += toNum(m[1]);
  }
  return sum;
}

export function boosterCount(name, desc) {
  const n = String(name ?? "");
  const core = n.replace(/\s*[[(].*$/, "").trim(); // ohne Zusätze in Klammern
  if (MULTI_UNIT.test(n)) return null;
  // "Bundle" nur als Booster Bundle (6 Booster) oder Art Bundle (Set of 4), nicht als Händler-Bündel
  if (/\bbundle\b/i.test(n) && !/\b(booster|art) bundle$/i.test(core)) return null;
  const setOf = n.match(/\bset of (\d+)\b/i);
  // Einzelne Booster (auch als "Set of 4" verschiedener Motive)
  if (/\bbooster pack\b/i.test(n) && !/blister/i.test(n)) return setOf ? Number(setOf[1]) : 1;
  if (setOf) return null;

  const bullets = [];
  const prose = [];
  for (const line of strip(desc).split("\n")) {
    const isBullet = /^\s*[•*-]/.test(line);
    for (const sentence of line.split(/(?<=[.!?])\s+/)) {
      const c = boostersInSentence(sentence);
      if (c > 0) (isBullet ? bullets : prose).push(c);
    }
  }
  // Aufzählung vorhanden: ihre Zeilen addieren; sonst wiederholt der Fließtext dieselbe Zahl -> die größte
  let count = bullets.length ? bullets.reduce((a, b) => a + b, 0) : prose.length ? Math.max(...prose) : null;

  // Feste Größen aus dem Namen, wenn die Beschreibung nichts hergibt
  if (count == null) {
    const blister = n.match(/\b(\d+)[- ]pack\b[- ]?(?:booster )?blister/i);
    if (/\bhalf booster box\b/i.test(n)) count = 18;
    else if (/\bbooster box\b/i.test(n) && !/enhanced/i.test(n)) count = 36;
    else if (/\bbooster bundle\b/i.test(n)) count = 6;
    else if (blister) count = Number(blister[1]);
    else if (/\b(single pack|checklane) blister\b/i.test(n)) count = 1;
  }
  return count && count > 0 && count <= 60 ? count : null;
}

// --- Aus welchem Set stammt jeder einzelne Booster? (Analyse "Sealed vs. Inhalt", Justus 20.12.2026) ------------
// -> [[setId, Anzahl], ...] oder null. STRENGER als boosterCount: nur wenn für ALLE Booster das Set feststeht.
// "Five additional booster packs" (Celebrations), "Packs vary per tin" (TAG TEAM Tins) oder nur "4 Pokémon TCG
// booster packs" ohne Set-Namen = unbekannter Inhalt -> null. Sonst würde z. B. jeder Beilage-Booster einer
// Celebrations-Box mit dem teuren Celebrations-Booster bewertet und die Box sähe fälschlich günstig aus.
// Nennt die Beschreibung gar kein Set ("9 Pokémon booster packs"), zählt das eigene nur bei Produkten, die den
// Set-Namen tragen und immer aus diesem Set bestehen (Top-Trainer-Box, Build & Battle, halbes Display, Blister, Mini Tin).
const VAGUE = /\b(additional|vary|varies|various|assorted|random|different|classic)\b/i;
const PACKS_VARY = /\bpacks?\b[^.\n(]{0,20}\bvar(?:y|ies)\b/i;
const OWN_SET_ONLY = /elite trainer box(?! plus)|build (?:&|and) battle|half booster box/i;
const OWN_SET_SPECIAL = /blister|mini tin/i; // nicht bei Sets, die wie ihre Serie heißen ("Scarlet & Violet")
export function boosterBreakdown(name, desc, ownSetId) {
  const total = boosterCount(name, desc);
  if (!total || !ownSetId) return null;
  const core = String(name).replace(/\s*[[(].*$/, "").trim();
  // Display, Bundle und Booster-Motiv-Sets bestehen nur aus Boostern des eigenen Sets
  if (/\bbooster (box|bundle)$/i.test(core) || /\bbooster pack art bundle$/i.test(core)) return [[ownSetId, total]];

  const text = strip(desc);
  if (PACKS_VARY.test(text)) return null;
  const ownRow = db.prepare(`SELECT name, series FROM card_sets WHERE id = ?`).get(ownSetId);
  const own = norm(ownRow?.name);
  const isSeriesName = own === norm(ownRow?.series);
  const ownByName =
    own && `${norm(name)} `.startsWith(`${own} `) && (OWN_SET_ONLY.test(name) || (!isSeriesName && OWN_SET_SPECIAL.test(name)));
  const bullets = [];
  const prose = [];
  for (const line of text.split("\n")) {
    const isBullet = /^\s*[•*-]/.test(line);
    for (const sentence of line.split(/(?<=[.!?])\s+/)) {
      const count = boostersInSentence(sentence);
      if (count > 0) (isBullet ? bullets : prose).push({ count, sentence });
    }
  }
  const lines = bullets.length ? bullets : prose.sort((a, b) => b.count - a.count).slice(0, 1);
  const bySet = new Map();
  for (const { count, sentence } of lines) {
    // nur der Teil bis "booster packs" beschreibt die Booster; Klammern wie "(cards vary by pack)" zählen nicht
    const lead = sentence.replace(/\([^)]*\)?/g, " ").match(/^.*\bbooster\s+packs?\b/i)?.[0] ?? sentence;
    if (VAGUE.test(lead)) return null;
    const ids = setsInText(sentence);
    // eigener Set-Name, der sonst zu kurz oder zugleich ein Serien-Name ist ("151", "Evolutions", "Mega Evolution")
    if (!ids.length && own && ` ${norm(sentence)} `.includes(` ${own} `)) ids.push(ownSetId);
    if (!ids.length && ownByName) ids.push(ownSetId);
    if (ids.length !== 1) return null;
    bySet.set(ids[0], (bySet.get(ids[0]) ?? 0) + count);
  }
  const sum = [...bySet.values()].reduce((a, b) => a + b, 0);
  return sum === total ? [...bySet] : null;
}

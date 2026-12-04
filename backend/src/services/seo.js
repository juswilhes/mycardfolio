import db from "../db/index.js";
import { latestTrendByExternal } from "./cardService.js";
import { slugOfSet, resolveSetParam, rebuildSetSlugs } from "./setSlugs.js";
import { getArticleBySlug, listPublishedArticles } from "./articles.js";
import { nicknamesOf } from "./cardNicknames.js";
import { slugOfCard, resolveCardParam, rebuildCardSlugs } from "./cardSlugs.js";
import { analysis } from "./analysisCache.js";
import { cardInsights } from "./cardInsights.js";
import { sealedOfCard } from "./sealedCatalog.js";

// Meta-Tags pro Seite (Titel, Beschreibung, canonical, Vorschaubild) und die
// Sitemap. Die App ist eine Single-Page-App: ohne dieses Einsetzen auf dem
// Server hätte jede Seite denselben Titel und dieselbe canonical-URL (die
// Startseite) - Suchmaschinen und Link-Vorschauen (WhatsApp, Discord)
// sehen nur das HTML vom Server, nicht das, was React danach anzeigt.

const SITE_URL = "https://mycardfolio.de";
const sealedItemStmt = db.prepare(
  `SELECT c.name, c.set_id, c.price_cents, c.updated_at, s.name AS set_name FROM sealed_catalog c LEFT JOIN card_sets s ON s.id = c.set_id WHERE c.id = ?`
);
const SITE_NAME = "mycardfolio";
const DEFAULT_IMAGE = `${SITE_URL}/logo.png`;
const DEFAULT_TITLE = "mycardfolio – Pokémon-Sammlung & Portfolio-Wert im Blick";
const DEFAULT_DESCRIPTION =
  "mycardfolio verwaltet deine Pokémon-Sammelkarten: aktuelle Cardmarket-Preise in Euro, Gewinn und Verlust deines Portfolios über die Zeit, Set-Fortschritt und Massen-Import.";

const eur = (n) => `${n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const shorten = (s, max) => (s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Sichtbarer Text im HTML: Suchmaschinen und Link-Vorschauen sehen nur das, was der Server
// ausliefert - React ersetzt diesen Block, sobald die App geladen ist. Die Klassen stammen aus
// dem App-Stylesheet (auch ohne JavaScript sieht es ordentlich aus).
const link = (href, text) => `<a href="${esc(href)}">${esc(text)}</a>`;
const wrap = (inner) => `<div class="px-6 py-8 max-w-5xl mx-auto">${inner}</div>`;
const dateDe = (iso) => new Date(iso).toLocaleDateString("de-DE");
const pctDe = (v) => `${v > 0 ? "+" : v < 0 ? "−" : "±"}${Math.abs(v).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`;
const TYPE_DE = {
  Grass: "Pflanze", Fire: "Feuer", Water: "Wasser", Lightning: "Elektro", Psychic: "Psycho", Fighting: "Kampf",
  Darkness: "Finsternis", Metal: "Metall", Fairy: "Fee", Dragon: "Drache", Colorless: "Farblos",
};
const parseJson = (v) => { try { return v ? JSON.parse(v) : null; } catch { return null; } };

// Eigener Text je Karte (Justus 04.12.2026, Google-Sichtbarkeit): Platz im Set, Preisentwicklung, Steckbrief,
// weitere Karten desselben Pokémon - dieselben Angaben zeigt die Kartenseite selbst (CardInfo.jsx, "insights").
function cardFactsHtml(c, ins, label) {
  let html = "";
  const setPath = `/sets/${encodeURIComponent(slugOfSet(c.set_id))}`;
  if (ins?.rank) {
    html += `<p>Nach aktuellem Wert liegt die Karte auf <strong>Platz ${ins.rank.position} von ${ins.rank.of}</strong> bepreisten Karten im Set ${link(setPath, c.set_name)}.</p>`;
  }
  if (ins?.high) {
    const ch = [[30, "30 Tage"], [90, "90 Tage"], [365, "1 Jahr"]]
      .filter(([d]) => ins.change[d] != null)
      .map(([d, l]) => `${l}: ${pctDe(ins.change[d])}`);
    html +=
      `<h2>Preisentwicklung von ${esc(label)}</h2>` +
      `<p>Seit ${dateDe(ins.since)} lag der Wert zwischen ${esc(eur(ins.low.price))} (${dateDe(ins.low.day)}) und ${esc(eur(ins.high.price))} (${dateDe(ins.high.day)}).${
        ch.length ? ` Veränderung – ${ch.join(", ")}.` : ""
      }</p>`;
  }
  const types = (parseJson(c.types) ?? []).map((t) => TYPE_DE[t] ?? t).join("/");
  const attacks = (parseJson(c.attacks) ?? []).map((a) => `${a.name}${a.damage ? ` (${a.damage})` : ""}`);
  const abilities = (parseJson(c.abilities) ?? []).map((a) => a.name);
  const items = [
    ["Set", link(setPath, c.set_name)],
    ["Kartennummer", esc(c.number)],
    ["Seltenheit", c.rarity && esc(c.rarity)],
    ["Kartentyp", [c.supertype, types].filter(Boolean).map(esc).join(" · ")],
    ["KP", c.hp && esc(c.hp)],
    ["Entwickelt sich aus", c.evolves_from && esc(c.evolves_from)],
    ["Fähigkeit", abilities.length && esc(abilities.join(", "))],
    ["Attacken", attacks.length && esc(attacks.join(", "))],
    ["Illustrator", c.artist && link(`/illustrator/${encodeURIComponent(c.artist)}`, c.artist)],
  ].filter(([, v]) => v);
  html += `<h2>Steckbrief</h2><ul>${items.map(([k, v]) => `<li>${k}: ${v}</li>`).join("")}</ul>`;
  const sealed = sealedOfCard(c.external_id);
  if (sealed.length) html += `<h2>Liegt diesen Sealed-Produkten bei</h2><ul>${sealed.map((p) => `<li>${link(`/sealed/${p.id}`, p.name)}</li>`).join("")}</ul>`;
  if (ins?.related?.cards.length) {
    html +=
      `<h2>Weitere Karten dieses Pokémon</h2><ul>${ins.related.cards
        .map((r) => `<li>${link(`/database/${encodeURIComponent(r.slug)}`, `${r.name_de || r.name} – ${r.set_name} ${r.number}`)}: ${esc(eur(r.price))}</li>`)
        .join("")}</ul>`;
  }
  return html;
}
const crumbs = (items) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE_URL + path })),
});
// Titel mit Markenzusatz, wenn er in die ~70 Zeichen der Suchergebnisse passt
const titled = (base) => (base.length + SITE_NAME.length + 3 <= 70 ? `${base} | ${SITE_NAME}` : shorten(base, 70));
const setLink = (id, name) => link(`/sets/${encodeURIComponent(slugOfSet(id))}`, name);
const setCardsStmt = db.prepare(`SELECT external_id, name, name_de, number FROM cards WHERE set_id = ? ORDER BY CAST(number AS INTEGER), number`);
const newestSetsStmt = db.prepare(`SELECT id, name, release_date FROM card_sets ORDER BY release_date DESC LIMIT 12`);
const allSetsListStmt = db.prepare(`SELECT id, name, release_date, total FROM card_sets ORDER BY release_date DESC`);

// Text und Links für Startseite und Kartenübersicht (Einstieg für Suchroboter in alle Sets)
function pageExtras(path) {
  if (path === "/") {
    const items = newestSetsStmt.all().map((s) => `<li>${setLink(s.id, s.name)}</li>`).join("");
    return {
      body: wrap(
        `<h1>Pokémon-Karten: Wert, Preise und Sammlung im Blick</h1>` +
          `<p>Wie viel sind deine Pokémon-Karten wert? mycardfolio zeigt für über 20.000 Karten den aktuellen Cardmarket-Preis in Euro, den Preisverlauf und den Wert deiner Sammlung – kostenlos und ohne Anmeldung zum Nachschlagen.</p>` +
          `<p>${link("/sets", "Alle Karten und Sets durchsuchen")} · ${link("/news", "News und Auswertungen")}</p>` +
          `<h2>Neueste Sets</h2><ul>${items}</ul>`
      ),
    };
  }
  if (path === "/sets") {
    const items = allSetsListStmt
      .all()
      .map((s) => `<li>${setLink(s.id, s.name)}${s.release_date ? ` (${s.release_date.slice(0, 4)})` : ""}${s.total ? ` – ${s.total} Karten` : ""}</li>`)
      .join("");
    return {
      body: wrap(`<h1>Alle Pokémon-Karten und Sets – Wert und Preise</h1><p>Suche eine Karte, um ihren aktuellen Wert und Preisverlauf zu sehen, oder wähle ein Set.</p><ul>${items}</ul>`),
      jsonld: [crumbs([["Start", "/"], ["Alle Karten", "/sets"]])],
    };
  }
  return {};
}

// Feste Seiten: indexierbar (mit Titel/Beschreibung) bzw. nur für Angemeldete
// und Formulare (noindex - sollen nicht in der Suche auftauchen).
const PUBLIC_PAGES = {
  "/": {
    title: "mycardfolio – Pokémon-Karten Wert, Preise & Sammlung im Blick",
    description:
      "Wie viel sind deine Pokémon-Karten wert? Aktuelle Cardmarket-Preise in Euro für über 20.000 Karten, Preisverlauf, Wert deiner Sammlung und Set-Fortschritt – kostenlos.",
  },
  "/sets": {
    title: "Pokémon-Karten Wert & Preise – alle Sets | mycardfolio",
    description:
      "Alle Pokémon-Sets und Karten durchsuchen: aktueller Wert in Euro nach Cardmarket, Seltenheiten, Illustratoren und Preisverlauf – kostenlos und ohne Anmeldung.",
  },
  "/news": {
    title: "News & Artikel für Pokémon-Sammler | mycardfolio",
    description:
      "Artikel rund ums Sammeln: Hit Rates, Pull Rates, Kartenpreise und Auswertungen von mycardfolio – verständlich erklärt.",
  },
  "/impressum": { title: "Impressum | mycardfolio", description: "Impressum und Anbieterkennzeichnung von mycardfolio." },
  "/datenschutz": { title: "Datenschutzerklärung | mycardfolio", description: "So geht mycardfolio mit deinen Daten um." },
  "/nutzungsbedingungen": { title: "Nutzungsbedingungen | mycardfolio", description: "Die Bedingungen für die Nutzung von mycardfolio mit einem Konto." },
};
const PRIVATE_PAGES = new Set([
  "/login", "/register", "/passwort-vergessen", "/passwort-zuruecksetzen", "/verify", "/import",
  "/sammlung", "/verkauft", "/analyse", "/statistik", "/konto", "/orden", "/watchlist", "/add", "/abmelden",
]);

// --- Welche Seiten Google sehen soll (Justus 04.12.2026) --------------------------------------------------
// 21.000 fast gleiche Kartenseiten: Google indexierte die Hälfte nicht und zeigte die Seite kaum noch. Deshalb nur
// noch Seiten mit Aussicht auf Suchanfragen bei Google (index + Sitemap); alle anderen bleiben für Besucher
// erreichbar, aber "noindex". Bei Google: Karten ab INDEX_MIN_PRICE, die Top 10 jedes Sets, alle Karten aus Sets
// der letzten INDEX_RECENT_DAYS (neue Karten brachten die meisten Impressionen), Karten mit Spitznamen und die
// Seiten, die laut Search Console (3 Monate bis 02.12.2026) Klicks oder mind. 10 Impressionen hatten.
const INDEX_MIN_PRICE = 10;
const INDEX_TOP_IN_SET = 10;
const INDEX_RECENT_DAYS = 365;
const INDEX_MIN_ARTIST_CARDS = 30;
const KEEP_CARDS = new Set([
  // Klicks
  "neo-revelation-65-shining-gyarados", "30th-celebration-064-mewtwo-ex", "30th-celebration-109-salamence-ex",
  "fusion-strike-251-mew-v", "swsh-black-star-promos-swsh304-arcanine", "fusion-strike-271-gengar-vmax",
  "xy-black-star-promos-xy131-pansear", "mep-black-star-promos-108-espeon-ex", "pop-series-6-4-pachirisu",
  "aquapolis-29-primeape", "nintendo-black-star-promos-10-mudkip", "black-bolt-57-sandile",
  "mep-black-star-promos-120-celebratory-fanfare", "swsh-black-star-promos-swsh224-melmetal-v", "skyridge-150-kabutops",
  "flashfire-3-butterfree", "team-rocket-returns-104-rocket-s-snorlax-ex", "team-up-165-gengar-mimikyu-gx",
  "neo-genesis-63-ledyba", "bw-black-star-promos-bw66-ninetales", "evolving-skies-92-lycanroc-vmax",
  "swsh-black-star-promos-swsh072-vaporeon",
  // mind. 10 Impressionen
  "mep-black-star-promos-101-nidorina", "30th-celebration-158-mew-ex", "mep-black-star-promos-097-articuno",
  "noble-victories-6-dwebble", "30th-celebration-154-gengar-ex", "bw-black-star-promos-bw74-giratina",
  "mep-black-star-promos-107-pikachu-ex", "mep-black-star-promos-091-mega-dragonite-ex", "mep-black-star-promos-099-greninja-ex",
  "30th-celebration-139-alolan-meowth", "dragon-majesty-3-charizard", "mep-black-star-promos-089-mega-zeraora-ex",
  "mep-black-star-promos-090-mega-darkrai-ex", "30th-celebration-070-espeon-ex", "mega-evolution-energy-012-basic-lightning-energy",
  "mep-black-star-promos-100-sylveon-ex", "mep-black-star-promos-038-charmander", "30th-celebration-150-pikachu-ex",
  "30th-celebration-047-pikachu",
]);
const KEEP_ARTISTS = new Set(["chibi", "dom"]);
const setDatesStmt = db.prepare(`SELECT id, release_date FROM card_sets`);
let recentSets = null;
function refreshRecentSets() {
  const cut = new Date(Date.now() - INDEX_RECENT_DAYS * 86400000).toISOString().slice(0, 10);
  // release_date steht teils als "2026/11/06"
  recentSets = new Set(setDatesStmt.all().filter((r) => r.release_date && r.release_date.replaceAll("/", "-") >= cut).map((r) => r.id));
}
export function cardIndexable(externalId, setId) {
  if (!recentSets) refreshRecentSets();
  const { prices, ranks } = analysis("cardRanks") ?? { prices: {}, ranks: {} };
  return (
    (prices[externalId] ?? 0) >= INDEX_MIN_PRICE ||
    (ranks[externalId]?.[0] ?? Infinity) <= INDEX_TOP_IN_SET ||
    recentSets.has(setId) ||
    nicknamesOf(externalId).length > 0 ||
    KEEP_CARDS.has(slugOfCard(externalId))
  );
}
const artistIndexable = (name, n) => n >= INDEX_MIN_ARTIST_CARDS || KEEP_ARTISTS.has(name.toLowerCase());

const cardStmt = db.prepare(`
  SELECT external_id, name, name_de, set_id, set_name, number, rarity, artist, image_large, image_small,
    supertype, types, hp, evolves_from, abilities, attacks
  FROM cards WHERE external_id = ?
`);
const setStmt = db.prepare(`SELECT id, name, total, printed_total, release_date, logo FROM card_sets WHERE id = ?`);
const artistStmt = db.prepare(`SELECT COUNT(*) AS n FROM cards WHERE artist = ? COLLATE NOCASE`);

// Meta-Angaben für einen Pfad. robots=false -> noindex.
export function metaFor(rawPath) {
  const path = rawPath.length > 1 ? rawPath.replace(/\/+$/, "") : rawPath;
  const canonical = `${SITE_URL}${path === "/" ? "/" : path}`;
  const base = { title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION, image: DEFAULT_IMAGE, canonical, robots: true, type: "website" };

  if (PUBLIC_PAGES[path]) return { ...base, ...PUBLIC_PAGES[path], ...pageExtras(path) };
  if (PRIVATE_PAGES.has(path)) return { ...base, robots: false };

  let m;
  if ((m = path.match(/^\/database\/([^/]+)$/))) {
    const c = cardStmt.get(resolveCardParam(decodeURIComponent(m[1])));
    if (!c) return { ...base, robots: false, missing: true };
    base.canonical = `${SITE_URL}/database/${slugOfCard(c.external_id)}`;
    // deutscher Name nur, wenn er sich wirklich unterscheidet (nicht nur Bindestrich/Groß-Klein)
    const plain = (n) => n.toLowerCase().replace(/[-s]+/g, " ");
    const german = c.name_de && plain(c.name_de) !== plain(c.name) ? c.name_de : null;
    const label = german ? `${german} (${c.name})` : c.name;
    // Sammler suchen oft nach dem Spitznamen ("Moonbreon Preis") - deshalb vorne in Titel und Text
    const nick = nicknamesOf(c.external_id).join(" / ");
    const trend = latestTrendByExternal(c.external_id);
    const price = trend?.price;
    const setPath = `/sets/${encodeURIComponent(slugOfSet(c.set_id))}`;
    const description =
      (nick ? `„${nick}": ` : "") +
      (price != null
        ? `Wie viel ist ${label} (${c.set_name}, Nr. ${c.number}) wert? Aktueller Cardmarket-Wert: ${eur(price)}${c.rarity ? ` · ${c.rarity}` : ""}. Mit Preisverlauf, Höchst- und Tiefstwert.`
        : `${label} aus dem Pokémon-Set ${c.set_name}, Nr. ${c.number}${c.rarity ? `, Seltenheit ${c.rarity}` : ""}. Mit Kartendaten und Preisverlauf.`);
    const when = trend?.fetched_at ? ` (Cardmarket, Stand ${dateDe(trend.fetched_at)})` : "";
    const ins = cardInsights(c.external_id);
    const body = wrap(
      `<nav>${link("/", "Start")} › ${link("/sets", "Alle Karten")} › ${link(setPath, c.set_name)}</nav>` +
        `<h1>${nick ? `${esc(nick)}: ` : ""}${esc(label)} – ${esc(c.set_name)} ${esc(c.number)}: Wert und Preis</h1>` +
        (nick ? `<p>Unter Sammlern ist die Karte als „${esc(nick)}" bekannt.</p>` : "") +
        (price != null
          ? `<p>${esc(label)} aus dem Pokémon-Set ${esc(c.set_name)} (Nr. ${esc(c.number)}) ist aktuell etwa <strong>${esc(eur(price))}</strong> wert${esc(when)}.</p>`
          : `<p>Für ${esc(label)} aus dem Pokémon-Set ${esc(c.set_name)} liegt aktuell kein Preis vor.</p>`) +
        cardFactsHtml(c, ins, label) +
        `<p>Die Preise stammen von Cardmarket und werden jede Nacht aktualisiert. Auf der Seite siehst du den Preisverlauf und kannst die Karte zu deiner Sammlung hinzufügen.</p>`
    );
    return {
      ...base,
      robots: cardIndexable(c.external_id, c.set_id),
      title: titled(`${nick ? `${nick}: ` : ""}${label} Wert & Preis – ${c.set_name} ${c.number}`),
      description: shorten(description, 200),
      image: c.image_large || c.image_small || DEFAULT_IMAGE,
      type: "article",
      body,
      jsonld: [crumbs([["Start", "/"], ["Alle Karten", "/sets"], [c.set_name, setPath], [label, base.canonical.replace(SITE_URL, "")]])],
    };
  }
  if ((m = path.match(/^\/news\/([^/]+)$/))) {
    const a = getArticleBySlug(decodeURIComponent(m[1]));
    if (!a || !a.published) return { ...base, robots: false, missing: true };
    return {
      ...base,
      // Markenzusatz nur, wenn der Titel dann nicht zu lang für die Suchergebnisse wird
      title: a.title.length + SITE_NAME.length + 3 <= 70 ? `${a.title} | ${SITE_NAME}` : shorten(a.title, 70),
      description: shorten(a.summary, 200),
      // Link-Vorschauen (WhatsApp, Discord ...) können kein SVG: dann das Logo
      image: a.image && !a.image.endsWith(".svg") ? `${SITE_URL}${a.image}` : DEFAULT_IMAGE,
      type: "article",
    };
  }
  if ((m = path.match(/^\/sets\/([^/]+)$/))) {
    const s = setStmt.get(resolveSetParam(decodeURIComponent(m[1])));
    if (!s) return { ...base, robots: false, missing: true };
    base.canonical = `${SITE_URL}/sets/${slugOfSet(s.id)}`;
    const year = s.release_date ? ` (${s.release_date.slice(0, 4)})` : "";
    const total = s.total || s.printed_total;
    const top = analysis("setTopCards")?.[s.id] ?? [];
    const cards = setCardsStmt.all(s.id);
    const best = top[0];
    const setPath = base.canonical.replace(SITE_URL, "");
    const body = wrap(
      `<nav>${link("/", "Start")} › ${link("/sets", "Alle Karten")}</nav>` +
        `<h1>${esc(s.name)}${esc(year)} – Kartenliste, Wert und Preise</h1>` +
        `<p>Alle ${total ? `${total} ` : ""}Karten des Pokémon-Sets ${esc(s.name)} mit aktuellem Cardmarket-Wert in Euro.${best ? ` Die wertvollste Karte ist ${esc(best.name)} mit etwa ${esc(eur(best.price))}.` : ""}</p>` +
        (top.length
          ? `<h2>Die wertvollsten Karten aus ${esc(s.name)}</h2><ol>${top
              .map((c) => `<li>${link(`/database/${encodeURIComponent(c.slug)}`, c.name)} – ${esc(eur(c.price))}</li>`)
              .join("")}</ol>`
          : "") +
        `<h2>Alle Karten im Set</h2><ul>${cards
          .map((c) => `<li>${link(`/database/${encodeURIComponent(slugOfCard(c.external_id))}`, `${c.name_de || c.name} (${c.name_de && c.name_de !== c.name ? c.name + ", " : ""}Nr. ${c.number})`)}</li>`)
          .join("")}</ul>`
    );
    return {
      ...base,
      title: titled(`${s.name}${year} – Kartenliste, Wert & Preise`),
      description: shorten(
        `Alle ${total ? `${total} ` : ""}Karten des Pokémon-Sets ${s.name}${year} mit aktuellem Cardmarket-Wert in Euro${best ? `. Wertvollste Karte: ${best.name} (${eur(best.price)})` : ""}. Kartenliste, Seltenheiten und Sammelfortschritt.`,
        200
      ),
      image: s.logo || DEFAULT_IMAGE,
      body,
      jsonld: [crumbs([["Start", "/"], ["Alle Karten", "/sets"], [s.name, setPath]])],
    };
  }
  if ((m = path.match(/^\/sealed\/(\d+)$/))) {
    const p = sealedItemStmt.get(Number(m[1]));
    if (!p) return { ...base, robots: false, missing: true };
    const setPath = p.set_id ? `/sets/${encodeURIComponent(slugOfSet(p.set_id))}` : "/sets";
    const price = p.price_cents != null ? p.price_cents / 100 : null;
    const description =
      price != null
        ? `Wie viel ist ${p.name} wert? Aktueller Wert: ${eur(price)} (Stand ${dateDe(p.updated_at)}). Mit Preisverlauf.`
        : `${p.name}${p.set_name ? ` aus dem Pokémon-Set ${p.set_name}` : ""}. Mit Preisverlauf.`;
    const body = wrap(
      `<nav>${link("/", "Start")} › ${link("/sets", "Alle Karten")}${p.set_name ? ` › ${link(setPath, p.set_name)}` : ""}</nav>` +
        `<h1>${esc(p.name)}: Wert und Preis</h1><p>${esc(description)}</p>`
    );
    return {
      ...base,
      title: shorten(`${p.name} – Wert & Preis | ${SITE_NAME}`, 70),
      description: shorten(description, 200),
      body,
      jsonld: [crumbs([["Start", "/"], ["Alle Karten", "/sets"], ...(p.set_name ? [[p.set_name, setPath]] : []), [p.name, path]])],
    };
  }
  if ((m = path.match(/^\/illustrator\/([^/]+)$/))) {
    const name = decodeURIComponent(m[1]);
    const n = artistStmt.get(name).n;
    if (!n) return { ...base, robots: false, missing: true };
    return {
      ...base,
      robots: artistIndexable(name, n),
      title: shorten(`Pokémon-Karten von ${name} – Illustrator | ${SITE_NAME}`, 70),
      description: `${n} Pokémon-Karte${n === 1 ? "" : "n"} des Illustrators ${name} mit aktuellen Cardmarket-Preisen.`,
    };
  }
  // alles Unbekannte nicht indexieren
  return { ...base, robots: false };
}

// Alte Adressen (/sets/me1, /database/pl4-60) auf die lesbaren (/sets/mega-evolution,
// /database/arceus-60-gengar) umleiten.
// Alte Adressen aus der Zeit vor der neuen Seite, die Google noch kennt: 301 auf den passenden Artikel
// (nur solange er veröffentlicht ist, sonst bleibt es beim 404).
const OLD_ARTICLE_PATHS = {
  "/die-besten-tipps-zur-bewertung-ihrer-trading-cards": "wie-finde-ich-heraus-was-meine-pokemon-karte-wert-ist",
};

export function redirectFor(rawPath) {
  const oldSlug = OLD_ARTICLE_PATHS[rawPath.replace(/\/+$/, "")];
  if (oldSlug && getArticleBySlug(oldSlug)?.published) return `/news/${oldSlug}`;
  const card = rawPath.match(/^\/database\/([^/]+)\/?$/);
  if (card) {
    const param = decodeURIComponent(card[1]);
    const id = resolveCardParam(param);
    if (!cardStmt.get(id)) return null;
    const slug = slugOfCard(id);
    return param === slug && !rawPath.endsWith("/") ? null : `/database/${encodeURIComponent(slug)}`;
  }
  const m = rawPath.match(/^\/sets\/([^/]+)\/?$/);
  if (!m) return null;
  const param = decodeURIComponent(m[1]);
  const id = resolveSetParam(param);
  if (!setStmt.get(id)) return null;
  const slug = slugOfSet(id);
  return param === slug && !rawPath.endsWith("/") ? null : `/sets/${encodeURIComponent(slug)}`;
}

// Der Block zwischen den Markierungen in frontend/index.html wird ersetzt.
const SEO_BLOCK = /<!--seo:start-->[\s\S]*?<!--seo:end-->/;

export function renderIndex(html, meta) {
  const t = esc(meta.title);
  const d = esc(meta.description);
  const block = `<!--seo:start-->
    <title>${t}</title>
    <meta name="description" content="${d}" />
    <meta name="robots" content="${meta.robots ? "index, follow" : "noindex, follow"}" />
    <link rel="canonical" href="${esc(meta.canonical)}" />
    <meta property="og:type" content="${meta.type}" />
    <meta property="og:site_name" content="${SITE_NAME}" />
    <meta property="og:locale" content="de_DE" />
    <meta property="og:title" content="${t}" />
    <meta property="og:description" content="${d}" />
    <meta property="og:url" content="${esc(meta.canonical)}" />
    <meta property="og:image" content="${esc(meta.image)}" />
    <meta name="twitter:card" content="${meta.image === DEFAULT_IMAGE ? "summary" : "summary_large_image"}" />
    <meta name="twitter:title" content="${t}" />
    <meta name="twitter:description" content="${d}" />
    <meta name="twitter:image" content="${esc(meta.image)}" />
    ${(meta.jsonld ?? []).map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`).join("\n    ")}
    <!--seo:end-->`;
  const out = html.replace(SEO_BLOCK, () => block);
  return meta.body ? out.replace('<div id="root"></div>', () => `<div id="root">${meta.body}</div>`) : out;
}

// --- Sitemap ---------------------------------------------------------------
// Alle öffentlichen Seiten, die Google sehen soll: feste Seiten, jedes Set, Artikel, Karten und Illustratoren
// nach der Regel oben (cardIndexable/artistIndexable). Wird nur im Nachtlauf (und beim Start) neu gebaut, nicht pro Abruf.
const allSetsStmt = db.prepare(`SELECT id FROM card_sets ORDER BY release_date DESC`);
const allCardsStmt = db.prepare(`SELECT external_id, set_id FROM cards`);
const allArtistsStmt = db.prepare(`SELECT artist, COUNT(*) AS n FROM cards WHERE artist IS NOT NULL AND artist != '' GROUP BY artist`);

let sitemapXml = null;

export function rebuildSitemap() {
  rebuildSetSlugs(); // neue Sets seit dem letzten Nachtlauf bekommen ihren Slug
  rebuildCardSlugs(); // ... und neue Karten
  refreshRecentSets();
  const urls = Object.keys(PUBLIC_PAGES).map((p) => p);
  for (const s of allSetsStmt.all()) urls.push(`/sets/${encodeURIComponent(slugOfSet(s.id))}`);
  for (const a of listPublishedArticles(500)) urls.push(`/news/${encodeURIComponent(a.slug)}`);
  for (const a of allArtistsStmt.all()) if (artistIndexable(a.artist, a.n)) urls.push(`/illustrator/${encodeURIComponent(a.artist)}`);
  for (const c of allCardsStmt.all()) if (cardIndexable(c.external_id, c.set_id)) urls.push(`/database/${encodeURIComponent(slugOfCard(c.external_id))}`);
  const body = urls.map((u) => `  <url><loc>${esc(SITE_URL + u)}</loc></url>`).join("\n");
  sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
  console.log(`[seo] Sitemap neu gebaut (${urls.length} Seiten).`);
  return sitemapXml;
}

export const sitemap = () => sitemapXml ?? rebuildSitemap();

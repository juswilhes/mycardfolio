import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, Link, useNavigate, useLocation } from "react-router-dom";
import {
  getCardInfo,
  getCardPriceHistory,
  updateCardArtist,
  addToCollection,
  getWatchlistIds,
  getCollection,
  updateCollectionItem,
  deleteCollectionItem,
  sellCollectionItem,
} from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";
import PriceSection from "../components/PriceSection.jsx";
import { usePageTitle } from "../hooks/usePageTitle.js";
import CopiesOverview from "../components/CopiesOverview.jsx";
import CollectionItemDialog, { conditionLabel, variantLabel, gradeLabel } from "../components/CollectionItemDialog.jsx";
import PortfolioAddedAnimation from "../components/PortfolioAddedAnimation.jsx";
import WatchlistHeart from "../components/WatchlistHeart.jsx";
import ZoomableCardImage from "../components/ZoomableCardImage.jsx";
import SellDialog from "../components/SellDialog.jsx";
import SaleCelebrationAnimation from "../components/SaleCelebrationAnimation.jsx";
import { reportError } from "../lib/reportError.js";
import { eur, monthYear } from "../lib/format.js";
import { cardPath } from "../lib/paths.js";

const fmt = (n) => `${Number(n).toFixed(2)} €`;

// Deutscher Name nur, wenn er sich wirklich unterscheidet (wie seo.js) - Titel und Überschrift wie im Server-HTML,
// sonst ersetzt die App den deutschen Suchtitel durch den englischen (Justus 04.12.2026, Google-Sichtbarkeit)
const plainName = (n) => n.toLowerCase().replace(/[-s]+/g, " ");
const germanName = (card) => (card.name_de && plainName(card.name_de) !== plainName(card.name) ? card.name_de : null);
const TYPE_DE = {
  Grass: "Pflanze", Fire: "Feuer", Water: "Wasser", Lightning: "Elektro", Psychic: "Psycho", Fighting: "Kampf",
  Darkness: "Finsternis", Metal: "Metall", Fairy: "Fee", Dragon: "Drache", Colorless: "Farblos",
};

// Hängt eine Abfrage, half bisher nur Neuladen (Justus 05.11.2026): nach kurzer Wartezeit selbst neu versuchen.
// Jeder Fehlversuch wird gemeldet, damit sich die Ursache in den Fehlerberichten zeigt.
const RETRY_WAITS_MS = [5000, 8000, 15000];
async function withRetry(load, what) {
  for (let i = 0; ; i++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), RETRY_WAITS_MS[i]);
    const started = performance.now();
    try {
      return await load({ signal: ctrl.signal });
    } catch (e) {
      reportError(new Error(`${what}: Versuch ${i + 1} nach ${Math.round(performance.now() - started)} ms fehlgeschlagen (${e.name}: ${e.message})`));
      if ((e.status && e.status < 500) || i === RETRY_WAITS_MS.length - 1) throw e;
    } finally {
      clearTimeout(timer);
    }
  }
}

const entryCost = (e) =>
  e.purchase_price != null || e.shipping_cost != null
    ? ((e.purchase_price ?? 0) + (e.shipping_cost ?? 0)) * (e.quantity ?? 1)
    : null;

// Route: /database/:externalId – frei zugänglich, auch ohne Konto. Dieselbe
// Seite für die Kartensuche UND die Sammlung: ist man angemeldet und besitzt
// die Karte, erscheint darunter zusätzlich "Deine Sammlung" mit den eigenen
// Käufen. Vorher gab es dafür zwei fast identische Seiten (/card/:cardId
// für die Sammlung, /database/:externalId für die Suche) - das war
// verwirrend (zwei verschiedene Ansichten derselben Karte) und doppelter
// Code. Die Illustrator-Angabe lässt sich hier von Hand ergänzen/korrigieren
// (nur der Betreiber – schützt vor Vandalismus durch angemeldete Nutzer).
export default function CardInfo() {
  const { user, registrationOpen } = useAuth();
  const { externalId: param } = useParams(); // lesbarer Slug oder (alt) die ID
  const location = useLocation();
  const [card, setCard] = useState(null);
  const externalId = card?.external_id ?? null; // die echte ID, sobald die Karte geladen ist
  const loadedFor = useRef(new Set());
  const [history, setHistory] = useState(null);
  const [error, setError] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [addError, setAddError] = useState(null);
  const [watched, setWatched] = useState(false);
  const navigate = useNavigate();

  // Eigene Käufe dieser Karte (nur mit Login) - "Deine Sammlung" unten.
  const [entries, setEntries] = useState(null);
  const [editEntry, setEditEntry] = useState(null);
  const [sellEntry, setSellEntry] = useState(null);
  const [celebration, setCelebration] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [entriesBusy, setEntriesBusy] = useState(false);
  usePageTitle(
    card
      ? `${card.nicknames?.length ? `${card.nicknames.join(" / ")}: ` : ""}${germanName(card) ? `${germanName(card)} (${card.name})` : card.name} Wert & Preis – ${card.set_name} ${card.number} | mycardfolio`
      : null
  );

  const loadEntries = useCallback(() => {
    if (!user || !externalId) return setEntries([]);
    return getCollection()
      .then((items) => setEntries(items.filter((i) => i.external_id === externalId)))
      .catch(() => setEntries([]));
  }, [externalId, user]);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  useEffect(() => {
    if (!user || !externalId) return setWatched(false);
    getWatchlistIds().then((ids) => setWatched(ids.includes(externalId))).catch(() => {});
  }, [externalId, user]);

  useEffect(() => {
    // nach dem Umstellen auf die lesbare Adresse nicht noch einmal laden
    if (loadedFor.current.has(param)) return undefined;
    let left = false; // Seite inzwischen verlassen: nicht mehr auf die Karte zurückspringen
    setCard(null);
    setHistory(null);
    setError(false);
    withRetry((opts) => getCardInfo(param, opts), "Kartenseite")
      .then((c) => {
        if (left) return;
        loadedFor.current = new Set([param, c.slug, c.external_id]);
        setCard(c);
        withRetry((opts) => getCardPriceHistory(c.external_id, opts), "Preisverlauf")
          .then((h) => setHistory(h ?? []))
          .catch(() => setHistory([]));
        // alte ID-Adresse (/database/pl4-60) -> lesbare (/database/arceus-60-cherubi)
        if (c.slug && c.slug !== param) navigate(`/database/${c.slug}`, { replace: true });
      })
      .catch(() => {
        setError(true);
        setHistory([]);
      });
    return () => {
      left = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [param]);

  async function confirmAdd({ lots, ...shared }) {
    setBusy(true);
    setAddError(null);
    let done = 0;
    try {
      for (const lot of lots) {
        await addToCollection({ ...shared, ...lot, externalId });
        done++;
      }
      setDialogOpen(false);
      setCelebrate(true);
    } catch (err) {
      setAddError(
        `${err.message || "Speichern fehlgeschlagen"}${
          lots.length > 1 ? ` (${done}/${lots.length} Käufe bereits gespeichert)` : ""
        }`
      );
    } finally {
      setBusy(false);
    }
  }

  async function withEntriesReload(fn) {
    setEntriesBusy(true);
    try {
      await fn();
      await loadEntries();
    } finally {
      setEntriesBusy(false);
    }
  }

  const saveEdit = (values) =>
    withEntriesReload(() => updateCollectionItem(editEntry.collection_item_id, values)).then(() =>
      setEditEntry(null)
    );

  async function sell(values) {
    setEntriesBusy(true);
    try {
      const e = sellEntry;
      await sellCollectionItem(e.collection_item_id, values);
      const q = e.quantity ?? 1;
      const c = ((e.purchase_price ?? 0) + (e.shipping_cost ?? 0)) * q;
      const proceeds =
        ((values.salePrice ?? 0) + (values.saleShipping ?? 0) - (values.saleFees ?? 0)) * q;
      const realized = proceeds - c;
      setSellEntry(null);
      setCelebration({ card, realized, cost: c, proceeds, big: c > 0 && realized / c > 0.5 });
      await loadEntries();
    } finally {
      setEntriesBusy(false);
    }
  }

  const removeEntry = (id) => withEntriesReload(() => deleteCollectionItem(id)).then(() => setConfirmDeleteId(null));

  if (error) {
    return (
      <div className="text-sm">
        <p className="text-rose mb-3">Karteninfo konnte nicht geladen werden.</p>
        <button onClick={() => window.location.reload()} className="border border-line px-4 py-2 rounded-full hover:border-ink">
          Erneut versuchen
        </button>
      </div>
    );
  }
  if (!card) return <p className="text-subtle text-sm">Lade Kartendetails …</p>;

  const kartentyp = [card.supertype, (card.types ?? []).map((t) => TYPE_DE[t] ?? t).join("/")].filter(Boolean).join(" · ");
  const german = germanName(card);
  const ins = card.insights;

  const facts = [
    ["Seltenheit", card.rarity],
    ["Kartennummer", card.number ? `#${card.number}` : null],
    ["Kartentyp", kartentyp],
    ["Erscheinungsdatum", card.set_release_date && monthYear(card.set_release_date)],
    ["Set", card.set_name && <SetLink card={card} />],
    ["Pokédex-Nr.", (card.national_pokedex ?? []).join(", ")],
    ["KP", card.hp],
    ["Entwickelt sich aus", card.evolves_from],
    ["Fähigkeit", (card.abilities ?? []).map((a) => a.name).join(", ")],
    ["Attacken", (card.attacks ?? []).map((a) => `${a.name}${a.damage ? ` (${a.damage})` : ""}`).join(", ")],
  ].filter(([, v]) => v);

  const price = card.latest_price?.price ?? null;
  // Wert je Eintrag mit dem Preis SEINER Variante (Holo, Reverse Holo, Normal ...)
  const entryValue = (e) => (e.latest_price?.price != null ? e.latest_price.price * (e.quantity ?? 1) : null);
  const totalQty = (entries ?? []).reduce((s, e) => s + (e.quantity ?? 1), 0);
  const pricedEntries = (entries ?? []).filter((e) => entryValue(e) != null);
  const withCost = (entries ?? []).filter((e) => entryCost(e) != null);
  const totalCost = withCost.reduce((s, e) => s + entryCost(e), 0);
  const totalValue = pricedEntries.length ? pricedEntries.reduce((s, e) => s + entryValue(e), 0) : null;
  const valueOfPriced = withCost.reduce((s, e) => s + (entryValue(e) ?? 0), 0);
  const totalGain = withCost.length ? valueOfPriced - totalCost : null;

  return (
    <div>
      {location.key !== "default" ? (
        <button onClick={() => navigate(-1)} className="text-sm text-subtle hover:text-ink">
          ← Zurück
        </button>
      ) : (
        <Link to="/sets" className="text-sm text-subtle hover:text-ink">
          ← Zur Kartendatenbank
        </Link>
      )}

      <div className="flex flex-col sm:flex-row gap-6 mt-4 mb-8">
        <ZoomableCardImage
          src={card.image_large ?? card.image_small}
          alt={`${card.name} (Englisch)`}
          className="w-52 rounded-2xl shadow-sm"
        />
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold">{german ?? card.name}</h1>
          <p className="text-subtle text-sm mt-1">
            {german ? `${card.name} · ` : ""}
            <SetLink card={card} />
            {card.number ? ` · #${card.number}` : ""}
          </p>
          {card.nicknames?.length > 0 && (
            <p className="text-sm mt-1">
              Bei Sammlern bekannt als{" "}
              <span className="font-medium">{card.nicknames.map((n) => `„${n}“`).join(" / ")}</span>
            </p>
          )}

          <ArtistLine card={card} externalId={externalId} onSaved={setCard} canEdit={!!user?.is_operator} />

          <div className="mt-4 flex items-center gap-2">
            <button
              onClick={() =>
                user ? setDialogOpen(true) : navigate(registrationOpen ? "/register" : "/login")
              }
              className="bg-yellow text-yellowInk font-medium px-4 py-2 rounded-full text-sm"
            >
              {user ? "+ Zum Portfolio hinzufügen" : "Anmelden zum Hinzufügen"}
            </button>
            {user && (
              <WatchlistHeart
                externalId={externalId}
                watched={watched}
                onChange={setWatched}
                className="w-10 h-10 flex items-center justify-center rounded-full border border-line text-xl hover:border-ink"
              />
            )}
          </div>

          {/* Kurzübersicht oben, Einzelheiten unter "Deine Sammlung" (Justus 26.12.2026) */}
          {entries?.length > 0 && (
            <div className="mt-4 bg-surface border border-line rounded-2xl shadow-sm px-4 py-3 max-w-md">
              <p className="text-sm">
                <span className="font-medium">{totalQty === 1 ? "1 Exemplar" : `${totalQty} Exemplare`} in deiner Sammlung</span>
                {totalValue != null && <span className="text-subtle"> · Wert {eur(totalValue)}</span>}
              </p>
              {totalQty > 1 && <CopiesOverview entries={entries} className="mt-2" />}
              <a href="#deine-sammlung" className="inline-block mt-2 text-xs text-subtle underline hover:text-ink">
                {entries.length > 1 ? `Alle ${entries.length} Käufe ansehen` : "Kauf ansehen"} ↓
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Steckbrief */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 mb-8">
        {facts.map(([label, value]) => (
          <div key={label}>
            <p className="text-xs text-subtle">{label}</p>
            <p className="text-sm">{value}</p>
          </div>
        ))}
      </div>

      {/* Promo-Karte: in welchen Sealed-Produkten sie beiliegt (aus der Produktbeschreibung, nur wenn eindeutig) */}
      {card.sealed_products?.length > 0 && (
        <div className="mb-8">
          <p className="text-xs text-subtle mb-2">Liegt diesen Sealed-Produkten bei</p>
          <div className="flex flex-wrap gap-2">
            {card.sealed_products.map((p) => (
              <Link
                key={p.id}
                to={`/sealed/${p.id}`}
                className="flex items-center gap-2 border border-line rounded-xl px-2 py-1.5 hover:border-ink max-w-full"
              >
                {p.image && <img src={p.image} alt="" loading="lazy" className="h-10 w-8 object-contain shrink-0" />}
                <span className="text-sm min-w-0 truncate">{p.name}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      <PriceSection
        card={card}
        history={history}
      />

      <CardInsights ins={ins} />

      {entries && entries.length > 0 && (
        <div id="deine-sammlung" className="mt-10 scroll-mt-24">
          <h2 className="text-sm font-medium mb-3">Deine Sammlung</h2>

          <div className="border-t border-line">
            <Row label="Exemplare in deiner Sammlung" value={`${totalQty}×`} />
            {totalQty > 1 && <CopiesOverview entries={entries} className="py-3 border-b border-line" />}
            {totalCost > 0 && <Row label="Einstandswert gesamt" value={fmt(totalCost)} mono />}
            {totalValue != null && <Row label="Aktueller Wert gesamt" value={fmt(totalValue)} mono />}
            {totalGain != null && (
              <Row
                label="Wertentwicklung gesamt"
                value={
                  <span className={totalGain >= 0 ? "text-mint" : "text-rose"}>
                    {totalGain >= 0 ? "+" : "−"}
                    {fmt(Math.abs(totalGain))}
                    {totalCost > 0 && (
                      <span className="text-subtle">
                        {"  "}({totalGain >= 0 ? "+" : "−"}
                        {Math.abs((totalGain / totalCost) * 100).toFixed(1)} %)
                      </span>
                    )}
                  </span>
                }
                mono
              />
            )}
          </div>

          <h3 className="text-xs text-subtle mt-6 mb-3">
            {entries.length > 1 ? `Deine ${entries.length} Käufe` : "Dein Exemplar"}
          </h3>
          <div className="space-y-3">
            {entries.map((e) => {
              const c = entryCost(e);
              const v = entryValue(e);
              const g = c != null && v != null ? v - c : null;
              return (
                <div key={e.collection_item_id} className="border border-line rounded-2xl p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="text-subtle">
                      {e.purchase_date
                        ? `Gekauft am ${new Date(e.purchase_date).toLocaleDateString("de-DE")}`
                        : "Kaufdatum unbekannt"}
                      {" · "}
                      {conditionLabel(e.condition)}
                      {gradeLabel(e.grading_company, e.grade) ? ` · ${gradeLabel(e.grading_company, e.grade)}` : ""}
                      {e.variant && e.variant !== "normal" ? ` · ${variantLabel(e.variant)}` : ""}
                      {" · "}
                      {e.language === "de" ? "Deutsch" : "Englisch"}
                      {(e.quantity ?? 1) > 1 ? ` · ${e.quantity}×` : ""}
                    </span>
                    {g != null && (
                      <span className={`font-mono ${g >= 0 ? "text-mint" : "text-rose"}`}>
                        {g >= 0 ? "+" : "−"}
                        {fmt(Math.abs(g))}
                        {c > 0 && ` (${g >= 0 ? "+" : "−"}${Math.abs((g / c) * 100).toFixed(1)} %)`}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-x-6 gap-y-1 mt-2 text-xs text-subtle">
                    {e.purchase_price != null && <span>Kaufpreis {fmt(e.purchase_price)}</span>}
                    {e.shipping_cost != null && <span>Versand {fmt(e.shipping_cost)}</span>}
                    {c != null && <span>Einstand {fmt(c)}</span>}
                    {v != null && <span>Wert {fmt(v)}</span>}
                    {e.notes && <span>„{e.notes}"</span>}
                  </div>

                  <div className="flex flex-wrap gap-2 mt-3">
                    <button
                      onClick={() => setEditEntry(e)}
                      className="border border-line text-xs px-3 py-1.5 rounded-full hover:border-ink"
                    >
                      Bearbeiten
                    </button>
                    <button
                      onClick={() => setSellEntry(e)}
                      className="border border-line text-xs px-3 py-1.5 rounded-full hover:border-ink"
                    >
                      Verkauft
                    </button>
                    {confirmDeleteId === e.collection_item_id ? (
                      <>
                        <button
                          onClick={() => removeEntry(e.collection_item_id)}
                          disabled={entriesBusy}
                          className="bg-rose text-white text-xs px-3 py-1.5 rounded-full disabled:opacity-60"
                        >
                          {entriesBusy ? "…" : "Wirklich entfernen"}
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-xs px-3 py-1.5 rounded-full text-subtle"
                        >
                          Abbrechen
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => setConfirmDeleteId(e.collection_item_id)}
                        className="border border-line text-xs px-3 py-1.5 rounded-full text-rose hover:border-rose"
                      >
                        Entfernen
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {dialogOpen && (
        <CollectionItemDialog
          card={card}
          busy={busy}
          error={addError}
          onConfirm={confirmAdd}
          onClose={() => !busy && (setDialogOpen(false), setAddError(null))}
        />
      )}
      {celebrate && (
        <PortfolioAddedAnimation card={card} onDone={() => { setCelebrate(false); loadEntries(); }} />
      )}

      {editEntry && (
        <CollectionItemDialog
          card={card}
          initial={editEntry}
          title="Kauf bearbeiten"
          submitLabel="Speichern"
          busy={entriesBusy}
          onConfirm={saveEdit}
          onClose={() => !entriesBusy && setEditEntry(null)}
        />
      )}
      {sellEntry && (
        <SellDialog
          item={sellEntry}
          busy={entriesBusy}
          onConfirm={sell}
          onClose={() => !entriesBusy && setSellEntry(null)}
        />
      )}
      {celebration && (
        <SaleCelebrationAnimation {...celebration} onDone={() => { setCelebration(null); navigate("/verkauft"); }} />
      )}
    </div>
  );
}

// Weitere Karten desselben Pokémon - dieselben wie im Server-HTML für Suchmaschinen (cardInsights.js, seo.js).
// "Auf einen Blick" (Platz im Set, Wertspanne) hat Justus am 04.12.2026 wieder entfernt.
function CardInsights({ ins }) {
  if (!ins) return null;
  return (
    <div className="mt-10">
      {ins.related?.cards.length > 0 && (
        <>
          <h2 className="text-sm font-medium mb-3">Weitere Karten dieses Pokémon</h2>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
            {ins.related.cards.map((r) => (
              <Link key={r.external_id} to={cardPath(r)} className="group text-xs">
                <img
                  src={r.image_small}
                  alt={`${r.name} (${r.set_name})`}
                  loading="lazy"
                  width={245}
                  height={342}
                  className="w-full h-auto rounded-2xl border border-line shadow-sm mb-1"
                />
                <p className="truncate">{r.name_de || r.name}</p>
                <p className="text-subtle truncate">
                  {r.set_name}
                  {r.release_date ? ` · ${monthYear(r.release_date)}` : ""}
                </p>
                <p className="font-mono">{eur(r.price)}</p>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// Set-Name als Link auf die Set-Seite (Justus 26.12.2026: nicht jedes Mal über "Alle Karten")
function SetLink({ card }) {
  const target = card.set_slug ?? card.set_id;
  if (!target) return card.set_name ?? null;
  return (
    <Link to={`/sets/${target}`} className="underline decoration-line underline-offset-2 hover:text-ink hover:decoration-ink">
      {card.set_name}
    </Link>
  );
}

function Row({ label, value, mono }) {
  return (
    <div className="flex justify-between py-3 border-b border-line text-sm">
      <span className="text-subtle">{label}</span>
      <span className={mono ? "font-mono" : ""}>{value}</span>
    </div>
  );
}

// Illustrator-Zeile mit Inline-Bearbeitung. Fehlt der Wert, steht dort ein
// klarer Hinweis + "eintragen"-Link.
function ArtistLine({ card, externalId, onSaved, canEdit }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(card.artist ?? "");
  const [saving, setSaving] = useState(false);

  async function save() {
    const v = value.trim();
    if (!v) return;
    setSaving(true);
    try {
      await updateCardArtist(externalId, v);
      onSaved({ ...card, artist: v, artist_source: "manual", artist_manual: true });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  if (editing) {
    return (
      <div className="mt-2 flex items-center gap-2">
        <input
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && save()}
          placeholder="Name des Illustrators"
          className="border border-line rounded-full px-3 py-1 text-sm bg-surface focus:outline-none focus:border-ink"
        />
        <button
          onClick={save}
          disabled={saving}
          className="text-sm bg-yellow text-yellowInk px-3 py-1 rounded-full disabled:opacity-60"
        >
          {saving ? "…" : "Speichern"}
        </button>
        <button onClick={() => setEditing(false)} className="text-sm text-subtle">
          Abbrechen
        </button>
      </div>
    );
  }

  return (
    <p className="text-sm mt-2">
      <span className="text-subtle">Illustrator: </span>
      {card.artist ? (
        <>
          <Link to={`/illustrator/${encodeURIComponent(card.artist)}`} className="underline hover:text-ink">
            {card.artist}
          </Link>
          {canEdit && (
            <button
              onClick={() => setEditing(true)}
              className="ml-2 text-xs text-subtle hover:text-ink underline"
            >
              ändern
            </button>
          )}
        </>
      ) : canEdit ? (
        <>
          <span className="text-rose">nicht hinterlegt</span>
          <button
            onClick={() => setEditing(true)}
            className="ml-2 text-xs text-ink underline"
          >
            eintragen
          </button>
        </>
      ) : (
        <span className="text-subtle">nicht hinterlegt</span>
      )}
    </p>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import { cardPath } from "../lib/paths.js";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { searchCards, searchSealed, getSealedMarketMovers, getCardTypes, addToCollection, getSets, getSetProgress, getWatchlistIds, getMarketMovers } from "../api.js";
import { eur, monthYear } from "../lib/format.js";
import { useAuth } from "../context/AuthContext.jsx";
import CollectionItemDialog from "../components/CollectionItemDialog.jsx";
import PortfolioAddedAnimation from "../components/PortfolioAddedAnimation.jsx";
import WatchlistHeart from "../components/WatchlistHeart.jsx";
import SegmentedToggle from "../components/SegmentedToggle.jsx";

// Kartenarten für die Auswahl: [Wert in den Daten, Anzeigename], gruppiert.
// Angezeigt werden nur Arten, die es in der Datenbank gibt.
const TYPE_GROUPS = [
  ["Pokémon-Arten", [["Level-Up", "LV.X"], ["ex", "ex"], ["EX", "EX"], ["GX", "GX"], ["V", "V"], ["VMAX", "VMAX"], ["VSTAR", "VSTAR"], ["V-UNION", "V-UNION"], ["TAG TEAM", "TAG TEAM"], ["MEGA", "Mega"], ["BREAK", "BREAK"], ["Prime", "Prime"], ["LEGEND", "LEGEND"], ["Prism Star", "Prism Star"], ["Radiant", "Radiant"], ["Tera", "Tera"], ["Star", "Star"], ["Baby", "Baby"]]],
  ["Trainer", [["Supporter", "Unterstützer"], ["Item", "Item"], ["Stadium", "Stadion"], ["Pokémon Tool", "Pokémon-Ausrüstung"], ["ACE SPEC", "ACE SPEC"], ["Technical Machine", "Technische Maschine"]]],
  ["Entwicklung", [["Basic", "Basis"], ["Stage 1", "Phase 1"], ["Stage 2", "Phase 2"]]],
];

// "Alle Karten": oben die Kartensuche – funktioniert auch ohne Konto.
// Darunter, solange nichts gesucht wird, die Set-Übersicht. Zur Sammlung
// hinzufügen geht nur angemeldet.
export default function AllCards() {
  const { user, registrationOpen } = useAuth();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [sealed, setSealed] = useState({ total: 0, items: [] });
  const [showAllSealed, setShowAllSealed] = useState(false);
  const [type, setType] = useState(params.get("t") ?? "");
  const [types, setTypes] = useState([]);

  const [sets, setSets] = useState(null);
  const [progress, setProgress] = useState({});
  const [watchedIds, setWatchedIds] = useState(new Set());

  // "sets" = Set-Übersicht (Standard), "movers" = größte Preisbewegungen -
  // Umschalter unter dem Suchfeld, siehe Toggle-Buttons unten.
  const [view, setView] = useState("sets");
  const [movers, setMovers] = useState(null);
  const [moversLoading, setMoversLoading] = useState(false);

  const [dialogCard, setDialogCard] = useState(null);
  const [celebrateCard, setCelebrateCard] = useState(null);
  const [busy, setBusy] = useState(false);
  const [addError, setAddError] = useState(null);

  const navigate = useNavigate();
  const reqId = useRef(0);
  const isSearching = query.trim().length >= 2 || !!type;

  useEffect(() => {
    getSets().then(setSets).catch(() => setSets([]));
    getCardTypes().then(setTypes).catch(() => setTypes([]));
    getSetProgress().then(setProgress).catch(() => setProgress({}));
  }, []);

  useEffect(() => {
    if (!user) return setWatchedIds(new Set());
    getWatchlistIds().then((ids) => setWatchedIds(new Set(ids))).catch(() => {});
  }, [user]);

  // Lädt erst beim ersten Umschalten auf "Preisbewegungen" (nicht beim
  // Seitenaufbau), danach bleibt das Ergebnis für die Session im State.
  useEffect(() => {
    if (view !== "movers" || movers) return;
    setMoversLoading(true);
    getMarketMovers(30)
      .then(setMovers)
      .catch(() => setMovers({ gainers: [], losers: [], trackedCount: 0 }))
      .finally(() => setMoversLoading(false));
  }, [view, movers]);

  async function runSearch(q) {
    const term = q.trim();
    if (term.length < 2 && !type) {
      setResults([]);
      setSealed({ total: 0, items: [] });
      setSearched(false);
      return;
    }
    const id = ++reqId.current;
    setLoading(true);
    try {
      // Sealed-Produkte parallel suchen (nur ohne Kartenart-Filter - der gilt nur für Karten); ein Fehler dort
      // darf die Kartensuche nicht stören
      const [res, sealedRes] = await Promise.all([
        searchCards(term, { type }),
        type || term.length < 2 ? { total: 0, items: [] } : searchSealed(term).catch(() => ({ total: 0, items: [] })),
      ]);
      if (id === reqId.current) {
        setResults(res);
        setSealed(sealedRes);
        setShowAllSealed(false);
        setSearched(true);
      }
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }

  // Suche während des Tippens (leicht verzögert). Beim Öffnen der Seite (auch nach Karte -> Zurück) sofort, und die
  // Adresse nur anfassen, wenn sich etwas geändert hat - sonst bräche das Zurückspringen ab (ScrollMemory.jsx).
  const firstSearch = useRef(true);
  useEffect(() => {
    const go = () => {
      runSearch(query);
      const next = new URLSearchParams({ ...(query.trim() ? { q: query.trim() } : {}), ...(type ? { t: type } : {}) });
      if (next.toString() !== new URLSearchParams(window.location.search).toString()) setParams(next, { replace: true });
    };
    if (firstSearch.current) {
      firstSearch.current = false;
      go();
      return;
    }
    const t = setTimeout(go, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, type]);

  // Sets, die zum Suchtext passen (Name, Serie oder Kürzel) - stehen über den Karten
  const matchingSets = useMemo(() => {
    // Umlaute -> Grundbuchstabe, damit "Sturmische Funken" auch "Stürmische Funken" findet
    const norm = (s) =>
      String(s ?? "").toLowerCase().replace(/ß/g, "ss").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
    const q = norm(query);
    if (q.length < 2 || !sets) return [];
    return sets
      .filter((s) => norm(s.name).includes(q) || norm(s.name_de).includes(q) || norm(s.id) === q || norm(s.slug) === q || norm(s.series).includes(q))
      .slice(0, 8);
  }, [query, sets]);

  const typeCounts = Object.fromEntries(types.map((t) => [t.subtype, t.n]));

  async function confirmAdd({ lots, ...shared }) {
    setBusy(true);
    setAddError(null);
    let done = 0;
    try {
      for (const lot of lots) {
        await addToCollection({ ...shared, ...lot, externalId: dialogCard.external_id });
        done++;
      }
      const card = dialogCard;
      setDialogCard(null);
      setCelebrateCard(card);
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

  const bySeries = (sets ?? []).reduce((acc, set) => {
    (acc[set.series || "Weitere"] ??= []).push(set);
    return acc;
  }, {});

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <h1 className="text-xl font-semibold">Alle Karten</h1>
        <Link to="/import" className="text-sm text-subtle hover:text-ink underline">
          Viele Karten? → Massen-Import
        </Link>
      </div>
      <p className="text-subtle text-sm mb-4">
        Karte, Set oder Sealed-Produkt suchen – ganz ohne Konto. Deutsche Namen gehen auch („Glurak",
        „Top-Trainer-Box", „Display"), du kannst die Kartennummer anhängen (z. B. „Mega Absol ex 180/132")
        und über „Kartenart" auch nur LV.X, VMAX, Unterstützer & Co. anzeigen.
        Ohne Suche siehst du unten alle Sets.
        {!user && " Zum Hinzufügen zu einer Sammlung meldest du dich an."}
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSearch(query);
        }}
        className="flex gap-2 mb-3"
      >
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Karte, Set oder Sealed, z. B. Glurak, Top-Trainer-Box oder Booster Box"
          className="flex-1 rounded-full px-4 py-2.5 text-sm border border-line bg-white text-[#241c15] placeholder:text-[#8a7a63] caret-[#241c15] focus:outline-none focus:border-ink"
        />
        <button
          className="bg-yellow text-yellowInk font-medium px-5 py-2.5 rounded-full text-sm"
          type="submit"
        >
          Suchen
        </button>
      </form>

      <div className="flex items-center gap-2 mb-8 text-sm">
        <label htmlFor="card-type" className="text-subtle">Kartenart</label>
        <select
          id="card-type"
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="border border-line rounded-full px-3 py-1.5 text-xs bg-canvas text-ink focus:outline-none focus:border-ink"
        >
          <option value="">Alle Kartenarten</option>
          {TYPE_GROUPS.map(([group, items]) => {
            const present = items.filter(([value]) => typeCounts[value]);
            return present.length ? (
              <optgroup key={group} label={group}>
                {present.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label} ({typeCounts[value].toLocaleString("de-DE")})
                  </option>
                ))}
              </optgroup>
            ) : null;
          })}
        </select>
        {type && (
          <button type="button" onClick={() => setType("")} className="text-xs text-subtle hover:text-ink underline">
            zurücksetzen
          </button>
        )}
      </div>

      {!isSearching && (
        <SegmentedToggle
          options={[
            { id: "sets", label: "Alle Sets" },
            { id: "movers", label: "Preisbewegungen" },
          ]}
          value={view}
          onChange={setView}
        />
      )}

      {isSearching ? (
        <>
          {matchingSets.length > 0 && (
            <div className="mb-6">
              <h2 className="text-xs text-subtle mb-2">Passende Sets</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {matchingSets.map((set) => (
                  <Link
                    key={set.id}
                    to={`/sets/${set.slug ?? set.id}`}
                    className="border border-line rounded-2xl p-3 flex items-center gap-2 hover:border-ink shadow-sm min-w-0"
                  >
                    {(set.logo || set.symbol) && <img src={set.logo ?? set.symbol} alt="" className="h-8 w-8 object-contain shrink-0" />}
                    <span className="min-w-0">
                      <span className="block font-medium text-sm truncate">{set.name}</span>
                      <span className="block text-[11px] text-subtle">
                        {set.total} Karten{set.release_date ? ` · ${monthYear(set.release_date)}` : ""}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
          {sealed.items.length > 0 && (
            <div className="mb-6">
              <h2 className="text-xs text-subtle mb-2">
                Sealed-Produkte{sealed.total > sealed.items.length ? ` (${sealed.total})` : ""}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {(showAllSealed ? sealed.items : sealed.items.slice(0, 6)).map((item) => (
                  <Link
                    key={item.id}
                    to={`/sealed/${item.id}`}
                    className="border border-line rounded-2xl p-3 flex items-center gap-3 hover:border-ink shadow-sm min-w-0"
                  >
                    {item.image ? (
                      <img src={item.image} alt="" loading="lazy" className="h-14 w-11 object-contain shrink-0" />
                    ) : (
                      <span className="h-14 w-11 shrink-0" />
                    )}
                    <span className="min-w-0">
                      <span className="block font-medium text-sm line-clamp-2">{item.name}</span>
                      <span className="block text-[11px] text-subtle truncate">{item.setName}</span>
                      <span className="block text-xs font-mono">{item.priceCents != null ? eur(item.priceCents / 100) : "—"}</span>
                    </span>
                  </Link>
                ))}
              </div>
              {!showAllSealed && sealed.items.length > 6 && (
                <button type="button" onClick={() => setShowAllSealed(true)} className="mt-2 text-xs text-subtle hover:text-ink underline">
                  Alle {sealed.items.length} anzeigen{sealed.total > sealed.items.length ? ` (insgesamt ${sealed.total})` : ""}
                </button>
              )}
            </div>
          )}
          {loading && <p className="text-subtle text-sm">Suche läuft …</p>}
          {!loading && searched && results.length === 0 && !sealed.items.length && (
            <p className="text-subtle text-sm">{matchingSets.length ? "Keine Karte mit diesem Namen – aber passende Sets oben." : "Keine Karte und kein Sealed-Produkt gefunden."}</p>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {results.map((card) => (
              <div key={card.external_id} className="flex flex-col">
                <Link to={cardPath(card)} className="flex flex-col group relative">
                  <img
                    src={card.image_large}
                    alt={`${card.name} (Englisch)`}
                    loading="lazy"
                    decoding="async"
                    width={245}
                    height={342}
                    className="w-full h-auto rounded-2xl mb-2 border border-line shadow-sm group-hover:border-ink transition"
                  />
                  {user && (
                    <WatchlistHeart
                      externalId={card.external_id}
                      watched={watchedIds.has(card.external_id)}
                      onChange={(now) =>
                        setWatchedIds((prev) => {
                          const next = new Set(prev);
                          now ? next.add(card.external_id) : next.delete(card.external_id);
                          return next;
                        })
                      }
                      className="absolute top-1.5 right-1.5 bg-canvas rounded-full w-8 h-8 flex items-center justify-center border border-line shadow-md"
                    />
                  )}
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-medium truncate">{card.name}</p>
                    <p className="text-sm font-mono shrink-0">{card.price != null ? eur(card.price) : "—"}</p>
                  </div>
                  <p className="text-subtle text-xs truncate">
                    {card.set_name}
                    {card.set_release_date ? ` (${monthYear(card.set_release_date)})` : ""}
                  </p>
                  <p className="text-subtle text-[11px] mb-2 truncate">
                    {[card.rarity, card.artist && `${card.artist}`].filter(Boolean).join(" · ")}
                  </p>
                </Link>
                <div className="mt-auto flex gap-2">
                  <Link
                    to={cardPath(card)}
                    className="flex-1 text-center border border-line text-xs py-1.5 rounded-full hover:border-ink"
                  >
                    Preisverlauf
                  </Link>
                  <button
                    onClick={() =>
                      user
                        ? setDialogCard(card)
                        : navigate(registrationOpen ? "/register" : "/login")
                    }
                    className="flex-1 border border-line text-xs py-1.5 rounded-full hover:border-ink"
                  >
                    {user ? "+ Sammlung" : "Anmelden"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : view === "movers" ? (
        <MoversBrowser data={movers} loading={moversLoading} />
      ) : sets === null ? (
        <p className="text-subtle text-sm">Lade Sets …</p>
      ) : (
        Object.entries(bySeries).map(([series, seriesSets]) => (
          <div key={series} className="mb-8">
            <h2 className="text-sm text-subtle mb-3">{series}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {seriesSets.map((set) => {
                const owned = progress[set.id] ?? 0;
                const total = set.total || 0;
                const pct = total ? Math.min(100, (owned / total) * 100) : 0;
                return (
                  <Link
                    key={set.id}
                    to={`/sets/${set.slug ?? set.id}`}
                    className="border border-line rounded-2xl p-4 flex flex-col items-start gap-2 hover:border-ink shadow-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {(set.logo || set.symbol) && (
                        <img
                          src={set.logo ?? set.symbol}
                          alt=""
                          className="h-8 w-8 object-contain shrink-0"
                        />
                      )}
                      <span className="font-medium text-sm truncate">{set.name}</span>
                    </div>
                    <div className="text-xs text-subtle">
                      {set.total} Karten
                      {set.release_date ? ` · ${monthYear(set.release_date)}` : ""}
                    </div>
                    {owned > 0 && (
                      <div className="w-full mt-0.5">
                        <div className="h-1.5 rounded-full bg-line overflow-hidden">
                          <div className="h-full bg-yellow" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-[11px] text-subtle">
                          {owned} / {total} in deiner Sammlung
                        </span>
                      </div>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))
      )}

      {dialogCard && (
        <CollectionItemDialog
          card={dialogCard}
          busy={busy}
          error={addError}
          onConfirm={confirmAdd}
          onClose={() => !busy && (setDialogCard(null), setAddError(null))}
        />
      )}
      {celebrateCard && (
        <PortfolioAddedAnimation card={celebrateCard} onDone={() => navigate("/sammlung")} />
      )}
    </div>
  );
}

// Zeigt die größten Preisausschläge (30 Tage) über alle beobachteten Karten
// hinweg - Vorschläge, welche Karten einen Blick wert sein könnten, nicht
// nur die eigene Sammlung (die hat Collection.jsx/Movers.jsx schon).
function MoversBrowser({ data, loading }) {
  // Einzelkarten | Sealed (Justus 09.11.2026); Sealed wird erst beim Umschalten geladen
  const [kind, setKind] = useState("karten");
  const [sealedData, setSealedData] = useState(null);
  useEffect(() => {
    if (kind !== "sealed" || sealedData) return;
    getSealedMarketMovers(30)
      .then(setSealedData)
      .catch(() => setSealedData({ gainers: [], losers: [], trackedCount: 0, spanDays: 0 }));
  }, [kind, sealedData]);

  const toggle = (
    <SegmentedToggle
      options={[
        { id: "karten", label: "Einzelkarten" },
        { id: "sealed", label: "Sealed" },
      ]}
      value={kind}
      onChange={setKind}
    />
  );

  if (kind === "sealed") {
    if (!sealedData) return <div>{toggle}<p className="text-subtle text-sm">Lade Preisbewegungen …</p></div>;
    const span = sealedData.spanDays ?? 0;
    const label = span >= 30 || span === 0 ? "30 Tage" : `${span} Tage`;
    return (
      <div>
        {toggle}
        {!sealedData.gainers.length && !sealedData.losers.length ? (
          <p className="text-subtle text-sm">
            Noch keine Preisbewegungen: Die Preise der Sealed-Produkte werden seit dem 09.11.2026 täglich gespeichert,
            ab 2 Tagen Verlauf erscheinen hier die größten Veränderungen.
          </p>
        ) : (
          <>
            <p className="text-subtle text-sm mb-6">
              Größte Preisausschläge der letzten {label} über {sealedData.trackedCount ?? 0} Sealed-Produkte hinweg
              {span > 0 && span < 30 ? " (der Verlauf wächst jeden Tag)" : ""}.
            </p>
            <div className="grid sm:grid-cols-2 gap-x-8 gap-y-6">
              <MoverColumn title="Größte Gewinner" items={sealedData.gainers} positive />
              <MoverColumn title="Größte Verlierer" items={sealedData.losers} positive={false} />
            </div>
          </>
        )}
      </div>
    );
  }

  if (loading || !data) return <div>{toggle}<p className="text-subtle text-sm">Lade Preisbewegungen …</p></div>;

  const gainers = data.gainers ?? [];
  const losers = data.losers ?? [];
  if (!gainers.length && !losers.length) {
    return (
      <div>
        {toggle}
        <p className="text-subtle text-sm">Noch keine ausreichenden Preisdaten für die letzten 30 Tage.</p>
      </div>
    );
  }

  return (
    <div>
      {toggle}
      <p className="text-subtle text-sm mb-6">
        Größte Preisausschläge der letzten 30 Tage über {data.trackedCount ?? 0} beobachtete
        Karten hinweg – vielleicht einen Blick wert.
      </p>
      <div className="grid sm:grid-cols-2 gap-x-8 gap-y-6">
        <MoverColumn title="Größte Gewinner" items={gainers} positive />
        <MoverColumn title="Größte Verlierer" items={losers} positive={false} />
      </div>
    </div>
  );
}

// Karten (external_id) und Sealed-Produkte (catalog_id) teilen sich diese Spalte
function MoverColumn({ title, items, positive }) {
  return (
    <div>
      <p className="text-sm font-medium mb-2">{title}</p>
      {items.length ? (
        <div className="space-y-1">
          {items.map((m) => (
            <Link
              key={m.external_id ?? `s${m.catalog_id}`}
              to={m.catalog_id ? `/sealed/${m.catalog_id}` : cardPath(m)}
              className="flex items-center gap-2 py-1.5 text-sm hover:opacity-80"
            >
              {m.catalog_id ? (
                <span className="w-8 h-10 shrink-0 flex items-center justify-center">
                  {m.image && <img src={m.image} alt="" loading="lazy" className="max-w-full max-h-full object-contain" />}
                </span>
              ) : (
                <img src={m.image_small} alt="" className="w-8 h-auto rounded shrink-0" />
              )}
              <span className="flex-1 min-w-0 truncate">
                {m.name}
                <span className="text-subtle text-xs block truncate">{m.set_name}</span>
              </span>
              <span className={`font-mono text-xs shrink-0 text-right ${positive ? "text-mint" : "text-rose"}`}>
                {positive ? "+" : "−"}
                {Math.abs(m.delta).toFixed(2)} €
                <span className="text-subtle block">
                  ({positive ? "+" : "−"}
                  {Math.abs(m.delta_pct).toFixed(1)} %)
                </span>
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <p className="text-subtle text-sm">–</p>
      )}
    </div>
  );
}

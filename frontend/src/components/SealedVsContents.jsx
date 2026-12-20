import { Fragment, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getSealedVsContents, getSealedWatchIds } from "../api.js";
import { eurCents, pctSigned } from "../lib/format.js";
import WatchlistHeart from "./WatchlistHeart.jsx";
import SegmentedToggle from "./SegmentedToggle.jsx";

const KINDS = [
  { id: "all", label: "Alle" },
  { id: "etb", label: "Top-Trainer-Boxen" },
  { id: "display", label: "Displays" },
  { id: "bundle", label: "Bundles" },
  { id: "tin", label: "Tins" },
  { id: "blister", label: "Blister" },
  { id: "other", label: "Kollektionen & mehr" },
];
const CHECK = {
  both: { label: "beide Quellen", title: "Cardmarket und TCGplayer zeigen beide in dieselbe Richtung", order: 0 },
  one: { label: "eine Quelle", title: "Nur eine der beiden Quellen hat Preise für Produkt und Booster", order: 1 },
  split: { label: "Quellen uneinig", title: "Nach der einen Quelle günstiger, nach der anderen teurer als der Inhalt", order: 2 },
};
const SORTS = {
  safe: { label: "Am besten belegt zuerst", fn: (a, b) => CHECK[a.check].order - CHECK[b.check].order || b.pct - a.pct },
  pct: { label: "Größter Unterschied in %", fn: (a, b) => b.pct - a.pct },
  euro: { label: "Größter Unterschied in Euro", fn: (a, b) => b.diffCents - a.diffCents },
  new: { label: "Neueste Sets zuerst", fn: (a, b) => (b.release_date || "").localeCompare(a.release_date || "") || b.pct - a.pct },
};
const PAGE = 40;
const norm = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
const isCheaper = (p) => p.diffCents > 0 && p.check !== "split";

// Analyse "Sealed vs. Inhalt" (Justus 20.12.2026, Idee aus einem TikTok): Was kostet ein Sealed-Produkt, und was kosten
// seine Booster und Promo-Karten einzeln? Regeln gegen Scheinschnäppchen: backend/src/services/sealedVsContents.js.
export default function SealedVsContents() {
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  const [kind, setKind] = useState("all");
  const [sort, setSort] = useState("safe");
  const [query, setQuery] = useState("");
  const [onlyCheaper, setOnlyCheaper] = useState(true);
  const [open, setOpen] = useState(null);
  const [limit, setLimit] = useState(PAGE);
  const [watched, setWatched] = useState(null); // Herzen erst zeigen, wenn der Stand geladen ist

  useEffect(() => {
    getSealedVsContents().then(setRows).catch(() => setFailed(true));
    getSealedWatchIds().then((ids) => setWatched(new Set(ids))).catch(() => {});
  }, []);
  useEffect(() => {
    setLimit(PAGE);
  }, [kind, sort, query, onlyCheaper]);

  const ofKind = useMemo(() => (rows ?? []).filter((p) => kind === "all" || p.kind === kind), [rows, kind]);
  const shown = useMemo(() => {
    const q = norm(query);
    return ofKind.filter((p) => (!onlyCheaper || isCheaper(p)) && (!q || norm(p.name).includes(q) || norm(p.setName).includes(q))).sort(SORTS[sort].fn);
  }, [ofKind, query, onlyCheaper, sort]);

  if (failed) return <p className="text-sm text-rose">Die Auswertung ließ sich nicht laden. Bitte versuche es gleich noch einmal.</p>;
  if (rows === null) return <p className="text-subtle text-sm">Lade Auswertung …</p>;
  if (!rows.length) return <p className="text-subtle text-sm">Noch keine Daten. Die Auswertung entsteht im Nachtlauf.</p>;

  const cheaper = ofKind.filter(isCheaper);
  return (
    <div className="mb-10">
      <p className="text-xs text-subtle mb-4 max-w-3xl">
        Was kostet ein Produkt versiegelt, und was kosten seine Booster und Promo-Karten einzeln? Ein Klick auf eine Zeile zeigt
        die Rechnung. Dabei sind nur Produkte, bei denen feststeht, aus welchem Set jeder Booster stammt.
      </p>

      <SegmentedToggle options={KINDS} value={kind} onChange={setKind} />

      <p className="text-lg font-semibold mb-4">
        {cheaper.length} von {ofKind.length} Produkten kosten weniger als ihr Inhalt
        <span className="block text-sm font-normal text-subtle">
          Bei {cheaper.filter((p) => p.check === "both").length} davon zeigen das beide Preisquellen.
        </span>
      </p>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Produkt oder Set suchen"
          aria-label="Produkt oder Set suchen"
          className="border border-line rounded-full px-3 py-1.5 text-xs bg-canvas text-ink focus:outline-none focus:border-ink w-52"
        />
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sortierung"
          className="border border-line rounded-full px-3 py-1.5 text-xs bg-canvas text-ink focus:outline-none focus:border-ink"
        >
          {Object.entries(SORTS).map(([v, { label }]) => (
            <option key={v} value={v}>{label}</option>
          ))}
        </select>
        <label className="flex items-center gap-1.5 text-xs text-subtle cursor-pointer">
          <input type="checkbox" checked={onlyCheaper} onChange={(e) => setOnlyCheaper(e.target.checked)} className="accent-[var(--yellow)]" />
          nur günstiger als der Inhalt
        </label>
      </div>

      {shown.length === 0 ? (
        <p className="text-subtle text-sm">Kein Produkt gefunden.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-subtle border-b border-line">
                <th className="py-2 pr-3 font-normal">Produkt</th>
                <th className="py-2 pr-3 font-normal text-right hidden sm:table-cell">Versiegelt</th>
                <th className="py-2 pr-3 font-normal text-right hidden sm:table-cell">Inhalt einzeln</th>
                <th className="py-2 pr-3 font-normal text-right">Unterschied</th>
                <th className="py-2 font-normal hidden sm:table-cell">Belegt durch</th>
                {watched && <th className="py-2 w-9"><span className="sr-only">Watchlist</span></th>}
              </tr>
            </thead>
            <tbody>
              {shown.slice(0, limit).map((p) => (
                <Fragment key={p.id}>
                  <tr onClick={() => setOpen(open === p.id ? null : p.id)} className="border-b border-line hover:bg-surface/60 cursor-pointer">
                    <td className="py-2 pr-3">
                      <button type="button" aria-expanded={open === p.id} className="flex items-center gap-2 text-left">
                        <span className="text-subtle text-xs">{open === p.id ? "▾" : "▸"}</span>
                        <span className="w-9 h-11 shrink-0 flex items-center justify-center">
                          {p.image && <img src={p.image} alt="" loading="lazy" className="max-w-full max-h-full object-contain" />}
                        </span>
                        <span>
                          <span className="font-medium">{p.name}</span>
                          <span className="block text-xs text-subtle">{p.setName} · {p.release_date ? p.release_date.slice(0, 4) : "–"}</span>
                          <span className="block text-xs text-subtle sm:hidden">{eurCents(p.priceCents)}, Inhalt {eurCents(p.contentsCents)} ({CHECK[p.check].label})</span>
                        </span>
                      </button>
                    </td>
                    <td className="py-2 pr-3 text-right font-mono whitespace-nowrap hidden sm:table-cell">{eurCents(p.priceCents)}</td>
                    <td className="py-2 pr-3 text-right font-mono whitespace-nowrap hidden sm:table-cell">{eurCents(p.contentsCents)}</td>
                    <td className={`py-2 pr-3 text-right font-mono whitespace-nowrap ${isCheaper(p) ? "text-mint font-medium" : "text-subtle"}`}>
                      {p.diffCents > 0 ? "+" : p.diffCents < 0 ? "−" : ""}{eurCents(Math.abs(p.diffCents))}
                      <span className="block text-xs">{pctSigned(p.pct)}</span>
                    </td>
                    <td className="py-2 text-xs text-subtle whitespace-nowrap hidden sm:table-cell" title={CHECK[p.check].title}>{CHECK[p.check].label}</td>
                    {watched && (
                      <td className="py-2 w-9">
                        <WatchlistHeart
                          catalogId={p.id}
                          watched={watched.has(p.id)}
                          onChange={(on) =>
                            setWatched((prev) => {
                              const next = new Set(prev);
                              on ? next.add(p.id) : next.delete(p.id);
                              return next;
                            })
                          }
                          className="w-8 h-8 flex items-center justify-center rounded-full border border-line hover:border-ink bg-canvas"
                        />
                      </td>
                    )}
                  </tr>
                  {open === p.id && (
                    <tr className="border-b border-line">
                      <td colSpan={6} className="py-3"><Breakdown product={p} /></td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {shown.length > limit && (
        <div className="text-center mt-5">
          <button type="button" onClick={() => setLimit(limit + PAGE)} className="border border-line rounded-full px-5 py-2.5 text-sm font-medium">
            Mehr anzeigen (noch {shown.length - limit})
          </button>
        </div>
      )}

      <p className="text-xs text-subtle mt-5 max-w-3xl">
        Plus heißt: Der Inhalt kostet einzeln mehr als das versiegelte Produkt. Diesen Betrag bekommst du nur, wenn du jeden
        Booster einzeln verkaufst. Gebühren, Versand und deine Zeit gehen davon ab. Promo-Karten zählen nur, wenn sie bekannt
        sind, Zubehör wie Hüllen oder Würfel gar nicht. Die Preise sind Richtwerte, gerade ältere Produkte werden selten
        gehandelt. Keine Anlage-, Kauf- oder Verkaufsberatung.
      </p>
    </div>
  );
}

function Breakdown({ product: p }) {
  return (
    <div className="bg-surface border border-line rounded-2xl px-4 py-3 shadow-sm max-w-xl text-sm">
      {p.boosters.map((b) => (
        <div key={b.set} className="flex justify-between gap-4 py-1">
          <span>{b.count} × Booster {b.set} <span className="text-subtle">je {eurCents(b.cents)}</span></span>
          <span className="font-mono">{eurCents(b.cents * b.count)}</span>
        </div>
      ))}
      <div className="flex justify-between gap-4 py-1">
        <span>Promo-Karten</span>
        <span className="font-mono">{p.promoCents ? eurCents(p.promoCents) : <span className="text-subtle font-sans">keine oder unbekannt</span>}</span>
      </div>
      <div className="flex justify-between gap-4 py-1 border-t border-line font-medium">
        <span>Inhalt einzeln</span>
        <span className="font-mono">{eurCents(p.contentsCents)}</span>
      </div>
      <div className="flex justify-between gap-4 py-1">
        <span>Versiegelt</span>
        <span className="font-mono">{eurCents(p.priceCents)}</span>
      </div>
      <Link to={`/sealed/${p.id}`} className="inline-block mt-2 text-xs text-subtle underline hover:text-ink">zum Produkt →</Link>
    </div>
  );
}

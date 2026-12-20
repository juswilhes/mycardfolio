import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { getBudgetFinder, getWatchlistIds } from "../api.js";
import WatchlistHeart from "./WatchlistHeart.jsx";
import { cardPath } from "../lib/paths.js";
import { eur, formatDate, pctSigned } from "../lib/format.js";

const BUDGETS = [5, 20, 50, 100, 250, 1000];
const SORTS = { rank: "Wertvollste ihres Sets zuerst", dip: "Größter Abstand zum Schnitt", price: "Höchster Preis zuerst" };
const euro = (n) => `${n.toLocaleString("de-DE")} €`;

// Analyse "Budget-Finder" (Justus 18./20.12.2026, Entwurf https://claude.ai/artifact/L6k5PYQEnLkoYv3JHhCnZx): Karten,
// die gerade weniger kosten als im Schnitt ihrer 30 Tage davor, nach Budget. Bewusst nur Fakten, keine Kaufempfehlung
// und keine Prognose (Nutzungsbedingungen Ziff. 4). Regel und Rückblick: backend/src/services/budgetFinder.js.
export default function BudgetFinder() {
  const [budget, setBudget] = useState(50);
  const [sort, setSort] = useState("rank");
  const [data, setData] = useState(null);
  const [cards, setCards] = useState([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [watched, setWatched] = useState(null); // Herzen erst zeigen, wenn der Stand geladen ist
  const request = useRef(0); // nur die Antwort auf die letzte Auswahl zählt

  const load = (offset) => {
    const id = ++request.current;
    setBusy(true);
    setFailed(false);
    getBudgetFinder(budget, sort, offset)
      .then((d) => {
        if (id !== request.current) return;
        setData(d);
        setCards((prev) => (offset ? [...prev, ...d.cards] : d.cards));
      })
      .catch(() => id === request.current && setFailed(true))
      .finally(() => id === request.current && setBusy(false));
  };
  useEffect(() => {
    load(0);
  }, [budget, sort]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    getWatchlistIds().then((ids) => setWatched(new Set(ids))).catch(() => {});
  }, []);

  const previous = BUDGETS[BUDGETS.indexOf(budget) - 1];
  return (
    <div className="mb-10">
      <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mb-2">Was bekommst du für {euro(budget)}?</h2>
      <p className="text-sm text-subtle mb-5 max-w-2xl">
        Karten, die gerade weniger kosten als im Schnitt ihrer letzten 30 Tage. Was über seinem Schnitt liegt, fehlt hier.
      </p>

      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-5">
        {BUDGETS.map((b) => (
          <button
            key={b}
            type="button"
            aria-pressed={b === budget}
            onClick={() => setBudget(b)}
            className={`min-h-14 rounded-2xl text-lg font-semibold ${
              b === budget ? "bg-yellow text-yellowInk" : "bg-surface border border-line shadow-sm hover:border-ink"
            }`}
          >
            {euro(b)}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <p className="text-sm text-subtle">
          {data && data.budget === budget && `${data.total.toLocaleString("de-DE")} Treffer unter ${data.checked.toLocaleString("de-DE")} Karten`}
        </p>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sortierung"
          className="border border-line rounded-full px-3 py-1.5 text-xs bg-canvas text-ink focus:outline-none focus:border-ink"
        >
          {Object.entries(SORTS).map(([v, label]) => (
            <option key={v} value={v}>{label}</option>
          ))}
        </select>
      </div>

      {failed && <p className="text-sm text-rose mb-4">Die Auswertung ließ sich nicht laden. Bitte versuche es gleich noch einmal.</p>}
      {!data && busy && <p className="text-subtle text-sm">Lade Auswertung …</p>}
      {data && !busy && !failed && cards.length === 0 && (
        <p className="text-subtle text-sm">Heute liegt in dieser Preisklasse keine Karte weit genug unter ihrem Schnitt.</p>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => (
          <CardTile
            key={c.external_id}
            card={c}
            watched={watched?.has(c.external_id)}
            onWatch={
              watched &&
              ((on) =>
                setWatched((prev) => {
                  const next = new Set(prev);
                  on ? next.add(c.external_id) : next.delete(c.external_id);
                  return next;
                }))
            }
          />
        ))}
      </div>
      {data && cards.length < data.total && cards.length > 0 && (
        <div className="text-center mt-6">
          <button type="button" disabled={busy} onClick={() => load(cards.length)} className="border border-line rounded-full px-5 py-2.5 text-sm font-medium disabled:opacity-60">
            {busy ? "Lade …" : `Mehr anzeigen (noch ${(data.total - cards.length).toLocaleString("de-DE")})`}
          </button>
        </div>
      )}

      {data && (
        <div className="grid md:grid-cols-2 gap-4 mt-8">
          <section className="bg-surface border border-line rounded-2xl shadow-sm p-5">
            <h3 className="font-semibold mb-3">So kommt die Auswahl zustande</h3>
            <ul className="list-disc pl-5 space-y-1.5 text-sm">
              <li>Preis {previous ? `über ${euro(previous)} und höchstens ${euro(budget)}` : `von 2 bis ${euro(budget)}`}</li>
              <li>4 bis 30 % unter dem Schnitt der 30 Tage davor. Mehr fällt weg, weil dann oft die Preisdaten nicht stimmen</li>
              <li>Karten mit großen Preissprüngen oder widersprüchlichen Quellen fehlen</li>
            </ul>
          </section>
          <PastCheck check={data.check} />
        </div>
      )}
      <p className="text-xs text-subtle mt-5 max-w-3xl">
        Automatische Auswertung von Richtpreisen, keine Anlage-, Kauf- oder Verkaufsberatung. Preise können weiter fallen.
        Versand, Gebühren und der Zustand der Karte sind nicht eingerechnet.
      </p>
    </div>
  );
}

// Ab so viel % unter dem 30-Tage-Schnitt ist eine Karte grün, über dem Schnitt rot, dazwischen grau (Justus 20.12.2026)
export const GREEN_FROM = 5;
const dipColor = (dip) => (dip >= GREEN_FROM ? "font-medium text-mint" : dip < 0 ? "font-medium text-rose" : "text-subtle");

// Auch für "Meine Watchlist" (WatchlistAnalysis.jsx): dort ohne Platz im Set, dip kann negativ (über dem Schnitt)
// oder null (kein verlässlicher Vergleich, siehe note) sein.
export function CardTile({ card, watched, onWatch }) {
  return (
    <Link to={cardPath(card)} className="group relative bg-surface border border-line rounded-2xl shadow-sm p-4 flex flex-col gap-3 hover:border-ink">
      {onWatch && (
        <WatchlistHeart
          externalId={card.external_id}
          watched={watched}
          onChange={onWatch}
          className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-full border border-line bg-canvas"
        />
      )}
      <div className="flex gap-3">
        <img src={card.image_small} alt="" loading="lazy" width="96" height="134" className="w-24 h-[134px] object-contain rounded-md shrink-0" />
        <div className="min-w-0 flex flex-col">
          <h3 className={`font-medium leading-snug break-words ${onWatch ? "pr-9" : ""}`}>{card.name}</h3>
          <p className="text-xs text-subtle mt-0.5">{card.set_name} · Nr. {card.number}</p>
          <p className="text-xs text-subtle">{[card.rank && `Platz ${card.rank} im Set`, card.rarity].filter(Boolean).join(" · ")}</p>
          <p className="text-xl font-semibold mt-auto pt-2">{card.price != null ? eur(card.price) : "–"}</p>
          <DipLine item={card} />
        </div>
      </div>
      <PriceTrend item={card} />
    </Link>
  );
}

// Abstand zum Schnitt und kleiner Verlauf: gleich für Karten und Sealed-Produkte (WatchlistAnalysis.jsx)
export function DipLine({ item }) {
  // eine Nachkommastelle: gerundet stünde bei 4,6 % "5 %" in Grau
  const pct = item.dip != null && Math.abs(item.dip).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return (
    <p className={`text-sm ${dipColor(item.dip)}`}>
      {item.dip == null ? `Kein Vergleich: ${item.note}` : item.dip === 0 ? "genau im Schnitt" : `${pct} % ${item.dip > 0 ? "unter" : "über"} dem Schnitt`}
    </p>
  );
}
export function PriceTrend({ item }) {
  if (item.points.length < 2) return null;
  return (
    <>
      <Spark points={item.points} avg={item.avg} />
      <div className="flex justify-between gap-2 text-[11px] text-subtle">
        <span>seit {new Date(`${item.since}T00:00:00`).toLocaleDateString("de-DE", { day: "numeric", month: "short" })}</span>
        {item.avg != null && <span>gestrichelt: Schnitt {eur(item.avg)}</span>}
      </div>
    </>
  );
}

// Kleiner Verlauf mit dem 30-Tage-Schnitt als gestrichelter Linie (eigenes SVG: 24+ recharts-Graphen wären zu schwer)
function Spark({ points, avg }) {
  const all = avg != null ? [...points, avg] : points;
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const y = (v) => (52 - ((v - lo) / (hi - lo || 1)) * 48).toFixed(1);
  const d = points.map((v, i) => `${i ? "L" : "M"}${((i / (points.length - 1)) * 300).toFixed(1)} ${y(v)}`).join(" ");
  return (
    <svg viewBox="0 0 300 56" preserveAspectRatio="none" aria-hidden="true" className="block w-full h-14">
      {avg != null && <line x1="0" x2="300" y1={y(avg)} y2={y(avg)} stroke="var(--subtle)" strokeWidth="1.5" strokeDasharray="5 5" vectorEffect="non-scaling-stroke" />}
      <path d={d} fill="none" stroke="var(--yellow)" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// Rückblick: dieselbe Regel auf den Stand vor 30 Tagen angewendet, jede Nacht neu gerechnet
function PastCheck({ check }) {
  if (!check?.below || !check.all || !check.above) return null;
  const rows = [
    ["Unter dem Schnitt (wie hier)", check.below, true],
    ["Alle Karten", check.all, false],
    ["Über dem Schnitt", check.above, false],
  ];
  return (
    <section className="bg-surface border border-line rounded-2xl shadow-sm p-5">
      <h3 className="font-semibold mb-1">Hätte die Regel vor 30 Tagen geholfen?</h3>
      <p className="text-sm text-subtle mb-3">So viele Karten sind heute teurer als am {formatDate(check.day)}:</p>
      <div className="space-y-2.5">
        {rows.map(([label, g, main]) => (
          <div key={label}>
            <div className={`flex justify-between gap-3 text-sm ${main ? "font-semibold" : ""}`}>
              <span>{label}</span>
              <span>{g.upPct} %</span>
            </div>
            <div className="h-2.5 rounded-full bg-line overflow-hidden mt-1">
              <div className="h-full rounded-full" style={{ width: `${g.upPct}%`, background: main ? "var(--yellow)" : "var(--subtle)" }} />
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-subtle mt-3">
        Typische Veränderung der Karten unter ihrem Schnitt: {pctSigned(check.below.median)} in 30 Tagen
        ({check.below.count.toLocaleString("de-DE")} Karten). Das ist ein Rückblick auf einen Monat, keine Vorhersage.
      </p>
    </section>
  );
}

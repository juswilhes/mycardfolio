import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getWatchlistAnalysis } from "../api.js";
import { eurCents } from "../lib/format.js";
import { CardTile } from "./BudgetFinder.jsx";
import WatchlistHeart from "./WatchlistHeart.jsx";

const CHEAP = 4; // ab so viel % unter dem Schnitt zählt eine Karte als günstig, wie im Budget-Finder
const isCheaper = (p) => p.diffCents > 0 && p.check !== "split";

// Analyse "Meine Watchlist" (Justus 20.12.2026): Was von der Merkliste ist gerade günstig? Günstiges steht oben.
// Ein abgewähltes Herz lässt den Eintrag bis zum nächsten Laden stehen, so lässt sich ein Fehlklick zurücknehmen.
export default function WatchlistAnalysis() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [removed, setRemoved] = useState(() => new Set());

  useEffect(() => {
    getWatchlistAnalysis().then(setData).catch(() => setFailed(true));
  }, []);

  const mark = (key) => (on) =>
    setRemoved((prev) => {
      const next = new Set(prev);
      on ? next.delete(key) : next.add(key);
      return next;
    });

  if (failed) return <p className="text-sm text-rose">Die Auswertung ließ sich nicht laden. Bitte versuche es gleich noch einmal.</p>;
  if (!data) return <p className="text-subtle text-sm">Lade Auswertung …</p>;
  const { cards, sealed } = data;
  if (!cards.length && !sealed.length) {
    return (
      <div className="py-16 text-center">
        <p className="text-subtle mb-4">Deine Watchlist ist noch leer. Klick auf das Herz bei einer Karte oder einem Sealed-Produkt.</p>
        <Link to="/sets" className="inline-block bg-yellow text-yellowInk font-medium px-5 py-2.5 rounded-full">Karten durchsuchen</Link>
      </div>
    );
  }

  const cheapCards = cards.filter((c) => c.dip >= CHEAP).length;
  const cheapSealed = sealed.filter(isCheaper).length;
  return (
    <div className="mb-10">
      <p className="text-sm text-subtle mb-6 max-w-2xl">
        Was von deiner <Link to="/watchlist" className="underline hover:text-ink">Watchlist</Link> ist gerade günstig? Karten
        werden mit ihrem Schnitt der letzten 30 Tage verglichen, Sealed-Produkte mit dem Preis ihres Inhalts. Das Günstigste steht oben.
      </p>

      {cards.length > 0 && (
        <section className="mb-10">
          <h2 className="font-semibold mb-3">
            Einzelkarten
            <span className="block text-sm font-normal text-subtle">{cheapCards} von {cards.length} mindestens {CHEAP} % unter dem Schnitt</span>
          </h2>
          <ShortList
            items={cards}
            render={(c) => <CardTile key={c.external_id} card={c} watched={!removed.has(c.external_id)} onWatch={mark(c.external_id)} />}
          />
        </section>
      )}

      {sealed.length > 0 && (
        <section className="mb-6">
          <h2 className="font-semibold mb-3">
            Sealed
            <span className="block text-sm font-normal text-subtle">{cheapSealed} von {sealed.length} günstiger als der Inhalt</span>
          </h2>
          <ShortList
            items={sealed}
            render={(p) => <SealedTile key={p.id} product={p} watched={!removed.has(p.id)} onWatch={mark(p.id)} />}
          />
        </section>
      )}

      <p className="text-xs text-subtle mt-5 max-w-3xl">
        Richtpreise aus der letzten Nacht, keine Anlage-, Kauf- oder Verkaufsberatung. Preise können weiter fallen. Versand,
        Gebühren und Zustand sind nicht eingerechnet.
      </p>
    </div>
  );
}

// Erst nur die günstigsten, Rest per Klick: sonst steht Sealed zu weit unten (Justus 20.12.2026). Auf dem Handy
// weniger, weil die Kacheln dort untereinander stehen.
function ShortList({ items, render }) {
  const [all, setAll] = useState(false);
  const [short] = useState(() => (window.matchMedia("(min-width: 640px)").matches ? 6 : 3));
  return (
    <>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{(all ? items : items.slice(0, short)).map(render)}</div>
      {items.length > short && (
        <div className="text-center mt-5">
          <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="border border-line rounded-full px-5 py-2.5 text-sm font-medium">
            {all ? "Weniger anzeigen" : `Mehr anzeigen (noch ${items.length - short})`}
          </button>
        </div>
      )}
    </>
  );
}

function SealedTile({ product: p, watched, onWatch }) {
  return (
    <Link to={`/sealed/${p.id}`} className="relative bg-surface border border-line rounded-2xl shadow-sm p-4 flex gap-3 hover:border-ink">
      <span className="w-24 h-24 shrink-0 flex items-center justify-center">
        {p.image && <img src={p.image} alt="" loading="lazy" className="max-w-full max-h-full object-contain" />}
      </span>
      <span className="min-w-0 flex flex-col">
        <span className="font-medium leading-snug break-words pr-9">{p.name}</span>
        {p.setName && <span className="text-xs text-subtle mt-0.5">{p.setName}</span>}
        <span className="text-xl font-semibold mt-auto pt-2">{p.priceCents != null ? eurCents(p.priceCents) : "–"}</span>
        {p.pct == null ? (
          <span className="text-sm text-subtle">Vergleich mit dem Inhalt nicht möglich</span>
        ) : (
          <>
            <span className={`text-sm font-medium ${isCheaper(p) ? "text-mint" : "text-subtle"}`}>
              {p.check === "split" ? "Preisquellen uneinig" : p.diffCents === 0 ? "so teuer wie der Inhalt" : `${eurCents(Math.abs(p.diffCents))} ${p.diffCents > 0 ? "günstiger" : "teurer"} als der Inhalt`}
            </span>
            <span className="text-xs text-subtle">Inhalt einzeln {eurCents(p.contentsCents)}</span>
          </>
        )}
      </span>
      <WatchlistHeart catalogId={p.id} watched={watched} onChange={onWatch} className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-full border border-line bg-canvas" />
    </Link>
  );
}

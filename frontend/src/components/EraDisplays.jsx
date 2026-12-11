import { Fragment, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";
import { glow, tooltipStyle, markerDot, extremeMarks, EXTREME_PADDING } from "../lib/chartFx.jsx";
import { getEraDisplays } from "../api.js";
import { eur, eur0, pctSigned, formatDate } from "../lib/format.js";
import RangeSelect from "./RangeSelect.jsx";
import { rangeDays, highestFirst } from "../lib/chartRange.js";
import { SET_COLORS } from "./SetValueAnalysis.jsx";

// Deutsche Namen der Serien (card_sets.series ist englisch); fehlt einer, gilt der englische
const ERA_DE = {
  "Mega Evolution": "Mega-Entwicklung",
  "Scarlet & Violet": "Karmesin & Purpur",
  "Sword & Shield": "Schwert & Schild",
  "Sun & Moon": "Sonne & Mond",
  "Black & White": "Schwarz & Weiß",
  "Diamond & Pearl": "Diamant & Perl",
  Platinum: "Platin",
  "HeartGold & SoulSilver": "HeartGold & SoulSilver",
};
const eraName = (s) => ERA_DE[s] ?? s;
const dayLabel = (d) => new Date(`${d}T00:00:00`).toLocaleDateString("de-DE", { day: "numeric", month: "short" });
const dash = <span className="text-subtle">–</span>;

function Change({ value }) {
  if (value == null) return dash;
  return <span className={value > 0.05 ? "text-mint" : value < -0.05 ? "text-rose" : "text-subtle"}>{pctSigned(value)}</span>;
}

// Analyse "Displays je Ära" (Justus 03.12.2026): je Ära ein Korb aus einem Display jedes Sets, als Graph in % oder in
// Euro (Ø Displaypreis), darunter die Ären im Vergleich; Klick zeigt die einzelnen Displays. Zahlen fertig aus dem
// Nachtlauf (backend/services/eraDisplays.js).
export default function EraDisplays() {
  const [rows, setRows] = useState(null);
  const [mode, setMode] = useState("pct"); // in Euro liegen die Ären zu weit auseinander, um den Verlauf zu vergleichen
  const [range, setRange] = useState("3m");
  const [hidden, setHidden] = useState(new Set());
  const [open, setOpen] = useState(null);

  useEffect(() => {
    getEraDisplays().then(setRows).catch(() => setRows([]));
  }, []);

  const days = rangeDays(range);
  // Farbe je Ära fest, unabhängig davon, was gerade ausgeblendet ist
  const colorOf = useMemo(() => new Map((rows ?? []).map((e, i) => [e.series, SET_COLORS[i % SET_COLORS.length]])), [rows]);
  const visible = (rows ?? []).filter((e) => !hidden.has(e.series));

  const data = useMemo(() => {
    const byDay = new Map();
    for (const e of rows ?? []) {
      if (hidden.has(e.series)) continue;
      const last = e.history[e.history.length - 1]?.day;
      if (!last) continue;
      const from = new Date(Date.parse(last) - days * 86400000).toISOString().slice(0, 10);
      const pts = e.history.filter((p) => p.day >= from);
      const base = pts[0]?.value;
      for (const p of pts) {
        if (!byDay.has(p.day)) byDay.set(p.day, { day: p.day });
        byDay.get(p.day)[e.series] = mode === "pct" ? (p.value / base - 1) * 100 : p.value;
      }
    }
    return [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day));
  }, [rows, hidden, days, mode]);

  if (rows === null) return <p className="text-subtle text-sm">Lade Auswertung …</p>;
  if (rows.length === 0) return <p className="text-subtle text-sm">Noch keine Daten. Die Auswertung entsteht im Nachtlauf.</p>;

  const fmt = (v) => (mode === "pct" ? pctSigned(v) : eur0(v));
  const toggle = (series) =>
    setHidden((prev) => {
      const next = new Set(prev);
      next.has(series) ? next.delete(series) : next.add(series);
      return next;
    });
  const firstDay = rows.reduce((m, e) => (e.history[0] && (!m || e.history[0].day < m) ? e.history[0].day : m), null);
  const short = firstDay && Date.parse(firstDay) > Date.now() - days * 86400000;

  const marks = extremeMarks(data, visible.map((e) => e.series));
  return (
    <div className="mb-10">
      <h2 className="text-sm font-medium mb-1">Displays je Ära</h2>
      <p className="text-xs text-subtle mb-4 max-w-3xl">
        Wie schneiden die Booster-Displays einer ganzen Ära ab? Je Ära zählt ein Display von jedem Set. Teure Displays
        wiegen dabei stärker als günstige. Kommt ein neues Set dazu, springt der Verlauf nicht. Die Preise sind
        Marktpreise und werden jede Nacht neu berechnet.
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <select
          value={mode}
          onChange={(e) => setMode(e.target.value)}
          className="border border-line rounded-full px-3 py-1.5 text-xs bg-canvas text-ink focus:outline-none focus:border-ink"
        >
          <option value="pct">Veränderung in %</option>
          <option value="eur">Ø Displaypreis in €</option>
        </select>
        <RangeSelect value={range} onChange={setRange} />
      </div>

      <div className="flex flex-wrap gap-2 mb-3">
        {rows.map((e) => {
          const on = !hidden.has(e.series);
          return (
            <button
              key={e.series}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(e.series)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs border border-line bg-surface hover:border-ink ${on ? "" : "opacity-50"}`}
            >
              <span
                aria-hidden="true"
                className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                style={{ background: on ? colorOf.get(e.series) : "transparent", border: `1.5px solid ${colorOf.get(e.series)}` }}
              />
              {eraName(e.series)}
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <p className="text-subtle text-sm">Keine Ära ausgewählt.</p>
      ) : (
        <div className="h-80 sm:h-[560px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
              <XAxis dataKey="day" stroke="var(--subtle)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={dayLabel} minTickGap={24} />
              <YAxis width={72} stroke="var(--subtle)" fontSize={11} tickLine={false} axisLine={false} domain={["auto", "auto"]} padding={EXTREME_PADDING} tickFormatter={fmt} />
              {mode === "pct" && <ReferenceLine y={0} stroke="var(--line)" />}
              <Tooltip
                itemSorter={highestFirst}
                contentStyle={tooltipStyle}
                labelStyle={{ color: "var(--subtle)" }}
                labelFormatter={(d) => formatDate(d)}
                formatter={(v, name) => [fmt(v), name]}
              />
              {visible.map((e) => (
                <Line
                  key={e.series}
                  type="monotone"
                  name={eraName(e.series)}
                  dataKey={e.series}
                  stroke={colorOf.get(e.series)}
                  strokeWidth={2.5}
                  style={glow(colorOf.get(e.series), 5)}
                  dot={markerDot({ color: colorOf.get(e.series), dataKey: e.series, marks: marks.get(e.series), count: data.length, format: fmt })}
                  connectNulls
                  strokeDasharray={e.thinTrade ? "6 5" : undefined}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
      {short && (
        <p className="text-[11px] text-subtle mt-1">Displaypreise liegen seit {formatDate(firstDay)} vor. Der Verlauf wird mit jeder Nacht länger.</p>
      )}

      <h3 className="text-sm font-medium mt-8 mb-1">Ären im Vergleich</h3>
      <p className="text-[11px] text-subtle mb-2">
        Klick auf eine Ära zeigt ihre Displays. Veränderung = im gewählten Zeitraum. „7 von 8“ = für 7 der 8 Displays gibt es
        einen Verlauf. Gestrichelt = die meisten Displays dieser Ära werden kaum gehandelt, ihr Preis bewegt sich selten; der
        Verlauf sagt dort wenig, der Preis selbst taugt zum Vergleich. Ären mit zu wenigen Displays fehlen (Diamant & Perl und
        älter).
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-subtle border-b border-line">
              <th className="py-2 pr-3 font-normal">Ära</th>
              <th className="py-2 pr-3 font-normal text-right">Displays</th>
              <th className="py-2 pr-3 font-normal text-right">Ø Display</th>
              <th className="py-2 pr-3 font-normal text-right">Alle zusammen</th>
              <th className="py-2 pr-3 font-normal text-right">Veränderung</th>
              <th className="py-2 pr-3 font-normal">Stärkstes Display</th>
              <th className="py-2 font-normal">Schwächstes Display</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => {
              const isOpen = open === e.series;
              const ranked = e.sets.filter((s) => s.change[days] != null).sort((a, b) => b.change[days] - a.change[days]);
              const best = ranked[0];
              const worst = ranked.length > 1 ? ranked[ranked.length - 1] : null;
              return (
                <Fragment key={e.series}>
                  <tr onClick={() => setOpen(isOpen ? null : e.series)} className="border-b border-line hover:bg-surface/60 cursor-pointer">
                    <td className="py-2 pr-3 whitespace-nowrap">
                      <span className="text-subtle text-xs">{isOpen ? "▾" : "▸"} </span>
                      <span aria-hidden="true" className="inline-block w-2.5 h-2.5 rounded-full mr-1.5 align-middle" style={{ background: colorOf.get(e.series) }} />
                      <span className="font-medium">{eraName(e.series)}</span>
                      {e.thinTrade && <span className="text-subtle text-xs"> · kaum gehandelt</span>}
                    </td>
                    <td className="py-2 pr-3 text-right font-mono whitespace-nowrap">{e.count < e.total ? `${e.count} von ${e.total}` : e.count}</td>
                    <td className="py-2 pr-3 text-right font-mono whitespace-nowrap">{eur0(e.average)}</td>
                    <td className="py-2 pr-3 text-right font-mono whitespace-nowrap">{eur0(e.sum)}</td>
                    <td className="py-2 pr-3 text-right font-mono whitespace-nowrap"><Change value={e.change[days]} /></td>
                    <td className="py-2 pr-3 text-xs whitespace-nowrap">{best ? <>{best.name} <span className="font-mono"><Change value={best.change[days]} /></span></> : dash}</td>
                    <td className="py-2 text-xs whitespace-nowrap">{worst ? <>{worst.name} <span className="font-mono"><Change value={worst.change[days]} /></span></> : dash}</td>
                  </tr>
                  {isOpen && (
                    <tr className="border-b border-line">
                      <td colSpan={7} className="py-3">
                        <div className="bg-surface border border-line rounded-2xl px-4 py-2 shadow-sm">
                          {e.sets.map((s) => (
                            <Link key={s.id} to={`/sealed/${s.catalogId}`} className="flex items-center gap-3 py-2 border-b border-line last:border-b-0 hover:underline">
                              <span className="w-9 h-9 shrink-0 flex items-center justify-center">
                                {s.image && <img src={s.image} alt="" loading="lazy" className="max-w-full max-h-full object-contain" />}
                              </span>
                              <span className="flex-1 min-w-0 truncate">
                                {s.name}
                                <span className="text-subtle text-xs"> · {s.release_date ? s.release_date.slice(0, 4) : "–"}</span>
                              </span>
                              {s.frozen && <span className="text-subtle text-xs shrink-0">Preis unverändert</span>}
                              <span className="font-mono shrink-0">{eur(s.price)}</span>
                              <span className="font-mono shrink-0 w-16 text-right"><Change value={s.change[days]} /></span>
                            </Link>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

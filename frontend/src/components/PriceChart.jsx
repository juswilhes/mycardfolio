import { useId, useState } from "react";
import { ComposedChart, Area, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { glow, areaDefs, areaFill, safeId, lastIndexOf, markerDot, extremeMarks, EXTREME_PADDING, tooltipStyle } from "../lib/chartFx.jsx";
import { eur } from "../lib/format.js";
import RangeSelect from "./RangeSelect.jsx";
import { rangeDays, withinDays, highestFirst } from "../lib/chartRange.js";

const VARIANT_LABEL = { normal: "Normal", holo: "Holo", reverse: "Reverse Holo" };

// Letzter bekannter (nicht-leerer) Wert einer Spalte - für den Preis direkt
// im Legenden-Button.
function lastValue(chartData, key) {
  for (let i = chartData.length - 1; i >= 0; i--) {
    if (chartData[i][key] != null) return chartData[i][key];
  }
  return null;
}

// Erwartet die Preisreihe ({price, fetched_at, variant}) in EUR. Hat die Karte
// nur EINE Ausführung (der Server liefert dann nur die Reihe "normal"), gibt es
// eine Linie ohne Beschriftung - kein "Normal", weil es nichts abzugrenzen gibt.
// Bei zwei Ausführungen (z. B. normal + Reverse Holo) kommt die zweite als
// farbige Linie dazu; die Legende steht OBEN, als farbige Buttons mit dem
// jeweils aktuellen Preis - Klick blendet die Linie aus/ein. Mehr als zwei
// Reihen liefert die kostenlose Quelle (Cardmarket über TCGdex) nicht: sie hat
// strukturell nur zwei Preisfelder pro Karte.
export default function PriceChart({ data, range: rangeProp, onRangeChange }) {
  const gradId = safeId(useId());
  const [hidden, setHidden] = useState(() => new Set());
  const [ownRange, setOwnRange] = useState("12m");
  const range = rangeProp ?? ownRange;
  const setRange = onRangeChange ?? setOwnRange;

  if (!data || data.length === 0) {
    return (
      <p className="text-subtle text-sm py-6">
        Noch keine Preishistorie — sie wächst ab jetzt täglich mit jedem
        automatischen Cardmarket-Abruf.
      </p>
    );
  }

  const days = rangeDays(range);
  const dateFormat = days > 90 ? { day: "2-digit", month: "2-digit", year: "2-digit" } : { day: "2-digit", month: "2-digit" };
  // Name der ersten Linie: "Normal", außer bei Karten ohne normale Ausführung (Holo + Reverse Holo)
  const baseLabel = data.find((d) => d.baseLabel)?.baseLabel ?? "Normal";
  const byDate = new Map();
  let specialVariant = null;
  for (const d of withinDays(data, days, (x) => x.fetched_at)) {
    const variant = d.variant ?? "normal";
    if (variant !== "normal") specialVariant = variant;
    const day = d.fetched_at.slice(0, 10);
    if (!byDate.has(day)) {
      byDate.set(day, {
        date: new Date(d.fetched_at).toLocaleDateString("de-DE", dateFormat),
      });
    }
    byDate.get(day)[variant === "normal" ? "normal" : "special"] = d.price;
  }
  const chartData = [...byDate.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([, v]) => v);
  const hasSpecial = chartData.some((d) => d.special != null);
  const specialLabel = VARIANT_LABEL[specialVariant] ?? specialVariant;

  // "Normal" ist nur dann eine sinnvolle Bezeichnung, wenn es tatsächlich
  // eine zweite Variante zum Abgrenzen gibt (z.B. Common mit Reverse Holo).
  // Bei Karten, die es nur in genau einer Ausführung gibt (Illustration
  // Rare, SIR, ...), gibt es kein "Normal" - dann zeigen wir gar keine
  // Legende, nur den Graphen.
  const legendItems = hasSpecial
    ? [
        { key: "normal", label: baseLabel, price: lastValue(chartData, "normal"), bg: "bg-yellow", text: "text-yellowInk", border: "border-yellow" },
        { key: "special", label: specialLabel, price: lastValue(chartData, "special"), bg: "bg-holo", text: "text-white", border: "border-holo" },
      ]
    : [];

  // Mindestens eine Linie muss sichtbar bleiben - sonst könnte man den
  // Graphen komplett leer klicken.
  const toggle = (key) =>
    setHidden((prev) => {
      const isHidden = prev.has(key);
      if (!isHidden && legendItems.length - prev.size <= 1) return prev;
      const next = new Set(prev);
      isHidden ? next.delete(key) : next.add(key);
      return next;
    });

  const Legend = (
    <div className="flex flex-wrap items-center gap-2 mb-2">
      {legendItems.map(({ key, label, price, bg, text, border }) => (
        <button
          key={key}
          type="button"
          onClick={() => toggle(key)}
          aria-pressed={!hidden.has(key)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition ${
            hidden.has(key) ? "border-line text-subtle bg-transparent" : `${border} ${bg} ${text}`
          }`}
        >
          {label}
          {price != null && <span className="font-mono">{eur(price)}</span>}
        </button>
      ))}
      <div className="ml-auto">
        <RangeSelect value={range} onChange={setRange} />
      </div>
    </div>
  );

  if (chartData.length < 2) {
    return (
      <div>
        {Legend}
        <p className="text-subtle text-sm py-4">
          Für diesen Zeitraum gibt es erst einen Datenpunkt — die Verlaufslinie entsteht über die nächsten Tage.
        </p>
      </div>
    );
  }

  const shownKeys = ["normal", ...(hasSpecial ? ["special"] : [])].filter((k) => !hidden.has(k));
  const marks = extremeMarks(chartData, shownKeys);
  const dotFor = (key, color) =>
    markerDot({ color, dataKey: key, marks: marks.get(key), count: chartData.length, format: eur, lastIndex: lastIndexOf(chartData, key) });

  return (
    <div>
      {Legend}
      <div className="h-72 sm:h-[480px]"><ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={chartData} margin={{ top: 10, right: 14, left: 4, bottom: 0 }}>
          {areaDefs(gradId, "var(--yellow)")}
          <XAxis dataKey="date" stroke="var(--subtle)" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis
            width={66}
            stroke="var(--subtle)"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            domain={["dataMin - 1", "dataMax + 1"]}
            padding={EXTREME_PADDING}
            tickFormatter={(v) => eur(v)}
          />
          <Tooltip
            itemSorter={highestFirst}
            contentStyle={tooltipStyle}
            cursor={{ stroke: "var(--subtle)", strokeDasharray: "3 4", strokeOpacity: 0.6 }}
            labelStyle={{ color: "var(--subtle)" }}
            formatter={(value, name) => [eur(value), hasSpecial ? (name === "special" ? specialLabel : baseLabel) : "Preis"]}
          />
          {!hidden.has("normal") && (
            <Area
              type="monotone"
              dataKey="normal"
              name="normal"
              stroke="var(--yellow)"
              strokeWidth={2.5}
              fill={areaFill(gradId)}
              fillOpacity={1}
              style={glow("var(--yellow)")}
              dot={dotFor("normal", "var(--yellow)")}
              activeDot={{ r: 4, stroke: "var(--canvas)", strokeWidth: 2 }}
              connectNulls
            />
          )}
          {hasSpecial && !hidden.has("special") && (
            <Line
              type="monotone"
              dataKey="special"
              name="special"
              stroke="var(--holo)"
              strokeWidth={2.5}
              style={glow("var(--holo)")}
              dot={dotFor("special", "var(--holo)")}
              activeDot={{ r: 4, stroke: "var(--canvas)", strokeWidth: 2 }}
              connectNulls
            />
          )}
        </ComposedChart>
      </ResponsiveContainer></div>
    </div>
  );
}

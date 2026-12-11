import { useState } from "react";

// Gemeinsame Effekte für alle Graphen (Justus 11.11.2026: "alle Graphen ein kleines Leuchten").
// - glow(farbe): weicher Schein um eine Linie/Balken in ihrer eigenen Farbe (CSS drop-shadow; funktioniert auch
//   bei waagerechten Linien, anders als ein SVG-Filter mit Bounding-Box-Bereich).
// - areaDefs/areaFill: Farbverlauf unter der Hauptlinie.
// - markerDot: Höchst-/Tiefstwert und pulsierender Punkt am letzten Wert (CSS-Klasse chart-pulse in index.css; steht bei
//   "weniger Bewegung" still).

// Für die Marken-Farben gibt es abgestimmte Leucht-Farben je Hell/Dunkel (index.css), sonst die Farbe selbst.
const GLOW_COLOR = { "var(--yellow)": "var(--glow-yellow)", "var(--holo)": "var(--glow-holo)" };
export const glow = (color, px = 6) => ({ filter: `drop-shadow(0 0 ${px}px ${GLOW_COLOR[color] ?? color})` });

// <defs> mit senkrechtem Verlauf; direkt als Kind des Charts einsetzen: {areaDefs(id, farbe)}
export function areaDefs(id, color) {
  return (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" style={{ stopColor: color, stopOpacity: 0.3 }} />
        <stop offset="100%" style={{ stopColor: color, stopOpacity: 0 }} />
      </linearGradient>
    </defs>
  );
}
export const areaFill = (id) => `url(#${id})`;

// React-IDs enthalten Doppelpunkte - in url(#...) nicht erlaubt
export const safeId = (reactId) => `fx${String(reactId).replace(/[^a-zA-Z0-9]/g, "")}`;

// Index des letzten vorhandenen Werts einer Spalte
export function lastIndexOf(rows, key) {
  for (let i = rows.length - 1; i >= 0; i--) if (rows[i]?.[key] != null) return i;
  return -1;
}

// Einheitliches Tooltip-Fenster
export const tooltipStyle = {
  background: "linear-gradient(180deg, var(--surface-hi), var(--surface-lo))",
  border: "1px solid var(--line)",
  borderRadius: 12,
  fontSize: 12,
  color: "var(--ink)",
  boxShadow: "inset 0 1px 0 var(--edge), var(--shadow-soft)",
};

// Höchst- und Tiefstwert besonders kennzeichnen (Justus 11.12.2026: "in allen Graphen").
// Bis zu zwei Linien: je Linie; bei mehr Linien nur der höchste und der niedrigste Punkt über alle
// Linien - sonst stünden bei 6-12 Sets bis zu 24 Beschriftungen im Graphen. Flache Linie = keine Marke.
// Ergebnis: Map dataKey -> Map(Zeilenindex -> "max" | "min").
export function extremeMarks(rows, keys) {
  const marks = new Map(keys.map((k) => [k, new Map()]));
  const scan = (ks) => {
    let max = null;
    let min = null;
    for (const k of ks) {
      rows.forEach((r, i) => {
        const v = r?.[k];
        if (v == null || !Number.isFinite(v)) return;
        if (!max || v > max.v) max = { k, i, v };
        if (!min || v < min.v) min = { k, i, v };
      });
    }
    if (!max || max.v === min.v) return;
    marks.get(max.k).set(max.i, "max");
    marks.get(min.k).set(min.i, "min");
  };
  if (keys.length <= 2) keys.forEach((k) => scan([k]));
  else scan(keys);
  return marks;
}

// Platz über/unter den Linien für die Hover-Beschriftung: <YAxis padding={EXTREME_PADDING} />
export const EXTREME_PADDING = { top: 22, bottom: 22 };

// Punkt am Höchst-/Tiefstwert (gefüllt grün/rot, Justus 11.12.2026); der Wert erscheint erst beim Darüberfahren bzw. Antippen
// (Justus 11.12.2026: keine feste Beschriftung im Graphen). Eigene Komponente wegen des Hover-Zustands -
// recharts ruft die dot-Funktion als normale Funktion auf, dort gingen keine Hooks.
function ExtremeMark({ cx, cy, kind, color, label, anchor }) {
  const [open, setOpen] = useState(false);
  return (
    <g
      style={{ cursor: "pointer" }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onClick={() => setOpen((o) => !o)}
    >
      <circle cx={cx} cy={cy} r={12} fill="transparent" />
      <circle cx={cx} cy={cy} r={open ? 6.5 : 5.5} style={{ fill: kind === "max" ? "var(--mint)" : "var(--rose)", stroke: color }} strokeWidth={2.5} />
      {open && (
        <text
          x={cx}
          y={kind === "max" ? cy - 13 : cy + 21}
          textAnchor={anchor}
          fontSize={11}
          fontWeight={600}
          style={{ fill: "var(--ink)", stroke: "var(--canvas)", strokeWidth: 3, paintOrder: "stroke", pointerEvents: "none" }}
        >
          {label}
        </text>
      )}
    </g>
  );
}

// dot-Funktion für <Line>/<Area>: Ring am Höchst-/Tiefstwert (Wert beim Darüberfahren), optional der
// pulsierende Endpunkt (lastIndex) und kleine Punkte an allen Werten (plain, wie dot={true}).
export const markerDot = ({ color, dataKey, marks, count, format, lastIndex = -1, plain = false }) =>
  function MarkerDot({ cx, cy, index, payload }) {
    if (cx == null || cy == null) return <g key={`d${index}`} />;
    const kind = marks?.get(index);
    const value = payload?.[dataKey];
    const anchor = index < count * 0.12 ? "start" : index > count * 0.88 ? "end" : "middle";
    const isLast = index === lastIndex;
    return (
      <g key={`d${index}`}>
        {plain && !kind && !isLast && <circle cx={cx} cy={cy} r={3} style={{ fill: color, pointerEvents: "none" }} />}
        {isLast && (
          <g style={{ pointerEvents: "none" }}>
            <circle className="chart-pulse" cx={cx} cy={cy} r={5} style={{ fill: color }} opacity={0.5} />
            <circle cx={cx} cy={cy} r={4} style={{ fill: color, stroke: "var(--canvas)" }} strokeWidth={2} />
          </g>
        )}
        {kind && value != null && (
          <ExtremeMark
            cx={cx}
            cy={cy}
            kind={kind}
            color={color}
            anchor={anchor}
            label={`${kind === "max" ? "Höchstwert" : "Tiefstwert"} ${format(value)}`}
          />
        )}
      </g>
    );
  };

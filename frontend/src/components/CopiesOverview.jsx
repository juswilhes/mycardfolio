import { conditionLabel, gradeLabel, langLabel, variantLabel } from "./CollectionItemDialog.jsx";

// Wie oft eine Karte in der Sammlung liegt, aufgeteilt nach Ausführung, Sprache, Zustand und Bewertung
// (Justus 26.12.2026: "eine Übersicht, wie oft ich die Karte generell habe"). Für die Sammlungsliste und die Kartenseite.
const DIMENSIONS = [
  ["Ausführung", (e) => variantLabel(e.variant)],
  ["Sprache", (e) => langLabel(e.language) ?? "ohne Angabe"],
  ["Zustand", (e) => conditionLabel(e.condition)],
  ["Bewertet", (e) => gradeLabel(e.grading_company, e.grade) ?? "nicht bewertet"],
];

export function copiesBreakdown(entries) {
  return DIMENSIONS.map(([label, keyOf]) => {
    const counts = new Map();
    for (const e of entries) counts.set(keyOf(e), (counts.get(keyOf(e)) ?? 0) + (e.quantity ?? 1));
    return { label, parts: [...counts].sort((a, b) => b[1] - a[1]) };
  }).filter((d) => d.label !== "Bewertet" || d.parts.some(([k]) => k !== "nicht bewertet"));
}

export default function CopiesOverview({ entries, className = "" }) {
  return (
    <dl className={`grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs ${className}`}>
      {copiesBreakdown(entries).map(({ label, parts }) => (
        <div key={label} className="contents">
          <dt className="text-subtle">{label}</dt>
          <dd>{parts.map(([k, n]) => `${n}× ${k}`).join(", ")}</dd>
        </div>
      ))}
    </dl>
  );
}

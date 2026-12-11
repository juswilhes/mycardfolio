import { Fragment, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";
import { getPricePerBooster, getPricePerBoosterHistory } from "../api.js";
import { eur, formatDate, pctSigned } from "../lib/format.js";
import { glow, tooltipStyle, markerDot, extremeMarks, EXTREME_PADDING } from "../lib/chartFx.jsx";
import RangeSelect from "./RangeSelect.jsx";
import { rangeDays, highestFirst } from "../lib/chartRange.js";
import { SetPicker, SET_COLORS } from "./SetValueAnalysis.jsx";

const dash = <span className="text-subtle">–</span>;
const cents = (c) => (c != null ? eur(c / 100) : dash);
const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

const SORTS = {
  new: { label: "Neueste zuerst", fn: (a, b) => (b.release_date || "").localeCompare(a.release_date || "") },
  cheap: { label: "Günstigster Booster", fn: (a, b) => a.best.netPerBoosterCents - b.best.netPerBoosterCents },
  // wie viel der günstigste Weg gegenüber dem Einzelbooster spart (Sets ohne Einzelbooster ans Ende)
  saving: { label: "Größte Ersparnis", fn: (a, b) => (b.saving ?? -Infinity) - (a.saving ?? -Infinity) },
  name: { label: "Name", fn: (a, b) => a.name.localeCompare(b.name) },
};

// "Delta Reign Elite Trainer Box" -> "Elite Trainer Box" (der Set-Name steht schon in der Zeile)
const short = (name, setName) => (name.startsWith(`${setName} `) ? name.slice(setName.length + 1) : name);

// Abstand zum Einzelbooster in Prozent (negativ = günstiger)
function Versus({ perBooster, single }) {
  if (!single || perBooster == null) return dash;
  const pct = ((perBooster - single) / single) * 100;
  if (Math.abs(pct) < 0.5) return <span className="text-subtle">±0 %</span>;
  return <span className={pct < 0 ? "text-mint" : "text-subtle"}>{pct < 0 ? "−" : "+"}{Math.abs(pct).toFixed(0)} %</span>;
}

// Analyse "Preis pro Booster" (Justus 13.11.2026): je Set, was ein Booster in jedem Sealed-Produkt kostet - welches
// Produkt ist der günstigste Weg an Booster? Dazu Einzelbooster- und Displaypreis je Set. Die Zahlen kommen fertig
// vom Server (services/sealedPerBooster.js, Nachtlauf); beiliegende Promo-Karten sind dort schon abgezogen.
export default function PricePerBooster() {
  const [rows, setRows] = useState(null);
  const [sort, setSort] = useState("new");
  const [query, setQuery] = useState("");
  const [onlyDisplay, setOnlyDisplay] = useState(false);
  const [open, setOpen] = useState(null);

  useEffect(() => {
    getPricePerBooster().then(setRows).catch(() => setRows([]));
  }, []);

  const shown = useMemo(() => {
    const q = norm(query);
    return (rows ?? [])
      .map((s) => {
        const best = s.products[0];
        return { ...s, best, saving: s.boosterCents ? (s.boosterCents - best.netPerBoosterCents) / s.boosterCents : null };
      })
      .filter((s) => (!q || norm(s.name).includes(q) || norm(s.series).includes(q)) && (!onlyDisplay || s.displayCents))
      .sort(SORTS[sort].fn);
  }, [rows, sort, query, onlyDisplay]);

  if (rows === null) return <p className="text-subtle text-sm">Lade Auswertung …</p>;

  return (
    <div className="mb-10">
      <h2 className="text-sm font-medium mb-1">Preis pro Booster</h2>
      <p className="text-xs text-subtle mb-4 max-w-3xl">
        Was kostet ein Booster, je nachdem, in welchem Produkt du ihn kaufst? Je Set stehen hier Einzelbooster und
        Display, dazu das Produkt mit dem günstigsten Preis je Booster. Ein Klick auf ein Set zeigt alle Produkte.
        Liegt eine Promo-Karte bei, ist ihr Wert schon abgezogen. Die Preise sind Marktpreise (jede Nacht neu) und
        gelten für versiegelte Ware; Zubehör wie Würfel, Hüllen oder Figuren ist nicht bewertet.
      </p>

      {rows.length === 0 ? (
        <p className="text-subtle text-sm">
          Noch keine Daten. Die Auswertung entsteht im Nachtlauf, sobald die Booster-Anzahl der Produkte gelesen ist.
        </p>
      ) : (
        <>
          <PriceChart rows={rows} />

          <h3 className="text-sm font-medium mt-8 mb-2">Alle Sets</h3>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-3">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Set oder Serie suchen"
              className="border border-line rounded-full px-3 py-1.5 text-xs bg-canvas text-ink focus:outline-none focus:border-ink w-52"
            />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="border border-line rounded-full px-3 py-1.5 text-xs bg-canvas text-ink focus:outline-none focus:border-ink"
            >
              {Object.entries(SORTS).map(([v, { label }]) => (
                <option key={v} value={v}>Sortieren: {label}</option>
              ))}
            </select>
            <label className="flex items-center gap-1.5 text-xs text-subtle cursor-pointer">
              <input type="checkbox" checked={onlyDisplay} onChange={(e) => setOnlyDisplay(e.target.checked)} className="accent-[var(--yellow)]" />
              nur Sets mit Display
            </label>
          </div>

          {shown.length === 0 ? (
            <p className="text-subtle text-sm">Kein Set gefunden.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-subtle border-b border-line">
                    <th className="py-2 pr-3 font-normal">Set</th>
                    <th className="py-2 pr-3 font-normal text-right">Einzelbooster</th>
                    <th className="py-2 pr-3 font-normal text-right">Display</th>
                    <th className="py-2 pr-3 font-normal text-right" title="Displaypreis geteilt durch die Zahl der Booster im Display">
                      je Booster im Display
                    </th>
                    <th className="py-2 pr-3 font-normal">Günstigster Weg</th>
                    <th className="py-2 pr-3 font-normal text-right">je Booster</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((s) => (
                    <Fragment key={s.id}>
                      <tr onClick={() => setOpen(open === s.id ? null : s.id)} className="border-b border-line hover:bg-surface/60 cursor-pointer">
                        <td className="py-2 pr-3">
                          <span className="text-subtle text-xs">{open === s.id ? "▾" : "▸"} </span>
                          <span className="font-medium">{s.name}</span>
                          <span className="text-subtle text-xs"> · {s.release_date ? s.release_date.slice(0, 4) : "–"}</span>
                        </td>
                        <td className="py-2 pr-3 text-right font-mono">{cents(s.boosterCents)}</td>
                        <td className="py-2 pr-3 text-right font-mono">
                          {cents(s.displayCents)}
                          {s.displayCents != null && s.displayBoosters !== 36 && (
                            <span className="text-subtle text-xs" title="Booster in diesem Display"> ({s.displayBoosters})</span>
                          )}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono">{cents(s.displayPerBoosterCents)}</td>
                        <td className="py-2 pr-3 max-w-[14rem] truncate">{short(s.best.name, s.name)}</td>
                        <td className="py-2 pr-3 text-right font-mono whitespace-nowrap">
                          <span className="text-mint">{cents(s.best.netPerBoosterCents)}</span>
                        </td>
                      </tr>
                      {open === s.id && (
                        <tr className="border-b border-line">
                          <td colSpan={6} className="py-3">
                            <ProductTable set={s} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// Alle Produkte eines Sets, günstigster Preis je Booster zuerst
function ProductTable({ set }) {
  const anyPromo = set.products.some((p) => p.promoCents);
  const anyMixed = set.products.some((p) => p.mixed);
  return (
    <div className="bg-surface border border-line rounded-2xl px-4 py-3 shadow-sm">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs text-subtle">{set.products.length} Produkte, günstigster Booster zuerst</p>
        <Link to={`/sets/${set.slug ?? set.id}`} className="text-xs text-subtle underline hover:text-ink">
          zum Set →
        </Link>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-subtle border-b border-line">
              <th className="py-1.5 pr-3 font-normal">Produkt</th>
              <th className="py-1.5 pr-3 font-normal text-right">Booster</th>
              <th className="py-1.5 pr-3 font-normal text-right">Preis</th>
              {anyPromo && <th className="py-1.5 pr-3 font-normal text-right" title="Wert der beiliegenden Promo-Karten, vorsichtig gerechnet">Promo-Karten</th>}
              <th className="py-1.5 pr-3 font-normal text-right">je Booster</th>
              <th className="py-1.5 font-normal text-right" title="Abstand zum Preis des Einzelboosters">ggü. Einzelbooster</th>
            </tr>
          </thead>
          <tbody>
            {set.products.map((p, i) => (
              <tr key={p.id} className="border-b border-line last:border-b-0">
                <td className="py-1.5 pr-3">
                  <Link to={`/sealed/${p.id}`} className="flex items-center gap-2 hover:underline min-w-0">
                    <span className="w-7 h-9 shrink-0 flex items-center justify-center">
                      {p.image && <img src={p.image} alt="" loading="lazy" className="max-w-full max-h-full object-contain" />}
                    </span>
                    <span className="min-w-0">
                      {short(p.name, set.name)}
                      {p.mixed && <span className="text-subtle text-xs"> *</span>}
                    </span>
                  </Link>
                </td>
                <td className="py-1.5 pr-3 text-right font-mono">{p.boosters}</td>
                <td className="py-1.5 pr-3 text-right font-mono">{cents(p.priceCents)}</td>
                {anyPromo && <td className="py-1.5 pr-3 text-right font-mono">{p.promoCents ? <>−{cents(p.promoCents)}</> : dash}</td>}
                <td className={`py-1.5 pr-3 text-right font-mono ${i === 0 ? "text-mint font-medium" : ""}`}>{cents(p.netPerBoosterCents)}</td>
                <td className="py-1.5 text-right font-mono text-xs">
                  <Versus perBooster={p.netPerBoosterCents} single={set.boosterCents} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {anyMixed && <p className="text-[11px] text-subtle mt-2">* enthält Booster aus mehreren Sets.</p>}
    </div>
  );
}

// Graph über der Tabelle (Justus 18.11.2026): Preisverlauf von Einzelbooster, Booster Bundle oder Display der
// gewählten Sets. Tageswerte gibt es seit 09.11.2026 (sealed_catalog_prices); der Verlauf wird nur für die
// gewählten Sets geladen.
const KINDS = [
  { id: "booster", label: "Booster", key: "boosterCatalogId" },
  { id: "bundle", label: "Booster Bundle", key: "bundleCatalogId" },
  { id: "display", label: "Display", key: "displayCatalogId" },
];
const DEFAULT_SETS = 6;
const monthLabel = (m) => new Date(`${m}-01T00:00:00`).toLocaleDateString("de-DE", { month: "short", year: "2-digit" });
const dayLabel = (d) => new Date(`${d}T00:00:00`).toLocaleDateString("de-DE", { day: "numeric", month: "short" });

function PriceChart({ rows }) {
  const [kind, setKind] = useState("booster");
  const [range, setRange] = useState("3m");
  const [selected, setSelected] = useState(null);
  const [hist, setHist] = useState({}); // setId -> { booster, bundle, display }
  const k = KINDS.find((x) => x.id === kind);

  const series = useMemo(
    () => rows.map((s) => ({ id: s.id, name: s.name, series: s.series, release_date: s.release_date, points: s[k.key] ? [1] : [] })),
    [rows, k]
  );
  const defaultSelected = useMemo(
    () =>
      new Set(
        [...rows]
          .filter((s) => s.boosterCatalogId)
          .sort((a, b) => (b.release_date || "").localeCompare(a.release_date || ""))
          .slice(0, DEFAULT_SETS)
          .map((s) => s.id)
      ),
    [rows]
  );
  const sel = selected ?? defaultSelected;
  const setMany = (ids, on) =>
    setSelected((prev) => {
      const next = new Set(prev ?? defaultSelected);
      for (const id of ids) on ? next.add(id) : next.delete(id);
      return next;
    });

  const missing = [...sel].filter((id) => !hist[id]);
  useEffect(() => {
    if (!missing.length) return;
    getPricePerBoosterHistory(missing)
      .then((list) =>
        setHist((prev) => {
          const next = { ...prev };
          for (const d of list) next[d.id] = d.history;
          for (const id of missing) next[id] ??= {};
          return next;
        })
      )
      .catch(() => {});
  }, [missing.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  const visible = series.filter((s) => sel.has(s.id) && s.points.length);
  const colorOf = new Map(visible.map((s, i) => [s.id, SET_COLORS[i % SET_COLORS.length]]));
  const data = useMemo(() => {
    const from = new Date(Date.now() - rangeDays(range) * 86400000).toISOString().slice(0, 10);
    const byDay = new Map();
    for (const s of visible) {
      for (const p of hist[s.id]?.[kind] ?? []) {
        if (p.day < from) continue;
        if (!byDay.has(p.day)) byDay.set(p.day, { day: p.day });
        byDay.get(p.day)[s.id] = p.cents / 100;
      }
    }
    return [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day));
  }, [visible, hist, kind, range]);
  const firstDay = data[0]?.day;

  // Monatliche Veränderung in % (Justus 04.12.2026: "genau so ein Balkendiagramm wie bei Top-Karten"): letzter Preis
  // des Monats gegen den letzten des Vormonats; im ersten Monat gegen den ersten Preis (Teilmonat, mit *)
  const monthData = useMemo(() => {
    const fromMonth = new Date(Date.now() - rangeDays(range) * 86400000).toISOString().slice(0, 7);
    const byMonth = new Map();
    for (const s of visible) {
      const first = new Map();
      const last = new Map();
      for (const p of hist[s.id]?.[kind] ?? []) {
        const m = p.day.slice(0, 7);
        if (!first.has(m)) first.set(m, p.cents);
        last.set(m, p.cents);
      }
      const months = [...last.keys()];
      months.forEach((m, i) => {
        if (m < fromMonth) return;
        const base = i > 0 ? last.get(months[i - 1]) : first.get(m);
        if (!(base > 0)) return;
        if (!byMonth.has(m)) byMonth.set(m, { month: m });
        byMonth.get(m)[s.id] = (last.get(m) / base - 1) * 100;
        if (i === 0) byMonth.get(m).partial = true;
      });
    }
    return [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month));
  }, [visible, hist, kind, range]);
  const nameOf = (id) => visible.find((s) => s.id === id)?.name;
  const monthTick = (m) => `${monthLabel(m)}${monthData.find((x) => x.month === m)?.partial ? "*" : ""}`;

  const marks = extremeMarks(data, visible.map((s) => s.id));
  return (
    <div className="mb-2">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <RangeSelect value={kind} onChange={setKind} options={KINDS} />
        <RangeSelect value={range} onChange={setRange} />
      </div>
      <SetPicker series={series} selected={sel} colorOf={colorOf} onSetMany={setMany} />
      {visible.length === 0 ? (
        <p className="text-subtle text-sm">Kein Set ausgewählt bzw. für die gewählten Sets gibt es kein {k.label}.</p>
      ) : data.length === 0 ? (
        <p className="text-subtle text-sm h-80 sm:h-[560px]">Lade Verlauf …</p>
      ) : (
        <div className="h-80 sm:h-[560px]"><ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
            <XAxis dataKey="day" stroke="var(--subtle)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={dayLabel} minTickGap={24} />
            <YAxis width={72} stroke="var(--subtle)" fontSize={11} tickLine={false} axisLine={false} domain={["auto", "auto"]} padding={EXTREME_PADDING} tickFormatter={(v) => eur(v)} />
            <Tooltip
              itemSorter={highestFirst}
              contentStyle={tooltipStyle}
              labelStyle={{ color: "var(--subtle)" }}
              labelFormatter={(d) => formatDate(d)}
              formatter={(v, _n, item) => [eur(v), visible.find((s) => s.id === item.dataKey)?.name]}
            />
            {visible.map((s) => (
              <Line key={s.id} type="monotone" dataKey={s.id} stroke={colorOf.get(s.id)} strokeWidth={2.5} style={glow(colorOf.get(s.id), 5)} dot={markerDot({ color: colorOf.get(s.id), dataKey: s.id, marks: marks.get(s.id), count: data.length, format: eur, plain: data.length < 15 })} connectNulls />
            ))}
          </LineChart>
        </ResponsiveContainer></div>
      )}
      {visible.length > 0 && monthData.length > 0 && (
        <>
          <h3 className="text-xs text-subtle mt-6 mb-1">Monatliche Veränderung {k.label} in %</h3>
          <div className="h-72 sm:h-[440px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthData} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                <XAxis dataKey="month" stroke="var(--subtle)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={monthTick} />
                <YAxis width={72} stroke="var(--subtle)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => pctSigned(v)} />
                <ReferenceLine y={0} stroke="var(--line)" />
                <Tooltip
                  cursor={{ fill: "var(--line)", opacity: 0.3 }}
                  contentStyle={tooltipStyle}
                  labelStyle={{ color: "var(--subtle)" }}
                  labelFormatter={(m) => `${monthLabel(m)}${monthData.find((x) => x.month === m)?.partial ? " (Teilmonat)" : ""}`}
                  formatter={(v, _n, item) => [pctSigned(v), nameOf(item.dataKey)]}
                />
                {visible.map((s) => (
                  <Bar key={s.id} dataKey={s.id} fill={colorOf.get(s.id)} radius={[3, 3, 3, 3]} style={glow(colorOf.get(s.id), 4)} maxBarSize={28} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
      {firstDay && (
        <p className="text-[11px] text-subtle mt-1">
          {k.label}-Preise je Tag seit {formatDate(firstDay)} – der Verlauf wird mit jeder Nacht länger. Sets ohne {k.label} sind in der Auswahl ausgegraut.
          {monthData.length > 0 && " * = Teilmonat (Veränderung ab dem ersten Preis im Monat)."}
        </p>
      )}
    </div>
  );
}

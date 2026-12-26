import { useEffect, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// Merkt sich die Scroll-Position jeder Seite im Verlauf und stellt sie beim Zurückgehen wieder her (Justus 26.12.2026:
// "nach Karte -> Zurück bin ich wieder ganz oben"). Der Browser kann das bei uns nicht selbst: die Seiten laden ihre
// Daten erst nach dem Zurückgehen, beim Versuch ist die Seite noch zu kurz. Deshalb wird so lange nachgefasst, bis
// die Seite lang genug ist (höchstens MAX_WAIT_MS) oder der Nutzer selbst scrollt.
const STORE = "scroll-positions";
const MAX_KEYS = 60;
const MAX_WAIT_MS = 5000;

const load = () => {
  try {
    return JSON.parse(sessionStorage.getItem(STORE)) ?? {};
  } catch {
    return {};
  }
};
const positions = load();
const keys = Object.keys(positions);
function remember(key, y) {
  if (!(key in positions)) keys.push(key);
  positions[key] = Math.round(y);
  while (keys.length > MAX_KEYS) delete positions[keys.shift()];
  try {
    sessionStorage.setItem(STORE, JSON.stringify(positions));
  } catch {
    /* privater Modus o. Ä.: dann nur für diese Sitzung im Speicher */
  }
}

// Jede direkt aufgerufene Seite (Lesezeichen, Google, neuer Tab) heißt im Router "default" - dafür die Adresse nehmen
const keyOf = (location) => (location.key === "default" ? `default:${location.pathname}${location.search}` : location.key);

export default function ScrollMemory() {
  const location = useLocation();
  const navType = useNavigationType();
  const key = keyOf(location);
  // Der Schlüssel wechselt schon VOR dem nächsten Scroll-Ereignis: sonst landete der Sprung nach oben beim Öffnen
  // einer Karte noch unter der alten Seite und überschriebe deren Position.
  const currentKey = useRef(key);

  useLayoutEffect(() => {
    if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
  }, []);

  // Position laufend unter dem Schlüssel des aktuellen Verlaufseintrags speichern
  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        remember(currentKey.current, window.scrollY);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  useLayoutEffect(() => {
    const target = positions[key];
    currentKey.current = key;
    // Sprungmarken (#deine-sammlung) erledigt der Browser selbst
    if (location.hash) return;
    if (navType === "PUSH") {
      window.scrollTo(0, 0);
      remember(key, 0);
      return;
    }
    if (navType !== "POP") {
      // REPLACE (z. B. Filter in der Adresse): Position bleibt, gilt jetzt für den neuen Eintrag
      remember(key, window.scrollY);
      return;
    }
    if (!target) return;
    remember(key, target); // Zwischenstände beim Nachfassen sollen das Ziel nicht überschreiben

    let stopped = false;
    const stop = () => {
      stopped = true;
    };
    const events = ["wheel", "touchstart", "keydown", "mousedown"];
    events.forEach((e) => window.addEventListener(e, stop, { passive: true, once: true }));
    const started = performance.now();
    let frame = 0;
    const attempt = () => {
      if (stopped) return;
      const reachable = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo(0, Math.min(target, reachable));
      remember(key, target);
      if (reachable >= target || performance.now() - started > MAX_WAIT_MS) return;
      frame = requestAnimationFrame(attempt);
    };
    attempt();
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      events.forEach((e) => window.removeEventListener(e, stop));
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}

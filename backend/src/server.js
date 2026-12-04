import "dotenv/config";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import authRouter from "./routes/auth.js";
import cardsRouter from "./routes/cards.js";
import collectionRouter from "./routes/collection.js";
import setsRouter from "./routes/sets.js";
import portfolioRouter from "./routes/portfolio.js";
import salesRouter from "./routes/sales.js";
import achievementsRouter from "./routes/achievements.js";
import watchlistRouter from "./routes/watchlist.js";
import sealedProductsRouter from "./routes/sealedProducts.js";
import sealedCatalogRouter from "./routes/sealedCatalog.js";
import clientErrorsRouter from "./routes/clientErrors.js";
import statsRouter from "./routes/stats.js";
import articlesRouter from "./routes/articles.js";
import feedbackRouter from "./routes/feedback.js";
import { authRequired } from "./middleware/auth.js";
import { isOperatorUser } from "./lib/admin.js";
import { countPageView, isKnownRoute, humanPing } from "./middleware/hits.js";
import { schedulePriceFetching, runDailyPriceJob } from "./services/priceFetcher.js";
import { catchUpSetValueSnapshots, recordSetValueSnapshots } from "./services/setValueSnapshots.js";
import { catchUpSealedPrices } from "./services/sealedPrices.js";
import { catchUpSealedCatalog } from "./services/sealedCatalog.js";
import { catchUpGermanSetNames } from "./services/setNamesDe.js";
import { seedStarterArticles, seedLaterArticles } from "./services/articles.js";
import { seedPullRates } from "./services/pullRateSeeds.js";
import { catchUpVariantFlags } from "./services/variantFlags.js";
import { catchUpMissingPrices } from "./services/setPriceBackfill.js";
import { catchUpGuidePrices, cleanUpWobblySeries, capHistoryToAvg30Band, catchUpNumberPairs } from "./services/guidePrices.js";
import { catchUpCardmarketPages } from "./services/cardmarketLinks.js";
import { catchUpNewSets } from "./services/newCardsSync.js";
import { rebuildAnalysisCache } from "./services/analysisCache.js";
import { metaFor, renderIndex, sitemap, redirectFor } from "./services/seo.js";
import { scheduleImageRepair } from "./services/imageRepair.js";
import { recordAllPortfolioSnapshots } from "./services/portfolioService.js";
import { uploadsRoot } from "./lib/uploads.js";
import { imageRouter, rewriteImagesInJson } from "./services/imageProxy.js";
import db from "./db/index.js";

process.on("uncaughtException", (e) => console.error("[uncaughtException]", e));
process.on("unhandledRejection", (e) => console.error("[unhandledRejection]", e));

// SQLite sauber schliessen, bevor der Prozess endet - sonst kann
// better-sqlite3 unter Node 24 beim Abbau nativ abstuerzen.
let closing = false;
function shutdown() {
  if (closing) return;
  closing = true;
  try {
    db.close();
  } catch {
    /* ignore */
  }
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
process.on("SIGHUP", shutdown);
process.on("beforeExit", shutdown);

const app = express();

// Hinter einem Reverse-Proxy (IONOS/nginx/Cloudflare) muss Express der
// X-Forwarded-For-Header vertrauen, damit Rate-Limiting die echte IP sieht.
if (process.env.TRUST_PROXY) app.set("trust proxy", Number(process.env.TRUST_PROXY) || 1);

// Sicherheits-Header. CSP hier aus (die API liefert nur JSON), aber
// Cross-Origin-Resource-Policy muss "cross-origin" sein, damit das
// Frontend auf einem anderen Port die Antworten lesen darf.
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

// CORS: in Produktion auf die eigene Domain begrenzen (CORS_ORIGIN,
// kommagetrennt), sonst alles erlauben (lokale Entwicklung). credentials:
// true, weil die Sitzung über ein Cookie läuft.
const corsOrigin = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((s) => s.trim())
  : true;
app.use(cors({ origin: corsOrigin, credentials: true }));

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use(countPageView); // einfache Seitenaufruf-Zählung (ohne IPs)

// Grundlegendes Rate-Limiting gegen Missbrauch. Die Tipp-Suche feuert pro
// Tastenanschlag - daher grosszuegig.
app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: Number(process.env.RATE_LIMIT) || 1000,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Zu viele Anfragen - bitte kurz warten." },
  })
);

// Kartenbilder über unseren Server (services/imageProxy.js): die API schreibt die Bild-Adressen um,
// /img liefert sie aus. Eigenes, großzügiges Limit, weil eine Set-Seite viele Bilder auf einmal lädt.
app.use(rewriteImagesInJson);
app.use(
  "/img",
  rateLimit({ windowMs: 60 * 1000, limit: Number(process.env.IMG_RATE_LIMIT) || 1500, standardHeaders: "draft-7", legacyHeaders: false }),
  imageRouter
);

// Öffentlich: Konten, Karten-Stammdaten, Set-Übersicht.
app.post("/api/ping", humanPing);
app.use("/api/auth", authRouter);
app.use("/api/cards", cardsRouter);
app.use("/api/sets", setsRouter);
app.use("/api/client-error", clientErrorsRouter);
app.use("/api/feedback", feedbackRouter);
app.use("/uploads", express.static(uploadsRoot, { maxAge: "7d" }));

// Nur mit Login: alles Nutzerbezogene.
app.use("/api/collection", authRequired, collectionRouter);
app.use("/api/portfolio", authRequired, portfolioRouter);
app.use("/api/sales", authRequired, salesRouter);
app.use("/api/achievements", authRequired, achievementsRouter);
app.use("/api/watchlist", authRequired, watchlistRouter);
app.use("/api/sealed-products", authRequired, sealedProductsRouter);
app.use("/api/sealed-catalog", sealedCatalogRouter); // Produktseiten, öffentlich
// stats: marktweite Routen (market-movers etc.) sind bewusst öffentlich,
// siehe routes/stats.js - nur die Watchlist-Route braucht req.user.
app.use("/api/stats", statsRouter);
// News & Artikel: Lesen öffentlich, Schreiben nur Betreiber (routes/articles.js)
app.use("/api/articles", articlesRouter);

// Manueller Trigger, praktisch zum Testen (normalerweise übernimmt der Cron-Job das)
app.post("/api/refresh-prices", authRequired, (req, res) => {
  if (!isOperatorUser(req.user)) return res.status(403).json({ error: "Nur der Betreiber." });
  runDailyPriceJob().catch((e) => console.error("[priceFetcher] manueller Lauf fehlgeschlagen:", e));
  res.json({ ok: true, started: true });
});

// Unbekannte API-Routen sauber beantworten statt HTML-Fehlerseite.
app.use("/api", (_req, res) => res.status(404).json({ error: "Nicht gefunden" }));

// In Produktion das gebaute Frontend aus demselben Server ausliefern
// (eine Domain -> keine CORS-/Cookie-Sonderfälle). FRONTEND_DIST kann den
// Pfad überschreiben, sonst frontend/dist neben dem Projekt.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDist = process.env.FRONTEND_DIST
  ? path.resolve(process.env.FRONTEND_DIST)
  : path.join(__dirname, "..", "..", "frontend", "dist");

// Sitemap mit allen Sets, Karten und Illustratoren (services/seo.js), nachts neu gebaut
app.get("/sitemap.xml", (_req, res) => {
  res.type("application/xml").send(sitemap());
});

if (fs.existsSync(path.join(frontendDist, "index.html"))) {
  // redirect: false - sonst leitet der Ordner public/news (Titelbilder) die Seite /news auf /news/ um
  app.use(express.static(frontendDist, { maxAge: "1h", index: false, redirect: false }));
  const indexHtml = fs.readFileSync(path.join(frontendDist, "index.html"), "utf8");
  // SPA-Fallback: alles, was keine Datei ist, liefert index.html - aber nur
  // mit Status 200, wenn es auch eine echte Route der App ist. Sonst (alte
  // WordPress-URLs, Scanner-Pfade, Tippfehler) mit echtem 404-Status, damit
  // Google & Co. das nicht als "Soft 404" crawlen und im Index behalten
  // wollen, obwohl React Router dafür ohnehin nichts anzeigt.
  // Titel, Beschreibung, canonical und Vorschaubild werden pro Seite eingesetzt
  // (services/seo.js) - Suchmaschinen und Link-Vorschauen sehen nur dieses HTML.
  app.get(/^(?!\/api).*/, (req, res) => {
    const to = redirectFor(req.path);
    if (to) return res.redirect(301, to);
    const meta = metaFor(req.path);
    const known = isKnownRoute(req.path) && !meta.missing;
    res.status(known ? 200 : 404).type("html").send(renderIndex(indexHtml, known ? meta : { ...meta, robots: false }));
  });
  console.log(`[frontend] wird ausgeliefert aus ${frontendDist}`);
}

// Zentrale Fehlerbehandlung: nie Stacktraces an den Client, immer geloggt.
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error("[error]", err);
  if (err?.type === "entity.too.large") {
    return res.status(413).json({ error: "Anfrage zu groß." });
  }
  res.status(err?.status || 500).json({ error: "Interner Serverfehler" });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`API läuft auf http://localhost:${PORT}`);
  schedulePriceFetching();
  catchUpSetValueSnapshots();
  // einmalig nach dem Deploy: Booster-/Displaypreise von Cardmarket, danach Analysen und Monatsstand neu
  catchUpSealedPrices(() => {
    rebuildAnalysisCache();
    recordSetValueSnapshots();
  });
  seedStarterArticles();
  seedLaterArticles();
  try {
    seedPullRates(); // vor dem Vorrechnen der Auswertungen (setTimeout unten)
  } catch (e) {
    console.error("[pull-rates] Eintragen fehlgeschlagen:", e.message);
  }
  catchUpVariantFlags();
  catchUpMissingPrices();
  catchUpGuidePrices();
  catchUpNumberPairs();
  catchUpSealedCatalog(() => rebuildAnalysisCache());
  catchUpGermanSetNames();
  catchUpNewSets(); // neue Sets, die TCGdex noch nicht hat (Delta Reign), gleich nach dem Deploy
  try {
    cleanUpWobblySeries(); // einmalig, vor dem Vorrechnen der Auswertungen
  } catch (e) {
    console.error("[preisliste] Aufräumen fehlgeschlagen:", e.message);
  }
  // einmalig im Hintergrund (in Portionen), rechnet danach die Auswertungen neu
  capHistoryToAvg30Band().catch((e) => console.error("[preisliste] Begrenzen der Vergangenheit fehlgeschlagen:", e.message));
  catchUpCardmarketPages();
  // Auswertungen der Analyse einmal vorrechnen, ohne den Start zu verzögern
  setTimeout(rebuildAnalysisCache, 2000);
  scheduleImageRepair();
  // beim Start je Nutzer einen aktuellen Portfolio-Punkt sichern
  try {
    recordAllPortfolioSnapshots();
  } catch (e) {
    console.error("[portfolio] Snapshot beim Start fehlgeschlagen:", e.message);
  }
});

// Artikel, die erst nach dem ersten Start per Deploy dazukommen (siehe seedLaterArticles in
// articles.js): jeder wird genau einmal angelegt (Marker je Artikel). Löscht der Betreiber ihn,
// kommt er nicht wieder; bearbeiten kann er ihn wie jeden anderen direkt auf der Seite.
export const LATER_ARTICLES = [
  {
    marker: "article_30th_celebration_v1",
    slug: "30th-celebration-warum-die-preise-so-schnell-fallen",
    title: "30th Celebration: Warum die Preise so schnell fallen",
    category: "Analyse",
    image: "/news/cover-30th-celebration.png",
    published_at: "2026-10-15",
    summary:
      "Hohe Pull Rates und eine riesige Auflage drücken die Preise im Set 30th Celebration. Was Berichte sagen, was unsere Zahlen zeigen und was das für Sammler heißt.",
    body: `## Kurz gesagt

- Das 30th-Celebration-Set wird **in sehr großer Menge gedruckt**, und die besten Karten stecken **deutlich öfter in den Packs** als in den Sets der letzten Jahre.
- Ziel scheint zu sein, dass möglichst **viele Sammler an die Karten kommen**. Die Folge ist **hoher Preisdruck**: Wenn so viele Karten auf den Markt kommen, fallen die Preise.
- Wer eine bestimmte Karte will, fährt mit dem **Einzelkauf** meist besser als mit dem Aufreißen von Packs.

## Was berichtet wird

Kurz nach dem Start des Sets haben mehrere Medien nachgerechnet. Laut [Kotaku](https://kotaku.com/pokemon-tcg-30th-anniversary-set-prices-scalpers-resale-reddit-2000736052) (21. September 2026) steckte eine der begehrtesten Full-Art-Karten in den Sets der letzten Jahre etwa in jedem 100. Pack. Im 30th Celebration soll es etwa jedes 18. sein, und Illustration Rares sollen ungefähr in jedem fünften Pack stecken.

Auch zur Menge gibt es Berichte. Das Set soll die **größte Auflage aller bisherigen Pokémon-Sets** haben und über Monate nachgedruckt werden. [Sports Illustrated](https://www.si.com/collectibles/pokemon-celebrations-30th-anniversary-from-retail-resale) (18. September 2026) schreibt ebenfalls, es werde in höherer Stückzahl gedruckt als frühere Sets. Eine **offizielle Auflagenzahl gibt es nicht**, beide Berichte nennen keine genaue Zahl.

Wie stark das den Markt trifft, zeigt die Future-Mew-Karte: Vor dem Start war sie auf TCGplayer für über 3.000 US-Dollar angeboten, rund fünf Tage nach dem Release lag sie laut Kotaku nur noch bei etwa 120 Dollar und ließ sich kaum über 100 verkaufen.

## Warum viele Karten die Preise drücken

Der Preis einer Karte entsteht aus Angebot und Nachfrage. Vor dem Start sind die Karten knapp, und die Erwartungen schießen in die Höhe. Sobald Millionen Packs in den Läden liegen und die guten Karten alle paar Packs auftauchen, ist die Knappheit weg. Wer eine Karte verkaufen will, trifft auf viele andere Verkäufer, und die Preise rutschen.

Das ist **kein Fehler im Set, sondern eine Folge der Idee**: Wenn jeder die Karten bekommen soll, taugen sie schlechter als Wertanlage.

## Was unsere Zahlen zeigen

Aus den Pull Rates und den aktuellen Preisen rechnen wir, was in einem Pack im Schnitt steckt (Stand 15. Oktober 2026):

- **Hit Rate:** In rund **32 %** der Packs steckt mindestens eine besondere Karte. Zum Vergleich: Bei Ascended Heroes und Pitch Black sind es etwa 20 %.
- **Wert pro Pack:** etwa **8,42 €**. Das ist eine Untergrenze, denn Commons, Uncommons und Rares sind nicht eingerechnet.

Die wertvollsten Karten bei Cardmarket sind aktuell:

- **Mew (Nr. B, G und R):** 2.300 bis 2.900 €. Das sind extrem seltene Varianten, von denen es kaum Verkäufe gibt. Die Preise sind dort eher Schätzwerte.
- **Mew ex:** etwa 100 €
- **Gengar ex:** etwa 75 €
- **Pikachu ex:** etwa 63 €
- **Mewtwo ex:** etwa 55 €

Alle Karten und Preise findest du auf der [Seite des Sets](/sets/30th-celebration).

## Was heißt das für dich?

- **Du willst Packs aufreißen?** Dann wegen des Spaßes. Rechne vorher grob nach: Im Schnitt stecken Karten im Wert von rund 8 € in einem Pack (Untergrenze). Vergleiche das mit dem Preis, den du bezahlst.
- **Du suchst eine bestimmte Karte?** Dann lohnt sich meist der Einzelkauf. Wie die Rechnung aussieht, erklärt unser Artikel [Ziehen oder kaufen](/news/ziehen-oder-kaufen).
- **Du hoffst auf Wertsteigerung?** Sei vorsichtig. Bei so großer Auflage können die Preise weiter fallen. Ob und wann sie sich erholen, lässt sich seriös nicht vorhersagen, und das hier ist **keine Anlageberatung**.

## Quellen und Hinweis

Berichte: [Kotaku](https://kotaku.com/pokemon-tcg-30th-anniversary-set-prices-scalpers-resale-reddit-2000736052) und [Sports Illustrated](https://www.si.com/collectibles/pokemon-celebrations-30th-anniversary-from-retail-resale). Die Pull Rates stammen aus Packöffnungen der Community, nicht von der Pokémon Company. Die Preise sind Cardmarket-Daten in Euro, unverbindlich und ohne Gewähr. Sie ändern sich täglich.`,
  },
  {
    marker: "article_karte_wert_v1",
    slug: "wie-finde-ich-heraus-was-meine-pokemon-karte-wert-ist",
    title: "Wie finde ich heraus, was meine Pokémon-Karte wert ist?",
    category: "Ratgeber",
    image: "/news/cover-karte-wert.png",
    published_at: "2026-10-18",
    summary:
      "Zustand, Version, Preisquelle und Grading: In fünf Schritten findest du den Wert deiner Pokémon-Karte heraus und siehst, wie verlässlich der Preis ist.",
    body: `## Kurz gesagt

Den Wert einer Pokémon-Karte findest du in vier Schritten heraus:

1. **Karte genau bestimmen:** Name, Set und Kartennummer (steht unten auf der Karte).
2. **Version prüfen:** Normal, Reverse Holo, Holo oder 1st Edition – das macht oft einen großen Unterschied.
3. **Zustand einschätzen:** Ehrlich, am besten bei gutem Licht. Schon kleine Kratzer oder weiße Ecken drücken den Preis.
4. **Aktuellen Marktpreis nachsehen:** Nicht den Wunschpreis eines Verkäufers, sondern das, was Karten tatsächlich kosten.

Das Ergebnis ist immer ein **Richtwert**, kein fester Preis. Was dir jemand tatsächlich zahlt, kann abweichen.

## 1. Welche Karte ist es genau?

Auf jeder Karte stehen unten der Name des Sets (meist als kleines Symbol) und die **Kartennummer**, zum Beispiel 210/198. Mit Name und Nummer findest du die Karte eindeutig. Das ist wichtig, denn viele Pokémon gibt es in dutzenden Ausführungen, und die Preise reichen von wenigen Cent bis zu mehreren hundert Euro.

Bei uns findest du die Karte über die [Kartensuche](/sets): Name eingeben, Set und Nummer vergleichen. Die Kartenseite zeigt dann Preis und Preisverlauf, zum Beispiel bei [Drowzee aus Scarlet & Violet](/database/scarlet-violet-210-drowzee).

## 2. Welche Version ist es?

Dieselbe Karte kann in mehreren Ausführungen existieren:

- **Normal:** die einfache Ausführung ohne Glanzeffekt.
- **Reverse Holo:** nicht das Bild, sondern der Rest der Karte glänzt.
- **Holo:** das Bild glänzt.
- **1st Edition:** die erste Auflage älterer Sets, erkennbar am Stempel links unter dem Bild.

Nicht jede Karte gibt es in jeder Ausführung. Viele Illustration Rares zum Beispiel erscheinen nur in einer. Auf unseren Kartenseiten siehst du deshalb je Ausführung eine eigene Preislinie. Wer eine Karte in seine Sammlung einträgt, wählt die Variante gleich mit, und sie wird mit dem Preis **dieser** Variante bewertet.

## 3. In welchem Zustand ist die Karte?

Der Zustand ist der Punkt, an dem Sammler am häufigsten zu optimistisch sind. Auf Marktplätzen wie Cardmarket gibt es dafür feste Stufen, von **Mint** und **Near Mint** (kaum Gebrauchsspuren) über **Excellent**, **Good** und **Light Played** bis **Played** und **Poor** (deutlich abgenutzt oder beschädigt).

So gehst du vor:

- Leg die Karte bei hellem, schrägem Licht hin und dreh sie hin und her. Kratzer und Dellen sieht man so deutlich besser.
- Prüfe die **vier Ecken** (weiß oder abgestoßen?), die **Kanten** (Abplatzer?) und die **Oberfläche** (Kratzer, Knicke, Druckstellen?).
- Sei ehrlich zu dir selbst. Eine Karte, die aus einem frisch geöffneten Pack in eine Hülle kam, ist meist Near Mint. Eine, die in Jackentaschen und Schulranzen war, eher nicht.

Je schlechter der Zustand, desto größer der Abschlag. Bei teuren Karten kann der Unterschied zwischen Near Mint und Played schnell ein Vielfaches ausmachen.

## 4. Woher kommt ein verlässlicher Preis?

Hier lohnt sich ein genauer Blick, denn „der Preis" einer Karte ist keine feste Zahl:

- **Angebotspreise sind keine Verkaufspreise.** Ein Verkäufer kann für eine Karte verlangen, was er will. Ob jemand zahlt, zeigt erst der Verkauf.
- **Der Tiefstpreis** ist oft eine einzelne, schlecht erhaltene oder ausländische Karte und sagt wenig über deine.
- **Der Trend** schwankt bei Karten mit wenigen Verkäufen stark. Ein einziger Verkauf kann ihn verschieben.

Wir nutzen deshalb nicht einen einzelnen Wert, sondern den **Median mehrerer Cardmarket-Kennzahlen** (Trend sowie Durchschnitt über 1, 7 und 30 Tage) und glätten kurze Ausschläge. Bei Karten ab 3 € mitteln wir zusätzlich mit dem Marktpreis aus den USA (TCGplayer), sofern beide Werte zusammenpassen.

Wichtig und ehrlich gesagt: Unsere Preise gelten **pro Karte und Version**, aber **nicht getrennt nach Sprache und Zustand**. Eine deutsche und eine englische Karte oder Near Mint und Played haben bei uns denselben Preis. Wenn dein Exemplar abgenutzt ist, wirst du also in der Regel weniger bekommen.

## 5. Lohnt sich eine Bewertung (Grading)?

Bei sehr wertvollen Karten kann es sinnvoll sein, sie von einem Dienst wie **PSA**, **CGC** oder **Beckett** prüfen und in eine Hülle einschweißen zu lassen. Die Karte bekommt dabei eine Note, meist von 1 bis 10. Gute Noten können den Preis deutlich erhöhen, schlechte machen die Kosten oft nicht wett.

Bevor du das erwägst:

- Das Grading **kostet Geld und dauert Wochen oder Monate**.
- Der Preis hängt stark von der **Note** ab, und die kennst du vorher nicht sicher.
- Bei Karten im Bereich weniger Euro lohnt es sich fast nie.

Als Faustregel: Erst eine Karte mit hohem Marktwert und **sehr gutem Zustand** ist ein Kandidat. Frag im Zweifel in einer Sammlergruppe nach einer zweiten Meinung.

## So gehst du bei mycardfolio vor

1. Karte über die [Kartensuche](/sets) finden, Set und Nummer vergleichen.
2. Auf der Kartenseite die passende Version ansehen und den Preisverlauf prüfen. Springt der Preis stark? Dann sind es wohl wenige Verkäufe, und der Wert ist unsicherer.
3. Die Karte in deine Sammlung eintragen, mit der richtigen Variante. So siehst du den Gesamtwert und die Entwicklung deiner Sammlung über die Zeit.

Wenn du wissen willst, ob sich das Aufreißen neuer Packs lohnt, lies [Ziehen oder kaufen](/news/ziehen-oder-kaufen) und die [Analyse zum 30th Celebration](/news/30th-celebration-warum-die-preise-so-schnell-fallen).

## Hinweis

Alle Preise sind Cardmarket-Daten in Euro (bei teuren Karten zusätzlich TCGplayer), **unverbindlich und ohne Gewähr**. Sie ändern sich täglich und ersetzen keine Beratung. Wer eine teure Karte verkaufen will, sollte vorher aktuelle Verkäufe und Angebote auf dem Marktplatz seiner Wahl ansehen.`,
  },
  {
    marker: "article_delta_reign_v1",
    draft: true, // Entwurf: Justus liest gegen und veröffentlicht selbst im Editor
    slug: "delta-reign-wertvollste-karten-pull-rates-preisverfall",
    title: "Delta Reign: Die wertvollsten Karten, Pull Rates und der Preisverfall",
    category: "Analyse",
    image: "/news/cover-delta-reign.png",
    published_at: "2026-12-04",
    summary:
      "Mega Rayquaza ex führt mit rund 245 €, doch seit dem Start hat Delta Reign ein Viertel an Wert verloren. Die wertvollsten Karten, die Pull Rates und ob sich das Display lohnt (englische Ausgabe).",
    body: `> **Wichtig vorab:** Alle Preise in diesem Artikel beziehen sich auf die **englischen** Karten von Delta Reign. Auch Booster und Display sind die **englischen** Produkte (Display = englische Booster Box mit 36 Packs). Deutsche Karten und Displays (Delta-Herrschaft) können deutlich abweichen.

## Kurz gesagt

- Die wertvollste Karte ist **Mega Rayquaza ex** als Special Illustration Rare mit rund **245 €**.
- Seit dem Erscheinen am 6. November 2026 sind die Preise deutlich gefallen: Die zehn wertvollsten Karten zusammen haben **rund ein Viertel** verloren, der Booster ebenfalls, das Display gut 10 %.
- In etwa **jedem fünften Pack** steckt eine besondere Karte. Im Schnitt stecken in einem Pack aber nur Karten für rund **2,17 €**, bei einem Boosterpreis von **5,06 €**.

## Die wertvollsten Karten

Stand 4. Dezember 2026, Klick auf eine Karte zeigt Preisverlauf und Details:

![Mega Rayquaza ex · Special Illustration Rare · 138/103 · 244,64 €](/img/images.scrydex.com/pokemon/me6-138/small)(/database/delta-reign-138-mega-rayquaza-ex)
![Mega Rayquaza ex · Mega Hyper Rare · 141/103 · 178,27 €](/img/images.scrydex.com/pokemon/me6-141/small)(/database/delta-reign-141-mega-rayquaza-ex)
![Raikou ex · Special Illustration Rare · 136/103 · 79,13 €](/img/images.scrydex.com/pokemon/me6-136/small)(/database/delta-reign-136-raikou-ex)
![Mega Golurk ex (Mega-Golgantes) · Special Illustration Rare · 137/103 · 21,55 €](/img/images.scrydex.com/pokemon/me6-137/small)(/database/delta-reign-137-mega-golurk-ex)
![Eevee (Evoli) · Illustration Rare · 114/103 · 20,21 €](/img/images.scrydex.com/pokemon/me6-114/small)(/database/delta-reign-114-eevee)
![Zinnia's Trust · Special Illustration Rare · 140/103 · 18,62 €](/img/images.scrydex.com/pokemon/me6-140/small)(/database/delta-reign-140-zinnia-s-trust)

Dahinter folgen [Mega Golisopod ex](/database/delta-reign-135-mega-golisopod-ex) (Mega-Tectass, 18,49 €), [Groudon](/database/delta-reign-111-groudon) (17,70 €), [Aarune](/database/delta-reign-139-aarune) (12,99 €) und [Kecleon](/database/delta-reign-117-kecleon) (12,03 €). Alle 141 Karten mit Preisen stehen auf der [Seite des Sets](/sets/delta-reign).

Auffällig: Die goldene **Mega Hyper Rare** von Mega Rayquaza ist mit 1 zu 1.000 Packs die seltenste Karte im Set, kostet aber weniger als die Special Illustration Rare. Sammler zahlen hier offenbar eher für das Motiv als für die Seltenheit.

## Der Preisverfall nach dem Erscheinen

Wir zeichnen die Preise von Delta Reign seit dem 9. November auf, drei Tage nach dem Start. Seitdem (bis 4. Dezember):

- **Die zehn wertvollsten Karten zusammen:** von 821 € auf 624 € (**−24 %**)
- **Booster:** von 6,62 € auf 5,06 € (**−24 %**)
- **Booster Bundle:** von 40,73 € auf 35,19 € (**−14 %**)
- **Display:** von 191,41 € auf 168,90 € (**−12 %**)

Der größte Teil davon fiel in den **ersten zwei Wochen**: Bis zum 21. November hatten die Top-10-Karten schon rund 20 % verloren, seit Anfang Dezember bewegen sie sich kaum noch.

Das ist bei neuen Sets eher die Regel als die Ausnahme. Vor dem Start sind die Karten knapp und die Erwartungen hoch. Sobald die Packs in den Läden liegen und Tausende Sammler gleichzeitig öffnen, kommen viele Einzelkarten auf den Markt, und wer verkaufen will, muss mit den anderen Verkäufern mithalten. Dazu kommen Nachdrucke, die das Angebot an Boostern und Displays weiter erhöhen.

Auch ältere Sets der Mega-Entwicklung sind in unseren Daten weiter gefallen. Der Wert ihrer zehn wertvollsten Karten seit dem 11. September 2026:

- **Pitch Black** (erschienen Juli 2026): −25 %
- **Ascended Heroes** (Januar 2026): −24 %
- **Perfect Order** (März 2026): −13 %
- **Chaos Rising** (Mai 2026): −11 %

Ob und wann sich das dreht, lässt sich nicht vorhersagen. Erfahrungsgemäß kann es sich ändern, wenn ein Set nicht mehr gedruckt wird und die Packs aus den Läden verschwinden. Eine Garantie dafür gibt es nicht.

## Die Pull Rates

So oft steckt eine Karte der jeweiligen Seltenheit im Pack (irgendeine bzw. eine bestimmte Karte):

- **Double Rare:** 1 in 5 Packs, eine bestimmte 1 in 50
- **Illustration Rare:** 1 in 9 Packs, eine bestimmte 1 in 126
- **Ultra Rare:** 1 in 12 Packs, eine bestimmte 1 in 204
- **Special Illustration Rare:** 1 in 80 Packs, eine bestimmte 1 in 480
- **Mega Hyper Rare:** 1 in 1.000 Packs (es gibt nur eine)

Daraus ergibt sich eine **Hit Rate von 19,6 %**: In etwa jedem fünften Pack steckt mindestens eine Illustration Rare, Ultra Rare, Special Illustration Rare oder Mega Hyper Rare (Double Rares zählen dabei nicht mit). Das liegt im Rahmen der anderen Mega-Sets (19 bis 20 %), nur 30th Celebration war mit 32 % deutlich großzügiger. Was die Hit Rate genau bedeutet, erklärt unser Artikel [Hit Rate erklärt](/news/hit-rate-erklaert).

## Lohnt sich das Display?

Ein englisches Display enthält 36 Packs. Rechnerisch stecken darin im Schnitt etwa:

- 7 Double Rares, 4 Illustration Rares und 3 Ultra Rares
- **eine Special Illustration Rare in jedem zweiten Display**
- die Mega Hyper Rare nur in etwa **jedem 28. Display**

Nach aktuellen Preisen sind die besonderen Karten eines Packs im Schnitt **2,17 €** wert, für ein Display also rund 78 €. Das Display kostet **168,90 €**, je Pack 4,69 € und damit etwas weniger als der einzelne Booster für 5,06 €. Commons, Uncommons und Rares sind in den 2,17 € nicht eingerechnet, der echte Wert liegt also etwas höher. An den Displaypreis kommt er trotzdem nicht heran.

Zum Vergleich der Wert pro Pack in anderen Sets: Ascended Heroes 3,78 €, Phantasmal Flames 2,71 €, Mega Evolution 1,85 €, Pitch Black 1,52 €.

## Ziehen oder kaufen?

Für eine bestimmte Special Illustration Rare braucht man im Schnitt 480 Packs. Für die **Mega Rayquaza ex** wären das rund 13 Displays, also über **2.200 €**. Einzeln kostet die Karte rund **245 €**. Für Raikou ex (79 €) ist die Rechnung noch deutlicher. Wer eine bestimmte Karte will, kauft sie fast immer günstiger einzeln. Wie man das selbst nachrechnet, steht in [Ziehen oder kaufen](/news/ziehen-oder-kaufen).

Packs öffnen lohnt sich vor allem wegen des Spaßes. Wer nach dem Preisverfall der ersten Wochen einsteigt, zahlt heute für Booster und Display spürbar weniger als zum Start.

## Hinweis

Alle Preise beziehen sich auf die **englischen** Karten und das **englische** Display. Sie stammen von Cardmarket (bei Karten ab 3 € und bei Booster und Display gemittelt mit dem US-Marktpreis von TCGplayer), Stand 4. Dezember 2026, **unverbindlich und ohne Gewähr**. Die Pull Rates beruhen auf Auswertungen geöffneter Packs, offizielle Zahlen gibt es nicht. Dieser Artikel ist **keine Anlageberatung**.`,
  },
];

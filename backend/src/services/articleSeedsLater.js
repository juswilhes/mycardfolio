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
    // v2 (Justus 04.12.2026): mehr Erzählung, Fokus auf Pull Rates, "englische Ausgabe", ohne Schlusshinweis.
    // updateDraft: ersetzt den v1-Entwurf, solange er unveröffentlicht und nie im Editor bearbeitet wurde.
    marker: "article_delta_reign_v2",
    draft: true, // Entwurf: Justus liest gegen und veröffentlicht selbst im Editor
    updateDraft: true,
    slug: "delta-reign-wertvollste-karten-pull-rates-preisverfall",
    title: "Ein Monat Delta Reign: Pull Rates, Preise und was ein Treffer kostet",
    category: "Analyse",
    image: "/news/cover-delta-reign.png",
    published_at: "2026-12-04",
    summary:
      "Seit dem Start ist Delta Reign um ein Viertel billiger geworden, und die Mega Rayquaza ex steckt nur in etwa jedem 14. Display. Pull Rates, Preise und ob sich das Öffnen noch lohnt (englische Ausgabe).",
    body: `> **Wichtig vorab:** Alle Preise in diesem Artikel beziehen sich auf die **englische Ausgabe** von Delta Reign, auch Booster und Display (englische Booster Box mit 36 Packs). Die deutsche Ausgabe (Delta-Herrschaft) kann deutlich abweichen. Stand: 4. Dezember 2026.

Vor knapp einem Monat, am 6. November, ist Delta Reign erschienen. Wie bei fast jedem neuen Set war die Aufregung groß: Alle wollten die neue **Mega Rayquaza ex** ziehen, und in den ersten Tagen wurde die Special Illustration Rare für rund **350 €** gehandelt.

Vier Wochen später ist es ruhiger geworden. Tausende Packs sind geöffnet, die ersten Karten verkauft, und die Preise haben sich ein gutes Stück tiefer eingependelt. Zeit für eine Zwischenbilanz: Wie oft stecken die guten Karten wirklich in den Packs? Was sind sie heute noch wert? Und lohnt es sich, jetzt noch Packs zu öffnen?

## Was im ersten Monat passiert ist

Wir zeichnen die Preise von Delta Reign seit dem 9. November auf, drei Tage nach dem Start. Bis heute ist fast alles billiger geworden:

- **Die zehn wertvollsten Karten zusammen:** von 821 € auf 624 € (**−24 %**)
- **Booster:** von 6,62 € auf 5,06 € (**−24 %**)
- **Booster Bundle:** von 40,73 € auf 35,19 € (**−14 %**)
- **Display:** von 191,41 € auf 168,90 € (**−12 %**)

Die Mega Rayquaza ex fiel von 348,75 € auf 244,64 € (**−30 %**). Die meisten Verluste gab es in den **ersten zwei Wochen**: Bis zum 21. November hatten die Top-10-Karten schon rund 20 % verloren, seit Anfang Dezember bewegen sie sich kaum noch.

Überraschend ist das nicht. Vor dem Start sind die Karten knapp und die Erwartungen hoch. Sobald die Packs in den Läden liegen und viele Sammler gleichzeitig öffnen, kommen jeden Tag neue Einzelkarten auf den Markt. Wer verkaufen will, muss mit allen anderen Verkäufern mithalten, und die Preise rutschen. Eine Ausnahme ist **Raikou ex**: Die Karte lag zum Start bei rund 76 € und steht heute bei 79 €.

Auch ältere Sets der Mega-Entwicklung sind in unseren Daten weiter gefallen. Der Wert ihrer zehn wertvollsten Karten seit dem 11. September 2026: **Pitch Black** −25 %, **Ascended Heroes** −24 %, **Perfect Order** −13 %, **Chaos Rising** −11 %. Ob und wann sich das dreht, kann niemand sicher sagen. Oft passiert es erst, wenn ein Set nicht mehr gedruckt wird.

## Die Pull Rates: Wie oft steckt was im Pack?

Der Preis ist nur die halbe Geschichte. Ob sich das Öffnen lohnt, hängt vor allem davon ab, **wie oft** die guten Karten im Pack stecken. Für Delta Reign gilt (irgendeine Karte der Seltenheit bzw. eine bestimmte):

- **Double Rare:** 1 in 5 Packs, eine bestimmte 1 in 50
- **Illustration Rare:** 1 in 9 Packs, eine bestimmte 1 in 126
- **Ultra Rare:** 1 in 12 Packs, eine bestimmte 1 in 204
- **Special Illustration Rare:** 1 in 80 Packs, eine bestimmte 1 in 480
- **Mega Hyper Rare:** 1 in 1.000 Packs (es gibt nur eine)

Daraus ergibt sich eine **Hit Rate von 19,6 %**: In etwa jedem fünften Pack steckt mindestens eine Illustration Rare, Ultra Rare, Special Illustration Rare oder Mega Hyper Rare (Double Rares zählen dabei nicht mit). Das ist Durchschnitt für die Mega-Entwicklung, die anderen Sets liegen bei 19 bis 20 %. Nur 30th Celebration war mit 32 % deutlich großzügiger. Was die Hit Rate genau bedeutet, erklärt unser Artikel [Hit Rate erklärt](/news/hit-rate-erklaert).

## Was das für ein Display heißt

Ein englisches Display hat 36 Packs. So wahrscheinlich ist es, darin **mindestens eine** Karte der jeweiligen Seltenheit zu finden:

- **Illustration Rare:** 98,6 % (im Schnitt 4 Stück)
- **Ultra Rare:** 95,6 % (im Schnitt 3 Stück)
- **Special Illustration Rare:** 36,4 %, also nur in etwa **jedem dritten Display**
- **eine bestimmte Special Illustration Rare**, z. B. die Mega Rayquaza ex: 7,2 %
- **Mega Hyper Rare:** 3,5 %, also etwa in **jedem 28. Display**

Heißt: Ein Display bringt fast sicher ein paar schöne Illustration Rares. Die Karte, die alle wollen, steckt aber nur in etwa **jedem 14. Display**.

## Die Karten, um die es geht

Das sind die wertvollsten Karten des Sets. Klick auf eine Karte zeigt Preisverlauf und Details:

![Mega Rayquaza ex · Special Illustration Rare · 138/103 · 244,64 €](/img/images.scrydex.com/pokemon/me6-138/small)(/database/delta-reign-138-mega-rayquaza-ex)
![Mega Rayquaza ex · Mega Hyper Rare · 141/103 · 178,27 €](/img/images.scrydex.com/pokemon/me6-141/small)(/database/delta-reign-141-mega-rayquaza-ex)
![Raikou ex · Special Illustration Rare · 136/103 · 79,13 €](/img/images.scrydex.com/pokemon/me6-136/small)(/database/delta-reign-136-raikou-ex)
![Mega Golurk ex (Mega-Golgantes) · Special Illustration Rare · 137/103 · 21,55 €](/img/images.scrydex.com/pokemon/me6-137/small)(/database/delta-reign-137-mega-golurk-ex)
![Eevee (Evoli) · Illustration Rare · 114/103 · 20,21 €](/img/images.scrydex.com/pokemon/me6-114/small)(/database/delta-reign-114-eevee)
![Zinnia's Trust · Special Illustration Rare · 140/103 · 18,62 €](/img/images.scrydex.com/pokemon/me6-140/small)(/database/delta-reign-140-zinnia-s-trust)

Dahinter folgen [Mega Golisopod ex](/database/delta-reign-135-mega-golisopod-ex) (Mega-Tectass, 18,49 €), [Groudon](/database/delta-reign-111-groudon) (17,70 €), [Aarune](/database/delta-reign-139-aarune) (12,99 €) und [Kecleon](/database/delta-reign-117-kecleon) (12,03 €). Alle 141 Karten mit Preisen stehen auf der [Seite des Sets](/sets/delta-reign).

## Was ein Treffer kostet

Jetzt wird es spannend: Wir legen die Pull Rates neben die Preise. Bei einem Boosterpreis von 5,06 € kostet ein Treffer im Schnitt:

- **irgendeine Illustration Rare** (alle 9 Packs): 45,54 €, wert ist sie im Schnitt **6,97 €**
- **irgendeine Ultra Rare** (alle 12 Packs): 60,72 €, wert im Schnitt **2,57 €**
- **irgendeine Special Illustration Rare** (alle 80 Packs): 404,80 €, wert im Schnitt **65,90 €**

Für eine **bestimmte** Karte wird es noch deutlicher. Für eine 50-%-Chance auf die Mega Rayquaza ex braucht man **333 Packs** (gut 9 Displays), für 90 % schon **1.105 Packs** (fast 31 Displays). Selbst im günstigen Fall sind das über **1.500 €**, für eine Karte, die man einzeln für rund **245 €** bekommt. Für Raikou ex (79 €) gilt dieselbe Rechnung. Wer eine bestimmte Karte will, kauft sie fast immer günstiger einzeln. Wie man das für jede Karte selbst nachrechnet, steht in [Ziehen oder kaufen](/news/ziehen-oder-kaufen).

## Lohnt sich das Display?

Rechnet man alle Pull Rates mit den heutigen Preisen zusammen, stecken in einem Pack im Schnitt besondere Karten für **2,17 €**. Für ein Display sind das rund **78 €**. Das Display kostet **168,90 €**, also 4,69 € je Pack und damit etwas weniger als der einzelne Booster für 5,06 €. Commons, Uncommons und Rares sind in den 2,17 € nicht eingerechnet, der echte Wert liegt also etwas höher. An den Displaypreis kommt er trotzdem nicht heran.

Zum Vergleich der Wert pro Pack in anderen Sets: Ascended Heroes 3,78 €, Phantasmal Flames 2,71 €, Mega Evolution 1,85 €, Pitch Black 1,52 €. Delta Reign liegt also im Mittelfeld.

## Einen Monat später: unser Fazit

Delta Reign ist kein schlechtes Set. Mit Mega Rayquaza ex hat es einen echten Star, und die Pull Rates sind so großzügig wie bei den anderen Mega-Sets. Wer öffnet, bekommt fast in jedem Display ein paar schöne Illustration Rares.

Wer aber auf die eine große Karte hofft, braucht viel Glück: Die Mega Rayquaza ex steckt nur in etwa jedem 14. Display. Und wer erst jetzt einsteigt, hat einen Vorteil: Booster und Display sind heute ein gutes Stück günstiger als zum Start, und die Einzelkarten auch.`,
  },
];

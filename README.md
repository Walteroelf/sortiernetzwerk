# Sortiernetzwerk (Prototyp)

Digitale Vertiefung zum Schulhof-Spiel „Sortiernetzwerk“ (6 Leitungen). Läuft nach dem ersten Öffnen offline,
speichert nur das selbst gebaute Netzwerk auf dem Gerät.

Drei Stufen, eingestellt hinter dem Zahnrad (2 Sekunden halten) oder mit `?stufe=1`, `?stufe=2`, `?stufe=3` an der Adresse:

1. **Ein Kreis:** Zwei Zahlen (oder Würfelbilder), die kleinere antippen. Ein einziger großer Knopf („Zeig es mir“ / „Weiter“), auch mit Taster.
2. **Kleines Netz:** 4 Leitungen, 5 Kreise in 3 Runden. Bei jedem Kreis warten die zwei Zahlen, die dran sind, gelb direkt vor dem Kreis (die anderen sind blass). Dieselben zwei stehen groß unter dem Bild: die kleinere antippen. Ein großer Knopf („Zeig es mir“ / „Weiter“) führt durch, auch mit Taster.
3. **Großes Netz:** 6 Leitungen wie auf dem Schulhof. *Durchlauf* mit Schritten, Runden und Raten; Eine Zählerzeile „Mensch gegen Netz“ vergleicht live: ein Kind allein braucht so viele Runden wie Vergleiche, das Netz nur so viele wie Runden. *Selbst bauen* Runde für Runde (Reiter „Runde 1, 2, 3 …“ und „+“; in jeder Runde zwei Leitungen antippen, dazwischen entsteht ein Kreis; Kreise stehen als Liste zum Löschen mit ×; Kreis im Bild antippen wählt seine Runde) mit Prüfen (alle 720 Reihenfolgen) und „Ist jeder Vergleich nötig?“. Im *Durchlauf* gibt es bei „Zahlen“ die Wahl „nur 0 und 1“ (0-1-Trick): Schalter statt Zahlenfelder und „Alle 64 Folgen testen“. *Selbst bauen* hat auch „Drucken“: eine Kreide-Vorlage in Schwarz-Weiß (A4 quer) für den Schulhof. *Fehler-Detektiv*: Im Schulhof-Netz fehlt ein Kreis. Zahlen finden, bei denen es schiefgeht, dann den fehlenden Kreis ergänzen. Forscheraufgaben stehen in der App.

Einstellbar (Stufe 1 und 2): Anzeige als Zahlen, Punkte (Würfelbild), Buchstaben oder Wörter (alphabetisch nach dem ersten Buchstaben), dazu Vorlesen und Töne. In beiden Stufen stehen die zwei Zahlen, die dran sind, groß als Karten unter dem Bild. Antippen kann man die Karten oder die gelben Zahlen im Bild.

**Layout:** Im Querformat (ab 860 px Breite) passt jede Ansicht ohne Scrollen auf den Bildschirm: Bild links, Bedienung rechts. Im Hochformat und auf kleinen Geräten läuft die Seite untereinander.

**Aufs iPad:** Seite in Safari öffnen, „Teilen → Zum Home-Bildschirm“, einmal mit Internet öffnen
und auf „Bereit für offline.“ warten.

**Bei Änderungen:** Versionsnummer in `sw.js` erhöhen.

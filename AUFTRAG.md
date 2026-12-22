# Das Kniegelenk – Interaktives Lernmodell (Sekundarstufe I)

## Ziel und Einordnung
Entwicklung eines interaktiven, anatomisch-funktionalen Lernmodells des menschlichen Kniegelenks für Schülerinnen und Schüler der Sekundarstufe I als Teil der naturwissenschaftlichen Modellsammlung (Referenz: `modellauge-3d` / „Das Auge – Anatomisches Präparat“, `teilchenmodell-3d`, `dna-epigenetik-3d`).

Im Mittelpunkt steht der Erkenntnisgewinn durch direkte Interaktion. Seit 22.12.2026 ist das Modell darstellend: keine Übungen, keine Vermutungsphasen, keine „Stimmt das?“-Karten; die Lehrkraft fragt im Unterricht ab. Kein Dashboard, keine Website-Navigation, keine Abschnitte für Lehrkräfte.

## Fachlicher Kern & Stationen
1. **Anatomie entdecken** (Grundlage: Dreiviertelansicht `assets/knie-haupt.jpg`)
   - Direkt anwählbare Strukturen: Oberschenkelknochen, Schienbein und Wadenbein, Kniescheibe, Gelenkknorpel, Innen- und Außenmeniskus, Kreuzbänder, Seitenbänder, Muskeln und Sehnen.
   - Altersgerechte Funktionsbeschreibungen, klare Unterscheidung **Sehnen (Muskel → Knochen, Kraftübertragung)** vs. **Bänder (Knochen → Knochen, Stabilisierung)**.
2. **Bewegung verstehen** (Grundlage: seitliche Ansicht `assets/knie-seite.jpg` + dynamische Funktionsdarstellung in derselben visuellen Sprache)
   - Stufenloses Beugen und Strecken von `0°` (Streckung) bis `100°` (tiefe Beugung) direkt im Modell (Ziehen am Unterschenkel), per Schieberegler und über Alltagsstellungen (Stehen, Treppe, Kniebeuge, Landung abfedern, Bein frei anheben).
   - Sichtbar gemacht: Gegenspielerprinzip von Streck- und Beugemuskulatur, Kraftübertragung durch Sehnen, Gleiten der Kniescheibe als Umlenkrolle, Bandstabilisierung (Seitenbänder in Streckung gespannt, Kreuzbänder stabilisieren durchgehend), Kombination aus **Roll- und Gleitbewegung** der Oberschenkelrolle auf dem Schienbeinplateau.
   - Vergleichsmodus zum statischen Seitenpräparat (`0°`).
3. **Belastung und Menisken** (Grundlage: Meniskusansicht `assets/knie-meniskus.jpg`)
   - Interaktive Erkundung des Schienbeinplateaus (O-förmiger Außenmeniskus, C-förmiger Innenmeniskus mit Innenband-Verbindung, Gelenkknorpel, Kreuzbandansätze).
   - Interaktion zur Lastverteilung über ein transparentes vereinfachtes physikalisches Modell `p = F / A` (Belastungskraft `F` über Alltagssituationen Stehen, Gehen, Treppe, Springen/Landen + stufenlosen Regler; Kontaktfläche `A` zwischen voller Meniskus-Auflage und stark verkleinerter Auflage).
   - Begleitendes Keil-Querschnitt-Schema zeigt die geometrische Ursache der Flächenvergrößerung. Keine ungesicherten medizinischen Grenzwerte; klare Kennzeichnung der Modellgrenzen.
4. **Didaktische Elemente**
   - Kurzer Lernweg mit 3 Stationen. Typische Schülervorstellungen stehen als Sachaussagen „Im Modell gezeigt“ an der passenden Station; ein Knopf stellt den Modellzustand her, der sie widerlegt.

## Technische und gestalterische Regeln
- Gestalterische Referenz: `DESIGN.md` („Lernmodell-Designsystem — Anatomisches Präparat“).
- Statische HTML/CSS/JS-Anwendung ohne Build-Prozess, GitHub-Pages-kompatibel (`hinnerk-1/kniegelenk-3d`).
- Nichts von fremden Servern laden (Offline-First), relative Pfade; three.js liegt für das 3D-Modell in `vendor/` bei.
- Einheitliches Abstandsraster: `4, 8, 12, 16, 24, 32, 48 px`; Bedienelemente mindestens `44 px` hoch.
- Optimiert für Smartphone (`390 px`), iPad hoch (`820 × 1180`) und quer (`1180 × 820`) sowie Desktop; Safari-kompatibel (macOS & iOS).
- Tastaturbedienung, sichtbarer Fokus (`3 px` `#ba6a13`, `3 px` Abstand), `prefers-reduced-motion`, kein blockiertes Scrollen, kein unbeabsichtigtes Zoomen.
- Echte 3D-Verfahren nur bei funktionalem/didaktischem Mehrwert (Standard bleiben Präparat-Illustration und 2D-Funktionsmodell; das 3D-Modell ist in Station 1 und 2 zuschaltbar und wird erst dann geladen).

## Stand
- 22.12.2026: Darstellendes Modell – Übungen, Druckvorhersage und „Stimmt das?“-Karten entfernt, Fehlvorstellungen als Sachaussagen mit Modellzustand.
- 22.12.2026: 3D-Prototyp in Station 1 und 2 übernommen (ein Modell statt zwei), Beugebereich des 3D-Modells auf `0°`–`100°` erweitert und an das Funktionsmodell angeglichen.
- 21.12.2026: Vollständig umgesetzt und geprüft.
  - Alle drei Präparat-Illustrationen inhaltlich zugeordnet und per Koordinatenraster kalibriert.
  - Drei Stationen (Anatomie entdecken, Bewegung verstehen inkl. Roll-Gleit-Kinematik & Seitenpräparat-Vergleich, Belastung und Menisken inkl. $p = F/A$ & Keil-Querschnitt), drei Übungen, sieben „Stimmt das?“-Karten mit Modell-Sprung und Modellgrenzen-Dialog umgesetzt.
  - Automatisierte Tests (`node tests/biomechanics.test.mjs`: 8/8 bestanden) sowie visuelle und funktionale Browserprüfung in Headless Chrome bei 1180×820 (Desktop/iPad quer), 820×1180 (iPad hoch) und 390×844 (Smartphone): 0 JS-Fehler, kein horizontaler Overflow, alle Bedienelemente ≥ 44 px.
  - Veröffentlicht im GitHub-Repository `hinnerk-1/kniegelenk-3d` mit GitHub Pages.

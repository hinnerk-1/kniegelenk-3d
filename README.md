# Das Kniegelenk – Interaktives Lernmodell (Sekundarstufe I)

Statische, interaktive Lernanwendung zum menschlichen Kniegelenk für die Sekundarstufe I als Teil der naturwissenschaftlichen Modellsammlung (gestalterische Referenz: `modellauge-3d` / „Das Auge – Anatomisches Präparat“). Kein Build-Prozess, keine externen Abhängigkeiten (Offline-First), direkt lauffähig auf GitHub Pages.

## Lokaler Start
```bash
python3 -m http.server 8080
```
Danach `http://localhost:8080` im Browser öffnen.

## Lernweg (3 Stationen)
1. **Anatomie entdecken** (`assets/knie-haupt.jpg`): Interaktives Hauptpräparat in Dreiviertelansicht mit direkt anwählbaren Strukturen (Oberschenkelknochen, Schienbein & Wadenbein, Kniescheibe, Gelenkknorpel, Innen- & Außenmeniskus, Kreuzbänder, Seitenbänder, Muskeln & Sehnen), klarer Unterscheidung zwischen **Sehnen** und **Bändern** sowie einer Zuordnungsübung mit sofortiger Rückmeldung.
2. **Bewegung verstehen** (`assets/knie-seite.jpg` + `src/motion-view.js`): Dynamische seitliche Funktionsdarstellung in derselben warmen Material- und Farbsprache (stufenlos beug- und streckbar von `0°` bis `100°` direkt am Unterschenkel, per Regler oder über Alltagsstellungen wie Stehen, Treppe, Kniebeuge, Landung abfedern und Bein frei anheben). Verdeutlicht Gegenspielerprinzip, Sehnenzug, Gleitbahn der Kniescheibe, Bandstabilisierung und das kombinierte **Roll-Gleit-Spiel** sowie den Vergleich zum statischen Seitenpräparat (`0°`).
3. **Belastung und Menisken** (`assets/knie-meniskus.jpg` + `src/load-view.js`): Aufsicht auf das Schienbeinplateau mit anwählbaren Strukturen, berechneter Druckzonen-Überlagerung und gekoppeltem Keil-Querschnitt-Schema. Zeigt den Zusammenhang $p = F / A$ beim Verändern von Belastungskraft $F$ (Alltagsbeispiele für eine 60-kg-Modellperson) und Kontaktfläche $A$ – bewusst ohne ungesicherte medizinische Grenzwerte.

Zusätzlich stehen an jeder Station interaktive **„Stimmt das?“-Karten** (mit direktem Sprung zur passenden Modell-Einstellung) sowie ein einblendbarer Hinweis zu den **Modellgrenzen** bereit.

## Projektstruktur
- `index.html`, `style.css`, `main.js` – Anwendungsoberfläche und Ablaufsteuerung
- `src/biomechanics.mjs` – reiner Rechenkern für Roll-Gleit-Kinematik, Patellabahn und Lastverteilung ($p = F / A$)
- `src/content.mjs` – didaktische Inhalte, Ankerkoordinaten, Übungen und „Stimmt das?“-Karten
- `src/anatomy-view.js`, `src/motion-view.js`, `src/load-view.js` – Darstellung und Interaktion der drei Stationen
- `assets/` – die drei zugeordneten Präparat-Illustrationen (`knie-haupt.jpg`, `knie-seite.jpg`, `knie-meniskus.jpg`)
- `tests/biomechanics.test.mjs` – automatisierte Prüfungen der kinematischen und physikalischen Berechnungen
- `tests/modell-3d.test.mjs` – misst am 3D-Modell Gelenkkontakt, Band- und Sehnenlängen und den ruhigen Verlauf der Beugung
- `AUFTRAG.md`, `RECHERCHE.md`, `DESIGN.md` – Projektdokumentation

## Tests
```bash
node tests/biomechanics.test.mjs
node tests/modell-3d.test.mjs
```

## Hinweise
Die drei Präparatansichten sind KI-generierte schematische Illustrationen, keine medizinischen Aufnahmen. Alle Berechnungen sind didaktische Modelle und ersetzen keine medizinische Diagnostik.

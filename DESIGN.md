# Designsystem – Das Kniegelenk (Anatomisches Präparat)

**Grundlage:** Lernmodell-Designsystem „Anatomisches Präparat“ (Referenz: `modellauge-3d` / Das Auge, Version 1.0).  
Die Anwendung ist gestalterisch, typografisch und funktional unmittelbar als Teil derselben naturwissenschaftlichen Modellsammlung erkennbar.

## 1. Leitidee
Das Kniegelenk erscheint als ruhiges, sorgfältig ausgeleuchtetes anatomisches Lehrpräparat auf warmem, hellem Papiergrund. Die Oberfläche hält sich wie ein Ausstellungsetikett zurück: keine Dashboard-Kacheln, keine Website-Navigation, keine dekorativen Effekte. Jede Farbe, Linie und Bewegung dient der fachlichen Unterscheidung.

## 2. Farbpalette & Materialität

| Rolle | Token | Wert | Verwendung |
|---|---|---|---|
| Papier | `--paper` | `#F6EEE5` | Grundfläche |
| Lichtmitte | — | `#FFF8ED` | Sanfte radiale Aufhellung hinter dem Exponat |
| Papierrand | — | `#EDE0D0` | Leichte Randabdunkelung |
| Tinte | `--ink` | `#282725` | Haupttext, Überschriften |
| Sekundärtext | `--muted` | `#6D625A` | Hinweise, Bildunterschriften, Einheiten |
| Petrol | `--teal` | `#086C68` | Aktive Zustände, primäre Aktionen, Auswahl |
| Tiefpetrol | `--deep` | `#07534F` | Beschriftung auf hellen Bedienelementen |
| Trennlinie | `--line` | `#C5B7A5` | Ruhige Trennregeln statt schwerer Rahmen |
| Helle Fläche | `--white` | `#FFFAF4` | Dialoge, kompakte Info- und Kartenflächen |
| Fokusring | `--focus` | `#BA6A13` | Tastaturfokus (`3 px`, `3 px` Abstand) |

**Anatomische Materialfarben (abgeleitet aus den Knie-Illustrationen):**
- **Knochen (Femur, Tibia, Fibula, Patella):** `#E7D4B1` bis `#B89769`
- **Gelenkknorpel & Menisken:** `#DFECEF` bis `#9BB2BF` (perlmutt-kühl)
- **Skelettmuskulatur (Strecker & Beuger):** `#C56854` bis `#8C392B` (warmes Geweberot, bei aktiver Anspannung vertieft)
- **Sehnen & Bänder:** `#EFE8DC` bis `#C4B39D` (faserig-hell; Kraftübertragung an Sehnen in Ocker `#B86B1E`, Bandspannung in Petrol `#086C68` / Dunkelbraun `#533E2A`)
- **Druck- und Lastverteilung (Station 3):** Sanfte Petrol-Töne bei niedriger Flächenpressung → warmes Ocker/Terrakotta `#B55B24` / `#883B32` bei konzentrierter hoher Flächenpressung (immer zusätzlich über Zahlenwert, Faktor und Flächenkontur kodiert – nie allein über Farbe).

Hintergrund exakt nach Referenz:  
`radial-gradient(ellipse at 42% 38%, #fff8ed 0, #f6eee5 55%, #ede0d0 100%)`.

Die Gemini-Illustrationen liegen über `mix-blend-mode: multiply` und weiche Randintegration nahtlos auf dem Papiergrund, sodass kein rechteckiger Bildkasten entsteht.

## 3. Typografie
- **UI & Leitfrage:** `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`, Basis `16 px / 1.45`.
- **Hauptfrage (`h1`):** `clamp(1.5rem, 2.6vw, 2.25rem)`, Gewicht `760`, Zeilenhöhe `1.12`, Laufweite `-0.03em`. Pro Station genau eine sachliche Frage.
- **Sammlungstitel & Fachüberschriften (`h2`):** `Georgia, serif`, fett; unter dem Titel der kurze Petrolstrich (`52 × 5 px`, mobil `40 × 4 px`).
- **Zahlenwerte & Einheiten:** `font-variant-numeric: tabular-nums`, Petrol/Tiefpetrol.
- Flattersatz mit `hyphens: auto`; `text-wrap: pretty` erst ab Tablet-Breite, am Smartphone normaler Umbruch.

## 4. Layout, Raster & Navigation
- **Abstandsraster:** ausschließlich `4, 8, 12, 16, 24, 32, 48 px`.
- **App-Rahmen:** `max-width: 1550 px`, Außenabstand `16 px` bis `48 px` (inkl. `safe-area-inset`).
- **Kopfzeile (`.top`):** links Sammlungstitel „Das Kniegelenk“ mit Petrolstrich; rechts kompakte Aktionsleiste (`Modellgrenzen`, `Lernweg`, `Zurücksetzen`, `‹ Zurück`, `Weiter: … ›`). Kein klassischer Website-Header.
- **Bühne & Steuerung:** zweispaltig am Desktop/iPad quer (`minmax(0, 1fr) 280px` bzw. `260px` ab `1000 px`), ab `920 px` einspaltig (Exponat zuerst, Steuerung unmittelbar darunter, zwischen `701` und `920 px` in zwei Spalten).
- **Lernweg:** aufrufbares Menü (`#lesson-nav`) plus lineare Weiter-/Zurück-Schritte im Kopf und am Seitenende.
- **Im Modell gezeigt:** Sachaussagen zu Fehlvorstellungen unter dem Modell der jeweiligen Station, je mit Knopf, der den passenden Modellzustand herstellt. Keine Übungen, kein Quiz.

## 5. Bedienbarkeit, Barrierefreiheit & Mobilverhalten
- Alle klick- und tippbaren Bedienelemente (Knöpfe, Auswahllisten, Schieberegler, Zusammenfassungen, interaktive Pins) haben mindestens `44 px` Höhe/Trefferfläche.
- Tastaturbedienung für alle Ansichten, Pins, Regler, das direkte Ziehen im Bewegungsmodell (`ArrowLeft`/`ArrowRight` am Unterschenkel-Griff), Übungen, Karten und Dialoge.
- Sichtbarer Fokus überall (`outline: 3px solid #ba6a13; outline-offset: 3px`).
- `prefers-reduced-motion: reduce`: alle Übergänge und automatischen Bewegungen werden angehalten bzw. in klare Einzelschritte überführt.
- Kein Scroll-Lock: `touch-action: manipulation` als Standard, `touch-action: pan-y` über Grafiken, `touch-action: none` nur auf dem Ziehpunkt im Bewegungsmodell und auf dem frei drehbaren 3D-Modell.
- Geprüfte Ansichten: Smartphone (`390 × 844`), iPad hoch (`820 × 1180`), iPad quer (`1180 × 820`) und Desktop (`1366 × 860`).

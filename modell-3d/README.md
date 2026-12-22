# 3D-Modell: Menschliches Kniegelenk (Rechtes Knie, 0°–100°)

Dieses Paket enthält das vollständig bearbeitbare Blender-Projekt, das optimierte animierte glTF/GLB-Modell für Three.js sowie die Struktur- und Lizenzdokumentation zur direkten Integration in die naturwissenschaftliche Lernmodellsammlung (Sekundarstufe I, Stilreferenz: `modellauge-3d` & `DESIGN.md`).

## Enthaltene Dateien

| Datei | Beschreibung |
|---|---|
| `knie.blend` | Vollständiges, in Kollektionen (`00_Rig_Steuerung` bis `99_Studio_Vorschau`) organisiertes Blender-Projekt inkl. gepackter Texturen, prozeduraler Shader-Bibliothek (`PROC_Anatomie_*`) und Studio-Vorschausetup |
| `knie.glb` | Mobiloptimiertes glTF-2.0-Modell (**5,97 MB**, **53.240 Dreiecke**, **22 separat adressierbare Meshes**, **1 synchronisierter Animations-Clip**, keine externen Erweiterungen/Draco nötig) |
| `knie-vorschau.png` | Gerenderte Vergleichsansicht (1800 × 1200 px, Cycles) in Dreiviertelperspektive auf dem warmen Papiergrund (`#F6EEE5`) |
| `strukturen.json` | Maschinell lesbare Zuordnung aller 22 Objekt-IDs, deutschen und lateinischen Bezeichnungen, Gruppen, Materialien und Bewegungsverhalten |
| `README.md` | Diese technische Übergabedokumentation |
| `bewegung.py` | Blender-Skript, das die Beugung aus der Form der Gelenkflächen berechnet und `knie.blend` sowie `knie.glb` schreibt |
| `LIZENZEN.md` | Vollständiger Quellen- und Lizenznachweis (Z-Anatomy / BodyParts3D, CC BY-SA 4.0) |

---

## Koordinatensystem, Ausrichtung & Maßstab (`knie.glb`)

- **Anatomische Seite:** Rechtes menschliches Kniegelenk (Wadenbein links im Bild bei Vorderansicht, identisch zu `assets/knie-haupt.jpg` und `assets/knie-meniskus.jpg`).
- **glTF-Achsen (Standard Y-up):**
  - `+Y` = oben (superior / kranial)
  - `+Z` = vorn (anterior / Kniescheibenseite — zeigt direkt zur Standard-Three.js-Kamera auf `+Z`)
  - `-X` = außen (lateral / Wadenbeinseite)
  - `+X` = innen (medial / Innenbandseite)
- **Ursprung `(0, 0, 0)`:** Im zentralen Gelenkspalt zwischen Oberschenkelrollen und Schienbeinplateau.
- **Maßstab:** `1 Einheit = 10 cm` (Gesamthöhe des Präparatausschnitts ca. `2,55` Einheiten von `Y = -1,10` bis `Y = +1,45`, Breite ca. `0,95` Einheiten). Dadurch liegt das Modell im selben günstigen WebGL-Tiefenpufferbereich wie `modellauge-3d` (Kameraabstand ca. `5,5–8,5` Einheiten, `near = 0.1`, `far = 100`).

---

## Animation & Steuerung per Einzelregler (Three.js)

Alle Bewegungszustände — Roll-Gleit-Kinematik von Schien- und Wadenbein, asymmetrisches Rückwärtsgleiten der Menisken, Patellabahn mit konstanter Länge des Patellabands, Sehnenumlenkung, Muskelverkürzung/-dehnung sowie stellungsabhängige Bandspannung — sind in **einem einzigen synchronisierten AnimationClip** zusammengefasst:

- **Clip-Name:** `Kniebeugung_0_100` (`gltf.animations[0]`)
- **Dauer:** `3.333 s` (Frames `0` bis `100` bei `30 fps`, linear `1 Frame = 1°`)
- **Winkelbereich:** `0°` (vollständige Streckung) bis `100°` (Beugung)
- **Enthaltene Kanäle:** 345 synchronisierte Kanäle für 115 Armature-Joints; Bänder, Sehnen und Muskeln laufen über Knochenketten, Morph Targets gibt es keine

### Bewegung neu berechnen

`bewegung.py` geht immer von der Ausgangsform aus Commit `fd25933` aus, nicht von der aktuellen `knie.blend`:

```sh
git show fd25933:modell-3d/knie.blend > /tmp/knie-ausgang.blend
blender --background /tmp/knie-ausgang.blend --python modell-3d/bewegung.py -- <Zielordner>
node tests/modell-3d.test.mjs <Zielordner>/knie.glb --bericht
```

Danach `knie.glb` nach `modell-3d/` und `assets-3d/` sowie `knie.blend` nach `modell-3d/` kopieren. Der Test misst Knorpel- und Meniskuskontakt, Band- und Sehnenlängen und den ruhigen Verlauf von 0° bis 100°.

- Das Schienbein liegt über den ganzen Weg an den Oberschenkelrollen an (Knorpelspalt höchstens 1 mm).
- Die Kniescheibe gleitet in der Gleitrinne, das Patellaband behält seine Länge.
- Sehnen behalten ihre Länge, die Muskeln darüber dehnen oder verkürzen sich. Ihr angeschnittenes oberes Ende gleitet dabei ein Stück mit.
- Schienbeinknorpel und Menisken sind gegenüber der Ausgangsform leicht angepasst, damit innen und außen Kontakt besteht.

### Beispiel: Stufenlose Winkelsteuerung in Three.js

```js
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
loader.load('./modell-3d/knie.glb', (gltf) => {
  const kneeRoot = gltf.scene;
  scene.add(kneeRoot);

  // Einzelner AnimationMixer für den kombinierten 0°-100°-Clip
  const mixer = new THREE.AnimationMixer(kneeRoot);
  const clip = THREE.AnimationClip.findByName(gltf.animations, 'Kniebeugung_0_100') || gltf.animations[0];
  const action = mixer.clipAction(clip);
  action.play();
  action.paused = true;

  // Direktes Ansteuern eines beliebigen Beugewinkels (0..100 Grad)
  function setFlexionAngle(angleDeg) {
    const clamped = Math.max(0, Math.min(100, angleDeg));
    const t = (clamped / 100) * clip.duration;
    action.time = t;
    mixer.update(0); // Aktualisiert sofort Bones und SkinnedMeshes
  }

  setFlexionAngle(0);
});
```

---

## Einzelstrukturen auswählen, hervorheben, transparent schalten & ausblenden

Alle 22 Strukturen sind im Szenengraphen eindeutig über ihre ID aus `strukturen.json` adressierbar (`kneeRoot.getObjectByName(id)`).

- **Formstabile Meshes (10 Stück, direkt an Knochen-Joints gebunden):** `oberschenkelknochen`, `schienbein`, `wadenbein`, `kniescheibe`, `gelenkknorpel_oberschenkel`, `gelenkknorpel_schienbein`, `gelenkknorpel_kniescheibe`, `innenmeniskus`, `aussenmeniskus`, `hoffa_fettkoerper`.
- **Verformbare SkinnedMeshes (12 Stück):** `vorderes_kreuzband`, `hinteres_kreuzband`, `inneres_seitenband`, `aeusseres_seitenband`, `querband`, `quadrizepssehne`, `patellaband`, `beugesehne_aussen`, `beugesehne_innen`, `streckmuskulatur`, `beugemuskulatur`, `wadenmuskel`.

### Wichtig für GPU-Speicher auf iPad Safari (Material-Kloning)

Im GLB teilen sich die 22 Meshes nur **7 Materialien** (`MAT_Anatomie_*`) und **6 Textur-Atlanten** (18 Texturen, 4,13 MB). Wenn ein einzelnes Objekt hervorgehoben oder halbtransparent geschaltet werden soll, sollte sein Material beim Laden einmalig geklont werden (`mesh.material = mesh.material.clone()`): Three.js teilt dabei automatisch die GPU-Textur-Handles (`map`, `normalMap`, `roughnessMap`, `aoMap`) ohne zusätzlichen VRAM-Verbrauch, während `opacity`, `transparent` und `emissive` unabhängig pro Struktur gesteuert werden können.

```js
// Empfohlene Vorbereitung direkt nach dem Laden (0 zusätzlicher Textur-VRAM):
const structureMeshes = new Map();
kneeRoot.traverse((obj) => {
  if (obj.isMesh) {
    obj.material = obj.material.clone();
    obj.userData.baseEmissive = obj.material.emissive.clone();
    obj.userData.structureId = obj.name;
    structureMeshes.set(obj.name, obj);
  }
});

// Beispiel: Hervorheben im DESIGN.md-Petrol (#086C68)
function highlightStructure(id, active) {
  const mesh = structureMeshes.get(id);
  if (!mesh) return;
  mesh.material.emissive.setHex(active ? 0x086c68 : 0x000000);
  mesh.material.emissiveIntensity = active ? 0.32 : 0.0;
}

// Beispiel: Ausblenden / Röntgen-Transparenz (z. B. Muskeln & Femur für Meniskus-Aufsicht)
function setStructureOpacity(id, opacity) {
  const mesh = structureMeshes.get(id);
  if (!mesh) return;
  mesh.visible = opacity > 0.02;
  mesh.material.transparent = opacity < 0.99;
  mesh.material.opacity = opacity;
  mesh.material.depthWrite = opacity >= 0.99;
  mesh.material.needsUpdate = true;
}
```

> **Hinweis zu `aoMap` & WebGL-Beleuchtung:** Die Ambient Occlusion wurde rein objektintern (`only_local = True`) gebacken. Beim Ausblenden einzelner Strukturen (z. B. Patellaband oder Oberschenkelknochen für die Meniskusansicht) oder bei 90°-Beugung entstehen daher **keine** dunklen Geisterschatten auf darunterliegenden Knochen.

---

## Materialien & Wiederverwendbare Bibliothek

In `knie.blend` liegen zwei sauber getrennte Materialebenen (alle mit `Fake User` gesichert, um sie über *File → Append* direkt in künftige anatomische Modelle wie Schulter, Wirbelsäule oder Herz zu übernehmen):

1. **Prozedurale Master-Shader (`PROC_Anatomie_*`):** Vollständig auflösungsunabhängige Blender-Node-Bäume zum Anpassen und Neu-Backen für neue Modelle:
   - `PROC_Anatomie_Knochen` (Elfenbein `#E7D4B1`–`#B89769`, schaftparallele Kortikalismaserung + epiphysäre Nährporen + warme Furchen-AO)
   - `PROC_Anatomie_Gelenkknorpel` (Perlmutt-blaugrau `#DFECEF`–`#9BB2BF`, feuchter hyaliner Glanz, Roughness `0,14–0,22`)
   - `PROC_Anatomie_Meniskus` (Faserknorpel mit konzentrischen Ringfasern, Roughness `0,25–0,36`)
   - `PROC_Anatomie_Muskulatur` (entsättigtes Terrakotta `#C56854`–`#8C392B` mit Faserbündel-Relief und gefiedertem Sehnenübergang an `UV.y → 0`)
   - `PROC_Anatomie_Sehne_Band` (seidiges Cremeweiß `#EFE8DC`–`#C4B39D` mit paralleler Kollagenfaser-Struktur)
   - `PROC_Anatomie_Fettgewebe` (gelapptes, warm-cremegelbes Fettgewebe für den Hoffa-Fettkörper)
2. **Exportierte PBR-Materialien (`MAT_Anatomie_*`):** Standard-glTF-2.0-Principled-BSDF-Materialien (`Metallic = 0`) mit gepacktem ORM-Kanal (`R = Occlusion`, `G = Roughness`, `B = Metallic`) und Normal-Map.

### Empfohlene Three.js-Beleuchtung (passend zu `knie-vorschau.png` & `DESIGN.md`)

```js
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.outputColorSpace = THREE.SRGBColorSpace;

scene.add(new THREE.HemisphereLight(0xfff8ed, 0xd9c7b2, 0.95));

const key = new THREE.DirectionalLight(0xfff7ec, 1.55);
key.position.set(-4.2, 4.8, 5.0);
scene.add(key);

const fill = new THREE.DirectionalLight(0xfff3e4, 0.55);
fill.position.set(4.8, 1.5, 2.8);
scene.add(fill);

const rim = new THREE.DirectionalLight(0xf2f8ff, 0.72);
rim.position.set(1.5, 3.2, -4.6);
scene.add(rim);
```

---

## Performance-Profil (Zielplattform: iPad 10. Gen / A14, Safari)

| Kennzahl | Zielwert | Erreichter Wert (`knie.glb`) |
|---|---|---|
| Dateigröße GLB | 3–8 MB | **5,97 MB** |
| Dreiecke gesamt | mobiloptimiert | **53.240** |
| Draw Calls (Meshes) | niedrig | **22** (10 rigid, 12 skinned) |
| Texturen | 1024 / 2048 px | **18** (Knochen-Albedo 2048 px; übrige 1024 / 512 px; gesamt 4,13 MB) |
| Erforderliche glTF-Extensions | keine / minimal | **0** (reines Core glTF 2.0, sofort offline ladbar) |
| Max. Bone-Einflüsse / Vertex | ≤ 4 | **≤ 3** (115 Joints insgesamt) |

---

## Modellgrenzen & didaktische Vereinfachungen

1. **Bewegungsbereich 0°–100°:** Das 3D-Modell bildet den zentralen didaktischen Beuge- und Streckbereich (`0°` Stand bis `100°` Kniebeuge) mit kombinierter Roll-Gleit-Bewegung und leichter terminaler Schlussrotation ab. Tiefe Hockbeugung (> 90°) und aktive Rotationsbewegungen im gebeugten Zustand sind bewusst nicht als separate Freiheitsgrade umgesetzt.
2. **Qualitative Bandspannung & Muskelform:** Die Entspannung der Seitenbänder in Beugung, das Spannen des hinteren Kreuzbands und die Verkürzung/Verdickung bzw. Dehnung der Muskulatur veranschaulichen biologische Prinzipien (Gegenspielerprinzip, passive Bandführung) qualitativ und ersetzen keine patientenspezifische Finite-Elemente- oder Mehrkörper-Biomechaniksimulation.
3. **Präparatausschnitt:** Für die klare Erkennbarkeit der Binnenstrukturen (Knorpel, Menisken, Kreuzbänder) wurden Gelenkkapsel, Schleimbeutel (Bursae), Blutgefäße, Nerven und Haut bewusst weggelassen; Knochen- und Muskelenden sind sauber als Lehrpräparat angeschnitten.
4. **Hände/Seite:** Dargestellt ist durchgängig ein **rechtes** Kniegelenk. Eine seitliche Standardansicht von außen (`-X`) zeigt die Kniescheibe rechts und das Wadenbein links; soll in der Web-App exakt die Blickrichtung von `assets/knie-seite.jpg` (Kniescheibe links) genutzt werden, entspricht dies der medialen Seitenansicht (`+X`) oder einer gespiegelten Referenzdarstellung.

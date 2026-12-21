# Quellen- und Lizenzdokumentation – 3D-Kniegelenk

Stand: 21.12.2026

Dieses 3D-Anatomiemodell (`knie.blend`, `knie.glb`, `knie-vorschau.png`) kombiniert geprüfte, frei lizenzierte anatomische Knochengrundlagen aus **Z-Anatomy / BodyParts3D** mit eigens neu konstruierten Gelenk-, Band-, Sehnen- und Muskelgeometrien, prozeduralen/gebackenen Lehrbuch-Texturen sowie einer neu entwickelten 0°–90°-Beugemechanik.

---

## 1. Verwendete externe 3D-Quellen

### Z-Anatomy – The libre 3D atlas of anatomy
- **Repository:** <https://github.com/Z-Anatomy/Models-of-human-anatomy>
- **Verwendete Datei:** `Z-Anatomy.zip` → `Z-Anatomy/Startup.blend` (Abrufdatum: 21.12.2026, Stand vor 2027)
- **Lizenz:** **Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)**  
  (<https://creativecommons.org/licenses/by-sa/4.0/>)
- **Geprüfte Lizenzbedingungen:** Laut `Readme.md` und dem referenzierten Lizenzdokument `Z-LICENSE` stehen alle vor 2027 veröffentlichten Inhalte und Modelle von Z-Anatomy unter **CC BY-SA 4.0** (freie Nutzung, Bearbeitung und Weitergabe bei Namensnennung und Weitergabe von Bearbeitungen unter derselben Lizenz CC BY-SA 4.0). Die in Z-Anatomy gesondert als nicht-kommerziell (`CC BY-NC-*`) gekennzeichneten Teilmodelle (*Inner Ear* und *Kidney*) wurden **nicht** verwendet.
- **Konkret genutzte Objekte aus `Startup.blend`:**
  - `Femur.r` → gekürzte, verfeinerte und neu texturierte Basis für `oberschenkelknochen` sowie Ausgangsfläche der Knorpelgrenzen für `gelenkknorpel_oberschenkel`
  - `Tibia.r` → gekürzte, verfeinerte und neu texturierte Basis für `schienbein`
  - `Fibula.r` → gekürzte, verfeinerte und neu texturierte Basis für `wadenbein`
  - `Patella.r` → neu positionierte, verfeinerte und neu texturierte Basis für `kniescheibe` sowie Ausgangsfläche für `gelenkknorpel_kniescheibe`
  - Räumliche Lage- und Ansatzreferenzen aus `Lateral meniscus.r`, `Medial meniscus.r`, `Anterior cruciate ligament.r`, `Posterior cruciate ligament.r`, `Fibular collateral ligament.r`, `Superficial part of tibial collateral ligament.r` und `Transverse ligament of knee.r` (nur als 3D-Koordinatenreferenz; die endgültigen Band-, Sehnen-, Muskel-, Meniskus- und Fettkörper-Meshes wurden für saubere Faserstruktur, sauberes Aufliegen und animationsfähige Topologie vollständig neu aufgebaut)

### Upstream-Ursprung der Knochengeometrien: BodyParts3D
- **Quelle:** **BodyParts3D** – *The Database Center for Life Science (DBCLS)*, Kousaku Okubo et al.  
  (<https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html>)
- **Lizenz:** **CC BY 4.0** / **CC BY-SA 2.1 Japan** (gemäß Z-Anatomy-Attributionsangaben in `Z-LICENSE` und `Readme.md`)

---

## 2. Eigenständig neu erstellte Bestandteile

Folgende Bestandteile wurden vollständig neu erstellt und werden – zur vollständigen Kompatibilität mit der ShareAlike-Bedingung der verwendeten Z-Anatomy-Knochengrundlagen – ebenfalls unter **CC BY-SA 4.0** bereitgestellt:

- Neu konstruierte, keilförmig auf das Schienbeinplateau eingepasste Menisken (`innenmeniskus`, `aussenmeniskus`) sowie Schienbein-Knorpelauflagen (`gelenkknorpel_schienbein`)
- Neu konstruierte faserige Bänder (`vorderes_kreuzband`, `hinteres_kreuzband`, `inneres_seitenband`, `aeusseres_seitenband`, `querband`)
- Neu konstruierte Sehnen (`quadrizepssehne`, `patellaband`, `beugesehne_aussen`, `beugesehne_innen`)
- Neu konstruierte Muskelbäuche (`streckmuskulatur`, `beugemuskulatur`, `wadenmuskel`) und Hoffa-Fettkörper (`hoffa_fettkoerper`)
- Prozedurale Shader-Bibliothek (`PROC_Anatomie_*`), UV-Atlanten und alle 18 gebackenen PBR-Texturen (Albedo, Normal, ORM)
- Armature-Rig (`Armature_Knie`), Shape Keys und die biomechanisch-didaktische 0°–90°-Animation (`Kniebeugung_0_90`)
- Begleitdateien (`strukturen.json`, `README.md`, `knie-vorschau.png`)

---

## 3. Pflichthinweis für die Integration in die Webanwendung

Bei Veröffentlichung oder Weitergabe von `knie.glb`, `knie.blend`, `knie-vorschau.png` oder darauf basierenden Lernanwendungen ist folgende Quellen- und Lizenzangabe (z. B. im Dialog *Modellgrenzen / Quellen* und in der Projekt-README) aufzuführen:

> **3D-Kniegelenk (Lizenz: CC BY-SA 4.0):** Knochengrundlagen abgeleitet aus *Z-Anatomy – The libre 3D atlas of anatomy* (Gauthier Kervyn et al., CC BY-SA 4.0, <https://github.com/Z-Anatomy/Models-of-human-anatomy>) auf Basis von *BodyParts3D* (The Database Center for Life Science, CC BY 4.0 / CC BY-SA 2.1 Japan). Erweiterung, Weichteilrekonstruktion, Texturierung und 0°–90°-Animation für die naturwissenschaftliche Modellsammlung (CC BY-SA 4.0).

**Hinweis zur ShareAlike-Klausel (`SA`):** Abgeleitete 3D-Modelle, gerenderte Ansichten und Bearbeitungen dieses Modells müssen unter derselben Lizenz (**CC BY-SA 4.0**) weitergegeben werden.

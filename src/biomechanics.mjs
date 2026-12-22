// Berechnungsmodell für Kinematik (Roll-Gleit-Mechanismus, Muskel-/Bandspannung)
// und vereinfachte Lastverteilung (p = F / A) im Kniegelenk.
// Keine DOM-Abhängigkeiten -> eigenständig testbar in Node.

export const MAX_FLEXION_DEG = 100; // bis zur parallelen Kniebeuge
const CURVE_SPAN_DEG = 130; // Bezugsspanne der Kurven für Muskel- und Bandspannung
export const BODY_MASS_KG = 60;
export const GRAVITY_N_PER_KG = 10; // Sek-I-Rundung: 60 kg -> 600 N Gewichtskraft
export const BODY_WEIGHT_N = BODY_MASS_KG * GRAVITY_N_PER_KG;

export const MIN_FORCE_N = 600; // beidbeiniger Stand, ca. 1× Körpergewicht pro Knie (Kutzner et al. 2010)
export const MAX_FORCE_N = 3000;
export const MIN_AREA_CM2 = 2.0;
export const MAX_AREA_CM2 = 8.0;

// Referenzzustand: beidbeinig stehen (600 N pro Knie) mit voller Meniskus-Auflage (8 cm²)
export const REFERENCE_PRESSURE_N_CM2 = MIN_FORCE_N / MAX_AREA_CM2; // 75 N/cm²

const clamp = (value, min, max) => Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));

// Geometrie-Konstanten für die sagittale Funktionsdarstellung (viewBox 640 × 520)
export const SAGITTAL = {
  condyleCenter: { x: 296, y: 238 },
  condyleRadius: 45,
  jointGap: 10,
  maxContactShiftPx: 20,
  rollDecayRad: 0.72,
  patellaRadius: 60,
  patellarTendonLengthPx: 112,
  tuberosityLocal: { x: -42, y: 46 },
  quadOrigin: { x: 244, y: 38 },
  hamstringOrigin: { x: 374, y: 44 },
  hamstringInsertLocal: { x: 50, y: 36 },
  lclFemur: { x: 304, y: 240 },
  lclFibulaLocal: { x: 38, y: 36 },
  aclFemur: { x: 314, y: 238 },
  aclTibiaLocal: { x: -12, y: 6 },
  pclFemur: { x: 284, y: 246 },
  pclTibiaLocal: { x: 20, y: 10 },
};

export function tibiaLocalToWorld(local, origin, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return {
    x: origin.x + local.x * c + local.y * s,
    y: origin.y - local.x * s + local.y * c,
  };
}

/**
 * Berechnet die vereinfachte sagittale Knie-Kinematik für einen Beugewinkel von 0° bis 100°.
 * @param {number} rawAngleDeg Beugewinkel in Grad (0° = gestreckt, 100° = stark gebeugt)
 * @param {'koerpergewicht'|'frei'} situation Bein trägt das Körpergewicht oder schwingt frei
 */
export function kneeKinematics(rawAngleDeg, situation = 'koerpergewicht') {
  const angleDeg = clamp(rawAngleDeg, 0, MAX_FLEXION_DEG);
  const rad = (angleDeg * Math.PI) / 180;
  const norm = angleDeg / CURVE_SPAN_DEG;

  const { condyleCenter: C, condyleRadius: R, jointGap, maxContactShiftPx, rollDecayRad } = SAGITTAL;

  // Roll-Gleit-Modell: Zu Beginn (0–25°) überwiegt das Rollen (Kontaktpunkt wandert rasch nach hinten),
  // danach dominiert zunehmend das Gleiten, damit der Oberschenkel auf dem Schienbeinplateau bleibt.
  const contactShiftPx = maxContactShiftPx * (1 - Math.exp(-rad / rollDecayRad));
  const pureRollShiftPx = R * rad; // Würde bei 100° fast 80 px wandern und vom Plateau abrollen

  // Momentaner Rollanteil (Verhältnis aus tatsächlicher Kontaktpunkt-Wanderung zu reinem Rollen)
  const rawRollRatio = (maxContactShiftPx / (R * rollDecayRad)) * Math.exp(-rad / rollDecayRad);
  const rollFraction = clamp(rawRollRatio, 0.12, 0.78);
  const glideFraction = 1 - rollFraction;

  // Kontaktpunkt auf Oberschenkelrolle und korrespondierender Ursprung des Schienbeins
  const sinA = Math.sin(rad);
  const cosA = Math.cos(rad);
  const contactFemur = {
    x: C.x + R * sinA,
    y: C.y + R * cosA,
  };
  const contactTibiaWorld = {
    x: C.x + (R + jointGap) * sinA,
    y: C.y + (R + jointGap) * cosA,
  };
  const tibiaOrigin = {
    x: contactTibiaWorld.x - contactShiftPx * cosA,
    y: contactTibiaWorld.y + contactShiftPx * sinA,
  };

  const tuberosity = tibiaLocalToWorld(SAGITTAL.tuberosityLocal, tibiaOrigin, angleDeg);
  const hamstringInsert = tibiaLocalToWorld(SAGITTAL.hamstringInsertLocal, tibiaOrigin, angleDeg);
  const lclFibula = tibiaLocalToWorld(SAGITTAL.lclFibulaLocal, tibiaOrigin, angleDeg);
  const aclTibia = tibiaLocalToWorld(SAGITTAL.aclTibiaLocal, tibiaOrigin, angleDeg);
  const pclTibia = tibiaLocalToWorld(SAGITTAL.pclTibiaLocal, tibiaOrigin, angleDeg);

  // Kniescheibe gleitet auf der gekrümmten Gleitrinne (Kreisbahn um C mit Radius patellaRadius)
  // bei konstanter, zugfester Länge der Kniescheibensehne (Schnitt zweier Kreise).
  const dxCT = tuberosity.x - C.x;
  const dyCT = tuberosity.y - C.y;
  const distCT = Math.max(1, Math.hypot(dxCT, dyCT));
  const r1 = SAGITTAL.patellaRadius;
  const r2 = SAGITTAL.patellarTendonLengthPx;
  const a = clamp((r1 * r1 - r2 * r2 + distCT * distCT) / (2 * distCT), -r1 + 1, r1 - 1);
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const ux = dxCT / distCT;
  const uy = dyCT / distCT;
  // Vektor im Uhrzeigersinn (-uy, +ux) zeigt im SVG stets nach vorn/unten (anterior-inferior)
  const patellaX = C.x + a * ux - h * uy;
  const patellaY = C.y + a * uy + h * ux;
  const patellaNormalAngle = Math.atan2(patellaY - C.y, patellaX - C.x);
  const patella = {
    x: patellaX,
    y: patellaY,
    tiltDeg: (patellaNormalAngle * 180) / Math.PI + 180,
  };

  // Abstand Kniescheiben-Mitte zu Schienbein-Ansatz (konstante Sehnenlänge)
  const patellarTendonLength = Math.hypot(tuberosity.x - patella.x, tuberosity.y - patella.y);

  // Hebelarm der Kniescheibensehne relativ zum Gelenkzentrum (Abstand Punkt C zur Geraden patella->tuberosity)
  const dxT = tuberosity.x - patella.x;
  const dyT = tuberosity.y - patella.y;
  const leverArmPx = patellarTendonLength > 1
    ? Math.abs((C.x - patella.x) * dyT - (C.y - patella.y) * dxT) / patellarTendonLength
    : 0;

  // Muskel-Gegenspieler (Antagonisten), abhängig von der Alltagssituation:
  // - 'koerpergewicht' (Stand, Treppe, Kniebeuge, Landung): Das Körpergewicht beugt das Knie.
  //   Der Oberschenkelstrecker trägt dagegen – er bremst beim Beugen und zieht beim Strecken.
  //   Die Beuger spannen mit an und stabilisieren.
  // - 'frei' (Unterschenkel im Stand nach hinten anheben): Die Beuger heben und halten den Unterschenkel.
  // Die Anspannung hängt nur vom Winkel ab, nicht von der Richtung. Beim Anhalten springt deshalb nichts.
  const quadStretch = norm; // 0 = kurz (gestreckt), 1 = gedehnt (tief gebeugt)
  const hamStretch = 1 - norm; // 1 = gedehnt (gestreckt), 0 = kurz (tief gebeugt)
  const frei = situation === 'frei';
  const quadActivity = frei ? 0.12 : clamp(0.18 + 0.77 * Math.sin(rad * 0.82), 0.18, 0.95);
  const hamActivity = frei ? clamp(0.16 + 0.72 * Math.sin(rad), 0.16, 0.88) : 0.16 + 0.34 * norm;

  // Bandspannungen (0..1):
  // Seitenbänder sind in voller Streckung (0°) maximal gespannt und entspannen sich bei Beugung.
  const collateralTension = clamp(1.0 - 0.62 * Math.pow(norm, 0.75), 0.32, 1.0);
  // Vorderes Kreuzband sichert besonders strecknah und im Mittelbereich gegen Vorwärtsgleiten des Schienbeins.
  const aclTension = clamp(0.88 - 0.24 * Math.sin(Math.PI * norm * 0.85), 0.58, 0.92);
  // Hinteres Kreuzband spannt sich zunehmend bei stärkerer Beugung.
  const pclTension = clamp(0.54 + 0.42 * Math.pow(norm, 1.15), 0.52, 0.96);

  // Relativer Anpressdruck hinter der Kniescheibe steigt bei starker Beugung durch spitzeren Umlenkwinkel
  const patellaPressureRel = 1 + 3.2 * Math.pow(norm, 1.35);

  // Meniskus gleitet beim Beugen mit dem Kontaktpunkt etwas nach hinten
  const meniscusShiftLocal = contactShiftPx * 0.62;

  // Rollen und Gleiten nur qualitativ benennen: Die Anteile stammen aus dem Schema, nicht aus Messungen.
  const [phaseLabel, rollGlideLabel] =
    angleDeg <= 8
      ? ['Gestrecktes Knie', 'Ausgangsstellung']
      : angleDeg <= 32
        ? ['Leicht gebeugt', 'vor allem Rollen']
        : angleDeg <= 80
          ? ['Mittlere Beugung', 'Rollen und Gleiten']
          : ['Tiefe Beugung', 'vor allem Gleiten'];

  const rotationNote =
    angleDeg < 15
      ? 'Seitenbänder gespannt → Knie stabil gesichert, keine Drehung möglich.'
      : 'Seitenbänder etwas lockerer → im gebeugten Knie ist eine leichte Drehung möglich.';

  return {
    angleDeg,
    rad,
    norm,
    contactShiftPx,
    pureRollShiftPx,
    rollFraction,
    glideFraction,
    contactFemur,
    contactTibiaWorld,
    tibiaOrigin,
    patella,
    tuberosity,
    hamstringInsert,
    lclFibula,
    aclTibia,
    pclTibia,
    patellarTendonLength,
    leverArmPx,
    quadStretch,
    hamStretch,
    quadActivity,
    hamActivity,
    collateralTension,
    aclTension,
    pclTension,
    patellaPressureRel,
    meniscusShiftLocal,
    phaseLabel,
    rollGlideLabel,
    rotationNote,
  };
}

/**
 * Berechnet das vereinfachte physikalische Lastverteilungsmodell p = F / A für ein Kniegelenk.
 * Bewusst ohne ungesicherte medizinische Grenzwerte.
 * @param {number} rawForceN Belastungskraft in Newton (600..3000 N)
 * @param {number} rawAreaCm2 Kontaktfläche in cm² (2,0..8,0 cm²)
 */
export function meniscusLoad(rawForceN, rawAreaCm2) {
  const forceN = clamp(rawForceN, MIN_FORCE_N, MAX_FORCE_N);
  const areaCm2 = clamp(rawAreaCm2, MIN_AREA_CM2, MAX_AREA_CM2);

  const pressureNPerCm2 = forceN / areaCm2;
  const bodyWeightFactor = forceN / BODY_WEIGHT_N;
  const areaShare = (areaCm2 - MIN_AREA_CM2) / (MAX_AREA_CM2 - MIN_AREA_CM2); // 0 = stark verkleinert, 1 = voll
  const pressureFactorVsFullArea = MAX_AREA_CM2 / areaCm2; // 1.0 bei 8 cm², 4.0 bei 2 cm²
  const pressureFactorVsStanding = pressureNPerCm2 / REFERENCE_PRESSURE_N_CM2;

  // Normierter Anzeigewert (0..1) für die visuelle Druck-Skala (600/8 = 75 bis 3000/2 = 1500 N/cm²)
  const maxModelPressure = MAX_FORCE_N / MIN_AREA_CM2;
  const pressureRatio = clamp(pressureNPerCm2 / maxModelPressure, 0, 1);
  // Wahrnehmungsangepasste Kurve für sanfte visuelle Abstufung im mittleren Alltagsbereich
  const visualIntensity = clamp(Math.pow(pressureRatio, 0.58), 0.08, 1);

  const distributionLabel =
    areaCm2 >= 6.8
      ? 'Große Auflage durch intakte Menisken'
      : areaCm2 >= 4.2
        ? 'Mittlere Auflage (teilweise verringert)'
        : 'Kleine Auflage · Kraft konzentriert sich auf engem Raum';

  const loadLevelLabel =
    pressureFactorVsStanding <= 1.25
      ? 'Niedriger Modell-Flächendruck'
      : pressureFactorVsStanding <= 4
        ? 'Mittlerer Modell-Flächendruck'
        : pressureFactorVsStanding <= 9
          ? 'Hoher Modell-Flächendruck'
          : 'Sehr hoher Modell-Flächendruck';

  return {
    forceN,
    areaCm2,
    pressureNPerCm2,
    bodyWeightFactor,
    areaShare,
    pressureFactorVsFullArea,
    pressureFactorVsStanding,
    pressureRatio,
    visualIntensity,
    distributionLabel,
    loadLevelLabel,
  };
}

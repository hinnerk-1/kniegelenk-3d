import assert from 'node:assert/strict';
import {
  BODY_WEIGHT_N,
  MAX_AREA_CM2,
  MAX_FLEXION_DEG,
  MAX_FORCE_N,
  MIN_AREA_CM2,
  MIN_FORCE_N,
  kneeKinematics,
  meniscusLoad,
} from '../src/biomechanics.mjs';

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}

check('Kinematik begrenzt Winkel sauber auf 0° bis 130° ohne NaN', () => {
  for (const raw of [-40, 0, 15, 25, 65, 90, 105, 130, 220, Number.NaN]) {
    const k = kneeKinematics(raw);
    assert.ok(k.angleDeg >= 0 && k.angleDeg <= MAX_FLEXION_DEG);
    for (const [key, val] of Object.entries(k)) {
      if (typeof val === 'number') assert.ok(Number.isFinite(val), `${key} muss endlich sein`);
    }
  }
});

check('Roll-Gleit-Verhältnis wechselt von rollbetont (0°) zu gleitbetont (130°)', () => {
  const ext = kneeKinematics(0);
  const mid = kneeKinematics(65);
  const deep = kneeKinematics(130);
  assert.ok(ext.rollFraction > 0.55, 'Bei 0° soll Rollen überwiegen');
  assert.ok(mid.glideFraction > mid.rollFraction, 'Bei 65° soll Gleiten überwiegen');
  assert.ok(deep.glideFraction > 0.8, 'Bei 130° dominiert das Gleiten');
  assert.ok(Math.abs(deep.rollFraction + deep.glideFraction - 1) < 1e-9);
  assert.ok(deep.contactShiftPx > ext.contactShiftPx, 'Kontaktpunkt wandert beim Beugen nach hinten');
  assert.ok(deep.contactShiftPx < deep.pureRollShiftPx * 0.4, 'Durch Gleiten bleibt der Kontaktpunkt auf dem Plateau');
});

check('Kniescheibensehne bleibt über den gesamten Beugebereich nahezu konstant lang', () => {
  const lengths = [];
  for (let a = 0; a <= 130; a += 10) {
    lengths.push(kneeKinematics(a).patellarTendonLength);
  }
  const minL = Math.min(...lengths);
  const maxL = Math.max(...lengths);
  const variation = (maxL - minL) / minL;
  assert.ok(variation < 0.16, `Sehnenlänge schwankt zu stark: ${(variation * 100).toFixed(1)} % (${minL.toFixed(1)}..${maxL.toFixed(1)})`);
});

check('Kniescheibe gleitet beim Beugen nach unten und erhöht ihren Anpressdruck', () => {
  const ext = kneeKinematics(0);
  const deep = kneeKinematics(120);
  assert.ok(deep.patella.y > ext.patella.y + 40, 'Kniescheibe gleitet nach unten');
  assert.ok(deep.patellaPressureRel > ext.patellaPressureRel * 2.5, 'Anpressdruck steigt bei tiefer Beugung');
});

check('Seitenbänder entspannen sich beim Beugen, hinteres Kreuzband spannt an', () => {
  const ext = kneeKinematics(0);
  const bent = kneeKinematics(105);
  assert.ok(ext.collateralTension > bent.collateralTension + 0.35);
  assert.ok(bent.pclTension > ext.pclTension + 0.25);
});

check('Gegenspielerprinzip: Streckbewegung aktiviert Strecker, Beugebewegung aktiviert Beuger', () => {
  const extending = kneeKinematics(50, -1);
  const flexing = kneeKinematics(50, +1);
  assert.ok(extending.quadActivity > extending.hamActivity + 0.5);
  assert.ok(flexing.hamActivity > flexing.quadActivity + 0.3);
});

check('Lastverteilung rechnet exakt p = F / A und skaliert umgekehrt proportional zur Fläche', () => {
  const full = meniscusLoad(1200, 8.0);
  const half = meniscusLoad(1200, 4.0);
  const quarter = meniscusLoad(1200, 2.0);
  assert.equal(full.pressureNPerCm2, 150);
  assert.equal(half.pressureNPerCm2, 300);
  assert.equal(quarter.pressureNPerCm2, 600);
  assert.equal(half.pressureFactorVsFullArea, 2);
  assert.equal(quarter.pressureFactorVsFullArea, 4);
  assert.equal(full.bodyWeightFactor, 1200 / BODY_WEIGHT_N);
});

check('Lastverteilung begrenzt Extrem- und Ungültigkeitswerte ohne Division durch 0', () => {
  const low = meniscusLoad(-100, 0);
  assert.equal(low.forceN, MIN_FORCE_N);
  assert.equal(low.areaCm2, MIN_AREA_CM2);
  assert.ok(Number.isFinite(low.pressureNPerCm2));

  const high = meniscusLoad(99999, 50);
  assert.equal(high.forceN, MAX_FORCE_N);
  assert.equal(high.areaCm2, MAX_AREA_CM2);
  assert.ok(Number.isFinite(high.pressureNPerCm2));
});

console.log(`OK: ${passed} biomechanische & physikalische Prüfungen bestanden.`);

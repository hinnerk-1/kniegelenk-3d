// Prüft die Beugung im ausgelieferten 3D-Modell: Kontakt der Gelenkflächen, Längen der Bänder, ruhiger Verlauf.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAX_FLEXION_DEG } from '../src/biomechanics.mjs';

const datei = process.argv[2] ?? new URL('../assets-3d/knie.glb', import.meta.url);
const strukturen = JSON.parse(readFileSync(new URL('../assets-3d/strukturen.json', import.meta.url), 'utf8'));
const MM = 100; // 1 Einheit im Modell = 10 cm
const MAX_WINKEL = MAX_FLEXION_DEG;

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}

// ---------------------------------------------------------------- GLB lesen
const roh = readFileSync(datei);
const jsonLaenge = roh.readUInt32LE(12);
const gltf = JSON.parse(roh.subarray(20, 20 + jsonLaenge).toString('utf8'));
const bin = roh.subarray(20 + jsonLaenge + 8);
const TYP = { 5121: [1, 'readUInt8'], 5123: [2, 'readUInt16LE'], 5125: [4, 'readUInt32LE'], 5126: [4, 'readFloatLE'] };
const ANZAHL = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function lese(index) {
  const a = gltf.accessors[index];
  const v = gltf.bufferViews[a.bufferView];
  const [groesse, funktion] = TYP[a.componentType];
  const n = ANZAHL[a.type];
  const schritt = v.byteStride ?? groesse * n;
  const start = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const teiler = a.normalized ? { 5121: 255, 5123: 65535 }[a.componentType] : 1;
  return Array.from({ length: a.count }, (_, i) =>
    Array.from({ length: n }, (_, k) => bin[funktion](start + i * schritt + k * groesse) / teiler));
}

// ---------------------------------------------------------------- Rechnen mit Lagen (Spaltenmatrizen wie in glTF)
function matrix(t = [0, 0, 0], [x, y, z, w] = [0, 0, 0, 1], s = [1, 1, 1]) {
  return [
    (1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0,
    2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
    2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0,
    t[0], t[1], t[2], 1,
  ];
}
const mal = (a, b) => Array.from({ length: 16 }, (_, i) => {
  const s = i >> 2, z = i & 3;
  return a[z] * b[4 * s] + a[4 + z] * b[4 * s + 1] + a[8 + z] * b[4 * s + 2] + a[12 + z] * b[4 * s + 3];
});
const auf = (m, [x, y, z]) => [0, 1, 2].map((k) => m[k] * x + m[4 + k] * y + m[8 + k] * z + m[12 + k]);
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const punkt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const laenge = (a) => Math.sqrt(punkt(a, a));

const clip = gltf.animations[0];
const kanaele = clip.channels.map((c) => {
  const s = clip.samplers[c.sampler];
  return { knoten: c.target.node, pfad: c.target.path, zeiten: lese(s.input).flat(), werte: lese(s.output) };
});
const dauer = Math.max(...kanaele.map((k) => k.zeiten.at(-1)));
const eltern = new Map();
gltf.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => eltern.set(c, i)));

function lagen(winkel) {
  const t = (winkel / MAX_WINKEL) * dauer;
  const lokal = gltf.nodes.map((n) => ({ translation: n.translation, rotation: n.rotation, scale: n.scale }));
  for (const { knoten, pfad, zeiten, werte } of kanaele) {
    let i = zeiten.findIndex((z) => z >= t - 1e-6);
    if (i < 0) i = zeiten.length - 1;
    const f = i === 0 ? 1 : Math.min(1, (t - zeiten[i - 1]) / (zeiten[i] - zeiten[i - 1]));
    const vor = werte[Math.max(0, i - 1)];
    // q und -q sind dieselbe Drehung: auf dem kürzeren Weg mischen, wie es glTF vorschreibt
    const s = pfad === 'rotation' && vor.reduce((q, v, k) => q + v * werte[i][k], 0) < 0 ? -1 : 1;
    let w = i === 0 ? werte[0] : werte[i].map((v, k) => vor[k] * (1 - f) + s * v * f);
    if (pfad === 'rotation') w = w.map((v) => v / Math.hypot(...w));
    lokal[knoten][pfad] = w;
  }
  const welt = [];
  const hole = (i) => (welt[i] ??= eltern.has(i)
    ? mal(hole(eltern.get(i)), matrix(lokal[i].translation, lokal[i].rotation, lokal[i].scale))
    : matrix(lokal[i].translation, lokal[i].rotation, lokal[i].scale));
  gltf.nodes.forEach((_, i) => hole(i));
  return welt;
}

const netze = new Map();
gltf.nodes.forEach((n, i) => {
  if (n.mesh === undefined) return;
  const p = gltf.meshes[n.mesh].primitives[0];
  const netz = { knoten: i, punkte: lese(p.attributes.POSITION), uv: lese(p.attributes.TEXCOORD_0), index: lese(p.indices).flat() };
  if (n.skin !== undefined) {
    const skin = gltf.skins[n.skin];
    Object.assign(netz, { gelenke: skin.joints, bind: lese(skin.inverseBindMatrices), joints: lese(p.attributes.JOINTS_0), gewichte: lese(p.attributes.WEIGHTS_0) });
  }
  netze.set(n.name, netz);
});

function form(name, welt) {
  const n = netze.get(name);
  if (!n.gelenke) return n.punkte.map((p) => auf(welt[n.knoten], p));
  const m = n.gelenke.map((g, i) => mal(welt[g], n.bind[i]));
  return n.punkte.map((p, v) => {
    const o = [0, 0, 0];
    n.gewichte[v].forEach((g, k) => {
      if (g > 0) auf(m[n.joints[v][k]], p).forEach((x, a) => (o[a] += g * x));
    });
    return o;
  });
}

// ---------------------------------------------------------------- Abstände und Längen
function naechsterPunkt(p, a, b, c) {
  const ab = minus(b, a), ac = minus(c, a), ap = minus(p, a);
  const d1 = punkt(ab, ap), d2 = punkt(ac, ap);
  if (d1 <= 0 && d2 <= 0) return a;
  const bp = minus(p, b), d3 = punkt(ab, bp), d4 = punkt(ac, bp);
  if (d3 >= 0 && d4 <= d3) return b;
  const cp = minus(p, c), d5 = punkt(ab, cp), d6 = punkt(ac, cp);
  if (d6 >= 0 && d5 <= d6) return c;
  const weg = (q, r, f) => q.map((v, k) => v + r[k] * f);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return weg(a, ab, d1 / (d1 - d3));
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return weg(a, ac, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return weg(b, minus(c, b), (d4 - d3) / (d4 - d3 + d5 - d6));
  const s = 1 / (va + vb + vc);
  return a.map((v, k) => v + ab[k] * vb * s + ac[k] * vc * s);
}

/** Kleinster Abstand und größte Eindringtiefe der Punkte gegenüber einer Fläche, in mm. */
function kontakt(punkte, flaeche, index) {
  const dreiecke = [];
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [flaeche[index[i]], flaeche[index[i + 1]], flaeche[index[i + 2]]];
    const mitte = a.map((v, k) => (v + b[k] + c[k]) / 3);
    dreiecke.push({ a, b, c, mitte, r: Math.max(...[a, b, c].map((q) => laenge(minus(q, mitte)))), n: kreuz(minus(b, a), minus(c, a)) });
  }
  let nah = Infinity, tief = 0;
  for (const p of punkte) {
    let best = 0.12, innen = false; // weiter als 12 mm entfernte Punkte zählen nicht
    for (const d of dreiecke) {
      if (laenge(minus(p, d.mitte)) - d.r >= best) continue;
      const v = minus(p, naechsterPunkt(p, d.a, d.b, d.c));
      const l = laenge(v);
      // Nur wenn der Punkt senkrecht hinter der Fläche liegt, steckt er darin; an Kanten ist das Vorzeichen offen
      if (l < best) [best, innen] = [l, punkt(v, d.n) < -0.95 * l * laenge(d.n)];
    }
    if (innen) tief = Math.max(tief, best);
    else nah = Math.min(nah, best);
  }
  return { spalt: tief > 0 ? 0 : nah * MM, tiefe: tief * MM };
}

/** Mittellinie eines Bandes: Die Texturkoordinate v nummeriert seine Querschnitte. */
function bandlaenge(name, punkte) {
  const ringe = new Map();
  netze.get(name).uv.forEach(([, v], i) => {
    const k = Math.round(v * 1000);
    if (!ringe.has(k)) ringe.set(k, new Map());
    ringe.get(k).set(netze.get(name).punkte[i].map((x) => x.toFixed(4)).join(), punkte[i]);
  });
  const mitten = [...ringe.entries()].sort((a, b) => a[0] - b[0]).map(([, r]) => {
    const q = [...r.values()];
    return [0, 1, 2].map((k) => q.reduce((s, p) => s + p[k], 0) / q.length);
  });
  return mitten.slice(1).reduce((s, p, i) => s + laenge(minus(p, mitten[i])), 0) * MM;
}

const WINKEL = [0, 15, 30, 45, 60, 75, 90, 100];
const stand = new Map(WINKEL.map((w) => [w, lagen(w)]));
const bericht = process.argv.includes('--bericht');

check('Alle 22 Strukturen sind einzeln vorhanden, ein Clip von 0° bis 100°', () => {
  assert.deepEqual([...netze.keys()].sort(), strukturen.strukturen.map((s) => s.id).sort());
  assert.equal(gltf.animations.length, 1);
  assert.equal(clip.name, `Kniebeugung_0_${MAX_WINKEL}`);
  assert.ok(Math.abs(dauer - MAX_WINKEL / 30) < 0.01);
});

for (const [unten, oben, seite, hoechstens] of [
  ['gelenkknorpel_schienbein', 'gelenkknorpel_oberschenkel', 1, 1],
  ['gelenkknorpel_schienbein', 'gelenkknorpel_oberschenkel', -1, 1],
  ['innenmeniskus', 'gelenkknorpel_oberschenkel', 0, 1],
  ['aussenmeniskus', 'gelenkknorpel_oberschenkel', 0, 1],
  ['gelenkknorpel_kniescheibe', 'gelenkknorpel_oberschenkel', 0, 1],
]) {
  const ort = { 1: ' innen', '-1': ' außen', 0: '' }[seite];
  check(`${unten}${ort} liegt von 0° bis 100° am Oberschenkelknorpel an`, () => {
    for (const w of WINKEL) {
      const eigene = form(unten, stand.get(w)).filter((_, i) => seite === 0 || Math.sign(form0(unten)[i][0]) === seite);
      const { spalt, tiefe } = kontakt(eigene, form(oben, stand.get(w)), netze.get(oben).index);
      if (bericht) console.log(`${unten}${ort} ${w}°: Spalt ${spalt.toFixed(2)} mm, Tiefe ${tiefe.toFixed(2)} mm`);
      assert.ok(spalt <= hoechstens, `${w}°: Spalt ${spalt.toFixed(1)} mm`);
      assert.ok(tiefe <= 1.5, `${w}°: dringt ${tiefe.toFixed(1)} mm ein`);
    }
  });
}

function form0(name) {
  form0.speicher ??= new Map();
  if (!form0.speicher.has(name)) form0.speicher.set(name, form(name, stand.get(0)));
  return form0.speicher.get(name);
}

for (const [name, erlaubt] of [
  ['patellaband', 3], ['quadrizepssehne', 3], ['beugesehne_aussen', 3], ['beugesehne_innen', 3],
  ['vorderes_kreuzband', 15], ['hinteres_kreuzband', 15], ['inneres_seitenband', 15], ['aeusseres_seitenband', 15],
]) {
  check(`${name} ändert seine Länge höchstens um ${erlaubt} %`, () => {
    const l = WINKEL.map((w) => bandlaenge(name, form(name, stand.get(w))));
    const spanne = (Math.max(...l) / Math.min(...l) - 1) * 100;
    if (bericht) console.log(`${name}: ${l.map((x) => x.toFixed(1)).join(' ')} mm, Spanne ${spanne.toFixed(1)} %`);
    assert.ok(spanne <= erlaubt, `${spanne.toFixed(1)} %`);
  });
}

check('Kein Punkt springt: Die Bewegung verläuft ohne Rucke', () => {
  const schritte = Array.from({ length: 34 }, (_, i) => lagen(i * 3));
  let groesster = [0];
  for (const name of netze.keys()) {
    const f = schritte.map((w) => form(name, w));
    for (let i = 1; i < 33; i++) {
      for (let v = 0; v < f[0].length; v += 5) {
        const ruck = Math.hypot(...[0, 1, 2].map((k) => f[i - 1][v][k] - 2 * f[i][v][k] + f[i + 1][v][k])) * MM;
        if (ruck > groesster[0]) groesster = [ruck, name, i * 3];
      }
    }
  }
  if (bericht) console.log(`Größte Wegänderung zwischen zwei 3°-Schritten: ${groesster[0].toFixed(2)} mm (${groesster[1]}, ${groesster[2]}°)`);
  assert.ok(groesster[0] < 1.5, `${groesster[1]} bei ${groesster[2]}°: ${groesster[0].toFixed(2)} mm`);
});

console.log(`OK: ${passed} Prüfungen der 3D-Bewegung bestanden.`);

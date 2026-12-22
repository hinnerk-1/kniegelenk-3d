// Dynamische sagittale Funktionsdarstellung (Station 2: Bewegung verstehen)
// Umrisse und Farben sind am Seitenpräparat (assets/knie-seite.jpg) abgenommen: 1 Bildpunkt = 0,25 Einheiten.
// Muskeln und Sehnen sind durchgehende Faserbündel, die am Knochen entspringen und ansetzen.

import { MAX_FLEXION_DEG, SAGITTAL, kneeKinematics, tibiaLocalToWorld } from './biomechanics.mjs';

const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

function mixColor(hexA, hexB, t) {
  const channel = (hex, i) => parseInt(hex.slice(i, i + 2), 16);
  const c = [1, 3, 5].map((i) => Math.round(channel(hexA, i) + (channel(hexB, i) - channel(hexA, i)) * t));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

const pathOf = (points) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

// Glatte Kurve durch alle Stützpunkte (Catmull-Rom), gleichmäßig abgetastet
function sampleCurve(points, count) {
  const at = (i) => points[Math.max(0, Math.min(points.length - 1, i))];
  const samples = [];
  for (let n = 0; n <= count; n++) {
    const f = (n / count) * (points.length - 1);
    const i = Math.min(points.length - 2, Math.floor(f));
    const t = f - i;
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    samples.push([0, 1].map((k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t
      + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t
      + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t)));
  }
  return samples;
}

function widthAt(keys, t) {
  for (let i = 1; i < keys.length; i++) {
    if (t > keys[i][0]) continue;
    const f = (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]);
    return keys[i - 1][1] + (keys[i][1] - keys[i - 1][1]) * f * f * (3 - 2 * f);
  }
  return keys.at(-1)[1];
}

const TENDON_COLOR = '#e9e0d8';
const SAMPLES = 26;

/**
 * Faserbündel aus Muskel und Sehne. Der Farbverlauf in Längsrichtung geht vom Muskel in die Sehne über,
 * Licht und Schatten quer dazu machen den Strang rund.
 */
function createBundle(parent, defs, id, { fibers = 9, muscle = true, seam = false, edge = '#8b5a4c' } = {}) {
  const gradient = el('linearGradient', { id, gradientUnits: 'userSpaceOnUse' });
  const stops = Array.from({ length: 4 }, () => gradient.appendChild(el('stop')));
  defs.append(gradient);
  const group = el('g');
  const body = el('path', { fill: `url(#${id})`, stroke: edge, 'stroke-width': 1.2, 'stroke-linejoin': 'round' });
  group.append(body);
  const shades = [
    [-1, -0.7, '#5b2418', 0.16], [-0.5, -0.05, '#fff4ea', 0.2], [0.45, 1, '#5b2418', 0.12], [0.74, 1, '#5b2418', 0.18],
  ].map(([from, to, fill, opacity]) => {
    const node = el('path', { fill, 'fill-opacity': opacity });
    group.append(node);
    return { from, to, node };
  });
  const lines = Array.from({ length: fibers }, (_, i) => {
    const node = el('path', {
      fill: 'none',
      stroke: i % 2 ? '#fff1e6' : '#7a3425',
      'stroke-opacity': i % 2 ? 0.34 : 0.26,
      'stroke-width': 0.9,
    });
    group.append(node);
    return { u: -0.86 + (1.72 * (i + 0.5)) / fibers, node };
  });
  const seamLine = seam ? el('path', { fill: 'none', stroke: '#6f2a1d', 'stroke-opacity': 0.6, 'stroke-width': 1.6, 'stroke-linecap': 'round' }) : null;
  const cut = muscle ? el('ellipse', { ry: 5, stroke: edge, 'stroke-width': 1.1 }) : null;
  if (seamLine) group.append(seamLine);
  if (cut) group.append(cut);
  parent.append(group);

  return {
    update(points, widths, { muscleEnd = 0, activity = 0 } = {}) {
      const line = sampleCurve(points, SAMPLES);
      const normals = line.map((_, i) => {
        const a = line[Math.max(0, i - 1)];
        const b = line[Math.min(SAMPLES, i + 1)];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
      });
      const at = (u, i) => {
        const w = u * widthAt(widths, i / SAMPLES);
        return [line[i][0] - normals[i][0] * w, line[i][1] - normals[i][1] * w];
      };
      const side = (u, from = 0, to = SAMPLES) => {
        const pts = [];
        for (let i = from; i <= to; i++) pts.push(at(u, i));
        return pts;
      };
      const band = (a, b) => `${pathOf([...side(a), ...side(b).reverse()])} Z`;

      body.setAttribute('d', band(-1, 1));
      for (const s of shades) s.node.setAttribute('d', band(s.from, s.to));
      for (const f of lines) f.node.setAttribute('d', pathOf(side(f.u, 1, SAMPLES - 1)));
      if (seamLine) seamLine.setAttribute('d', pathOf(side(0.12, 0, Math.round(SAMPLES * muscleEnd * 0.86))));

      const [start, end] = [line[0], line[SAMPLES]];
      gradient.setAttribute('x1', start[0].toFixed(1));
      gradient.setAttribute('y1', start[1].toFixed(1));
      gradient.setAttribute('x2', end[0].toFixed(1));
      gradient.setAttribute('y2', end[1].toFixed(1));
      const flesh = mixColor('#dc8c7b', '#b23a2b', activity);
      const colors = muscle ? [flesh, flesh, TENDON_COLOR, '#ddd2c8'] : ['#ddd2c8', TENDON_COLOR, TENDON_COLOR, '#d8ccc1'];
      const offsets = muscle ? [0, Math.max(0, muscleEnd - 0.12), Math.min(1, muscleEnd + 0.1), 1] : [0, 0.2, 0.8, 1];
      stops.forEach((stop, i) => {
        stop.setAttribute('offset', offsets[i].toFixed(2));
        stop.setAttribute('stop-color', colors[i]);
      });
      if (cut) {
        cut.setAttribute('cx', start[0].toFixed(1));
        cut.setAttribute('cy', start[1].toFixed(1));
        cut.setAttribute('rx', widths[0][1].toFixed(1));
        cut.setAttribute('fill', mixColor('#e6a596', '#c65a49', activity));
        cut.setAttribute('transform', `rotate(${((Math.atan2(normals[0][1], normals[0][0]) * 180) / Math.PI).toFixed(1)} ${start[0].toFixed(1)} ${start[1].toFixed(1)})`);
      }
    },
  };
}

// Fester Pseudozufall, damit die Knochenporen bei jedem Laden gleich sitzen
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** Knochen mit gerundetem Schatten, Längsmaserung am Schaft und Poren am Gelenkende. */
function createBone(parent, defs, id, { d, gradient, grain = [], pores = [], cut }) {
  const clip = el('clipPath', { id: `${id}-clip` });
  clip.append(el('path', { d }));
  defs.append(clip);
  const group = el('g');
  group.append(el('path', { d, fill: `url(#${gradient})` }));
  const inner = el('g', { 'clip-path': `url(#${id}-clip)`, fill: 'none' });
  for (const [width, opacity] of [[22, 0.1], [12, 0.13], [5, 0.2]]) {
    inner.append(el('path', { d, stroke: '#7d5c2e', 'stroke-width': width, 'stroke-opacity': opacity }));
  }
  for (const line of grain) {
    inner.append(el('path', { d: line, stroke: '#94713d', 'stroke-width': 1, 'stroke-opacity': 0.3 }));
  }
  for (const { box, count, seed } of pores) {
    const random = seeded(seed);
    for (let i = 0; i < count; i++) {
      const cx = box[0] + random() * box[2];
      const cy = box[1] + random() * box[3];
      const r = 0.9 + random() * 1.1;
      inner.append(el('ellipse', { cx: cx.toFixed(1), cy: (cy + 0.7).toFixed(1), rx: (r * 1.35).toFixed(1), ry: r.toFixed(1), fill: '#fff6df', 'fill-opacity': 0.6 }));
      inner.append(el('ellipse', { cx: cx.toFixed(1), cy: cy.toFixed(1), rx: (r * 1.25).toFixed(1), ry: (r * 0.9).toFixed(1), fill: '#8f6a34', 'fill-opacity': 0.62 }));
    }
  }
  group.append(inner, el('path', { d, fill: 'none', stroke: '#866537', 'stroke-width': 1.4, 'stroke-linejoin': 'round' }));
  if (cut) group.append(el('ellipse', { ...cut, fill: '#f3e6c6', stroke: '#866537', 'stroke-width': 1.2 }));
  parent.append(group);
  return group;
}

/**
 * Erstellt die interaktive SVG-Funktionsdarstellung in #motion-svg.
 */
export function createMotionView(svg, { onAngleChange }) {
  svg.replaceChildren();

  const defs = el('defs');
  defs.innerHTML = `
    <linearGradient id="bone-shaft" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#e2c994"/>
      <stop offset="34%" stop-color="#f3e4bf"/>
      <stop offset="70%" stop-color="#e0c68f"/>
      <stop offset="100%" stop-color="#b8965c"/>
    </linearGradient>
    <linearGradient id="cartilage-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#b3bccb"/>
      <stop offset="30%" stop-color="#eaf0f7"/>
      <stop offset="62%" stop-color="#c3cede"/>
      <stop offset="100%" stop-color="#98a6ba"/>
    </linearGradient>
    <linearGradient id="meniscus-grad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#e4eef1"/>
      <stop offset="55%" stop-color="#b9cbd2"/>
      <stop offset="100%" stop-color="#8ea6b0"/>
    </linearGradient>
    <radialGradient id="fatpad-grad" cx="40%" cy="35%" r="75%">
      <stop offset="0%" stop-color="#f8dfa6"/>
      <stop offset="100%" stop-color="#d3a761"/>
    </radialGradient>
    <marker id="force-arrow" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5" markerHeight="5" orient="auto">
      <path d="M0 1 L9 5 L0 9 Z" fill="#b5681c"/>
    </marker>
  `;
  svg.append(defs);

  // Dezente Richtungsmarkierungen (Vorn / Hinten)
  const guides = el('g', { class: 'motion-guides' });
  const lblFront = el('text', { x: 24, y: 26, fill: '#6d625a', 'font-size': 13, 'font-weight': 650 });
  lblFront.textContent = '← Vorn (Streckseite)';
  const lblBack = el('text', { x: 616, y: 26, fill: '#6d625a', 'font-size': 13, 'font-weight': 650, 'text-anchor': 'end' });
  lblBack.textContent = 'Hinten (Beugeseite) →';
  guides.append(lblFront, lblBack);
  svg.append(guides);

  const scene = el('g');
  svg.append(scene);

  // 1. Wadenmuskel: entspringt hinten am Oberschenkelknochen und zieht am Schienbein entlang
  const calf = createBundle(scene, defs, 'calf-grad', { fibers: 9, muscle: false });
  const calfStops = [...defs.querySelectorAll('#calf-grad stop')];

  // 2. Beweglicher Unterschenkel
  const tibiaGroup = el('g');
  scene.append(tibiaGroup);
  createBone(tibiaGroup, defs, 'tibia', {
    d: 'M-42,6 C-30,1 -10,2 4,3 C20,4 34,-1 43,0 C48,3 48,14 45,20 C40,29 30,36 24,46 C18,58 17,90 16,130 L15,196 C2,201 -28,201 -40,196 C-41,150 -42,112 -46,82 C-49,70 -53,60 -50,49 C-47,41 -40,38 -41,30 C-45,22 -46,12 -42,6 Z',
    gradient: 'bone-shaft',
    grain: ['M-32,66 C-29,110 -28,150 -28,194', 'M-20,58 C-17,100 -17,150 -17,196', 'M-6,54 C-5,100 -6,150 -6,196', 'M6,60 C5,100 5,150 4,195'],
    pores: [{ box: [-36, 9, 72, 14], count: 22, seed: 11 }, { box: [-32, 24, 50, 12], count: 9, seed: 29 }],
  });
  createBone(tibiaGroup, defs, 'fibula', {
    d: 'M22,42 C22,33 34,29 44,31 C54,32 61,39 60,48 C59,57 52,61 50,72 C48,102 49,150 50,196 C46,199 34,199 29,196 C30,150 30,102 28,74 C27,62 21,54 22,42 Z',
    gradient: 'bone-shaft',
    grain: ['M36,70 C36,110 37,150 37,197', 'M43,72 C42,110 43,150 43,197'],
    pores: [{ box: [28, 38, 26, 14], count: 7, seed: 7 }],
  });
  tibiaGroup.append(el('path', {
    d: 'M-41,5 C-28,0 -10,1 4,2 C20,3 33,-2 43,-1 L43,2 C33,2 20,6 4,6 C-10,5 -28,4 -41,8 Z',
    fill: '#e7dfe8', stroke: '#9d93a6', 'stroke-width': 0.9,
  }));

  // Meniskus im Seitenbild: außen hoch, in der Mitte flach. Er wandert beim Beugen etwas nach hinten.
  const meniscusGroup = el('g');
  meniscusGroup.append(
    el('path', {
      d: 'M-31,-11 C-30,-17 -25,-18 -21,-15 C-8,-6 21,-6 33,-15 C37,-18 43,-17 44,-11 L44,-2 C30,3 -17,3 -31,0 Z',
      fill: 'url(#meniscus-grad)', stroke: '#6f8894', 'stroke-width': 1.2,
    }),
    el('path', { d: 'M-27,-13 C-14,-3 24,-3 39,-14', fill: 'none', stroke: '#ffffff', 'stroke-opacity': 0.75, 'stroke-width': 1.6, 'stroke-linecap': 'round' }),
  );
  // Kontaktspur auf dem Schienbeinplateau (zeigt Roll-Gleit-Wanderung)
  const contactTrack = el('line', {
    x1: 0, y1: -3, x2: SAGITTAL.maxContactShiftPx, y2: -3,
    stroke: '#b5681c', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: 0.55,
  });
  tibiaGroup.append(meniscusGroup, contactTrack);

  // 3. Fettkörper hinter der Kniescheibensehne
  const fatPad = el('path', { fill: 'url(#fatpad-grad)', stroke: '#a8843f', 'stroke-width': 1.1, 'stroke-linejoin': 'round' });
  scene.append(fatPad);

  // 4. Fester Oberschenkelknochen: Knorpelkappe hinter dem Knochen, wie im Präparat als heller Rand sichtbar
  const femurGroup = el('g');
  scene.append(femurGroup);
  femurGroup.append(
    el('path', {
      d: 'M252,203 C244,205 242,222 245,240 C248,257 258,269 272,277 C284,283 298,285 311,284 C327,283 341,271 346,256 C350,244 347,234 340,226 L300,226 Z',
      fill: 'url(#cartilage-grad)', stroke: '#76869b', 'stroke-width': 1.3,
    }),
    el('path', { d: 'M250,212 C248,238 257,262 285,276', fill: 'none', stroke: '#ffffff', 'stroke-opacity': 0.85, 'stroke-width': 3.2, 'stroke-linecap': 'round' }),
  );
  createBone(femurGroup, defs, 'femur', {
    d: 'M284,32 C284,72 284,118 280,146 C277,168 266,186 257,198 C253,204 256,205 260,205 C267,206 267,212 266,221 C265,238 270,249 278,257 C287,267 298,274 311,275 C324,275 335,266 340,254 C345,241 341,228 334,219 C331,214 331,207 333,196 C336,170 336,110 336,32 Z',
    gradient: 'bone-shaft',
    grain: ['M293,40 C293,90 292,130 288,164', 'M302,40 C302,96 301,146 296,186', 'M313,40 C313,96 313,146 314,186', 'M324,40 C324,96 324,146 325,184'],
    pores: [{ box: [272, 206, 58, 22], count: 20, seed: 5 }, { box: [276, 230, 54, 32], count: 20, seed: 17 }],
    cut: { cx: 310, cy: 32, rx: 26, ry: 5.5 },
  });

  // 5. Bänder: Kreuzbänder im Gelenkinneren (durchscheinend) und Außenband
  const bandsLayer = el('g');
  scene.append(bandsLayer);
  const crossAttrs = { fill: 'none', 'stroke-width': 6, 'stroke-linecap': 'round', opacity: 0.62 };
  const pclBand = el('path', { ...crossAttrs, stroke: '#07534f' });
  const aclBand = el('path', { ...crossAttrs, stroke: '#086c68' });
  bandsLayer.append(pclBand, aclBand);
  const lcl = createBundle(bandsLayer, defs, 'lcl-grad', { fibers: 6, muscle: false, edge: '#086c68' });

  // 6. Hintere Beugemuskulatur setzt am Wadenbeinköpfchen an
  const ham = createBundle(scene, defs, 'ham-grad', { fibers: 11, seam: true });

  // 7. Vordere Einheit: Strecker mit Sehne, Kniescheibe, Kniescheibensehne
  const quad = createBundle(scene, defs, 'quad-grad', { fibers: 11, seam: true });
  const patellarTendon = createBundle(scene, defs, 'patellar-grad', { fibers: 7, muscle: false });
  const patellaGroup = el('g');
  scene.append(patellaGroup);
  patellaGroup.append(el('path', {
    d: 'M6,-19 C14,-16 19,-8 18,2 C18,10 13,16 6,18 Z',
    fill: 'url(#cartilage-grad)', stroke: '#76869b', 'stroke-width': 1,
  }));
  createBone(patellaGroup, defs, 'patella', {
    d: 'M-11,-21 C-5,-25 4,-23 9,-18 C13,-12 13,0 11,8 C8,15 3,20 -3,23 C-9,21 -14,13 -17,2 C-18,-8 -16,-17 -11,-21 Z',
    gradient: 'bone-shaft',
    grain: ['M-9,-16 C-11,-4 -8,8 -4,17', 'M-2,-19 C-4,-4 -2,8 0,15'],
    pores: [{ box: [-10, -14, 18, 24], count: 6, seed: 3 }],
  });

  const forceAttrs = { fill: 'none', stroke: '#b5681c', 'stroke-width': 3.6, 'stroke-linecap': 'round', 'marker-end': 'url(#force-arrow)' };
  const quadForce = el('path', forceAttrs);
  const hamForce = el('path', forceAttrs);
  scene.append(quadForce, hamForce);

  // 8. Kontaktpunkt-Marker (Roll-Gleit-Highlight)
  const contactLayer = el('g');
  const contactHalo = el('circle', { r: 10, fill: 'rgba(181, 104, 28, 0.2)', stroke: '#b5681c', 'stroke-width': 1.8 });
  const contactCore = el('circle', { r: 4.5, fill: '#fffaf4', stroke: '#b5681c', 'stroke-width': 2.6 });
  contactLayer.append(contactHalo, contactCore);
  svg.append(contactLayer);

  // 9. Beschriftungen mit Führungslinie zur jeweiligen Struktur
  const labelsLayer = el('g', {
    'font-size': 13.5,
    'font-weight': 650,
    'pointer-events': 'none',
    style: 'paint-order: stroke; stroke: #f6eee5; stroke-width: 4px; stroke-linejoin: round;',
  });
  svg.append(labelsLayer);
  const mkLabel = (text, anchor, color, lineColor = '#533e2a') => {
    const leader = el('path', { fill: 'none', stroke: lineColor, 'stroke-width': 1.3, 'stroke-dasharray': '3 3', style: 'paint-order: normal' });
    const node = el('text', { 'text-anchor': anchor, fill: color });
    node.textContent = text;
    labelsLayer.append(leader, node);
    return {
      place(x, y, tx, ty) {
        node.setAttribute('x', x.toFixed(0));
        node.setAttribute('y', y.toFixed(0));
        const from = anchor === 'end' ? x + 6 : x - 6;
        leader.setAttribute('d', `M${from.toFixed(1)},${(y - 4).toFixed(1)} L${tx.toFixed(1)},${ty.toFixed(1)}`);
      },
      toggle(hidden) {
        node.toggleAttribute('hidden', hidden);
        leader.toggleAttribute('hidden', hidden);
      },
    };
  };
  const lblQuad = mkLabel('Streckmuskel', 'end', '#883b32');
  const lblPatella = mkLabel('Kniescheibe', 'end', '#282725');
  const lblTendon = mkLabel('Kniescheibensehne', 'end', '#6d625a');
  const lblContact = mkLabel('Roll-Gleit-Kontakt', 'end', '#924c0c', '#b5681c');
  const lblHam = mkLabel('Beugemuskulatur', 'start', '#883b32');
  const lblBand = mkLabel('Kreuz- & Seitenbänder', 'start', '#07534f', '#086c68');

  // 10. Direkt anfassbarer Griff am Unterschenkel (Ziehen & Tastatur)
  const handleGroup = el('g', {
    'data-drag-handle': 'true',
    tabindex: '0',
    role: 'slider',
    'aria-label': 'Unterschenkel direkt ziehen zum Beugen und Strecken',
    'aria-valuemin': '0',
    'aria-valuemax': String(MAX_FLEXION_DEG),
    'aria-valuenow': '0',
  });
  const handleHit = el('circle', { r: 40, fill: 'transparent' });
  const handleRing = el('circle', { r: 17, fill: '#fffaf4', stroke: '#086c68', 'stroke-width': 3 });
  const handleIcon = el('path', {
    d: 'M-6,0 H6 M2,-4 L6,0 L2,4 M-2,-4 L-6,0 L-2,4',
    fill: 'none',
    stroke: '#086c68',
    'stroke-width': 2,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  });
  const handleCaption = el('text', {
    y: 33,
    'text-anchor': 'middle',
    fill: '#07534f',
    'font-size': 12,
    'font-weight': 700,
    style: 'paint-order: stroke; stroke: #f6eee5; stroke-width: 4px; stroke-linejoin: round;',
  });
  handleCaption.textContent = 'Ziehen';
  handleGroup.append(handleHit, handleRing, handleIcon, handleCaption);
  svg.append(handleGroup);

  let currentAngle = 0;
  let dragging = false;

  function pointerToAngle(event) {
    const pt = svg.createSVGPoint();
    pt.x = event.clientX;
    pt.y = event.clientY;
    const local = pt.matrixTransform(svg.getScreenCTM().inverse());
    const dx = local.x - SAGITTAL.condyleCenter.x;
    const dy = local.y - SAGITTAL.condyleCenter.y;
    // Winkel 0° zeigt gerade nach unten (dx=0, dy>0); Beugen schwingt nach rechts (+x)
    const rawDeg = (Math.atan2(dx, dy) * 180) / Math.PI;
    return Math.round(Math.max(0, Math.min(MAX_FLEXION_DEG, rawDeg)));
  }

  handleGroup.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    dragging = true;
    handleGroup.setPointerCapture(event.pointerId);
    onAngleChange(pointerToAngle(event), true);
  });

  handleGroup.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    onAngleChange(pointerToAngle(event), true);
  });

  const endDrag = () => {
    dragging = false;
  };
  handleGroup.addEventListener('pointerup', endDrag);
  handleGroup.addEventListener('pointercancel', endDrag);

  handleGroup.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    let next = currentAngle;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = Math.min(MAX_FLEXION_DEG, currentAngle + 5);
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = Math.max(0, currentAngle - 5);
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = MAX_FLEXION_DEG;
    onAngleChange(next, true);
  });

  function render(angleDeg, situation = 'koerpergewicht', showBands = true) {
    currentAngle = angleDeg;
    const k = kneeKinematics(angleDeg, situation);
    const { tibiaOrigin, patella, tuberosity, hamstringInsert, lclFibula, aclTibia, pclTibia, contactFemur } = k;
    const C = SAGITTAL.condyleCenter;
    const tibiaPoint = (x, y) => {
      const p = tibiaLocalToWorld({ x, y }, tibiaOrigin, k.angleDeg);
      return [p.x, p.y];
    };
    const tilt = (patella.tiltDeg * Math.PI) / 180;
    const patellaPoint = (x, y) => [
      patella.x + x * Math.cos(tilt) - y * Math.sin(tilt),
      patella.y + x * Math.sin(tilt) + y * Math.cos(tilt),
    ];

    tibiaGroup.setAttribute(
      'transform',
      `translate(${tibiaOrigin.x.toFixed(1)}, ${tibiaOrigin.y.toFixed(1)}) rotate(${(-k.angleDeg).toFixed(2)})`
    );
    meniscusGroup.setAttribute('transform', `translate(${k.meniscusShiftLocal.toFixed(1)}, 0)`);
    patellaGroup.setAttribute(
      'transform',
      `translate(${patella.x.toFixed(1)}, ${patella.y.toFixed(1)}) rotate(${patella.tiltDeg.toFixed(1)})`
    );

    // Wadenmuskel vom hinteren Oberschenkelknochen zum Unterschenkel
    calf.update([[336, 238], tibiaPoint(64, 46), tibiaPoint(74, 100), tibiaPoint(70, 196)], [[0, 5], [0.3, 10], [0.62, 21], [1, 18]]);
    ['#e2d3c9', '#d98f80', '#cd7767', '#c26a5a'].forEach((color, i) => calfStops[i].setAttribute('stop-color', color));

    // Strecker: läuft gerade zur Gelenkrolle und schmiegt sich beim Beugen um sie herum bis zur Kniescheibe
    const top = SAGITTAL.quadOrigin;
    const [px, py] = patellaPoint(-2, -20);
    const wrapRadius = Math.hypot(px - C.x, py - C.y);
    const distTop = Math.hypot(top.x - C.x, top.y - C.y);
    const full = (a) => (a + 2 * Math.PI) % (2 * Math.PI);
    const tangent = full(Math.atan2(top.y - C.y, top.x - C.x) - Math.acos(Math.min(1, wrapRadius / distTop)));
    const patellaAngle = full(Math.atan2(py - C.y, px - C.x));
    const quadPoints = [[top.x, top.y]];
    const arc = tangent - patellaAngle;
    const start = arc > 0 ? [C.x + wrapRadius * Math.cos(tangent), C.y + wrapRadius * Math.sin(tangent)] : [px, py];
    for (const f of [0.25, 0.5, 0.75]) quadPoints.push([top.x + (start[0] - top.x) * f, top.y + (start[1] - top.y) * f]);
    const steps = arc > 0.05 ? Math.ceil(arc / 0.3) : 0;
    for (let i = 0; i < steps; i++) {
      const a = tangent - (arc * i) / steps;
      quadPoints.push([C.x + wrapRadius * Math.cos(a), C.y + wrapRadius * Math.sin(a)]);
    }
    quadPoints.push([px, py]);
    const straight = 4 / (quadPoints.length - 1); // Anteil der Kurve bis zur Gelenkrolle
    const quadEnd = straight * 0.7;
    const quadBelly = 25 + k.quadActivity * 4;
    quad.update(
      quadPoints,
      [[0, 20], [quadEnd * 0.45, quadBelly], [quadEnd, 13], [quadEnd * 1.28, 8], [1, 11]],
      { muscleEnd: quadEnd, activity: k.quadActivity }
    );

    const tendonTop = patellaPoint(-2, 18);
    patellarTendon.update([tendonTop, [tuberosity.x, tuberosity.y]], [[0, 9], [0.45, 7.5], [0.86, 9], [1, 3.5]]);

    // Fettkörper füllt den Raum zwischen Kniescheibensehne, Gelenkrolle und Schienbein
    const inner = patellaPoint(12, 16);
    const low = tibiaPoint(-34, 30);
    const back = tibiaPoint(-22, -2);
    const mid = [(inner[0] + back[0]) / 2, (inner[1] + back[1]) / 2];
    fatPad.setAttribute(
      'd',
      `M${tendonTop[0].toFixed(1)},${tendonTop[1].toFixed(1)} L${inner[0].toFixed(1)},${inner[1].toFixed(1)} Q${mid[0].toFixed(1)},${mid[1].toFixed(1)} ${back[0].toFixed(1)},${back[1].toFixed(1)} L${low[0].toFixed(1)},${low[1].toFixed(1)} Z`
    );

    // Beuger: Muskel verkürzt und verdickt sich beim Beugen
    const hTop = SAGITTAL.hamstringOrigin;
    const hEnd = [hamstringInsert.x, hamstringInsert.y];
    const hLength = Math.hypot(hEnd[0] - hTop.x, hEnd[1] - hTop.y);
    const hBelly = 19 + (1 - Math.min(1, hLength / 290)) * 12 + k.hamActivity * 3;
    const hamPoint = (f, bulge) => [hTop.x + (hEnd[0] - hTop.x) * f + bulge, hTop.y + (hEnd[1] - hTop.y) * f];
    ham.update(
      [[hTop.x, hTop.y], hamPoint(0.3, 5), hamPoint(0.62, 2), hEnd],
      [[0, 18], [0.24, hBelly], [0.54, 11], [0.68, 6.5], [0.9, 6.5], [1, 2.5]],
      { muscleEnd: 0.56, activity: k.hamActivity }
    );

    // Kraftpfeile neben der ziehenden Sehne
    const arrow = (node, from, to, offset, activity) => {
      const len = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
      const n = [(-(to[1] - from[1]) / len) * offset, ((to[0] - from[0]) / len) * offset];
      const at = (f) => `${(from[0] + (to[0] - from[0]) * f + n[0]).toFixed(1)},${(from[1] + (to[1] - from[1]) * f + n[1]).toFixed(1)}`;
      node.setAttribute('d', `M${at(0.18)} L${at(0.8)}`);
      node.setAttribute('opacity', activity > 0.45 ? activity.toFixed(2) : '0');
    };
    arrow(quadForce, [tuberosity.x, tuberosity.y], tendonTop, -17, k.quadActivity);
    arrow(hamForce, hEnd, hamPoint(0.6, 0), 17, k.hamActivity);

    // Bänder und Kontaktpunkt
    for (const layer of [bandsLayer, contactLayer, contactTrack]) layer.toggleAttribute('hidden', !showBands);
    lblBand.toggle(!showBands);
    lblContact.toggle(!showBands);
    if (showBands) {
      aclBand.setAttribute('d', `M${SAGITTAL.aclFemur.x},${SAGITTAL.aclFemur.y} L${aclTibia.x.toFixed(1)},${aclTibia.y.toFixed(1)}`);
      pclBand.setAttribute('d', `M${SAGITTAL.pclFemur.x},${SAGITTAL.pclFemur.y} L${pclTibia.x.toFixed(1)},${pclTibia.y.toFixed(1)}`);
      // Außenband: gerade und straff bei 0°, leicht durchhängend in Beugung
      const slack = (1 - k.collateralTension) * 14;
      const F = SAGITTAL.lclFemur;
      lcl.update([[F.x, F.y], [(F.x + lclFibula.x) / 2 + slack * 0.4, (F.y + lclFibula.y) / 2 + slack], [lclFibula.x, lclFibula.y]], [[0, 3], [0.14, 7.5], [0.45, 5], [0.86, 6], [1, 2.5]]);
      contactHalo.setAttribute('cx', contactFemur.x.toFixed(1));
      contactHalo.setAttribute('cy', contactFemur.y.toFixed(1));
      contactCore.setAttribute('cx', contactFemur.x.toFixed(1));
      contactCore.setAttribute('cy', contactFemur.y.toFixed(1));
      lblContact.place(176, 440, contactFemur.x - 7, contactFemur.y + 7);
      const bandTarget = [(F.x + lclFibula.x) / 2 + 4, (F.y + lclFibula.y) / 2 + slack];
      if (k.angleDeg > 50) lblBand.place(290, 462, ...bandTarget);
      else lblBand.place(424, 214, ...bandTarget);
    }

    lblQuad.place(190, 92, top.x - 18, 88);
    lblHam.place(428, 92, hTop.x + 20, 88);
    const patellaFront = patellaPoint(-17, 0);
    const patellaLabelY = Math.min(330, Math.max(200, patella.y + 5));
    lblPatella.place(Math.min(190, patellaFront[0] - 22), patellaLabelY, ...patellaFront);
    const tendonFront = [tendonTop[0] + (tuberosity.x - tendonTop[0]) * 0.4, tendonTop[1] + (tuberosity.y - tendonTop[1]) * 0.4];
    lblTendon.place(176, Math.max(patellaLabelY + 34 + k.norm * 26, tendonFront[1] + 14), ...tendonFront);

    // Zieh-Griff am unteren Ende des Schienbeins
    const [hx, hy] = tibiaPoint(-12, 164);
    handleGroup.setAttribute('transform', `translate(${Math.max(40, Math.min(600, hx)).toFixed(1)}, ${Math.max(60, Math.min(476, hy)).toFixed(1)})`);
    handleGroup.setAttribute('aria-valuenow', String(Math.round(k.angleDeg)));
    handleGroup.setAttribute('aria-valuetext', `${Math.round(k.angleDeg)} Grad Beugung`);
  }

  return { render };
}

// Dynamische sagittale Funktionsdarstellung (Station 2: Bewegung verstehen)
// in derselben warmen Material- und Farbsprache wie das Seitenpräparat (assets/knie-seite.jpg).

import { MAX_FLEXION_DEG, SAGITTAL, kneeKinematics, tibiaLocalToWorld } from './biomechanics.mjs';

const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

function mixColor(hexA, hexB, t) {
  const a = [parseInt(hexA.slice(1, 3), 16), parseInt(hexA.slice(3, 5), 16), parseInt(hexA.slice(5, 7), 16)];
  const b = [parseInt(hexB.slice(1, 3), 16), parseInt(hexB.slice(3, 5), 16), parseInt(hexB.slice(5, 7), 16)];
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

/**
 * Erstellt die interaktive SVG-Funktionsdarstellung in #motion-svg.
 */
export function createMotionView(svg, { onAngleChange }) {
  svg.replaceChildren();

  // Materialverläufe abgestimmt auf assets/knie-seite.jpg
  const defs = el('defs');
  defs.innerHTML = `
    <linearGradient id="bone-femur" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#f2e4c7"/>
      <stop offset="38%" stop-color="#e3cba0"/>
      <stop offset="78%" stop-color="#c9ab7a"/>
      <stop offset="100%" stop-color="#a88858"/>
    </linearGradient>
    <linearGradient id="bone-tibia" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#efe0c2"/>
      <stop offset="45%" stop-color="#dec496"/>
      <stop offset="85%" stop-color="#c09f6d"/>
      <stop offset="100%" stop-color="#a48454"/>
    </linearGradient>
    <radialGradient id="cartilage-grad" cx="35%" cy="35%" r="70%">
      <stop offset="0%" stop-color="#f5fafc"/>
      <stop offset="55%" stop-color="#d2e2ea"/>
      <stop offset="100%" stop-color="#9cb5c2"/>
    </radialGradient>
    <linearGradient id="tendon-grad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#fbf7f0"/>
      <stop offset="55%" stop-color="#ebe0cf"/>
      <stop offset="100%" stop-color="#cabba6"/>
    </linearGradient>
    <linearGradient id="fatpad-grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f0da9d"/>
      <stop offset="100%" stop-color="#c9a25e"/>
    </linearGradient>
    <filter id="soft-shadow" x="-15%" y="-15%" width="130%" height="130%">
      <feDropShadow dx="2" dy="6" stdDeviation="5" flood-color="#5d462e" flood-opacity="0.16"/>
    </filter>
    <marker id="force-arrow" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M0 1 L9 5 L0 9 Z" fill="#b5681c"/>
    </marker>
    <marker id="motion-arrow" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
      <path d="M0 1 L9 5 L0 9 Z" fill="#086c68"/>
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

  // Hauptgruppe mit weichem Präparat-Schatten
  const scene = el('g', { filter: 'url(#soft-shadow)' });
  svg.append(scene);

  // 1. Hintere Muskulatur (Beuger & Wadenmuskel)
  const posteriorLayer = el('g');
  const hamMuscle = el('path', { stroke: '#7b3124', 'stroke-width': 1.5 });
  const hamFibers = el('path', { fill: 'none', stroke: '#f0b6a6', 'stroke-opacity': 0.45, 'stroke-width': 1.2 });
  const hamTendon = el('path', { fill: 'url(#tendon-grad)', stroke: '#9f8f7b', 'stroke-width': 1.4 });
  const hamForce = el('path', { fill: 'none', stroke: '#b5681c', 'stroke-width': 3.2, 'stroke-linecap': 'round', 'marker-end': 'url(#force-arrow)' });
  posteriorLayer.append(hamMuscle, hamFibers, hamTendon, hamForce);
  scene.append(posteriorLayer);

  // 2. Beweglicher Unterschenkel (Schienbein, Wadenbein, Wadenmuskel, Meniskus-Keil, Kontaktspur)
  const tibiaGroup = el('g');
  const calfMuscle = el('path', {
    d: 'M32,36 C64,52 74,112 62,190 L38,194 C44,128 38,80 24,52 Z',
    fill: '#bf624f',
    stroke: '#7e3326',
    'stroke-width': 1.4,
    opacity: 0.9,
  });
  const fibulaBone = el('path', {
    d: 'M18,46 C26,38 40,42 42,56 C43,66 36,74 35,84 L36,196 L18,196 L18,82 C15,72 13,56 18,46 Z',
    fill: 'url(#bone-tibia)',
    stroke: '#8a6d45',
    'stroke-width': 1.5,
  });
  const tibiaBone = el('path', {
    d: 'M-44,6 C-45,0 -36,-2 0,-2 C34,-2 45,0 44,6 C43,18 37,32 30,44 C26,56 26,120 26,196 L-28,196 C-28,128 -27,76 -35,54 C-42,46 -44,38 -38,30 C-42,20 -43,14 -44,6 Z',
    fill: 'url(#bone-tibia)',
    stroke: '#876a42',
    'stroke-width': 1.7,
  });
  // Poröse Knochenstruktur-Andeutung am Schienbeinkopf
  const tibiaSpongiosa = el('path', {
    d: 'M-30,14 h6 M-14,18 h8 M8,16 h10 M24,14 h8 M-24,28 h9 M-4,26 h8 M14,28 h9 M-18,40 h8 M4,38 h9',
    stroke: '#9f7f52',
    'stroke-width': 1.8,
    'stroke-linecap': 'round',
    'stroke-dasharray': '1 7',
    opacity: 0.55,
  });
  // Gelenkknorpel-Belag auf dem Schienbeinplateau
  const tibiaCartilage = el('path', {
    d: 'M-40,1 C-20,-3 20,-3 40,1 L39,6 C20,3 -20,3 -39,6 Z',
    fill: 'url(#cartilage-grad)',
    stroke: '#7c96a4',
    'stroke-width': 1.1,
  });
  // Keilförmiger Meniskus (verschiebt sich leicht nach hinten beim Beugen)
  const meniscusGroup = el('g');
  const meniscusBody = el('path', {
    d: 'M-32,-2 C-16,-7 18,-7 34,-2 C36,-9 32,-14 26,-14 C16,-9 -14,-9 -25,-14 C-31,-14 -35,-9 -32,-2 Z',
    fill: 'url(#cartilage-grad)',
    stroke: '#6c8796',
    'stroke-width': 1.4,
  });
  meniscusGroup.append(meniscusBody);

  // Kontaktspur auf dem Schienbeinplateau (zeigt Roll-Gleit-Wanderung)
  const contactTrack = el('line', {
    x1: 0,
    y1: -3,
    x2: SAGITTAL.maxContactShiftPx,
    y2: -3,
    stroke: '#b5681c',
    'stroke-width': 3,
    'stroke-linecap': 'round',
    opacity: 0.55,
  });
  const pureRollGhost = el('g', { opacity: 0 });
  const pureRollLine = el('line', {
    x1: 20,
    y1: -3,
    x2: 64,
    y2: -3,
    stroke: '#883b32',
    'stroke-width': 2,
    'stroke-dasharray': '4 3',
  });
  const pureRollDot = el('circle', {
    cx: 64,
    cy: -3,
    r: 4.5,
    fill: '#fffaf4',
    stroke: '#883b32',
    'stroke-width': 2,
  });
  pureRollGhost.append(pureRollLine, pureRollDot);

  tibiaGroup.append(calfMuscle, fibulaBone, tibiaBone, tibiaSpongiosa, tibiaCartilage, meniscusGroup, contactTrack, pureRollGhost);
  scene.append(tibiaGroup);

  // 3. Fester Oberschenkelknochen (Femur) mit abgerundeter Gelenkrolle & Knorpelkappe
  const femurGroup = el('g');
  const femurBone = el('path', {
    d: 'M262,24 L330,24 L322,162 C336,184 352,208 350,238 C348,274 326,288 296,286 C264,284 246,262 246,232 C246,204 256,182 262,158 Z',
    fill: 'url(#bone-femur)',
    stroke: '#876a42',
    'stroke-width': 1.7,
  });
  const femurSpongiosa = el('path', {
    d: 'M278,196 h8 M298,192 h9 M316,202 h8 M274,216 h9 M294,212 h10 M318,220 h8 M282,238 h9 M304,236 h9 M292,256 h8',
    stroke: '#9f7f52',
    'stroke-width': 1.8,
    'stroke-linecap': 'round',
    'stroke-dasharray': '1 7',
    opacity: 0.55,
  });
  // Glänzender Gelenkknorpel über Gleitrinne und Kondylen-Unterseite
  const femurCartilage = el('path', {
    d: 'M252,190 C244,210 242,244 254,268 C268,285 288,290 310,287 C334,284 352,262 350,234 C349,218 344,205 339,198 C342,216 341,236 334,252 C323,274 294,281 272,272 C256,262 251,238 256,214 C258,203 257,195 252,190 Z',
    fill: 'url(#cartilage-grad)',
    stroke: '#75909e',
    'stroke-width': 1.4,
  });
  // Referenzpunkt auf der Unterseite der Oberschenkelrolle (0°-Startpunkt)
  const femurRefDot = el('circle', {
    cx: SAGITTAL.condyleCenter.x,
    cy: SAGITTAL.condyleCenter.y + SAGITTAL.condyleRadius,
    r: 4,
    fill: '#6d625a',
    stroke: '#fffaf4',
    'stroke-width': 1.6,
  });
  femurGroup.append(femurBone, femurSpongiosa, femurCartilage, femurRefDot);
  scene.append(femurGroup);

  // 4. Bänder-Ebene (Kreuzbänder im Gelenkinneren + Außenband seitlich)
  const bandsLayer = el('g');
  const aclBand = el('path', { fill: 'none', stroke: '#086c68', 'stroke-width': 5.5, 'stroke-linecap': 'round', opacity: 0.85 });
  const pclBand = el('path', { fill: 'none', stroke: '#07534f', 'stroke-width': 5.5, 'stroke-linecap': 'round', opacity: 0.88 });
  const lclBand = el('path', { fill: 'none', stroke: '#f0e7d8', 'stroke-width': 8, 'stroke-linecap': 'round' });
  const lclOutline = el('path', { fill: 'none', stroke: '#086c68', 'stroke-width': 2.2, 'stroke-linecap': 'round' });
  bandsLayer.append(pclBand, aclBand, lclBand, lclOutline);
  scene.append(bandsLayer);

  // 5. Vordere Einheit: Hoffa-Fettkörper, Streckmuskel (Quadrizeps), Sehnen, Kniescheibe
  const anteriorLayer = el('g');
  const fatPad = el('path', { fill: 'url(#fatpad-grad)', stroke: '#a48244', 'stroke-width': 1.2, opacity: 0.86 });
  const quadMuscle = el('path', { stroke: '#7b3124', 'stroke-width': 1.5 });
  const quadFibers = el('path', { fill: 'none', stroke: '#f0b6a6', 'stroke-opacity': 0.45, 'stroke-width': 1.2 });
  const quadTendon = el('path', { fill: 'url(#tendon-grad)', stroke: '#9f8f7b', 'stroke-width': 1.4 });
  const patellarTendon = el('path', { fill: 'url(#tendon-grad)', stroke: '#9f8f7b', 'stroke-width': 1.4 });
  const patellaBone = el('path', {
    d: 'M-14,-21 C-6,-27 11,-21 15,-6 C18,8 12,24 1,26 C-11,27 -17,12 -17,-3 C-17,-12 -16,-17 -14,-21 Z',
    fill: 'url(#bone-femur)',
    stroke: '#876a42',
    'stroke-width': 1.6,
  });
  const patellaGroup = el('g');
  patellaGroup.append(patellaBone);
  const quadForce = el('path', { fill: 'none', stroke: '#b5681c', 'stroke-width': 3.2, 'stroke-linecap': 'round', 'marker-end': 'url(#force-arrow)' });
  anteriorLayer.append(fatPad, quadMuscle, quadFibers, quadTendon, patellarTendon, patellaGroup, quadForce);
  scene.append(anteriorLayer);

  // 6. Kontaktpunkt-Marker (Roll-Gleit-Highlight)
  const contactLayer = el('g');
  const contactHalo = el('circle', { r: 10, fill: 'rgba(181, 104, 28, 0.2)', stroke: '#b5681c', 'stroke-width': 1.8 });
  const contactCore = el('circle', { r: 4.5, fill: '#fffaf4', stroke: '#b5681c', 'stroke-width': 2.6 });
  contactLayer.append(contactHalo, contactCore);
  svg.append(contactLayer);

  // 7. Dezente Funktionsbeschriftungen direkt im Modell (mit hellem Papier-Halo für Lesbarkeit)
  const labelsLayer = el('g', {
    'font-size': 12.5,
    'font-weight': 650,
    fill: '#282725',
    'pointer-events': 'none',
    style: 'paint-order: stroke; stroke: #f6eee5; stroke-width: 4px; stroke-linejoin: round;',
  });
  const mkLabel = (text, x, y, anchor = 'start', color = '#282725') => {
    const t = el('text', { x, y, 'text-anchor': anchor, fill: color });
    t.textContent = text;
    return t;
  };
  const lblQuad = mkLabel('Streckmuskel', 164, 86, 'end', '#883b32');
  const lblHam = mkLabel('Beugemuskulatur', 432, 74, 'start', '#883b32');
  const lblPatella = mkLabel('Kniescheibe', 164, 232, 'end', '#282725');
  const lblTendon = mkLabel('Kniescheibensehne', 176, 326, 'end', '#6d625a');
  const lblBand = mkLabel('Kreuz- & Seitenbänder', 438, 178, 'start', '#07534f');
  const bandLeader = el('path', { fill: 'none', stroke: '#086c68', 'stroke-width': 1.3, 'stroke-dasharray': '3 3' });
  const lblContact = mkLabel('Roll-Gleit-Kontakt', 152, 424, 'start', '#924c0c');
  const contactLeader = el('path', { fill: 'none', stroke: '#b5681c', 'stroke-width': 1.4, 'stroke-dasharray': '3 3' });
  labelsLayer.append(lblQuad, lblHam, lblPatella, lblTendon, bandLeader, lblBand, contactLeader, lblContact);
  svg.append(labelsLayer);

  // 8. Direkt anfassbarer Griff am Unterschenkel (Ziehen & Tastatur)
  const handleGroup = el('g', {
    'data-drag-handle': 'true',
    tabindex: '0',
    role: 'slider',
    'aria-label': 'Unterschenkel direkt ziehen zum Beugen und Strecken',
    'aria-valuemin': '0',
    'aria-valuemax': String(MAX_FLEXION_DEG),
    'aria-valuenow': '0',
  });
  const handleHit = el('circle', { r: 28, fill: 'transparent' });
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

    // 1. Unterschenkel positionieren & rotieren (-angleDeg = nach hinten beugen)
    tibiaGroup.setAttribute(
      'transform',
      `translate(${tibiaOrigin.x.toFixed(1)}, ${tibiaOrigin.y.toFixed(1)}) rotate(${(-k.angleDeg).toFixed(2)})`
    );
    meniscusGroup.setAttribute('transform', `translate(${k.meniscusShiftLocal.toFixed(1)}, 0)`);

    // Vergleichs-Hinweis bei stärkerer Beugung: wo die Rolle bei reinem Rollen landen würde
    pureRollGhost.setAttribute('opacity', k.angleDeg > 42 && showBands ? '0.85' : '0');

    // 2. Kniescheibe & Sehnen (Quadrizepssehne + Kniescheibensehne)
    patellaGroup.setAttribute(
      'transform',
      `translate(${patella.x.toFixed(1)}, ${patella.y.toFixed(1)}) rotate(${k.patella.tiltDeg.toFixed(1)})`
    );

    const qTop = SAGITTAL.quadOrigin;
    const qMidX = (qTop.x + patella.x) / 2 - 14 - k.quadActivity * 7;
    const qMidY = (qTop.y + patella.y) / 2;
    const quadColor = mixColor('#cc7a67', '#9c3626', k.quadActivity);
    quadMuscle.setAttribute('fill', quadColor);

    const bellyW = 24 + k.quadActivity * 8 - k.quadStretch * 4;
    const qEndX = qTop.x + (patella.x - qTop.x) * 0.62;
    const qEndY = qTop.y + (patella.y - qTop.y) * 0.62;
    quadMuscle.setAttribute(
      'd',
      `M${qTop.x - 20},${qTop.y} C${qMidX - bellyW},${qMidY - 12} ${qEndX - 18},${qEndY - 8} ${qEndX - 10},${qEndY + 8} L${qEndX + 12},${qEndY + 4} C${qMidX + bellyW * 0.8},${qMidY - 10} ${qTop.x + 26},${qTop.y + 8} ${qTop.x + 20},${qTop.y} Z`
    );
    quadFibers.setAttribute(
      'd',
      `M${qTop.x - 6},${qTop.y + 8} Q${qMidX - 4},${qMidY - 10} ${qEndX - 2},${qEndY + 4} M${qTop.x + 7},${qTop.y + 8} Q${qMidX + 8},${qMidY - 8} ${qEndX + 5},${qEndY + 3}`
    );

    // Quadrizepssehne schmiegt sich bei tiefer Beugung sauber um die vordere Gleitrinne herum
    const wrapPull = 12 + k.norm * 46;
    const qtCtrlX = Math.min((qEndX + patella.x) / 2, SAGITTAL.condyleCenter.x - 42) - wrapPull;
    const qtCtrlY = (qEndY + patella.y) / 2 + k.norm * 18;
    quadTendon.setAttribute(
      'd',
      `M${qEndX - 10},${qEndY + 4} Q${(qtCtrlX - 9).toFixed(1)},${qtCtrlY.toFixed(1)} ${(patella.x - 10).toFixed(1)},${(patella.y - 14).toFixed(1)} L${(patella.x + 10).toFixed(1)},${(patella.y - 12).toFixed(1)} Q${(qtCtrlX + 10).toFixed(1)},${(qtCtrlY - 4).toFixed(1)} ${qEndX + 11},${qEndY + 2} Z`
    );

    // Kniescheibensehne (Patellasehne) von Kniescheibe zur Schienbein-Rauigkeit
    const dxPT = tuberosity.x - patella.x;
    const dyPT = tuberosity.y - patella.y;
    const lenPT = Math.max(1, Math.hypot(dxPT, dyPT));
    const nxPT = (-dyPT / lenPT) * 8;
    const nyPT = (dxPT / lenPT) * 8;
    patellarTendon.setAttribute(
      'd',
      `M${(patella.x - nxPT).toFixed(1)},${(patella.y - nyPT).toFixed(1)} L${(tuberosity.x - nxPT * 0.85).toFixed(1)},${(tuberosity.y - nyPT * 0.85).toFixed(1)} L${(tuberosity.x + nxPT * 0.85).toFixed(1)},${(tuberosity.y + nyPT * 0.85).toFixed(1)} L${(patella.x + nxPT).toFixed(1)},${(patella.y + nyPT).toFixed(1)} Z`
    );

    // Hoffa-Fettkörper zwischen Kniescheibensehne und Gelenkspalt
    const midPTx = (patella.x + tuberosity.x) / 2;
    const midPTy = (patella.y + tuberosity.y) / 2;
    fatPad.setAttribute(
      'd',
      `M${(patella.x + 8).toFixed(1)},${(patella.y + 16).toFixed(1)} Q${(midPTx + 22).toFixed(1)},${(midPTy - 2).toFixed(1)} ${(tuberosity.x + 12).toFixed(1)},${(tuberosity.y - 16).toFixed(1)} L${(midPTx + 4).toFixed(1)},${(midPTy + 2).toFixed(1)} Z`
    );

    // Kraftpfeil an Strecksehne (sichtbar wenn Strecker aktiv)
    const showQuadArrow = k.quadActivity > 0.34;
    quadForce.setAttribute('opacity', showQuadArrow ? String(Math.min(1, k.quadActivity)) : '0');
    if (showQuadArrow) {
      quadForce.setAttribute(
        'd',
        `M${(midPTx - nxPT * 1.9).toFixed(1)},${(midPTy - nyPT * 1.9).toFixed(1)} L${(patella.x - nxPT * 2.1).toFixed(1)},${(patella.y - nyPT * 2.1).toFixed(1)}`
      );
    }

    // 3. Hintere Beugemuskulatur (Antagonist) & Beugersehne
    const hTop = SAGITTAL.hamstringOrigin;
    const hColor = mixColor('#cc7a67', '#9c3626', k.hamActivity);
    hamMuscle.setAttribute('fill', hColor);
    const hBellyW = 20 + k.hamActivity * 8 - k.hamStretch * 3;
    const hEndX = hTop.x + (hamstringInsert.x - hTop.x) * 0.56;
    const hEndY = hTop.y + (hamstringInsert.y - hTop.y) * 0.56;
    const hMidX = (hTop.x + hEndX) / 2 + 12;
    const hMidY = (hTop.y + hEndY) / 2;

    hamMuscle.setAttribute(
      'd',
      `M${hTop.x - 16},${hTop.y} C${hMidX - hBellyW},${hMidY} ${hEndX - 10},${hEndY - 6} ${hEndX - 7},${hEndY + 6} L${hEndX + 8},${hEndY + 4} C${hMidX + hBellyW},${hMidY} ${hTop.x + 22},${hTop.y + 8} ${hTop.x + 18},${hTop.y} Z`
    );
    hamFibers.setAttribute(
      'd',
      `M${hTop.x - 3},${hTop.y + 8} Q${hMidX - 3},${hMidY} ${hEndX - 1},${hEndY + 3} M${hTop.x + 8},${hTop.y + 8} Q${hMidX + 8},${hMidY} ${hEndX + 4},${hEndY + 2}`
    );

    const dxHT = hamstringInsert.x - hEndX;
    const dyHT = hamstringInsert.y - hEndY;
    const lenHT = Math.max(1, Math.hypot(dxHT, dyHT));
    const nxHT = (-dyHT / lenHT) * 5.5;
    const nyHT = (dxHT / lenHT) * 5.5;
    hamTendon.setAttribute(
      'd',
      `M${(hEndX - nxHT).toFixed(1)},${(hEndY - nyHT).toFixed(1)} L${(hamstringInsert.x - nxHT * 0.8).toFixed(1)},${(hamstringInsert.y - nyHT * 0.8).toFixed(1)} L${(hamstringInsert.x + nxHT * 0.8).toFixed(1)},${(hamstringInsert.y + nyHT * 0.8).toFixed(1)} L${(hEndX + nxHT).toFixed(1)},${(hEndY + nyHT).toFixed(1)} Z`
    );

    const showHamArrow = k.hamActivity > 0.45;
    hamForce.setAttribute('opacity', showHamArrow ? String(Math.min(1, k.hamActivity)) : '0');
    if (showHamArrow) {
      const mhx = (hEndX + hamstringInsert.x) / 2 + 16;
      const mhy = (hEndY + hamstringInsert.y) / 2;
      hamForce.setAttribute(
        'd',
        `M${(mhx + (hamstringInsert.x - hEndX) * 0.25).toFixed(1)},${(mhy + (hamstringInsert.y - hEndY) * 0.25).toFixed(1)} L${(mhx - (hamstringInsert.x - hEndX) * 0.3).toFixed(1)},${(mhy - (hamstringInsert.y - hEndY) * 0.3).toFixed(1)}`
      );
    }

    // 4. Bänder: Kreuzbänder & Seitenband (Außenband)
    bandsLayer.toggleAttribute('hidden', !showBands);
    contactLayer.toggleAttribute('hidden', !showBands);
    lblBand.toggleAttribute('hidden', !showBands);
    bandLeader.toggleAttribute('hidden', !showBands);
    lblContact.toggleAttribute('hidden', !showBands);
    contactLeader.toggleAttribute('hidden', !showBands);

    if (showBands) {
      aclBand.setAttribute(
        'd',
        `M${SAGITTAL.aclFemur.x},${SAGITTAL.aclFemur.y} L${aclTibia.x.toFixed(1)},${aclTibia.y.toFixed(1)}`
      );
      pclBand.setAttribute(
        'd',
        `M${SAGITTAL.pclFemur.x},${SAGITTAL.pclFemur.y} L${pclTibia.x.toFixed(1)},${pclTibia.y.toFixed(1)}`
      );

      // Seitenband: gerade und straff bei 0°, sanft durchhängend bei starker Beugung
      const slack = (1 - k.collateralTension) * 18;
      const lMidX = (SAGITTAL.lclFemur.x + lclFibula.x) / 2 + slack;
      const lMidY = (SAGITTAL.lclFemur.y + lclFibula.y) / 2 + slack * 0.35;
      const lclPath = `M${SAGITTAL.lclFemur.x},${SAGITTAL.lclFemur.y} Q${lMidX.toFixed(1)},${lMidY.toFixed(1)} ${lclFibula.x.toFixed(1)},${lclFibula.y.toFixed(1)}`;
      lclBand.setAttribute('d', lclPath);
      lclOutline.setAttribute('d', lclPath);
      lclOutline.setAttribute('stroke-dasharray', k.collateralTension > 0.72 ? 'none' : '5 4');

      // Bei starker Beugung weicht die Band-Beschriftung unter den Unterschenkel aus
      const bandLabelX = k.angleDeg > 55 ? 430 : 438;
      const bandLabelY = k.angleDeg > 55 ? 412 : 184;
      lblBand.setAttribute('x', String(bandLabelX));
      lblBand.setAttribute('y', String(bandLabelY));
      bandLeader.setAttribute(
        'd',
        `M${bandLabelX - 6},${bandLabelY - 4} L${((SAGITTAL.lclFemur.x + lclFibula.x) / 2).toFixed(1)},${((SAGITTAL.lclFemur.y + lclFibula.y) / 2).toFixed(1)}`
      );
    }

    // 5. Kontaktpunkt-Marker (Roll-Gleit-Kontakt)
    contactHalo.setAttribute('cx', contactFemur.x.toFixed(1));
    contactHalo.setAttribute('cy', contactFemur.y.toFixed(1));
    contactCore.setAttribute('cx', contactFemur.x.toFixed(1));
    contactCore.setAttribute('cy', contactFemur.y.toFixed(1));

    // Kollisionsfreie Positionierung von Kniescheibe und Kniescheibensehne
    const patLabelY = Math.max(152, Math.min(286, patella.y + 4));
    const patLabelX = Math.max(150, Math.min(204, patella.x - 24));
    const tenLabelY = Math.max(patLabelY + 28, Math.min(368, (patella.y + tuberosity.y) / 2 + 12));
    lblPatella.setAttribute('x', patLabelX.toFixed(0));
    lblPatella.setAttribute('y', patLabelY.toFixed(0));
    lblTendon.setAttribute('x', '180');
    lblTendon.setAttribute('y', tenLabelY.toFixed(0));

    const labelContactX = 148;
    const labelContactY = 434;
    lblContact.setAttribute('x', String(labelContactX));
    lblContact.setAttribute('y', String(labelContactY));
    contactLeader.setAttribute(
      'd',
      `M${labelContactX + 68},${labelContactY - 14} L${contactFemur.x.toFixed(1)},${contactFemur.y.toFixed(1)}`
    );

    // 6. Zieh-Griff am unteren Ende des Schienbeins
    const handleWorld = tibiaLocalToWorld({ x: 0, y: 164 }, tibiaOrigin, k.angleDeg);
    const clampedX = Math.max(40, Math.min(600, handleWorld.x));
    const clampedY = Math.max(60, Math.min(476, handleWorld.y));
    handleGroup.setAttribute('transform', `translate(${clampedX.toFixed(1)}, ${clampedY.toFixed(1)})`);
    handleGroup.setAttribute('aria-valuenow', String(Math.round(k.angleDeg)));
    handleGroup.setAttribute('aria-valuetext', `${Math.round(k.angleDeg)} Grad Beugung`);
  }

  return { render };
}

// Interaktive Meniskusansicht & Lastverteilungs-Visualisierung (Station 3: Belastung und Menisken)
// Verbindet assets/knie-meniskus.jpg mit berechneter Druckzonen-Überlagerung und Keil-Querschnitt.

import { MIN_FORCE_N, meniscusLoad } from './biomechanics.mjs';

const SVG_NS = 'http://www.w3.org/2000/svg';

function el(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

function pressureColor(intensity) {
  // Von ruhigem Petrol (#086c68) über warmes Ocker (#c4781f) zu kräftigem Geweberot (#94362a)
  if (intensity < 0.45) {
    const t = intensity / 0.45;
    const r = Math.round(8 + (196 - 8) * t);
    const g = Math.round(108 + (120 - 108) * t);
    const b = Math.round(104 + (31 - 104) * t);
    return `rgb(${r}, ${g}, ${b})`;
  }
  const t = (intensity - 0.45) / 0.55;
  const r = Math.round(196 + (148 - 196) * t);
  const g = Math.round(120 + (54 - 120) * t);
  const b = Math.round(31 + (42 - 31) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Erstellt die interaktive Plateau-Überlagerung über assets/knie-meniskus.jpg
 * sowie das gekoppelte Keil-Querschnitt-Schema (#wedge-svg).
 */
export function createLoadView({ stage, img, overlay, pins, wedgeSvg, structures, onSelectStructure }) {
  let selectedId = structures[1]?.id ?? structures[0]?.id;
  let currentForce = 1500;
  let currentArea = 8.0;

  const pinButtons = new Map();
  for (const item of structures) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = item.name;
    btn.dataset.meniscus = item.id;
    btn.addEventListener('click', () => onSelectStructure(item.id));
    pins.append(btn);
    pinButtons.set(item.id, btn);
  }

  // Statische Defs im Keil-Querschnitt-SVG
  function renderWedge(load) {
    const color = pressureColor(load.visualIntensity);
    const wedgeOpacity = 0.14 + 0.86 * load.areaShare;
    const contactHalfW = 20 + 70 * load.areaShare; // halbe Kontaktbreite auf jeder Kondyle
    const arrowCount = Math.max(2, Math.min(7, Math.round(2 + (load.forceN - MIN_FORCE_N) / 480)));
    const cxL = 190;
    const cxR = 370;

    const arrowSvg = [];
    for (const cx of [cxL, cxR]) {
      const span = contactHalfW * 0.78;
      for (let i = 0; i < arrowCount; i++) {
        const frac = arrowCount === 1 ? 0 : (i / (arrowCount - 1)) * 2 - 1;
        const ax = cx + frac * span;
        const strokeW = 2 + load.visualIntensity * 2.4;
        arrowSvg.push(
          `<line x1="${ax.toFixed(1)}" y1="42" x2="${ax.toFixed(1)}" y2="96" stroke="${color}" stroke-width="${strokeW.toFixed(1)}" stroke-linecap="round" marker-end="url(#load-head)"/>`
        );
      }
    }

    wedgeSvg.innerHTML = `
      <defs>
        <linearGradient id="w-bone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#efe0c2"/>
          <stop offset="100%" stop-color="#c9ab7a"/>
        </linearGradient>
        <linearGradient id="w-cart" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#eef5f8"/>
          <stop offset="100%" stop-color="#a8bfcb"/>
        </linearGradient>
        <marker id="load-head" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M0 1 L9 5 L0 9 Z" fill="${color}"/>
        </marker>
      </defs>

      <!-- Oberschenkelrollen (abgerundet) -->
      <path d="M98,8 L462,8 L450,60 C438,96 406,106 370,106 C330,106 302,90 280,68 C258,90 230,106 190,106 C154,106 122,96 110,60 Z"
        fill="url(#w-bone)" stroke="#8c7049" stroke-width="1.5"/>
      <path d="M114,68 C126,98 156,108 190,108 C226,108 252,96 274,74 L286,74 C308,96 334,108 370,108 C404,108 434,98 446,68"
        fill="none" stroke="url(#w-cart)" stroke-width="6" stroke-linecap="round"/>

      <!-- Flaches Schienbeinplateau -->
      <path d="M84,120 L476,120 L462,166 L98,166 Z" fill="url(#w-bone)" stroke="#8c7049" stroke-width="1.5"/>
      <rect x="98" y="114" width="364" height="7" rx="3.5" fill="url(#w-cart)" stroke="#7f9aa8" stroke-width="1"/>

      <!-- Keilförmige Menisken links (außen) & rechts (innen) -->
      <g opacity="${wedgeOpacity.toFixed(2)}">
        <path d="M100,82 C112,100 136,112 168,114 L100,114 Z" fill="url(#w-cart)" stroke="#086c68" stroke-width="1.8"/>
        <path d="M268,96 C252,108 234,113 210,114 L268,114 Z" fill="url(#w-cart)" stroke="#086c68" stroke-width="1.8"/>
        <path d="M292,96 C308,108 326,113 350,114 L292,114 Z" fill="url(#w-cart)" stroke="#086c68" stroke-width="1.8"/>
        <path d="M460,82 C448,100 424,112 392,114 L460,114 Z" fill="url(#w-cart)" stroke="#086c68" stroke-width="1.8"/>
      </g>

      <!-- Gestrichelte Kontur, wenn Meniskus-Auflage fehlt -->
      ${load.areaShare < 0.7 ? `
        <path d="M100,82 C112,100 136,112 168,114 L100,114 Z M460,82 C448,100 424,112 392,114 L460,114 Z"
          fill="none" stroke="#8a745c" stroke-width="1.4" stroke-dasharray="4 3"/>
      ` : ''}

      <!-- Aktive Kontaktzone auf dem Plateau -->
      <rect x="${(cxL - contactHalfW).toFixed(1)}" y="111" width="${(contactHalfW * 2).toFixed(1)}" height="10" rx="5"
        fill="${color}" fill-opacity="${(0.28 + 0.52 * load.visualIntensity).toFixed(2)}" stroke="${color}" stroke-width="1.6"/>
      <rect x="${(cxR - contactHalfW).toFixed(1)}" y="111" width="${(contactHalfW * 2).toFixed(1)}" height="10" rx="5"
        fill="${color}" fill-opacity="${(0.28 + 0.52 * load.visualIntensity).toFixed(2)}" stroke="${color}" stroke-width="1.6"/>

      <!-- Kraftpfeile F -->
      ${arrowSvg.join('')}

      <!-- Klare Kurzbeschriftungen mit großzügigem Randabstand -->
      <text x="280" y="28" text-anchor="middle" fill="#4f4234" font-size="12.5" font-weight="700">Oberschenkelrollen (rund)</text>
      <text x="280" y="150" text-anchor="middle" fill="#4f4234" font-size="12.5" font-weight="700">Schienbeinplateau (flach)</text>
      <text x="8" y="104" fill="#07534f" font-size="12" font-weight="650">Meniskus-</text>
      <text x="8" y="120" fill="#07534f" font-size="12" font-weight="650">Keil</text>
      <text x="552" y="104" text-anchor="end" fill="${color}" font-size="12" font-weight="700">Fläche A:</text>
      <text x="552" y="120" text-anchor="end" fill="${color}" font-size="12" font-weight="700">${load.areaCm2.toFixed(1).replace('.', ',')} cm²</text>
    `;
  }

  function renderPlateau() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || !h) return;

    const iw = Math.min(w, h * 1.5);
    const ih = iw / 1.5;
    const ox = (w - iw) / 2;
    const oy = (h - ih) / 2;

    overlay.setAttribute('viewBox', `0 0 ${w} ${h}`);
    overlay.replaceChildren();

    const load = meniscusLoad(currentForce, currentArea);
    const color = pressureColor(load.visualIntensity);

    // 1. Druckzonen auf beiden Kompartimenten von assets/knie-meniskus.jpg
    // Links: Außenmeniskus (Zentrum [0.405, 0.365]), Rechts: Innenmeniskus (Zentrum [0.625, 0.333])
    const compartments = [
      { cx: 0.405, cy: 0.365, minRx: 0.045, maxRx: 0.091, minRy: 0.062, maxRy: 0.165, rot: -12 },
      { cx: 0.625, cy: 0.333, minRx: 0.048, maxRx: 0.088, minRy: 0.068, maxRy: 0.17, rot: 14 },
    ];

    for (const c of compartments) {
      const px = ox + c.cx * iw;
      const py = oy + c.cy * ih;
      const rx = (c.minRx + (c.maxRx - c.minRx) * load.areaShare) * iw;
      const ry = (c.minRy + (c.maxRy - c.minRy) * load.areaShare) * ih;
      const fullRx = c.maxRx * iw;
      const fullRy = c.maxRy * ih;

      // Gestrichelte Außenkontur der vollen Meniskus-Auflage bei verkleinerter Fläche
      if (load.areaShare < 0.85) {
        overlay.append(
          el('ellipse', {
            cx: px.toFixed(1),
            cy: py.toFixed(1),
            rx: fullRx.toFixed(1),
            ry: fullRy.toFixed(1),
            transform: `rotate(${c.rot} ${px.toFixed(1)} ${py.toFixed(1)})`,
            fill: 'none',
            stroke: '#07534f',
            'stroke-width': 1.5,
            'stroke-dasharray': '5 4',
            opacity: 0.5,
          })
        );
      }

      // Aktive Lastverteilungs-Fläche
      overlay.append(
        el('ellipse', {
          cx: px.toFixed(1),
          cy: py.toFixed(1),
          rx: rx.toFixed(1),
          ry: ry.toFixed(1),
          transform: `rotate(${c.rot} ${px.toFixed(1)} ${py.toFixed(1)})`,
          fill: color,
          'fill-opacity': (0.2 + 0.44 * load.visualIntensity).toFixed(2),
          stroke: color,
          'stroke-width': (2 + load.visualIntensity * 1.6).toFixed(1),
        })
      );

      // Innerer Druckkern bei starker Konzentration
      overlay.append(
        el('ellipse', {
          cx: px.toFixed(1),
          cy: py.toFixed(1),
          rx: (rx * 0.48).toFixed(1),
          ry: (ry * 0.48).toFixed(1),
          transform: `rotate(${c.rot} ${px.toFixed(1)} ${py.toFixed(1)})`,
          fill: color,
          'fill-opacity': (0.14 + 0.34 * load.visualIntensity).toFixed(2),
        })
      );
    }

    // 2. Interaktive Struktur-Schilder am Schienbeinplateau
    const compact = w < 460;
    const pad = Math.max(4, Math.round(w * 0.016));
    const visible = compact
      ? structures.filter((s) => s.id === selectedId)
      : structures;

    for (const btn of pinButtons.values()) btn.hidden = true;

    const mapped = visible.map((item) => ({
      item,
      el: pinButtons.get(item.id),
      px: ox + item.anchor[0] * iw,
      py: oy + item.anchor[1] * ih,
      left: item.side === 'left',
    }));

    const placeCol = (col) => {
      col.sort((a, b) => a.py - b.py);
      let nextTop = 4;
      for (const entry of col) {
        entry.el.hidden = false;
        const bh = entry.el.offsetHeight || 44;
        // Auf Smartphones Schild ganz nach oben schieben, damit beide Druckzonen vollständig frei bleiben
        entry.top = compact ? 4 : Math.max(nextTop, Math.min(entry.py - bh / 2, h - bh - 28));
        nextTop = entry.top + bh + 6;
      }
      return col;
    };

    const placed = [...placeCol(mapped.filter((x) => x.left)), ...placeCol(mapped.filter((x) => !x.left))];

    // Nicht eingeblendete Anker auf Smartphone als kleine anklickbare Punkte anzeigen
    if (compact) {
      for (const item of structures) {
        if (item.id === selectedId) continue;
        overlay.append(
          el('circle', {
            cx: (ox + item.anchor[0] * iw).toFixed(1),
            cy: (oy + item.anchor[1] * ih).toFixed(1),
            r: 5.5,
            fill: '#086c68',
            'fill-opacity': 0.8,
            stroke: '#fffaf4',
            'stroke-width': 2,
          })
        );
      }
    }

    for (const entry of placed) {
      const { item, el: btn, px, py, left } = entry;
      const isSelected = item.id === selectedId;
      const bw = btn.offsetWidth || 120;
      const leftPos = left ? pad : Math.max(pad, w - bw - pad);
      btn.style.top = `${Math.round(entry.top)}px`;
      btn.style.left = `${Math.round(leftPos)}px`;
      btn.classList.toggle('selected', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));

      const bx = left ? leftPos + bw : leftPos;
      const by = entry.top + (btn.offsetHeight || 44) / 2;
      const stroke = isSelected ? '#086c68' : '#533e2a';

      overlay.append(
        el('path', {
          d: `M${bx.toFixed(1)},${by.toFixed(1)} L${px.toFixed(1)},${py.toFixed(1)}`,
          fill: 'none',
          stroke,
          'stroke-width': isSelected ? 2.4 : 1.4,
          'stroke-dasharray': isSelected ? 'none' : '4 3',
        })
      );
      overlay.append(
        el('circle', {
          cx: px.toFixed(1),
          cy: py.toFixed(1),
          r: isSelected ? 5.5 : 4,
          fill: stroke,
          stroke: '#fffaf4',
          'stroke-width': 2,
        })
      );
      // Auch den zweiten Ansatz bzw. die zweite Knorpelfläche kennzeichnen.
      if (isSelected) {
        for (const [x, y] of item.extraAnchors ?? []) {
          overlay.append(el('circle', {
            cx: ox + x * iw, cy: oy + y * ih, r: 5.5,
            fill: stroke, stroke: '#fffaf4', 'stroke-width': 2,
          }));
        }
      }
    }

    renderWedge(load);
  }

  img.addEventListener('click', (event) => {
    const rect = img.getBoundingClientRect();
    const iw = Math.min(rect.width, rect.height * 1.5);
    const ih = iw / 1.5;
    const fx = (event.clientX - rect.left - (rect.width - iw) / 2) / iw;
    const fy = (event.clientY - rect.top - (rect.height - ih) / 2) / ih;

    let best = null;
    let bestDist = Infinity;
    for (const item of structures) {
      for (const pt of [item.anchor, ...(item.extraAnchors ?? [])]) {
        const d = Math.hypot(fx - pt[0], fy - pt[1]);
        if (d < bestDist) {
          bestDist = d;
          best = item;
        }
      }
    }
    if (best && bestDist < 0.17) onSelectStructure(best.id);
  });

  img.addEventListener('load', renderPlateau);
  new ResizeObserver(renderPlateau).observe(stage);

  return {
    update({ forceN, areaCm2, structureId } = {}) {
      if (forceN !== undefined) currentForce = forceN;
      if (areaCm2 !== undefined) currentArea = areaCm2;
      if (structureId !== undefined) selectedId = structureId;
      renderPlateau();
    },
    refresh: renderPlateau,
  };
}

// Interaktive Präparat-Ansicht für Station 1 (Hauptpräparat) sowie die statische Seitenreferenz.
// Nutzt geprüfte normalisierte Bildkoordinaten (0..1) bei object-fit: contain (Seitenverhältnis 3:2).

const SVG_NS = 'http://www.w3.org/2000/svg';

function computeImageBox(stage, aspect = 1.5) {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  const iw = Math.min(w, h * aspect);
  const ih = iw / aspect;
  return { w, h, iw, ih, ox: (w - iw) / 2, oy: (h - ih) / 2 };
}

function layoutColumn(items, maxHeight) {
  const sorted = [...items].sort((a, b) => a.py - b.py);
  let nextTop = 6;
  for (const item of sorted) {
    item.el.hidden = false;
    const h = item.el.offsetHeight || 44;
    const desired = Math.max(nextTop, Math.min(item.py - h / 2, maxHeight - h - 6));
    item.top = desired;
    nextTop = desired + h + 6;
  }
  const overflow = sorted.length
    ? sorted[sorted.length - 1].top + (sorted[sorted.length - 1].el.offsetHeight || 44) - (maxHeight - 6)
    : 0;
  if (overflow > 0) {
    for (const item of sorted) {
      item.top = Math.max(6, item.top - overflow);
    }
  }
  return sorted;
}

/**
 * Initialisiert eine interaktive Präparat-Bühne mit anklickbaren Strukturen,
 * kollisionsfreien Beschriftungen und Zielpunkten.
 */
export function createSpecimenStage({ stage, img, leaders, pins, structures, onSelect, defaultVisibleIds = [] }) {
  let selectedId = structures[0]?.id ?? null;
  let showAll = false;
  const buttons = new Map();

  for (const item of structures) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = item.short ?? item.name;
    btn.dataset.structure = item.id;
    btn.hidden = true;
    btn.addEventListener('click', () => onSelect(item.id));
    pins.append(btn);
    buttons.set(item.id, btn);
  }

  function render() {
    const box = computeImageBox(stage, 1.5);
    if (!box.w || !box.h) return;

    leaders.setAttribute('viewBox', `0 0 ${box.w} ${box.h}`);
    leaders.replaceChildren();
    for (const btn of buttons.values()) btn.hidden = true;

    const compactMobile = box.w < 460;
    const visibleIds = new Set();
    if (showAll) {
      for (const s of structures) visibleIds.add(s.id);
    } else if (compactMobile) {
      if (selectedId) visibleIds.add(selectedId);
    } else {
      for (const id of defaultVisibleIds) visibleIds.add(id);
      if (selectedId) visibleIds.add(selectedId);
    }

    // Alle nicht eingeblendeten Strukturen bleiben als dezente anwählbare Ankerpunkte sichtbar
    for (const item of structures) {
      const px = box.ox + item.anchor[0] * box.iw;
      const py = box.oy + item.anchor[1] * box.ih;
      if (!visibleIds.has(item.id)) {
        const dot = document.createElementNS(SVG_NS, 'circle');
        dot.setAttribute('cx', px.toFixed(1));
        dot.setAttribute('cy', py.toFixed(1));
        dot.setAttribute('r', '5.5');
        dot.setAttribute('fill', '#086c68');
        dot.setAttribute('fill-opacity', '0.78');
        dot.setAttribute('stroke', '#fffaf4');
        dot.setAttribute('stroke-width', '2');
        leaders.append(dot);
      }
    }

    const activeItems = [...visibleIds]
      .map((id) => structures.find((s) => s.id === id))
      .filter(Boolean)
      .map((item) => ({
        item,
        el: buttons.get(item.id),
        px: box.ox + item.anchor[0] * box.iw,
        py: box.oy + item.anchor[1] * box.ih,
        left: item.side ? item.side === 'left' : item.anchor[0] < 0.5,
      }));

    const leftItems = layoutColumn(activeItems.filter((x) => x.left), box.h - 24);
    const rightItems = layoutColumn(activeItems.filter((x) => !x.left), box.h - 24);
    const edgePad = Math.max(4, Math.round(box.w * 0.018));

    for (const entry of [...leftItems, ...rightItems]) {
      const { item, el, px, py, left } = entry;
      const isSelected = item.id === selectedId;
      const color = isSelected ? '#086c68' : '#533e2a';

      el.style.top = `${Math.round(entry.top)}px`;
      const btnW = el.offsetWidth || 120;
      const leftPos = left ? edgePad : Math.max(edgePad, box.w - btnW - edgePad);
      el.style.left = `${Math.round(leftPos)}px`;
      el.classList.toggle('selected', isSelected);
      el.setAttribute('aria-pressed', String(isSelected));

      const bx = left ? leftPos + btnW : leftPos;
      const by = entry.top + (el.offsetHeight || 44) / 2;
      const midX = bx + (px - bx) * 0.48;

      const line = document.createElementNS(SVG_NS, 'path');
      line.setAttribute('d', `M${bx.toFixed(1)},${by.toFixed(1)} L${midX.toFixed(1)},${by.toFixed(1)} L${px.toFixed(1)},${py.toFixed(1)}`);
      line.setAttribute('fill', 'none');
      line.setAttribute('stroke', color);
      line.setAttribute('stroke-width', isSelected ? '2.5' : '1.5');
      if (!isSelected) line.setAttribute('stroke-dasharray', '4 3');
      leaders.append(line);

      const dot = document.createElementNS(SVG_NS, 'circle');
      dot.setAttribute('cx', px.toFixed(1));
      dot.setAttribute('cy', py.toFixed(1));
      dot.setAttribute('r', isSelected ? '5' : '4');
      dot.setAttribute('fill', color);
      dot.setAttribute('stroke', '#fffaf4');
      dot.setAttribute('stroke-width', '2');
      leaders.append(dot);

      if (isSelected) {
        const halo = document.createElementNS(SVG_NS, 'circle');
        halo.setAttribute('cx', px.toFixed(1));
        halo.setAttribute('cy', py.toFixed(1));
        halo.setAttribute('r', '13');
        halo.setAttribute('fill', 'none');
        halo.setAttribute('stroke', '#fffaf4');
        halo.setAttribute('stroke-width', '5');
        leaders.append(halo);

        const ring = document.createElementNS(SVG_NS, 'circle');
        ring.setAttribute('cx', px.toFixed(1));
        ring.setAttribute('cy', py.toFixed(1));
        ring.setAttribute('r', '13');
        ring.setAttribute('fill', 'none');
        ring.setAttribute('stroke', '#086c68');
        ring.setAttribute('stroke-width', '2.6');
        leaders.append(ring);

        // Zweite zugehörige Stelle ebenfalls markieren (z. B. Außen- & Innenmeniskus, Schien- & Wadenbein)
        for (const extra of item.extraAnchors ?? []) {
          const ex = box.ox + extra[0] * box.iw;
          const ey = box.oy + extra[1] * box.ih;
          const subLine = document.createElementNS(SVG_NS, 'path');
          subLine.setAttribute('d', `M${px.toFixed(1)},${py.toFixed(1)} L${ex.toFixed(1)},${ey.toFixed(1)}`);
          subLine.setAttribute('fill', 'none');
          subLine.setAttribute('stroke', '#086c68');
          subLine.setAttribute('stroke-width', '1.6');
          subLine.setAttribute('stroke-dasharray', '4 3');
          leaders.append(subLine);

          const subRing = document.createElementNS(SVG_NS, 'circle');
          subRing.setAttribute('cx', ex.toFixed(1));
          subRing.setAttribute('cy', ey.toFixed(1));
          subRing.setAttribute('r', '9');
          subRing.setAttribute('fill', 'rgba(8, 108, 104, 0.14)');
          subRing.setAttribute('stroke', '#086c68');
          subRing.setAttribute('stroke-width', '2.2');
          leaders.append(subRing);
        }
      }
    }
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
      const points = [item.anchor, ...(item.extraAnchors ?? [])];
      for (const pt of points) {
        const d = Math.hypot(fx - pt[0], fy - pt[1]);
        if (d < bestDist) {
          bestDist = d;
          best = item;
        }
      }
    }
    if (best && bestDist < 0.16) {
      onSelect(best.id);
    }
  });

  img.addEventListener('load', render);
  new ResizeObserver(render).observe(stage);

  return {
    select(id) {
      selectedId = id;
      render();
    },
    setShowAll(value) {
      showAll = Boolean(value);
      render();
    },
    refresh: render,
  };
}

/**
 * Zeichnet ruhige Vergleichsbeschriftungen auf dem statischen Seitenpräparat (0°).
 */
export function createStaticPinOverlay({ stage, img, leaders, pins, items }) {
  const buttons = items.map((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = item.name;
    btn.tabIndex = -1;
    btn.style.pointerEvents = 'none';
    pins.append(btn);
    return { item, el: btn };
  });

  function render() {
    const box = computeImageBox(stage, 1.5);
    if (!box.w || !box.h) return;
    leaders.setAttribute('viewBox', `0 0 ${box.w} ${box.h}`);
    leaders.replaceChildren();

    const mapped = buttons.map(({ item, el }) => ({
      item,
      el,
      px: box.ox + item.anchor[0] * box.iw,
      py: box.oy + item.anchor[1] * box.ih,
      left: item.side === 'left',
    }));

    const leftItems = layoutColumn(mapped.filter((x) => x.left), box.h - 28);
    const rightItems = layoutColumn(mapped.filter((x) => !x.left), box.h - 28);
    const pad = Math.max(4, Math.round(box.w * 0.018));

    for (const entry of [...leftItems, ...rightItems]) {
      const { el, px, py, left } = entry;
      el.style.top = `${Math.round(entry.top)}px`;
      const btnW = el.offsetWidth || 110;
      const leftPos = left ? pad : Math.max(pad, box.w - btnW - pad);
      el.style.left = `${Math.round(leftPos)}px`;

      const bx = left ? leftPos + btnW : leftPos;
      const by = entry.top + (el.offsetHeight || 40) / 2;
      const line = document.createElementNS(SVG_NS, 'path');
      line.setAttribute('d', `M${bx.toFixed(1)},${by.toFixed(1)} L${px.toFixed(1)},${py.toFixed(1)}`);
      line.setAttribute('fill', 'none');
      line.setAttribute('stroke', '#533e2a');
      line.setAttribute('stroke-width', '1.5');
      line.setAttribute('stroke-dasharray', '4 3');
      leaders.append(line);

      const dot = document.createElementNS(SVG_NS, 'circle');
      dot.setAttribute('cx', px.toFixed(1));
      dot.setAttribute('cy', py.toFixed(1));
      dot.setAttribute('r', '4');
      dot.setAttribute('fill', '#533e2a');
      dot.setAttribute('stroke', '#fffaf4');
      dot.setAttribute('stroke-width', '2');
      leaders.append(dot);
    }
  }

  img.addEventListener('load', render);
  new ResizeObserver(render).observe(stage);
  return { refresh: render };
}

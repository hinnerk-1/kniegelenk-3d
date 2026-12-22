// Hauptsteuerung für das interaktive Lernmodell „Das Kniegelenk“ (Sekundarstufe I).
import {
  ANATOMY_STRUCTURES,
  LOAD_PRESETS,
  MENISCUS_STRUCTURES,
  MOTION_HINTS,
  MOTION_PRESETS,
  MOTION_SEQUENCE,
  QUIZ_CARDS,
  SIDE_SPECIMEN_PINS,
  STATIONS,
  TENDON_VS_LIGAMENT_TASKS,
} from './src/content.mjs';
import { MAX_AREA_CM2, MAX_FLEXION_DEG, MIN_AREA_CM2, kneeKinematics, meniscusLoad } from './src/biomechanics.mjs';
import { createSpecimenStage, createStaticPinOverlay } from './src/anatomy-view.js';
import { createMotionView } from './src/motion-view.js';
import { createLoadView } from './src/load-view.js';

const $ = (id) => document.getElementById(id);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const fmtInt = (n) => Math.round(n).toLocaleString('de-DE');
const fmtMax1 = (n) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });
const fmtDec = (n) => n.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

let currentStationIndex = 0;
let selectedStructureId = 'kreuzbaender';
let showAllLabels = false;

let motionMode = 'dynamic';
let flexionAngle = 0;
let flexionDirection = 0;
let motionSituation = 'koerpergewicht';
let showBands = true;
let motionPlaying = false;
let motionFrame = 0;
let motionStepTimer = 0;
let directionResetTimer = 0;

// 3D-Modell: eine Zeichenfläche für Station 1 und 2, wird erst bei Bedarf geladen
let specimenMode = 'bild';
let knee3d = null;
let knee3dLoading = null;
let partInfo = new Map();
let selectedPartId = null;
let anatomyView = 'dreiviertel';
let anatomyLayer = 'alle';
const hiddenParts = new Set();
const ghostParts = new Set();
let motionView3d = 'innen';
let showMuscles = true;

let forceN = 1500;
let areaCm2 = 8.0;
let selectedMeniscusId = 'innenmeniskus';

// --- Navigation & Lernweg ---
function setMenuOpen(open, restoreFocus = false) {
  $('lesson-nav').hidden = !open;
  $('learn').setAttribute('aria-expanded', String(open));
  if (open) {
    $('lesson-nav').querySelector('[aria-current="step"]')?.focus();
  } else if (restoreFocus) {
    $('learn').focus();
  }
}

function buildLessonMenu() {
  const nav = $('lesson-list');
  for (const station of STATIONS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.lesson = station.id;
    btn.innerHTML = `<strong>${station.title}</strong><span>${station.desc}</span>`;
    btn.addEventListener('click', () => goToStation(station.id));
    nav.append(btn);
  }
}

function goToStation(id, { focus = true, scrollTop = true } = {}) {
  const idx = STATIONS.findIndex((s) => s.id === id);
  if (idx < 0) return;

  if (idx !== currentStationIndex) {
    stopMotionPlayback();
  }
  currentStationIndex = idx;
  const station = STATIONS[idx];

  for (const s of STATIONS) {
    $(s.id).hidden = s.id !== id;
  }

  for (const btn of document.querySelectorAll('[data-lesson]')) {
    if (btn.dataset.lesson === id) btn.setAttribute('aria-current', 'step');
    else btn.removeAttribute('aria-current');
  }

  $('question').textContent = station.question;
  $('subtitle').textContent = station.subtitle;

  const hasPrev = idx > 0;
  const hasNext = idx < STATIONS.length - 1;
  const prevTitle = hasPrev ? STATIONS[idx - 1].title : '';
  const nextTitle = hasNext ? STATIONS[idx + 1].title : STATIONS[0].title;

  $('prev-lesson').hidden = !hasPrev;
  $('prev-lesson').textContent = hasPrev ? `‹ Zurück` : '';
  $('next-lesson').textContent = hasNext ? `Weiter: ${nextTitle} ›` : 'Zum Anfang ›';

  $('foot-prev').hidden = !hasPrev;
  $('foot-prev').textContent = hasPrev ? `‹ Zurück: ${prevTitle}` : '';
  $('foot-next').textContent = hasNext ? `Weiter: ${nextTitle} ›` : 'Zurück zum Start: Anatomie ›';

  setMenuOpen(false);
  showQuizCard(station.defaultCard);

  requestAnimationFrame(() => {
    if (id === 'anatomie') anatomyStage.refresh();
    if (id === 'bewegung') {
      if (motionMode !== 'specimen') updateMotionUI();
      sideSpecimenOverlay.refresh();
    }
    if (id === 'belastung') loadView.refresh();
    sync3d();
  });

  if (focus) {
    $('question').focus({ preventScroll: true });
    if (scrollTop) window.scrollTo({ top: 0, behavior: 'auto' });
  }
}

// --- Station 1: Anatomie entdecken ---
const anatomyStage = createSpecimenStage({
  stage: $('anatomy-stage'),
  img: $('anatomy-image'),
  leaders: $('anatomy-leaders'),
  pins: $('anatomy-pins'),
  structures: ANATOMY_STRUCTURES,
  defaultVisibleIds: ['oberschenkel', 'muskeln_sehnen', 'kreuzbaender', 'menisken'],
  onSelect: selectAnatomyStructure,
});

function initAnatomyControls() {
  const select = $('structure-select');
  for (const item of ANATOMY_STRUCTURES) {
    select.add(new Option(item.name, item.id));
  }
  select.addEventListener('change', (e) => selectAnatomyStructure(e.target.value));

  $('toggle-labels').addEventListener('click', () => {
    showAllLabels = !showAllLabels;
    $('toggle-labels').setAttribute('aria-pressed', String(showAllLabels));
    anatomyStage.setShowAll(showAllLabels);
  });

  for (const btn of document.querySelectorAll('[data-specimen-mode]')) {
    btn.addEventListener('click', () => setSpecimenMode(btn.dataset.specimenMode));
  }

  selectAnatomyStructure(selectedStructureId);
}

function selectAnatomyStructure(id, partId = null) {
  const item = ANATOMY_STRUCTURES.find((s) => s.id === id) ?? ANATOMY_STRUCTURES[0];
  selectedStructureId = item.id;
  selectedPartId = partId;

  $('structure-select').value = item.id;
  $('structure-swatch').style.background = item.color;
  $('structure-category').textContent = item.category;
  $('structure-title').textContent = item.name;
  $('structure-info').textContent = item.text;

  const dist = $('structure-distinction');
  if (item.distinction) {
    dist.textContent = item.distinction;
    dist.hidden = false;
  } else {
    dist.hidden = true;
  }

  const exploreBtn = $('structure-explore');
  exploreBtn.textContent = item.goLabel;
  exploreBtn.onclick = () => {
    // Wer im 3D-Modell schaut, bleibt beim Wechsel in die Bewegung dort
    if (item.go === 'bewegung' && specimenMode === '3d') setMotionMode('3d');
    goToStation(item.go);
  };

  anatomyStage.select(item.id);
  updatePartUI();
}

// --- 3D-Modell (Station 1 und 2) ---
function setSpecimenMode(mode) {
  specimenMode = mode;
  const is3d = mode === '3d';
  $('anatomy-stage').hidden = is3d;
  $('anatomy-3d').hidden = !is3d;
  $('anatomy-views').hidden = !is3d;
  $('anatomy-layers').hidden = !is3d;
  $('toggle-labels').hidden = is3d;
  for (const btn of document.querySelectorAll('[data-specimen-mode]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.specimenMode === mode));
  }
  $('anatomy-caption').textContent = is3d
    ? '3D-Modell · Rechtes Knie in Streckung (0°)'
    : 'Anatomisches Lehrpräparat · Rechtes Knie von vorn-außen (KI-Illustration)';
  updatePartUI();
  sync3d();
  if (!is3d) requestAnimationFrame(() => anatomyStage.refresh());
}

/** Zeigt das 3D-Modell in der sichtbaren Station oder hält es an. */
async function sync3d() {
  const station = STATIONS[currentStationIndex].id;
  const active = (station === 'anatomie' && specimenMode === '3d') || (station === 'bewegung' && motionMode === '3d');
  if (!active) {
    knee3d?.pause();
    return;
  }
  const stage = $(station === 'anatomie' ? 'anatomy-3d' : 'motion-3d');
  const message = stage.querySelector('.stage-message');
  if (!knee3d) {
    message.textContent = '3D-Modell wird geladen …';
    message.hidden = false;
    try {
      await load3d();
    } catch (error) {
      console.warn('3D-Modell nicht verfügbar:', error);
      message.textContent = 'Das 3D-Modell lässt sich auf diesem Gerät nicht anzeigen.';
      return;
    }
    message.hidden = true;
    // Während des Ladens kann jemand weitergeblättert haben
    sync3d();
    return;
  }
  message.hidden = true;

  if (station === 'anatomie') {
    knee3d.mount(stage, 'Drehbares 3D-Modell des rechten Kniegelenks in Streckung');
    knee3d.setAngle(0);
    knee3d.setLayer(anatomyLayer);
    for (const id of hiddenParts) knee3d.setVisible(id, false);
    for (const id of ghostParts) knee3d.setGhost(id, true);
    knee3d.setView(anatomyView, { animate: false });
  } else {
    knee3d.mount(stage, 'Drehbares 3D-Modell des rechten Kniegelenks, beugbar von 0 bis 100 Grad');
    knee3d.setLayer(showMuscles ? 'alle' : 'gelenk');
    knee3d.setAngle(flexionAngle);
    knee3d.setView(motionView3d, { animate: false });
  }
  updateViewButtons();
  updatePartUI();
}

function load3d() {
  knee3dLoading ??= Promise.all([
    import('./src/knee3d-view.js'),
    fetch('./assets-3d/strukturen.json').then((r) => {
      if (!r.ok) throw new Error(`strukturen.json: ${r.status}`);
      return r.json();
    }),
  ])
    .then(async ([module, data]) => {
      partInfo = new Map(data.strukturen.map((s) => [s.id, s]));
      knee3d = await module.createKnee3d({ onPick: pickPart, onTurn: clearViewButtons, reducedMotion });
      buildPartList();
    })
    .catch((error) => {
      knee3dLoading = null; // beim nächsten Umschalten erneut versuchen
      throw error;
    });
  return knee3dLoading;
}

function pickPart(id) {
  if (STATIONS[currentStationIndex].id !== 'anatomie') return;
  if (id === selectedPartId) selectAnatomyStructure(selectedStructureId);
  else selectAnatomyStructure(partInfo.get(id)?.content_id, id);
}

/** Angetipptes Einzelteil oder alle Teile der gewählten Struktur. */
function currentParts() {
  if (selectedPartId) return [selectedPartId];
  return [...partInfo.values()].filter((p) => p.content_id === selectedStructureId).map((p) => p.id);
}

function buildPartList() {
  $('part-list').replaceChildren();
  for (const id of partInfo.keys()) {
    const row = document.createElement('li');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.dataset.part = id;
    box.setAttribute('aria-label', `${partInfo.get(id).name_de} anzeigen`);
    box.addEventListener('change', () => setPartsHidden([id], !box.checked));
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.partPick = id;
    btn.textContent = partInfo.get(id).name_de;
    btn.addEventListener('click', () => pickPart(id));
    row.append(box, btn);
    $('part-list').append(row);
  }
}

function setPartsHidden(ids, hidden) {
  for (const id of ids) {
    if (hidden) hiddenParts.add(id);
    else hiddenParts.delete(id);
    knee3d.setVisible(id, !hidden);
  }
  updatePartUI();
}

function updatePartUI() {
  const active = specimenMode === '3d' && Boolean(knee3d);
  $('part-actions').hidden = !active;
  const part = active ? partInfo.get(selectedPartId) : null;
  const note = $('structure-part');
  note.hidden = !part;
  if (part) {
    const name = document.createElement('strong');
    name.textContent = part.name_de;
    const latin = document.createElement('em');
    latin.textContent = part.name_lat;
    note.replaceChildren(name, latin, part.funktion_kurz);
  }
  if (!active || STATIONS[currentStationIndex].id !== 'anatomie') {
    knee3d?.highlight([]);
    return;
  }
  const ids = currentParts();
  knee3d.highlight(ids);
  $('part-ghost').setAttribute('aria-pressed', String(ids.every((id) => knee3d.isGhost(id))));
  $('part-hide').setAttribute('aria-pressed', String(ids.every((id) => !knee3d.isVisible(id))));
  for (const box of $('part-list').querySelectorAll('input')) box.checked = knee3d.isVisible(box.dataset.part);
  for (const btn of $('part-list').querySelectorAll('button')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.partPick === selectedPartId));
  }
}

$('part-ghost').addEventListener('click', () => {
  const ghost = $('part-ghost').getAttribute('aria-pressed') !== 'true';
  for (const id of currentParts()) {
    if (ghost) ghostParts.add(id);
    else ghostParts.delete(id);
    knee3d.setGhost(id, ghost);
  }
  updatePartUI();
});

$('part-hide').addEventListener('click', () => {
  setPartsHidden(currentParts(), $('part-hide').getAttribute('aria-pressed') !== 'true');
});

function setAnatomyLayer(name) {
  anatomyLayer = name;
  hiddenParts.clear();
  ghostParts.clear();
  for (const btn of document.querySelectorAll('[data-layer3d]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.layer3d === name));
  }
  knee3d?.setLayer(name);
  updatePartUI();
}

for (const btn of document.querySelectorAll('[data-layer3d]')) {
  btn.addEventListener('click', () => {
    setAnatomyLayer(btn.dataset.layer3d);
    // Das Plateau erkennt man nur von oben; dieselbe Ansicht passt danach auch wieder zum ganzen Knie
    if (btn.dataset.layer3d === 'menisken' || anatomyView === 'oben') setView3d('oben');
  });
}

function setView3d(name) {
  if (STATIONS[currentStationIndex].id === 'anatomie') anatomyView = name;
  else motionView3d = name;
  knee3d?.setView(name);
  updateViewButtons();
}

function updateViewButtons() {
  for (const btn of document.querySelectorAll('[data-view3d]')) {
    const chosen = btn.closest('#anatomy-views') ? anatomyView : motionView3d;
    btn.setAttribute('aria-pressed', String(btn.dataset.view3d === chosen));
  }
}

/** Von Hand gedreht: Keine der festen Blickrichtungen trifft mehr zu. */
function clearViewButtons() {
  for (const btn of document.querySelectorAll('[data-view3d]')) btn.setAttribute('aria-pressed', 'false');
}

for (const btn of document.querySelectorAll('[data-view3d]')) {
  btn.addEventListener('click', () => setView3d(btn.dataset.view3d));
}

// Übung 1: Sehne oder Band?
let tvlIndex = 0;
const tvlAnswers = new Map();

function renderTvlTask() {
  const task = TENDON_VS_LIGAMENT_TASKS[tvlIndex];
  const chosen = tvlAnswers.get(tvlIndex);
  $('tvl-count').textContent = `Aufgabe ${tvlIndex + 1} von ${TENDON_VS_LIGAMENT_TASKS.length}`;
  $('tvl-prompt').textContent = task.prompt;
  $('tvl-prev').disabled = tvlIndex === 0;
  $('tvl-next').disabled = tvlIndex === TENDON_VS_LIGAMENT_TASKS.length - 1;

  for (const btn of document.querySelectorAll('[data-tvl]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.tvl === chosen));
  }

  const fb = $('tvl-feedback');
  if (!chosen) {
    fb.textContent = '';
    fb.classList.remove('is-hint');
  } else if (chosen === task.answer) {
    fb.textContent = `Richtig. ${task.feedback}`;
    fb.classList.remove('is-hint');
  } else {
    fb.textContent = `Noch nicht ganz. ${task.feedback}`;
    fb.classList.add('is-hint');
  }
}

for (const btn of document.querySelectorAll('[data-tvl]')) {
  btn.addEventListener('click', () => {
    tvlAnswers.set(tvlIndex, btn.dataset.tvl);
    renderTvlTask();
  });
}
$('tvl-prev').addEventListener('click', () => {
  tvlIndex = Math.max(0, tvlIndex - 1);
  renderTvlTask();
});
$('tvl-next').addEventListener('click', () => {
  tvlIndex = Math.min(TENDON_VS_LIGAMENT_TASKS.length - 1, tvlIndex + 1);
  renderTvlTask();
});

// --- Station 2: Bewegung verstehen ---
const motionView = createMotionView($('motion-svg'), {
  onAngleChange(nextAngle, fromUser) {
    if (fromUser) stopMotionPlayback();
    setFlexionAngle(nextAngle, fromUser);
  },
});

const sideSpecimenOverlay = createStaticPinOverlay({
  stage: $('motion-specimen-wrap'),
  img: $('side-specimen-image'),
  leaders: $('side-leaders'),
  pins: $('side-pins'),
  items: SIDE_SPECIMEN_PINS,
});

function setMotionMode(mode) {
  motionMode = mode;
  $('motion-dynamic-wrap').hidden = mode !== 'dynamic';
  $('motion-3d').hidden = mode !== '3d';
  $('motion-specimen-wrap').hidden = mode !== 'specimen';
  // Regler und Anzeigen gehören zu den beweglichen Modellen, nicht zum Standbild
  for (const part of document.querySelectorAll('[data-motion-only]')) {
    part.hidden = !part.dataset.motionOnly.split(' ').includes(mode);
  }
  for (const btn of document.querySelectorAll('[data-motion-mode]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.motionMode === mode));
  }
  $('motion-caption').textContent =
    mode === 'dynamic'
      ? 'Funktionsmodell in Seitenansicht · Ziehe am Unterschenkel oder nutze den Regler'
      : mode === '3d'
        ? '3D-Modell · Rechtes Knie, frei drehbar'
        : 'Seitliches Lehrpräparat (0° Streckung) · Ausgangspunkt für das bewegliche Funktionsmodell';
  if (mode === 'specimen') {
    stopMotionPlayback();
    clearTimeout(directionResetTimer);
    $('motion-phase').textContent = 'Seitenpräparat · 0° Streckstellung';
    $('motion-note').textContent = 'Das Präparat zeigt das gestreckte Knie. Wähle eine Alltagsstellung, um es im Funktionsmodell zu bewegen.';
    for (const btn of $('motion-presets').children) btn.setAttribute('aria-pressed', 'false');
    requestAnimationFrame(() => sideSpecimenOverlay.refresh());
  } else {
    updateMotionUI();
  }
  sync3d();
}

for (const btn of document.querySelectorAll('[data-motion-mode]')) {
  btn.addEventListener('click', () => setMotionMode(btn.dataset.motionMode));
}

function initMotionPresets() {
  const wrap = $('motion-presets');
  for (const preset of MOTION_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.preset = preset.id;
    btn.textContent = `${preset.label} (${preset.angle}°)`;
    btn.addEventListener('click', () => {
      stopMotionPlayback();
      if (motionMode === 'specimen') setMotionMode('dynamic');
      motionSituation = preset.situation;
      animateAngleTo(preset.angle);
    });
    wrap.append(btn);
  }
}

function setFlexionAngle(nextAngle, detectDirection = false) {
  const clamped = Math.max(0, Math.min(MAX_FLEXION_DEG, Math.round(nextAngle)));
  if (detectDirection && clamped !== flexionAngle) {
    flexionDirection = Math.sign(clamped - flexionAngle);
    clearTimeout(directionResetTimer);
    directionResetTimer = setTimeout(() => {
      flexionDirection = 0;
      updateMotionUI();
    }, 650);
  }
  flexionAngle = clamped;
  updateMotionUI();
}

function updateMotionUI() {
  const k = kneeKinematics(flexionAngle, motionSituation);
  if (motionMode === '3d') knee3d?.setAngle(flexionAngle);
  else motionView.render(flexionAngle, motionSituation, showBands);

  $('flexion-range').value = String(Math.round(flexionAngle));
  $('flexion-value').textContent = `${Math.round(flexionAngle)}°`;
  if (motionMode !== 'specimen') {
    $('motion-phase').textContent = k.phaseLabel;
  }

  $('roll-glide-text').textContent = k.rollGlideLabel;
  $('roll-glide-hint').textContent =
    flexionAngle <= 32
      ? 'Zu Beginn der Beugung überwiegt das Rollen: Die Kontaktstelle wandert auf dem Schienbein nach hinten.'
      : 'Die Rolle gleitet zunehmend auf der Stelle. Sonst würde sie hinten vom Schienbein abrollen.';

  $('quad-meter').style.width = `${Math.round(k.quadActivity * 100)}%`;
  $('muscle-situation').textContent = motionSituation === 'frei' ? 'Bein frei' : 'unter Körpergewicht';
  $('ham-meter').style.width = `${Math.round(k.hamActivity * 100)}%`;
  $('collat-meter').style.width = `${Math.round(k.collateralTension * 100)}%`;
  $('cruciate-meter').style.width = `${Math.round(((k.aclTension + k.pclTension) / 2) * 100)}%`;
  $('rotation-note').textContent = k.rotationNote;

  // Aktiven Alltags-Preset markieren
  // Nur in Ruhe: Während der Bewegung zählt der Hinweis zur Richtung.
  let matchedPreset = null;
  for (const btn of $('motion-presets').children) {
    const preset = MOTION_PRESETS.find((p) => p.id === btn.dataset.preset);
    const match =
      flexionDirection === 0 && preset.situation === motionSituation && Math.abs(preset.angle - flexionAngle) <= 3;
    btn.setAttribute('aria-pressed', String(match));
    if (match) matchedPreset = preset;
  }

  const hints = MOTION_HINTS[motionSituation];
  $('motion-note').textContent =
    matchedPreset?.note ??
    (flexionDirection < 0 ? hints.strecken : flexionDirection > 0 ? hints.beugen : hints.halten);
}

function animateAngleTo(target) {
  stopMotionPlayback();
  if (reducedMotion.matches || Math.abs(target - flexionAngle) < 2) {
    flexionDirection = 0;
    setFlexionAngle(target);
    return;
  }
  const start = flexionAngle;
  const dir = Math.sign(target - start);
  const duration = Math.max(320, Math.abs(target - start) * 7);
  const t0 = performance.now();

  const step = (now) => {
    const p = Math.min(1, (now - t0) / duration);
    const eased = 0.5 - Math.cos(p * Math.PI) / 2;
    flexionDirection = p < 0.98 ? dir : 0;
    flexionAngle = p < 1 ? start + (target - start) * eased : target;
    updateMotionUI();
    if (p < 1) {
      motionFrame = requestAnimationFrame(step);
    }
  };
  motionFrame = requestAnimationFrame(step);
}

function playButtonLabel() {
  if (motionPlaying) return 'Bewegung anhalten';
  return reducedMotion.matches ? 'In Schritten abspielen' : 'Bewegung abspielen';
}

function stopMotionPlayback() {
  cancelAnimationFrame(motionFrame);
  clearTimeout(motionStepTimer);
  motionPlaying = false;
  flexionDirection = 0;
  flexionAngle = Math.round(flexionAngle);
  $('btn-play-motion').textContent = playButtonLabel();
}

function startMotionCycle() {
  if (motionMode === 'specimen') setMotionMode('dynamic');
  motionPlaying = true;
  $('btn-play-motion').textContent = playButtonLabel();

  if (reducedMotion.matches) {
    const stops = [0, 30, 65, 100, 65, 30];
    let stepIdx = 0;
    const nextStop = () => {
      if (!motionPlaying) return;
      const target = stops[stepIdx % stops.length];
      flexionDirection = Math.sign(target - flexionAngle);
      flexionAngle = target;
      updateMotionUI();
      stepIdx++;
      motionStepTimer = setTimeout(nextStop, 1200);
    };
    nextStop();
    return;
  }

  // Kosinus statt gleichbleibendem Tempo: An beiden Enden wird die Bewegung sanft abgebremst
  const half = MAX_FLEXION_DEG / 2;
  let phase = Math.acos(1 - flexionAngle / half);
  let last = performance.now();
  const loop = (now) => {
    if (!motionPlaying) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    phase = (phase + dt * 0.96) % (2 * Math.PI);
    flexionAngle = half * (1 - Math.cos(phase));
    flexionDirection = phase < Math.PI ? 1 : -1;
    updateMotionUI();
    motionFrame = requestAnimationFrame(loop);
  };
  motionFrame = requestAnimationFrame(loop);
}

$('flexion-range').addEventListener('input', (e) => {
  stopMotionPlayback();
  setFlexionAngle(Number(e.target.value), true);
});

$('btn-play-motion').addEventListener('click', () => {
  if (motionPlaying) {
    stopMotionPlayback();
    updateMotionUI();
  } else {
    startMotionCycle();
  }
});

$('btn-show-bands').addEventListener('click', () => {
  showBands = !showBands;
  $('btn-show-bands').setAttribute('aria-pressed', String(showBands));
  updateMotionUI();
});

$('btn-show-muscles').addEventListener('click', () => {
  showMuscles = !showMuscles;
  $('btn-show-muscles').setAttribute('aria-pressed', String(showMuscles));
  knee3d?.setLayer(showMuscles ? 'alle' : 'gelenk');
});

reducedMotion.addEventListener('change', () => {
  if (motionPlaying) stopMotionPlayback();
  else $('btn-play-motion').textContent = playButtonLabel();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && motionPlaying) stopMotionPlayback();
});

// Übung 2: Reihenfolge beim Strecken
let seqProgress = 0;

function resetSequence() {
  seqProgress = 0;
  $('seq-ordered').replaceChildren();
  $('seq-feedback').textContent = '';
  $('seq-feedback').classList.remove('is-hint');
  $('seq-retry').hidden = true;
  for (const btn of $('seq-choices').children) btn.hidden = false;
}

function initSequenceExercise() {
  const order = [2, 0, 3, 1];
  for (const idx of order) {
    const item = MOTION_SEQUENCE[idx];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = item.label;
    btn.addEventListener('click', () => {
      const expected = MOTION_SEQUENCE[seqProgress];
      const fb = $('seq-feedback');
      if (item.id !== expected.id) {
        fb.textContent =
          seqProgress === 0
            ? 'Beginne mit dem Auslöser: Was erzeugt überhaupt die Zugkraft?'
            : 'Dieser Schritt folgt später. Was passiert direkt nach dem letzten gewählten Schritt?';
        fb.classList.add('is-hint');
        return;
      }
      const li = document.createElement('li');
      li.textContent = item.label;
      $('seq-ordered').append(li);
      btn.hidden = true;
      seqProgress++;
      const done = seqProgress === MOTION_SEQUENCE.length;
      fb.textContent = `Richtig. ${item.explanation}${done ? ' Die Wirkungskette ist vollständig!' : ''}`;
      fb.classList.remove('is-hint');
      $('seq-retry').hidden = !done;
      const nextFocus = [...$('seq-choices').children].find((c) => !c.hidden) ?? $('seq-retry');
      nextFocus.focus({ preventScroll: true });
    });
    $('seq-choices').append(btn);
  }
  $('seq-retry').addEventListener('click', () => {
    resetSequence();
    $('seq-choices').firstElementChild?.focus({ preventScroll: true });
  });
}

// --- Station 3: Belastung und Menisken ---
const loadView = createLoadView({
  stage: $('meniscus-stage'),
  img: $('meniscus-image'),
  overlay: $('meniscus-overlay'),
  pins: $('meniscus-pins'),
  wedgeSvg: $('wedge-svg'),
  structures: MENISCUS_STRUCTURES,
  onSelectStructure: selectMeniscusStructure,
});

function selectMeniscusStructure(id) {
  const item = MENISCUS_STRUCTURES.find((s) => s.id === id) ?? MENISCUS_STRUCTURES[0];
  selectedMeniscusId = item.id;
  $('meniscus-title').textContent = item.name;
  $('meniscus-info').textContent = item.text;
  loadView.update({ structureId: item.id });
}

function initLoadPresets() {
  const wrap = $('load-presets');
  for (const preset of LOAD_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.loadForce = String(preset.forceN);
    btn.textContent = preset.label;
    btn.addEventListener('click', () => {
      forceN = preset.forceN;
      updateLoadUI(preset.note);
    });
    wrap.append(btn);
  }
}

function updateLoadUI(customNote = null) {
  const load = meniscusLoad(forceN, areaCm2);
  loadView.update({ forceN: load.forceN, areaCm2: load.areaCm2 });

  $('force-range').value = String(load.forceN);
  $('force-value').textContent = `${fmtInt(load.forceN)} N (${fmtDec(load.bodyWeightFactor)}×)`;

  $('area-range').value = String(load.areaCm2);
  $('area-value').textContent = `${fmtDec(load.areaCm2)} cm²`;
  $('area-full').setAttribute('aria-pressed', String(load.areaCm2 >= 7.8));
  $('area-small').setAttribute('aria-pressed', String(load.areaCm2 <= 2.2));

  $('pressure-readout').textContent = `${fmtMax1(load.pressureNPerCm2)} N/cm²`;
  $('pressure-equation').textContent = `${fmtInt(load.forceN)} N ÷ ${fmtDec(load.areaCm2)} cm² = ${fmtMax1(load.pressureNPerCm2)} N/cm²`;
  $('pressure-meter').style.width = `${Math.round(load.visualIntensity * 100)}%`;
  $('pressure-meter').style.background =
    load.visualIntensity < 0.4 ? '#086c68' : load.visualIntensity < 0.72 ? '#b5681c' : '#94362a';

  $('pressure-compare').textContent =
    load.pressureFactorVsFullArea > 1.05
      ? `${fmtDec(load.pressureFactorVsFullArea)}× so hoher Druck wie mit voller Meniskus-Auflage (8 cm²)`
      : `${fmtDec(load.pressureFactorVsStanding)}× so hoher Druck wie beim ruhigen Stehen`;

  $('wedge-state').textContent = load.distributionLabel;

  let matchedPreset = null;
  for (const btn of $('load-presets').children) {
    const match = Number(btn.dataset.loadForce) === load.forceN;
    btn.setAttribute('aria-pressed', String(match));
    if (match) matchedPreset = LOAD_PRESETS.find((p) => p.forceN === load.forceN);
  }

  $('load-context').textContent =
    customNote ??
    matchedPreset?.note ??
    'Vergleiche: Dieselbe Kraft F erzeugt bei kleinerer Kontaktfläche A einen deutlich höheren Flächendruck p = F / A.';
}

$('force-range').addEventListener('input', (e) => {
  forceN = Number(e.target.value);
  updateLoadUI();
});

$('area-range').addEventListener('input', (e) => {
  areaCm2 = Number(e.target.value);
  updateLoadUI();
});

$('area-full').addEventListener('click', () => {
  areaCm2 = MAX_AREA_CM2;
  updateLoadUI();
});

$('area-small').addEventListener('click', () => {
  areaCm2 = MIN_AREA_CM2;
  updateLoadUI();
});

// Übung 3: Druckvorhersage
for (const btn of document.querySelectorAll('[data-load-ans]')) {
  btn.addEventListener('click', () => {
    const choice = btn.dataset.loadAns;
    for (const b of document.querySelectorAll('[data-load-ans]')) {
      b.setAttribute('aria-pressed', String(b === btn));
    }
    const fb = $('load-q-feedback');
    if (choice === 'double') {
      fb.textContent =
        'Richtig! Bei gleicher Kraft F (1.500 N) und halber Fläche A (4 cm² statt 8 cm²) steigt der Druck p = F / A von 187,5 N/cm² auf 375 N/cm² – genau das Doppelte.';
      fb.classList.remove('is-hint');
    } else {
      fb.textContent =
        'Überprüfe mit p = F / A: Wenn sich dieselbe Kraft von 1.500 N auf halb so viel Fläche verteilt, muss jeder Quadratzentimeter doppelt so viel Kraft tragen.';
      fb.classList.add('is-hint');
    }
  });
}

$('load-q-apply').addEventListener('click', () => {
  forceN = 1500;
  areaCm2 = 4.0;
  updateLoadUI('Prüfung im Modell: 1.500 N auf 4,0 cm² ergeben 375 N/cm² – doppelt so viel wie auf 8,0 cm².');
  $('meniscus-stage').scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'center' });
});

// --- „Stimmt das?“-Karten ---
let quizIndex = 0;
const quizAnswers = new Map();

function showQuizCard(index) {
  quizIndex = Math.max(0, Math.min(QUIZ_CARDS.length - 1, index));
  const card = QUIZ_CARDS[quizIndex];
  $('quiz-count').textContent = `Karte ${quizIndex + 1} von ${QUIZ_CARDS.length}`;
  $('quiz-statement').textContent = card.statement;
  $('prev-card').disabled = quizIndex === 0;
  $('next-card').disabled = quizIndex === QUIZ_CARDS.length - 1;
  renderQuizFeedback();
}

function renderQuizFeedback() {
  const card = QUIZ_CARDS[quizIndex];
  const answer = quizAnswers.get(quizIndex);
  const fb = $('quiz-feedback');
  const checkBtn = $('quiz-check');

  for (const btn of document.querySelectorAll('[data-answer]')) {
    btn.setAttribute('aria-pressed', String(String(answer) === btn.dataset.answer));
  }

  if (answer === undefined) {
    fb.textContent = '';
    fb.classList.remove('is-hint');
    checkBtn.hidden = true;
    return;
  }

  const right = answer === card.correct;
  fb.textContent = `${right ? 'Richtig.' : 'Überlege noch einmal.'} ${card.explanation}`;
  fb.classList.toggle('is-hint', !right);

  checkBtn.textContent = `${card.checkLabel} ›`;
  checkBtn.hidden = false;
  checkBtn.onclick = () => applyQuizAction(card.action);
}

function applyQuizAction(action) {
  if (!action) return;
  $('quiz').open = false;
  goToStation(action.station);
  if (action.structure) selectAnatomyStructure(action.structure);
  if (action.angle !== undefined) {
    setMotionMode('dynamic');
    motionSituation = 'koerpergewicht';
    animateAngleTo(action.angle);
  }
  if (action.forceN !== undefined || action.areaCm2 !== undefined) {
    if (action.forceN !== undefined) forceN = action.forceN;
    if (action.areaCm2 !== undefined) areaCm2 = action.areaCm2;
    updateLoadUI();
  }
}

for (const btn of document.querySelectorAll('[data-answer]')) {
  btn.addEventListener('click', () => {
    quizAnswers.set(quizIndex, btn.dataset.answer === 'true');
    renderQuizFeedback();
  });
}

$('prev-card').addEventListener('click', () => {
  showQuizCard(quizIndex - 1);
  $('quiz-statement').focus({ preventScroll: true });
});
$('next-card').addEventListener('click', () => {
  showQuizCard(quizIndex + 1);
  $('quiz-statement').focus({ preventScroll: true });
});

// --- Globale Kopfzeilen- & Fußzeilen-Aktionen ---
$('learn').addEventListener('click', () => {
  if ($('lesson-nav').hidden) setMenuOpen(true);
  else setMenuOpen(false, true);
});
$('close-learn').addEventListener('click', () => setMenuOpen(false, true));

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('lesson-nav').hidden && !$('limits-dialog').open) {
    setMenuOpen(false, true);
  }
});

document.addEventListener('click', (e) => {
  if (!$('lesson-nav').hidden && !$('lesson-nav').contains(e.target) && !$('learn').contains(e.target)) {
    setMenuOpen(false);
  }
});

$('limits').addEventListener('click', () => $('limits-dialog').showModal());

const goPrev = () => {
  if (currentStationIndex > 0) goToStation(STATIONS[currentStationIndex - 1].id);
};
const goNext = () => {
  goToStation(STATIONS[(currentStationIndex + 1) % STATIONS.length].id);
};

$('prev-lesson').addEventListener('click', goPrev);
$('next-lesson').addEventListener('click', goNext);
$('foot-prev').addEventListener('click', goPrev);
$('foot-next').addEventListener('click', goNext);

$('reset').addEventListener('click', () => {
  const id = STATIONS[currentStationIndex].id;
  if (id === 'anatomie') {
    showAllLabels = false;
    $('toggle-labels').setAttribute('aria-pressed', 'false');
    anatomyStage.setShowAll(false);
    anatomyView = 'dreiviertel';
    setAnatomyLayer('alle');
    setSpecimenMode('bild');
    selectAnatomyStructure('kreuzbaender');
    tvlIndex = 0;
    tvlAnswers.clear();
    renderTvlTask();
    $('tendon-exercise').open = false;
  } else if (id === 'bewegung') {
    stopMotionPlayback();
    setMotionMode('dynamic');
    showBands = true;
    showMuscles = true;
    $('btn-show-muscles').setAttribute('aria-pressed', 'true');
    motionView3d = 'innen';
    motionSituation = 'koerpergewicht';
    $('btn-show-bands').setAttribute('aria-pressed', 'true');
    setFlexionAngle(0);
    resetSequence();
    $('sequence-exercise').open = false;
  } else {
    forceN = 1500;
    areaCm2 = 8.0;
    selectMeniscusStructure('innenmeniskus');
    updateLoadUI();
    for (const b of document.querySelectorAll('[data-load-ans]')) b.setAttribute('aria-pressed', 'false');
    $('load-q-feedback').textContent = '';
    $('pressure-exercise').open = false;
  }
  quizAnswers.clear();
  showQuizCard(STATIONS[currentStationIndex].defaultCard);
  $('quiz').open = false;
  setMenuOpen(false);
});

// --- Initialisierung ---
buildLessonMenu();
initAnatomyControls();
renderTvlTask();
initMotionPresets();
initSequenceExercise();
updateMotionUI();
initLoadPresets();
selectMeniscusStructure(selectedMeniscusId);
updateLoadUI();
goToStation('anatomie', { focus: false, scrollTop: false });

// Kleiner Diagnosestatus für automatisierte Prüfungen
window.__knie = {
  goToStation,
  selectAnatomyStructure,
  setFlexionAngle,
  setMotionMode,
  setSpecimenMode,
  setLoad(f, a) {
    forceN = f;
    areaCm2 = a;
    updateLoadUI();
  },
  getState: () => ({
    station: STATIONS[currentStationIndex].id,
    selectedStructureId,
    flexionAngle,
    specimenMode,
    motionMode,
    bereit3d: Boolean(knee3d),
    forceN,
    areaCm2,
  }),
};

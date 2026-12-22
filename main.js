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
      if (motionMode === 'dynamic') updateMotionUI();
      sideSpecimenOverlay.refresh();
    }
    if (id === 'belastung') loadView.refresh();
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

  selectAnatomyStructure(selectedStructureId);
}

function selectAnatomyStructure(id) {
  const item = ANATOMY_STRUCTURES.find((s) => s.id === id) ?? ANATOMY_STRUCTURES[0];
  selectedStructureId = item.id;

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
  exploreBtn.onclick = () => goToStation(item.go);

  anatomyStage.select(item.id);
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
  $('motion-specimen-wrap').hidden = mode !== 'specimen';
  // Regler und Anzeigen gehören zum beweglichen Modell, nicht zum Standbild
  for (const part of document.querySelectorAll('[data-dynamic-only]')) part.hidden = mode !== 'dynamic';
  for (const btn of document.querySelectorAll('[data-motion-mode]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.motionMode === mode));
  }
  $('motion-caption').textContent =
    mode === 'dynamic'
      ? 'Funktionsmodell in Seitenansicht · Ziehe am Unterschenkel oder nutze den Regler'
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
      if (motionMode !== 'dynamic') setMotionMode('dynamic');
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
  motionView.render(flexionAngle, motionSituation, showBands);

  $('flexion-range').value = String(Math.round(flexionAngle));
  $('flexion-value').textContent = `${Math.round(flexionAngle)}°`;
  if (motionMode === 'dynamic') {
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
    flexionAngle = Math.round(start + (target - start) * eased);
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
  if (motionMode !== 'dynamic') setMotionMode('dynamic');
  motionPlaying = true;
  $('btn-play-motion').textContent = playButtonLabel();

  if (reducedMotion.matches) {
    const stops = [0, 30, 65, 100, 65, 0];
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

  let dir = flexionAngle >= MAX_FLEXION_DEG - 10 ? -1 : 1;
  let last = performance.now();
  const loop = (now) => {
    if (!motionPlaying) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const next = flexionAngle + dir * 48 * dt;
    if (next >= MAX_FLEXION_DEG) {
      flexionAngle = MAX_FLEXION_DEG;
      dir = -1;
    } else if (next <= 0) {
      flexionAngle = 0;
      dir = 1;
    } else {
      flexionAngle = next;
    }
    flexionDirection = dir;
    updateMotionUI();
    motionFrame = requestAnimationFrame(loop);
  };
  motionFrame = requestAnimationFrame(loop);
}

$('flexion-range').addEventListener('input', (e) => {
  stopMotionPlayback();
  if (motionMode !== 'dynamic') setMotionMode('dynamic');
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
    selectAnatomyStructure('kreuzbaender');
    tvlIndex = 0;
    tvlAnswers.clear();
    renderTvlTask();
    $('tendon-exercise').open = false;
  } else if (id === 'bewegung') {
    stopMotionPlayback();
    setMotionMode('dynamic');
    showBands = true;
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
  setLoad(f, a) {
    forceN = f;
    areaCm2 = a;
    updateLoadUI();
  },
  getState: () => ({
    station: STATIONS[currentStationIndex].id,
    selectedStructureId,
    flexionAngle,
    forceN,
    areaCm2,
  }),
};

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const stageEl = document.getElementById('stage-3d');
const loadingEl = document.getElementById('loading-overlay');
const fallbackEl = document.getElementById('webgl-fallback');
const statusEl = document.getElementById('stage-status');

const sliderEl = document.getElementById('flexion-slider');
const valueEl = document.getElementById('flexion-value');
const playBtn = document.getElementById('btn-play');
const resetBtn = document.getElementById('btn-reset');

const infoCatEl = document.getElementById('info-cat');
const infoTitleEl = document.getElementById('info-title');
const infoLatEl = document.getElementById('info-lat');
const infoDescEl = document.getElementById('info-desc');
const infoMotionEl = document.getElementById('info-motion');
const selActionsEl = document.getElementById('selected-actions');
const selGhostBtn = document.getElementById('btn-sel-ghost');
const selHideBtn = document.getElementById('btn-sel-hide');
const listEl = document.getElementById('structure-list');

const limitsDialog = document.getElementById('limits-dialog');
document.getElementById('btn-limits').addEventListener('click', () => {
  if (typeof limitsDialog.showModal === 'function') limitsDialog.showModal();
  else limitsDialog.setAttribute('open', '');
});
document.getElementById('btn-close-limits').addEventListener('click', () => {
  if (typeof limitsDialog.close === 'function') limitsDialog.close();
  else limitsDialog.removeAttribute('open');
});
limitsDialog.addEventListener('click', (e) => {
  if (e.target === limitsDialog) {
    if (typeof limitsDialog.close === 'function') limitsDialog.close();
    else limitsDialog.removeAttribute('open');
  }
});

const CAMERAS = {
  haupt:    { pos: new THREE.Vector3(-2.10, 0.42,  5.70), tgt: new THREE.Vector3(-0.02, 0.16, 0.00) },
  seite:    { pos: new THREE.Vector3(-6.10, 0.28, -0.20), tgt: new THREE.Vector3( 0.00, 0.16, -0.10) },
  meniskus: { pos: new THREE.Vector3(-0.35, 3.10,  2.80), tgt: new THREE.Vector3( 0.00, -0.05, 0.02) },
  hinten:   { pos: new THREE.Vector3( 2.10, 0.45, -5.60), tgt: new THREE.Vector3( 0.00, 0.16, -0.08) },
};

const LAYER_SETS = {
  alle: null,
  gelenk: new Set([
    'oberschenkelknochen', 'schienbein', 'wadenbein', 'kniescheibe',
    'gelenkknorpel_oberschenkel', 'gelenkknorpel_schienbein', 'gelenkknorpel_kniescheibe',
    'innenmeniskus', 'aussenmeniskus', 'vorderes_kreuzband', 'hinteres_kreuzband',
    'inneres_seitenband', 'aeusseres_seitenband', 'querband', 'patellaband', 'hoffa_fettkoerper',
  ]),
  baender: new Set([
    'oberschenkelknochen', 'schienbein', 'wadenbein',
    'gelenkknorpel_oberschenkel', 'gelenkknorpel_schienbein',
    'innenmeniskus', 'aussenmeniskus', 'vorderes_kreuzband', 'hinteres_kreuzband',
    'inneres_seitenband', 'aeusseres_seitenband', 'querband',
  ]),
  menisken: new Set([
    'schienbein', 'wadenbein', 'gelenkknorpel_schienbein',
    'innenmeniskus', 'aussenmeniskus', 'vorderes_kreuzband', 'hinteres_kreuzband',
    'inneres_seitenband', 'aeusseres_seitenband', 'querband',
  ]),
};

function createRenderer() {
  try {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.setSize(stageEl.clientWidth || 640, stageEl.clientHeight || 480);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.02;
    return r;
  } catch {
    return null;
  }
}

const renderer = createRenderer();
if (!renderer) {
  loadingEl.hidden = true;
  fallbackEl.hidden = false;
  statusEl.hidden = true;
} else {
  stageEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, (stageEl.clientWidth || 640) / (stageEl.clientHeight || 480), 0.1, 100);
  camera.position.copy(CAMERAS.haupt.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(CAMERAS.haupt.tgt);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 2.0;
  controls.maxDistance = 12.0;
  controls.update();

  // Ausgewogene Lehrbuch-Beleuchtung passend zu DESIGN.md & knie-vorschau.png
  scene.add(new THREE.HemisphereLight(0xfff8ed, 0xd9c7b2, 0.95));
  const key = new THREE.DirectionalLight(0xfff7ec, 1.55);
  key.position.set(-4.2, 4.8, 5.0);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xfff3e4, 0.55);
  fill.position.set(4.8, 1.5, 2.8);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xf2f8ff, 0.72);
  rim.position.set(1.5, 3.2, -4.6);
  scene.add(rim);

  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let mixer = null;
  let action = null;
  let clip = null;
  let curAngle = 0;
  let playing = false;
  let playPhase = 0; // 0..2π: Strecken → Beugen → Strecken, an den Enden sanft abgebremst
  let stepTimer = 0;
  let flexAnim = null;
  let selectedId = null;
  let camAnim = null;

  const meshes = new Map();
  const infoMap = new Map();
  const rowRefs = new Map();
  const ghostState = new Map();

  function setFlexion(deg) {
    curAngle = Math.max(0, Math.min(90, deg));
    sliderEl.value = String(curAngle);
    valueEl.textContent = `${Math.round(curAngle)}°`;
    if (action && clip) {
      action.time = (curAngle / 90) * clip.duration;
      mixer.update(0);
    }
  }

  function stopMotion() {
    playing = false;
    flexAnim = null;
    clearTimeout(stepTimer);
    playBtn.setAttribute('aria-pressed', 'false');
    playBtn.textContent = '▶ Beugen & Strecken';
  }

  function startMotion() {
    flexAnim = null;
    playing = true;
    playPhase = Math.acos(1 - curAngle / 45);
    playBtn.setAttribute('aria-pressed', 'true');
    playBtn.textContent = '⏸ Pause';
    if (!reducedMotion) return;
    // Bei reduzierter Bewegung in ruhigen Einzelschritten statt fließend
    const stops = [0, 30, 60, 90, 60, 30];
    let i = curAngle >= 90 ? 4 : stops.findIndex((a) => a > curAngle);
    const next = () => {
      setFlexion(stops[i % stops.length]);
      i++;
      stepTimer = setTimeout(next, 1200);
    };
    next();
  }

  function flexTo(target) {
    stopMotion();
    if (reducedMotion || Math.abs(target - curAngle) < 1) {
      setFlexion(target);
      return;
    }
    flexAnim = { from: curAngle, to: target, t: 0, dur: Math.max(0.35, Math.abs(target - curAngle) * 0.016) };
  }

  function applyVisibility(id, visible) {
    const mesh = meshes.get(id);
    if (!mesh) return;
    mesh.visible = visible;
    const ref = rowRefs.get(id);
    if (ref) ref.cb.checked = visible;
  }

  function applyGhost(id, isGhost) {
    const mesh = meshes.get(id);
    if (!mesh) return;
    ghostState.set(id, isGhost);
    mesh.material.transparent = isGhost;
    mesh.material.opacity = isGhost ? 0.28 : 1.0;
    mesh.material.depthWrite = !isGhost;
    mesh.material.needsUpdate = true;
    if (selectedId === id) {
      selGhostBtn.setAttribute('aria-pressed', String(isGhost));
    }
  }

  function selectStructure(id) {
    if (selectedId && meshes.has(selectedId)) {
      const prev = meshes.get(selectedId);
      prev.material.emissive.setHex(0x000000);
      prev.material.emissiveIntensity = 0.0;
      rowRefs.get(selectedId)?.row.classList.remove('active');
    }
    selectedId = id && meshes.has(id) ? id : null;
    if (!selectedId) {
      infoCatEl.textContent = '3D-Präparat · Rechtes Knie';
      infoTitleEl.textContent = 'Struktur antippen';
      infoLatEl.hidden = true;
      infoDescEl.textContent = 'Tippe eine Struktur direkt am 3D-Modell an oder wähle sie in der Liste aus, um Funktion und Verhalten beim Beugen zu sehen.';
      infoMotionEl.hidden = true;
      selActionsEl.hidden = true;
      statusEl.textContent = 'Ziehen zum Drehen · Struktur antippen';
      return;
    }
    const mesh = meshes.get(selectedId);
    mesh.material.emissive.setHex(0x086c68);
    mesh.material.emissiveIntensity = 0.30;
    const ref = rowRefs.get(selectedId);
    if (ref) {
      ref.row.classList.add('active');
      ref.row.scrollIntoView({ block: 'nearest' });
    }
    const meta = infoMap.get(selectedId);
    infoCatEl.textContent = meta?.kategorie || 'Anatomische Struktur';
    infoTitleEl.textContent = meta?.name_de || selectedId;
    if (meta?.name_lat) {
      infoLatEl.textContent = meta.name_lat;
      infoLatEl.hidden = false;
    } else {
      infoLatEl.hidden = true;
    }
    infoDescEl.textContent = meta?.funktion_kurz || '';
    if (meta?.verhalten_bei_beugung) {
      infoMotionEl.textContent = `Bei Beugung (0°–90°): ${meta.verhalten_bei_beugung}`;
      infoMotionEl.hidden = false;
    } else {
      infoMotionEl.hidden = true;
    }
    selActionsEl.hidden = false;
    selGhostBtn.setAttribute('aria-pressed', String(Boolean(ghostState.get(selectedId))));
    selHideBtn.textContent = mesh.visible ? 'Ausblenden' : 'Einblenden';
    statusEl.textContent = `${meta?.name_de || selectedId}`;
  }

  function moveCamera(presetName) {
    const p = CAMERAS[presetName];
    if (!p) return;
    document.querySelectorAll('[data-cam]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.cam === presetName));
    });
    if (reducedMotion) {
      camera.position.copy(p.pos);
      controls.target.copy(p.tgt);
      controls.update();
      return;
    }
    camAnim = {
      t: 0,
      p0: camera.position.clone(),
      t0: controls.target.clone(),
      p1: p.pos.clone(),
      t1: p.tgt.clone(),
    };
  }

  function applyLayerPreset(layerName) {
    const keep = LAYER_SETS[layerName];
    document.querySelectorAll('[data-layer]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.layer === layerName));
    });
    for (const id of meshes.keys()) {
      applyVisibility(id, keep === null || keep.has(id));
      applyGhost(id, false);
    }
    if (layerName === 'menisken') {
      setFlexion(0);
      moveCamera('meniskus');
    }
  }

  // Metadaten und GLB laden (alles relativ in assets-3d/)
  fetch('./assets-3d/strukturen.json')
    .then((r) => (r.ok ? r.json() : { strukturen: [] }))
    .catch(() => ({ strukturen: [] }))
    .then((meta) => {
      for (const s of meta.strukturen || []) {
        infoMap.set(s.id, s);
      }

      const loader = new GLTFLoader();
      loader.load(
        './assets-3d/knie.glb',
        (gltf) => {
          scene.add(gltf.scene);
          gltf.scene.traverse((obj) => {
            if (obj.isMesh) {
              obj.material = obj.material.clone();
              obj.userData.structureId = obj.name;
              meshes.set(obj.name, obj);
            }
          });

          const ids = meta.strukturen && meta.strukturen.length
            ? meta.strukturen.map((s) => s.id).filter((id) => meshes.has(id))
            : [...meshes.keys()].sort();

          for (const id of ids) {
            const row = document.createElement('div');
            row.className = 'struct-row';
            row.setAttribute('role', 'listitem');

            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.checked = true;
            const label = infoMap.get(id)?.name_de || id;
            cb.setAttribute('aria-label', `${label} anzeigen`);
            cb.addEventListener('change', () => {
              applyVisibility(id, cb.checked);
              if (selectedId === id) {
                selHideBtn.textContent = cb.checked ? 'Ausblenden' : 'Einblenden';
              }
            });

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'struct-pick';
            btn.textContent = label;
            btn.addEventListener('click', () => selectStructure(selectedId === id ? null : id));

            row.append(cb, btn);
            listEl.appendChild(row);
            rowRefs.set(id, { row, cb, btn });
          }

          if (gltf.animations.length) {
            mixer = new THREE.AnimationMixer(gltf.scene);
            clip = THREE.AnimationClip.findByName(gltf.animations, 'Kniebeugung_0_90') || gltf.animations[0];
            action = mixer.clipAction(clip);
            action.play();
            action.paused = true;
            setFlexion(0);
          }

          loadingEl.hidden = true;
          statusEl.textContent = 'Ziehen zum Drehen · Struktur antippen';
        },
        undefined,
        () => {
          loadingEl.hidden = true;
          fallbackEl.hidden = false;
        }
      );
    });

  // UI-Events
  sliderEl.addEventListener('input', () => {
    stopMotion();
    setFlexion(parseFloat(sliderEl.value));
  });

  playBtn.addEventListener('click', () => {
    if (playing) stopMotion();
    else startMotion();
  });

  document.querySelectorAll('[data-angle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      flexTo(parseFloat(btn.dataset.angle));
    });
  });

  document.querySelectorAll('[data-cam]').forEach((btn) => {
    btn.addEventListener('click', () => moveCamera(btn.dataset.cam));
  });

  document.querySelectorAll('[data-layer]').forEach((btn) => {
    btn.addEventListener('click', () => applyLayerPreset(btn.dataset.layer));
  });

  selGhostBtn.addEventListener('click', () => {
    if (!selectedId) return;
    applyGhost(selectedId, !ghostState.get(selectedId));
  });

  selHideBtn.addEventListener('click', () => {
    if (!selectedId) return;
    const mesh = meshes.get(selectedId);
    const next = !mesh.visible;
    applyVisibility(selectedId, next);
    selHideBtn.textContent = next ? 'Ausblenden' : 'Einblenden';
  });

  resetBtn.addEventListener('click', () => {
    stopMotion();
    setFlexion(0);
    applyLayerPreset('alle');
    selectStructure(null);
    moveCamera('haupt');
  });

  // Raycasting (echte Klicks/Taps ohne Orbit-Drag)
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downPos = null;

  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    camAnim = null;
    downPos = { x: e.clientX, y: e.clientY, t: performance.now() };
  });

  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!downPos || e.button !== 0) return;
    const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
    const dt = performance.now() - downPos.t;
    downPos = null;
    if (dist > 7 || dt > 500) return;

    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const visible = [...meshes.values()].filter((m) => m.visible);
    const hits = raycaster.intersectObjects(visible, false);
    if (hits.length) {
      const hitId = hits[0].object.userData.structureId || hits[0].object.name;
      selectStructure(selectedId === hitId ? null : hitId);
    }
  });

  // Resize
  function handleResize() {
    const w = Math.max(1, stageEl.clientWidth);
    const h = Math.max(1, stageEl.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', handleResize);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(handleResize).observe(stageEl);
  }

  let lastT = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    if (playing && !reducedMotion) {
      playPhase = (playPhase + dt * 0.85) % (2 * Math.PI);
      setFlexion(45 * (1 - Math.cos(playPhase)));
    } else if (flexAnim) {
      flexAnim.t = Math.min(1, flexAnim.t + dt / flexAnim.dur);
      const eased = 0.5 - Math.cos(flexAnim.t * Math.PI) / 2;
      setFlexion(flexAnim.from + (flexAnim.to - flexAnim.from) * eased);
      if (flexAnim.t >= 1) flexAnim = null;
    }

    if (camAnim) {
      camAnim.t = Math.min(1, camAnim.t + dt * 2.8);
      const ease = 1 - Math.pow(1 - camAnim.t, 3);
      camera.position.lerpVectors(camAnim.p0, camAnim.p1, ease);
      controls.target.lerpVectors(camAnim.t0, camAnim.t1, ease);
      if (camAnim.t >= 1) camAnim = null;
    }

    controls.update();
    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);
}

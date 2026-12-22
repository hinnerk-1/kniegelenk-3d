// Drehbares 3D-Knie für Station 1 (Anatomie) und Station 2 (Bewegung).
// Wird erst geladen, wenn jemand „3D-Modell“ wählt. Es gibt nur eine Zeichenfläche, die zwischen den Stationen wechselt.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const CLIP_MAX_DEG = 100;

// Rechtes Knie: +x innen, +z vorn. „innen“ zeigt die Kniescheibe links wie das Funktionsmodell.
const VIEWS = {
  dreiviertel: { pos: [-2.1, 0.42, 5.7], target: [-0.02, 0.16, 0] },
  seite: { pos: [-6.1, 0.28, -0.2], target: [0, 0.16, -0.1] },
  oben: { pos: [-0.42, 4.55, 3.7], target: [0, 0.3, -0.05] },
  plateau: { pos: [-0.3, 2.75, 2.1], target: [0, -0.12, 0.02] }, // „oben“, wenn nur das Schienbeinplateau liegt
  hinten: { pos: [2.1, 0.45, -5.6], target: [0, 0.16, -0.08] },
  innen: { pos: [5.8, 0.45, 0.4], target: [0, 0.24, -0.3] },
  aussen: { pos: [-5.8, 0.45, 0.1], target: [0, 0.24, -0.3] },
  rueckseite: { pos: [2.1, 0.55, -5.5], target: [0, 0.24, -0.2] },
};

const MUSCLES = ['streckmuskulatur', 'beugemuskulatur', 'wadenmuskel', 'quadrizepssehne', 'beugesehne_aussen', 'beugesehne_innen'];
const FRONT = ['kniescheibe', 'gelenkknorpel_kniescheibe', 'patellaband', 'hoffa_fettkoerper'];
const FEMUR = ['oberschenkelknochen', 'gelenkknorpel_oberschenkel'];
const LAYERS = {
  alle: new Set(),
  gelenk: new Set(MUSCLES),
  baender: new Set([...MUSCLES, ...FRONT]),
  menisken: new Set([...MUSCLES, ...FRONT, ...FEMUR]),
};

export async function createKnee3d({ onPick, onTurn, reducedMotion }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  const canvas = renderer.domElement;
  canvas.setAttribute('role', 'img');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xfff8ed, 0xd9c7b2, 0.95));
  for (const [color, intensity, position] of [
    [0xfff7ec, 1.55, [-4.2, 4.8, 5]],
    [0xfff3e4, 0.55, [4.8, 1.5, 2.8]],
    [0xf2f8ff, 0.72, [1.5, 3.2, -4.6]],
  ]) {
    const light = new THREE.DirectionalLight(color, intensity);
    light.position.set(...position);
    scene.add(light);
  }

  // Mausrad scrollt die Seite; gezoomt wird mit zwei Fingern oder Strg/Cmd + Mausrad
  canvas.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey) e.stopImmediatePropagation();
  }, { passive: true });
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 2;
  controls.maxDistance = 14;
  canvas.style.touchAction = 'pan-y'; // Hochkant wischen scrollt die Seite, quer wischen dreht das Modell

  const gltf = await new GLTFLoader().loadAsync('./assets-3d/knie.glb');
  scene.add(gltf.scene);
  const meshes = new Map();
  gltf.scene.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.material = obj.material.clone();
    obj.frustumCulled = false; // Muskeln verlassen beim Beugen ihren ursprünglichen Rahmen
    meshes.set(obj.name, obj);
  });

  // Die gewählte Struktur schimmert durch alles hindurch, was sie verdeckt
  const throughMaterial = new THREE.MeshBasicMaterial({
    color: 0x086c68,
    transparent: true,
    opacity: 0.34,
    depthFunc: THREE.GreaterDepth,
    depthWrite: false,
  });
  const through = new Map();
  for (const [id, mesh] of meshes) {
    const copy = mesh.clone();
    copy.material = throughMaterial;
    copy.renderOrder = 1;
    copy.visible = false;
    mesh.parent.add(copy);
    through.set(id, copy);
  }

  const clip = gltf.animations[0];
  const mixer = new THREE.AnimationMixer(gltf.scene);
  const action = mixer.clipAction(clip);
  action.play();
  action.paused = true;

  let container = null;
  let frame = 0;
  let last = 0;
  let dirty = true;
  let cameraMove = null;
  let currentView = 'dreiviertel';
  let layer = 'alle';
  let highlighted = [];

  /** Auf schmalen Bühnen weiter weg, damit das ganze Präparat sichtbar bleibt. */
  function viewVectors(name) {
    const v = VIEWS[name === 'oben' && layer === 'menisken' ? 'plateau' : name] ?? VIEWS.dreiviertel;
    const target = new THREE.Vector3(...v.target);
    const pos = new THREE.Vector3(...v.pos).sub(target).multiplyScalar(Math.max(1, 0.85 / camera.aspect)).add(target);
    return { pos, target };
  }

  function resize() {
    if (!container) return;
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    dirty = true;
  }
  const observer = new ResizeObserver(resize);

  function loop(now) {
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (cameraMove) {
      cameraMove.t = Math.min(1, cameraMove.t + dt * 1.6);
      const eased = 0.5 - Math.cos(cameraMove.t * Math.PI) / 2;
      camera.position.lerpVectors(cameraMove.fromPos, cameraMove.pos, eased);
      controls.target.lerpVectors(cameraMove.fromTarget, cameraMove.target, eased);
      if (cameraMove.t >= 1) cameraMove = null;
      dirty = true;
    }
    if (controls.update()) dirty = true;
    if (!dirty) return;
    dirty = false;
    renderer.render(scene, camera);
  }

  // Antippen ohne Drehen wählt eine Struktur
  const raycaster = new THREE.Raycaster();
  let down = null;
  canvas.addEventListener('pointerdown', (e) => {
    cameraMove = null;
    down = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!down || down.turned || Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 7) return;
    down.turned = true;
    onTurn();
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7 || performance.now() - down.t > 500) return;
    down = null;
    const r = canvas.getBoundingClientRect();
    raycaster.setFromCamera(
      new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2),
      camera,
    );
    const hit = raycaster.intersectObjects([...meshes.values()].filter((m) => m.visible && !isGhost(m.name)), false)[0];
    if (hit) onPick(hit.object.name);
  });

  function isGhost(id) {
    return meshes.get(id)?.material.transparent === true;
  }

  const api = {
    ids: [...meshes.keys()],
    /** Zeichenfläche in eine Bühne setzen und zeichnen. */
    mount(next, label) {
      canvas.setAttribute('aria-label', label);
      if (container !== next) {
        if (container) observer.unobserve(container);
        container = next;
        container.prepend(canvas);
        observer.observe(container);
      }
      resize();
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(loop);
      }
    },
    /** Nicht sichtbar: keine Rechenzeit verbrauchen. */
    pause() {
      cancelAnimationFrame(frame);
      frame = 0;
    },
    setAngle(deg) {
      action.time = (Math.max(0, Math.min(CLIP_MAX_DEG, deg)) / CLIP_MAX_DEG) * clip.duration;
      mixer.update(0);
      dirty = true;
    },
    setView(name, { animate = true } = {}) {
      currentView = name;
      const { pos, target } = viewVectors(name);
      if (animate && !reducedMotion.matches && frame) {
        cameraMove = { t: 0, fromPos: camera.position.clone(), fromTarget: controls.target.clone(), pos, target };
      } else {
        cameraMove = null;
        camera.position.copy(pos);
        controls.target.copy(target);
        controls.update();
      }
      dirty = true;
    },
    get view() {
      return currentView;
    },
    setLayer(name) {
      layer = name;
      const hidden = LAYERS[name] ?? LAYERS.alle;
      for (const id of meshes.keys()) {
        api.setVisible(id, !hidden.has(id));
        api.setGhost(id, false);
      }
    },
    setVisible(id, visible) {
      const mesh = meshes.get(id);
      if (!mesh) return;
      mesh.visible = visible;
      through.get(id).visible = visible && highlighted.includes(id);
      dirty = true;
    },
    isVisible: (id) => meshes.get(id)?.visible === true,
    setGhost(id, ghost) {
      const m = meshes.get(id)?.material;
      if (!m) return;
      m.transparent = ghost;
      m.opacity = ghost ? 0.28 : 1;
      m.depthWrite = !ghost;
      m.needsUpdate = true;
      dirty = true;
    },
    isGhost,
    highlight(ids) {
      for (const id of highlighted) {
        meshes.get(id).material.emissive.setHex(0x000000);
        meshes.get(id).material.color.setHex(0xffffff);
        through.get(id).visible = false;
      }
      highlighted = ids.filter((id) => meshes.has(id));
      for (const id of highlighted) {
        const mesh = meshes.get(id);
        const m = mesh.material;
        through.get(id).visible = mesh.visible;
        m.color.setHex(0x74c4bd); // färbt die Textur ein, statt sie zu überdecken
        m.emissive.setHex(0x086c68);
        m.emissiveIntensity = 0.45;
      }
      dirty = true;
    },
  };
  return api;
}

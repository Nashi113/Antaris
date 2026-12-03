import {
  Color, OrthographicCamera, Scene, Vector2, Vector3, WebGLRenderer, NeutralToneMapping,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { addDungeon, addLights } from './dungeon.js';
import { createTrial, TARGET_HP } from './trial.js';
import './style.css';

const ui = Object.fromEntries(Array.from(document.querySelectorAll('[id]'), (el) => [el.id, el]));
const paths = {
  knight: 'Knight.glb',
  skeleton: 'Skeleton_Minion.glb',
  sword: 'adventurers/sword_1handed.gltf',
  general: 'Rig_Medium_General.glb',
  movement: 'Rig_Medium_MovementBasic.glb',
  floor: 'kaykit-dungeon/floor_tile_large.gltf',
  wall: 'kaykit-dungeon/wall.gltf',
  door: 'kaykit-dungeon/wall_doorway.gltf',
  torch: 'kaykit-dungeon/torch_lit.gltf',
};

async function loadAssets() {
  const loader = new GLTFLoader();
  const base = new URL(import.meta.env.BASE_URL + 'models/', document.baseURI);
  const entries = await Promise.all(Object.entries(paths).map(async ([key, path]) => {
    try {
      return [key, await loader.loadAsync(new URL(path, base).href)];
    } catch (error) {
      throw new Error(`Gagal memuat ${path}.`, { cause: error });
    }
  }));
  return Object.fromEntries(entries);
}

const hpSegments = Array.from(ui['hp-segments'].children);
const feedback = {
  ready: 'Dekati dan hadap skeleton.',
  swing: 'Mengayun…',
  hit: 'Kena. Skeleton kehilangan 1 HP.',
  miss: 'Meleset. Cek jarak dan arah hadap Knight.',
  clear: 'Ruangan bersih.',
};

function showState({ hp, result }) {
  const text = `${hp} / ${TARGET_HP}`;
  ui['target-hp'].textContent = text;
  hpSegments.forEach((segment, index) => segment.classList.toggle('filled', index < hp));
  ui['target-marker'].hidden = hp === 0;
  ui['target-marker'].textContent = text;
  ui.feedback.textContent = feedback[result];
  ui.feedback.dataset.result = result;
  ui['clear-card'].hidden = hp !== 0;
}

const MOVEMENT = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']);

function bindControls(trial) {
  const held = new Set();

  function reset() {
    held.clear();
    trial.reset();
  }

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
    if (event.target?.matches?.('input, select, textarea, [contenteditable="true"]')) return;
    if (MOVEMENT.has(event.code)) {
      event.preventDefault();
      held.add(event.code);
    } else if (event.code === 'KeyJ' && !event.repeat) {
      trial.requestStrike();
    } else if (event.code === 'KeyR' && !event.repeat) {
      reset();
    }
  });

  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  document.addEventListener('visibilitychange', () => held.clear());
  ui.reset.addEventListener('click', reset);
  ui['reset-win'].addEventListener('click', () => {
    reset();
    ui.reset.focus();
  });
  const down = (letter, arrow) => Number(held.has(letter) || held.has(arrow));
  return {
    x: () => down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'),
    z: () => down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp'),
  };
}

async function start() {
  const renderer = new WebGLRenderer({ canvas: ui.dungeon, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = NeutralToneMapping;
  const scene = new Scene();
  scene.background = new Color('#252c30');
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  camera.position.set(3.2, 19.75, 20.5);
  camera.lookAt(0, 1.25, 0);
  addLights(scene);

  const assets = await loadAssets();
  addDungeon(scene, {
    floor: assets.floor.scene,
    wall: assets.wall.scene,
    door: assets.door.scene,
    torch: assets.torch.scene,
  });

  const trial = createTrial(scene, assets, showState);
  const input = bindControls(trial);
  const marker = new Vector3();
  const buffer = new Vector2();
  let width = 0;
  let height = 0;
  let frameAt;
  let lastReport = 0;
  let recentFrames = [];

  function resetTiming() {
    frameAt = undefined;
    recentFrames = [];
    lastReport = 0;
  }

  function resize() {
    width = ui.stage.clientWidth;
    height = ui.stage.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    const aspect = width / height;
    camera.top = Math.max(8.8, 11.9 / aspect);
    camera.bottom = -camera.top;
    camera.right = camera.top * aspect;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    renderer.getDrawingBufferSize(buffer);
    ui.resolution.textContent = `${buffer.x} × ${buffer.y} px`;
    resetTiming();
  }

  function renderFrame(now) {
    const elapsed = frameAt === undefined ? 0 : now - frameAt;
    frameAt = now;
    const dt = Math.min(elapsed, 80) / 1000;
    trial.update(dt, input.x(), input.z());

    if (!ui['target-marker'].hidden) {
      marker.copy(trial.target.position);
      marker.y += 2.46;
      marker.project(camera);
      ui['target-marker'].style.left = `${(marker.x + 1) * width / 2}px`;
      ui['target-marker'].style.top = `${(1 - marker.y) * height / 2}px`;
    }
    renderer.render(scene, camera);

    if (!elapsed || document.hidden || !ui.perf.open) return;
    recentFrames.push(elapsed);
    if (recentFrames.length > 160) recentFrames.shift();
    if (recentFrames.length < 12 || now - lastReport < 500) return;
    const sorted = [...recentFrames].sort((a, b) => a - b);
    ui['frame-p95'].textContent = sorted[Math.ceil(sorted.length * 0.95) - 1].toFixed(1) + ' ms';
    ui['draw-calls'].textContent = renderer.info.render.calls;
    lastReport = now;
  }

  new ResizeObserver(resize).observe(ui.stage);
  document.addEventListener('visibilitychange', resetTiming);
  ui.perf.addEventListener('toggle', resetTiming);
  resize();
  trial.reset();
  ui.reset.disabled = false;
  ui.loading.hidden = true;
  renderer.setAnimationLoop(renderFrame);
}

start().catch((error) => {
  console.error(error);
  ui.loading.textContent = error.message;
});

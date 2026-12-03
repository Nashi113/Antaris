import {
  Color, OrthographicCamera, PCFShadowMap, Scene, Vector2, Vector3, WebGLRenderer, NeutralToneMapping,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { addDungeon, addLights } from './dungeon.js';
import { createTrial, KNIGHT_HP } from './trial.js';
import { ROOMS } from './rooms.js';
import './style.css';

const ui = Object.fromEntries(Array.from(document.querySelectorAll('[id]'), (el) => [el.id, el]));
const paths = {
  knight: 'Knight.glb',
  skeleton: 'Skeleton_Minion.glb',
  sword: 'adventurers/sword_1handed.gltf',
  general: 'Rig_Medium_General.glb',
  movement: 'Rig_Medium_MovementBasic.glb',
  floor: 'kaykit-dungeon/floor_tile_large.gltf',
  chippedFloor: 'kaykit-dungeon/floor_tile_small_broken_A.gltf',
  wall: 'kaykit-dungeon/wall.gltf',
  pillarWall: 'kaykit-dungeon/wall_pillar.gltf',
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

const feedback = {
  ready: 'Gerakkan Knight untuk mulai.',
  fight: 'Saat lantai memerah, dash keluar dari area serangan.',
  swing: 'Mengayun…',
  hit: 'Kena. Skeleton kehilangan 1 HP.',
  miss: 'Meleset. Cek jarak dan arah hadap Knight.',
  dash: 'Knight melakukan dash.',
  evaded: 'Serangan skeleton berhasil dihindari.',
  hurt: 'Knight kena. HP berkurang 1.',
  'door-open': 'Pintu terbuka. Jalan ke pintu yang ditandai.',
  clear: 'Komandan kalah. Run selesai.',
  lost: 'Knight tumbang.',
};
const intentLabels = {
  wait: 'Menunggu',
  chase: 'Mengejar',
  warning: 'Siap menyerang',
  strike: 'Menyerang',
  recover: 'Pulih',
  stagger: 'Terpukul',
  dead: 'Tumbang',
};
function showHealth(output, bar, hp, max) {
  output.textContent = `${hp} / ${max}`;
  if (bar.childElementCount !== max) {
    bar.replaceChildren(...Array.from({ length: max }, () => document.createElement('span')));
    bar.style.gridTemplateColumns = `repeat(${max}, 1fr)`;
  }
  Array.from(bar.children).forEach((segment, index) => segment.classList.toggle('filled', index < hp));
}

function showState({ hp, playerHp, phase, result, enemy, roomNumber, roomCount, roomName, targetName, targetMaxHp, exitX }) {
  ui['room-progress'].textContent = `Ruang ${roomNumber} / ${roomCount}`;
  ui['room-name'].textContent = roomName;
  ui['enemy-name'].textContent = targetName;
  showHealth(ui['target-hp'], ui['hp-segments'], hp, targetMaxHp);
  showHealth(ui['knight-hp'], ui['knight-segments'], playerHp, KNIGHT_HP);
  ui['target-marker'].hidden = hp === 0;
  ui['target-marker'].textContent = `${hp} / ${targetMaxHp}`;
  ui['exit-marker'].hidden = phase !== 'room-clear';
  ui['exit-marker'].dataset.x = exitX ?? '';
  ui['enemy-intent'].textContent = intentLabels[enemy];
  ui['enemy-intent'].dataset.intent = enemy;
  if (ui.feedback.dataset.result !== result) {
    ui.feedback.textContent = feedback[result];
    ui.feedback.dataset.result = result;
  }
  ui['result-card'].hidden = phase !== 'won' && phase !== 'lost';
  ui['result-card'].dataset.outcome = phase;
  ui['result-title'].textContent = phase === 'lost' ? 'Knight tumbang' : 'Run selesai';
}

const MOVEMENT = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']);

function bindControls(trial) {
  const held = new Set();
  const down = (letter, arrow) => Number(held.has(letter) || held.has(arrow));
  const input = {
    x: () => down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'),
    z: () => down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp'),
  };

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
    } else if (event.code === 'ShiftLeft' && !event.repeat) {
      event.preventDefault();
      trial.requestDash(input.x(), input.z());
    } else if (event.code === 'KeyR' && !event.repeat) {
      reset();
    }
  });

  ui.dungeon.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    ui.dungeon.focus({ preventScroll: true });
    trial.requestStrike();
  });

  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  document.addEventListener('visibilitychange', () => held.clear());
  ui.reset.addEventListener('click', reset);
  ui['reset-result'].addEventListener('click', () => {
    reset();
    ui.reset.focus();
  });
  return input;
}

async function start() {
  const renderer = new WebGLRenderer({ canvas: ui.dungeon, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  scene.background = new Color('#252c30');
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  camera.position.set(0, 19.75, 20.5);
  camera.lookAt(0, 1.25, 0);
  const keyLight = addLights(scene);

  const assets = await loadAssets();
  const dungeonModels = {
    floor: assets.floor.scene,
    chippedFloor: assets.chippedFloor.scene,
    wall: assets.wall.scene,
    pillarWall: assets.pillarWall.scene,
    door: assets.door.scene,
    torch: assets.torch.scene,
  };
  const rooms = ROOMS.map((layout) => ({ ...layout, scenery: addDungeon(scene, dungeonModels, layout) }));
  const trial = createTrial(scene, assets, rooms, showState);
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

  function updateShadows() {
    const enabled = ui.shadows.checked;
    renderer.shadowMap.enabled = enabled;
    keyLight.castShadow = enabled;
    trial.showContactShadows(!enabled);
    resetTiming();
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

  function positionMarker(element) {
    marker.project(camera);
    element.style.left = `${(marker.x + 1) * width / 2}px`;
    element.style.top = `${(1 - marker.y) * height / 2}px`;
  }

  function renderFrame(now) {
    const elapsed = frameAt === undefined ? 0 : now - frameAt;
    frameAt = now;
    const dt = Math.min(elapsed, 80) / 1000;
    trial.update(dt, input.x(), input.z());
    const charge = trial.dashCharge;
    ui['dash-charge'].value = charge;
    const dashStatus = charge === 1 ? 'Siap' : 'Isi ulang';
    if (ui['dash-status'].textContent !== dashStatus) ui['dash-status'].textContent = dashStatus;

    if (!ui['target-marker'].hidden) {
      marker.copy(trial.target.position);
      marker.y += 2.46 * trial.targetScale;
      positionMarker(ui['target-marker']);
    }
    if (!ui['exit-marker'].hidden) {
      marker.set(Number(ui['exit-marker'].dataset.x), 2.65, -7.8);
      positionMarker(ui['exit-marker']);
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
  ui.shadows.addEventListener('change', updateShadows);
  updateShadows();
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

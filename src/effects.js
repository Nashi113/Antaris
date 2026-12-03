import {
  BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial,
  PlaneGeometry,
} from 'three';
import { STRIKE } from './sword-attack.js';

export function createContactShadows(scene) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const tint = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  tint.addColorStop(0, 'rgba(12, 14, 19, 0.62)');
  tint.addColorStop(0.55, 'rgba(12, 14, 19, 0.32)');
  tint.addColorStop(1, 'rgba(12, 14, 19, 0)');
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, 64, 64);
  const material = new MeshBasicMaterial({ map: new CanvasTexture(canvas), transparent: true, depthWrite: false });
  const geometry = new PlaneGeometry(1.8, 1.65);

  return function addShadow() {
    const object = new Mesh(geometry, material);
    object.rotation.x = -Math.PI / 2;
    object.position.y = 0.05;
    scene.add(object);
    return object;
  };
}

export function createSlashEffect(scene) {
  const segments = 30;
  const points = [];
  const colors = [];
  const triangles = [];
  const inner = new Color('#e49545');
  const outer = new Color('#fff2c8');

  for (let i = 0; i <= segments; i++) {
    const progress = i / segments;
    const angle = STRIKE.halfAngle * (2 * progress - 1);
    const width = 0.36 * Math.sin(progress * Math.PI) ** 0.77;
    const reach = STRIKE.reach - 0.15 + 0.15 * Math.sin(progress * Math.PI);
    for (const [radius, tint] of [[reach - width, inner], [reach, outer]]) {
      points.push(Math.sin(angle) * radius, 1.15 - 0.35 * progress, Math.cos(angle) * radius);
      colors.push(tint.r, tint.g, tint.b);
    }
    const k = 2 * i;
    if (i < segments) triangles.push(k, k + 1, k + 3, k, k + 3, k + 2);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(triangles);
  const material = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    side: DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const object = new Mesh(geometry, material);
  object.visible = false;
  scene.add(object);

  return {
    update(time, player) {
      const first = 0.216;
      const last = 0.425;
      object.visible = time >= first && time < last;
      if (!object.visible) return;
      const progress = (time - first) / (last - first);
      const end = Math.ceil(Math.min(1, progress * 2.1) * segments);
      geometry.setDrawRange(0, end * 6);
      material.opacity = (1 - progress) ** 1.35 * 0.91;
      object.position.copy(player.position);
      object.rotation.y = player.rotation.y;
    },
  };
}

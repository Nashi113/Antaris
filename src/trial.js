import { Group, MathUtils, Vector2 } from 'three';
import { createAnimator, requireClip } from './actor.js';
import { createContactShadows, createSlashEffect } from './effects.js';
import { createSwordAttack, STRIKE, strikeReaches } from './sword-attack.js';

export const TARGET_HP = 3;

const ROOM = Object.freeze({ minX: -9.05, maxX: 9.05, minZ: -7, maxZ: 7.05 });
const RUN_SPEED = 4.5;
const NEAR_TARGET = 0.86;
const spawn = { x: 0, z: 4.55 };
const targetSpot = { x: 0, z: -1.8 };

function addActor(scene, model, scale) {
  const group = new Group();
  group.add(model);
  model.scale.setScalar(scale);
  scene.add(group);
  return group;
}

function makeHitFlash(model) {
  const copies = new Map();
  model.traverse((object) => {
    if (!object.isMesh) return;
    const copy = (source) => {
      if (!source.emissive) return source;
      if (!copies.has(source)) copies.set(source, source.clone());
      return copies.get(source);
    };
    object.material = Array.isArray(object.material) ? object.material.map(copy) : copy(object.material);
  });

  return (active) => {
    for (const [source, material] of copies) {
      material.emissive.copy(source.emissive);
      if (active) {
        material.emissive.set('#ffd186');
        material.emissiveIntensity = 0.72;
      } else {
        material.emissiveIntensity = source.emissiveIntensity;
      }
    }
  };
}

export function createTrial(scene, assets, onState) {
  const knight = assets.knight.scene;
  const skeleton = assets.skeleton.scene;
  const idle = requireClip(assets.general.animations, 'Idle_A');
  const run = requireClip(assets.movement.animations, 'Running_A');
  const stagger = requireClip(assets.general.animations, 'Hit_A');
  const death = requireClip(assets.general.animations, 'Death_A');
  const attack = createSwordAttack(knight, idle);

  const grip = knight.getObjectByName('handslotr');
  assets.sword.scene.scale.setScalar(0.76);
  grip.add(assets.sword.scene);

  const player = addActor(scene, knight, 0.98);
  const target = addActor(scene, skeleton, 1);
  const playerAnimator = createAnimator(knight);
  const targetAnimator = createAnimator(skeleton);
  const slash = createSlashEffect(scene);
  const addShadow = createContactShadows(scene);
  const knightShadow = addShadow();
  const targetShadow = addShadow();
  const flash = makeHitFlash(skeleton);
  const motion = new Vector2();
  let hp = TARGET_HP;
  let result = 'ready';
  let swingTime = -1;
  let hitReaction = 0;
  let flashTime = 0;

  function publish() {
    onState({ hp, result });
  }

  function reset() {
    hp = TARGET_HP;
    result = 'ready';
    swingTime = -1;
    hitReaction = flashTime = 0;
    player.position.set(spawn.x, 0, spawn.z);
    player.rotation.y = 0;
    target.position.set(targetSpot.x, 0, targetSpot.z);
    target.rotation.y = 0;
    playerAnimator.play(idle, { loop: true, restart: true });
    targetAnimator.play(idle, { loop: true, restart: true });
    knightShadow.position.set(spawn.x, knightShadow.position.y, spawn.z);
    targetShadow.position.set(targetSpot.x, targetShadow.position.y, targetSpot.z);
    flash(false);
    slash.update(-1, player);
    publish();
  }

  function move(dt, x, z) {
    motion.set(x, z);
    if (motion.lengthSq() === 0) return false;
    motion.normalize();
    player.rotation.y = Math.atan2(motion.x, motion.y);

    const position = player.position;
    const nextX = MathUtils.clamp(position.x + motion.x * dt * RUN_SPEED, ROOM.minX, ROOM.maxX);
    const nextZ = MathUtils.clamp(position.z + motion.y * dt * RUN_SPEED, ROOM.minZ, ROOM.maxZ);
    const clear = (x, z) => hp === 0 || Math.hypot(x - target.position.x, z - target.position.z) >= NEAR_TARGET;

    if (clear(nextX, nextZ)) {
      position.x = nextX;
      position.z = nextZ;
    } else if (clear(nextX, position.z)) {
      position.x = nextX;
    } else if (clear(position.x, nextZ)) {
      position.z = nextZ;
    }
    return true;
  }

  function requestStrike() {
    if (hp <= 0 || swingTime >= 0) return;
    swingTime = 0;
    result = 'swing';
    playerAnimator.play(attack, { restart: true });
    publish();
  }

  function hitTarget() {
    if (!strikeReaches(player.position, target.position, player.rotation.y)) {
      result = 'miss';
      publish();
      return;
    }

    hp -= 1;
    flashTime = 0.135;
    flash(true);
    if (hp === 0) {
      result = 'clear';
      hitReaction = 0;
      targetAnimator.play(death, { restart: true });
    } else {
      result = 'hit';
      hitReaction = stagger.duration;
      targetAnimator.play(stagger, { restart: true });
    }
    publish();
  }

  return {
    target,
    reset,
    requestStrike,

    update(dt, x, z) {
      if (flashTime > 0) {
        flashTime -= dt;
        if (flashTime <= 0) flash(false);
      }

      if (hitReaction > 0) {
        hitReaction -= dt;
        if (hitReaction <= 0) targetAnimator.play(idle, { loop: true });
      }

      if (swingTime >= 0) {
        const before = swingTime;
        swingTime += dt;
        playerAnimator.update(dt);
        if (before < STRIKE.impact && swingTime >= STRIKE.impact) hitTarget();
        if (swingTime >= STRIKE.duration) {
          swingTime = -1;
          playerAnimator.play(idle, { loop: true });
        }
      } else {
        const running = hp > 0 && move(dt, x, z);
        playerAnimator.play(running ? run : idle, { loop: true });
        playerAnimator.update(dt);
      }

      targetAnimator.update(dt);
      slash.update(swingTime, player);
      knightShadow.position.x = player.position.x;
      knightShadow.position.z = player.position.z;
    },
  };
}

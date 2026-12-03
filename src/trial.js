import { Group, MathUtils, Vector2 } from 'three';
import { createAnimator, requireClip } from './actor.js';
import { createAttackWarning, createContactShadows, createDashWake, createHitFlash, createSlashEffect } from './effects.js';
import { createSkeleton } from './skeleton.js';
import { createSwordAttack, STRIKE, strikeReaches } from './sword-attack.js';

export const KNIGHT_HP = 4;

const ROOM = Object.freeze({ minX: -9.05, maxX: 9.05, minZ: -7, maxZ: 7.05 });
const RUN_SPEED = 4.5;
const NEAR_TARGET = 0.86;
const DASH = Object.freeze({ duration: 0.21, speed: 14.8, cooldown: 1.05 });
const KNIGHT_RECOVERY = 0.25;
const GATE_DEPTH = -7.78;

function inGate(x, exitX) {
  return exitX !== null && Math.abs(x - exitX) <= 0.68;
}

function addActor(scene, model, scale) {
  const group = new Group();
  group.add(model);
  model.scale.setScalar(scale);
  model.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  scene.add(group);
  return group;
}

function moveWithinRoom(actor, obstacle, contactDistance, direction, distance, exitX = null) {
  const position = actor.position;
  const x = MathUtils.clamp(position.x + direction.x * distance, ROOM.minX, ROOM.maxX);
  const minZ = inGate(x, exitX) ? GATE_DEPTH : ROOM.minZ;
  const z = MathUtils.clamp(position.z + direction.y * distance, minZ, ROOM.maxZ);
  const clear = (nextX, nextZ) => !obstacle ||
    Math.hypot(nextX - obstacle.position.x, nextZ - obstacle.position.z) >= contactDistance;

  if (clear(x, z)) {
    position.x = x;
    position.z = z;
  } else if (clear(x, position.z)) {
    position.x = x;
  } else if (clear(position.x, z)) {
    position.z = z;
  }
}

export function createTrial(scene, assets, rooms, onState) {
  const knight = assets.knight.scene;
  const skeleton = assets.skeleton.scene;
  const clips = {
    idle: requireClip(assets.general.animations, 'Idle_A'),
    run: requireClip(assets.movement.animations, 'Running_A'),
    hit: requireClip(assets.general.animations, 'Hit_A'),
    death: requireClip(assets.general.animations, 'Death_A'),
  };
  const attack = createSwordAttack(knight, clips.idle);

  assets.sword.scene.scale.setScalar(0.76);
  knight.getObjectByName('handslotr').add(assets.sword.scene);
  const player = addActor(scene, knight, 0.98);
  const target = addActor(scene, skeleton, 1);
  const playerAnimator = createAnimator(knight);
  const targetAnimator = createAnimator(skeleton);
  const slash = createSlashEffect(scene);
  const wake = createDashWake(scene);
  const addShadow = createContactShadows(scene);
  const knightShadow = addShadow();
  const targetShadow = addShadow();
  const knightFlash = createHitFlash(knight, '#ff6846');
  const targetFlash = createHitFlash(skeleton, '#ffd186');

  const direction = new Vector2();
  const dashDirection = new Vector2();
  let phase = 'ready';
  let result = 'ready';
  let roomIndex = 0;
  let hp;
  let playerHp = KNIGHT_HP;
  let action = 'idle';
  let actionTime = 0;
  let dashCooldown = 0;
  let dashProtected = false;

  const opponents = rooms.map(({ enemy }) => createSkeleton(
    target, skeleton, targetAnimator, clips, enemy, createAttackWarning(scene, enemy.claw), takeSkeletonStrike,
  ));
  let opponent = opponents[0];
  const room = () => rooms[roomIndex];

  function publish() {
    const { name, exitX, enemy } = room();
    onState({
      hp, playerHp, phase, result, enemy: opponent.intent,
      roomNumber: roomIndex + 1, roomCount: rooms.length, roomName: name,
      targetName: enemy.name, targetMaxHp: enemy.hp, exitX,
    });
  }

  function loadRoom(index) {
    opponent.stop();
    roomIndex = index;
    rooms.forEach(({ scenery }, i) => {
      scenery.show(i === index);
      scenery.setOpen(false);
    });
    opponent = opponents[roomIndex];
    phase = result = 'ready';
    hp = room().enemy.hp;
    skeleton.scale.setScalar(room().enemy.scale);
    action = 'idle';
    actionTime = 0;
    dashProtected = false;
    player.position.set(0, 0, 4.55);
    player.rotation.y = Math.PI;
    target.position.set(0, 0, -1.8);
    target.rotation.y = 0;
    knight.rotation.x = 0;
    playerAnimator.play(clips.idle, { loop: true, restart: true });
    opponent.reset();
    knightFlash.reset();
    targetFlash.reset();
    slash.update(-1, player);
    wake.update(player, false);
    updateShadows();
    publish();
  }

  function reset() {
    playerHp = KNIGHT_HP;
    dashCooldown = 0;
    loadRoom(0);
  }

  function startDuel() {
    if (phase !== 'ready') return;
    phase = 'duel';
    result = 'fight';
    opponent.start();
    publish();
  }

  function requestStrike() {
    if (action !== 'idle') return;
    startDuel();
    if (phase !== 'duel') return;
    action = 'swing';
    actionTime = 0;
    result = 'swing';
    playerAnimator.play(attack, { restart: true });
    publish();
  }

  function requestDash(x, z) {
    if (action === 'dash' || action === 'hurt' || dashCooldown > 0) return;
    startDuel();
    if (phase !== 'duel' && phase !== 'room-clear') return;

    if (x === 0 && z === 0) dashDirection.set(Math.sin(player.rotation.y), Math.cos(player.rotation.y));
    else dashDirection.set(x, z).normalize();

    action = 'dash';
    actionTime = 0;
    dashCooldown = DASH.cooldown;
    player.rotation.y = Math.atan2(dashDirection.x, dashDirection.y);
    knight.rotation.x = 0.12;
    playerAnimator.play(clips.run, { loop: true, restart: true });
    result = 'dash';
    publish();
  }

  function hitTarget() {
    if (!strikeReaches(player.position, target.position, player.rotation.y)) {
      result = 'miss';
      publish();
      return;
    }

    hp -= 1;
    targetFlash.trigger();
    if (hp === 0) {
      opponent.defeat();
      if (room().exitX === null) {
        phase = 'won';
        result = 'clear';
      } else {
        phase = 'room-clear';
        result = 'door-open';
        room().scenery.setOpen(true);
      }
    } else {
      result = 'hit';
      opponent.takeHit();
    }
    publish();
  }

  function takeSkeletonStrike(inRange) {
    if (!inRange || dashProtected) {
      result = 'evaded';
      publish();
      return;
    }

    playerHp -= 1;
    knightFlash.trigger();
    if (playerHp === 0) {
      phase = 'lost';
      result = 'lost';
      action = 'idle';
      opponent.stop();
      playerAnimator.play(clips.death, { restart: true });
    } else {
      result = 'hurt';
      action = 'hurt';
      actionTime = 0;
      playerAnimator.play(clips.hit, { restart: true });
    }
    publish();
  }

  function stopAction() {
    action = 'idle';
    actionTime = 0;
    playerAnimator.play(clips.idle, { loop: true });
  }

  function move(heading, distance) {
    const exitX = phase === 'room-clear' ? room().exitX : null;
    moveWithinRoom(player, hp > 0 ? target : null, NEAR_TARGET * room().enemy.scale, heading, distance, exitX);
  }

  function updateKnight(dt, x, z) {
    if (action === 'swing') {
      const before = actionTime;
      actionTime += dt;
      if (before < STRIKE.impact && actionTime >= STRIKE.impact) hitTarget();
      if (actionTime >= STRIKE.duration) stopAction();
      return;
    }

    if (action === 'dash') {
      const travelTime = Math.min(dt, DASH.duration - actionTime);
      move(dashDirection, DASH.speed * travelTime);
      actionTime += travelTime;
      if (actionTime >= DASH.duration) {
        knight.rotation.x = 0;
        stopAction();
      }
      return;
    }

    if (action === 'hurt') {
      actionTime += dt;
      if (actionTime >= KNIGHT_RECOVERY) stopAction();
      return;
    }

    if ((phase === 'duel' || phase === 'room-clear') && (x !== 0 || z !== 0)) {
      direction.set(x, z).normalize();
      player.rotation.y = Math.atan2(direction.x, direction.y);
      move(direction, RUN_SPEED * dt);
      playerAnimator.play(clips.run, { loop: true });
    } else {
      playerAnimator.play(clips.idle, { loop: true });
    }
  }

  function updateShadows() {
    knightShadow.position.x = player.position.x;
    knightShadow.position.z = player.position.z;
    targetShadow.position.x = target.position.x;
    targetShadow.position.z = target.position.z;
  }

  return {
    target,
    reset,
    requestStrike,
    requestDash,

    showContactShadows(visible) {
      knightShadow.visible = targetShadow.visible = visible;
    },

    get targetScale() {
      return room().enemy.scale;
    },

    get dashCharge() {
      return 1 - dashCooldown / DASH.cooldown;
    },

    update(dt, x, z) {
      if (x !== 0 || z !== 0) startDuel();
      dashCooldown = Math.max(0, dashCooldown - dt);
      dashProtected = action === 'dash';
      knightFlash.update(dt);
      targetFlash.update(dt);
      playerAnimator.update(dt);
      targetAnimator.update(dt);

      if (phase === 'duel' || phase === 'room-clear' || phase === 'won') updateKnight(dt, x, z);
      if (phase === 'duel') {
        const previousIntent = opponent.intent;
        opponent.update(dt, player);
        if (opponent.intent !== previousIntent) publish();
      }

      if (phase === 'room-clear' && inGate(player.position.x, room().exitX) && player.position.z <= GATE_DEPTH + 0.001) {
        loadRoom(roomIndex + 1);
      }

      slash.update(action === 'swing' ? actionTime : -1, player);
      wake.update(player, action === 'dash', actionTime / DASH.duration);
      updateShadows();
    },
  };
}

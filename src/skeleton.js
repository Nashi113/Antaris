import { createSwordAttack, strikeReaches } from './sword-attack.js';

export const CLAW = Object.freeze({ impact: 0.72, reach: 1.95, halfAngle: Math.PI * 0.33 });
const APPROACH_SPEED = 2.8;
const WINDUP_DISTANCE = 1.48;
const RECOVERY = 0.64;
const STAGGER = 0.27;

export function createSkeleton(actor, model, animator, clips, warning, onStrike) {
  const swipe = createSwordAttack(model, clips.idle, { name: 'SkeletonSwipe', impact: CLAW.impact });
  let mode = 'wait';
  let elapsed = 0;
  let pause = 0;

  function enter(next, clip, loop = false) {
    mode = next;
    elapsed = 0;
    animator.play(clip, { loop, restart: true });
  }

  function approach(dt, player) {
    const x = player.position.x - actor.position.x;
    const z = player.position.z - actor.position.z;
    const distance = Math.hypot(x, z);
    if (distance > 0.001) actor.rotation.y = Math.atan2(x, z);
    if (distance <= WINDUP_DISTANCE + 0.001) {
      enter('swing', swipe);
      warning.show(actor, 0);
      return;
    }
    const step = Math.min(dt * APPROACH_SPEED, distance - WINDUP_DISTANCE) / distance;
    actor.position.x += x * step;
    actor.position.z += z * step;
  }

  function swing(dt, player) {
    const before = elapsed;
    elapsed += dt;
    if (elapsed < CLAW.impact) {
      warning.show(actor, elapsed / CLAW.impact);
    } else if (before < CLAW.impact) {
      warning.hide();
      onStrike(strikeReaches(actor.position, player.position, actor.rotation.y, CLAW));
    }
    if (mode === 'swing' && elapsed >= swipe.duration) {
      pause = RECOVERY;
      enter('recover', clips.idle, true);
    }
  }

  return {
    get intent() {
      if (mode !== 'swing') return mode;
      return elapsed < CLAW.impact ? 'warning' : 'strike';
    },

    reset() {
      pause = 0;
      warning.hide();
      enter('wait', clips.idle, true);
    },

    start() {
      enter('chase', clips.run, true);
    },

    stop() {
      warning.hide();
      enter('wait', clips.idle, true);
    },

    takeHit() {
      // Readable windups are committed unless the skeleton is defeated.
      if (mode === 'swing') return;
      pause = mode === 'recover' || mode === 'stagger' ? Math.max(STAGGER, pause - elapsed) : STAGGER;
      enter('stagger', clips.hit);
    },

    defeat() {
      warning.hide();
      enter('dead', clips.death);
    },

    update(dt, player) {
      if (mode === 'chase') approach(dt, player);
      else if (mode === 'swing') swing(dt, player);
      else if (mode === 'recover' || mode === 'stagger') {
        elapsed += dt;
        if (elapsed >= pause) enter('chase', clips.run, true);
      }
    },
  };
}

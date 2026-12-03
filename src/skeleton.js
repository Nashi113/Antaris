import { createSwordAttack, strikeReaches } from './sword-attack.js';

const STAGGER = 0.27;

export function createSkeleton(actor, model, animator, clips, profile, warning, onStrike) {
  const { claw, speed, windupDistance, recovery } = profile;
  const swipe = createSwordAttack(model, clips.idle, { name: 'SkeletonSwipe', impact: claw.impact });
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
    if (distance <= windupDistance + 0.001) {
      enter('swing', swipe);
      warning.show(actor, 0);
      return;
    }
    const step = Math.min(dt * speed, distance - windupDistance) / distance;
    actor.position.x += x * step;
    actor.position.z += z * step;
  }

  function swing(dt, player) {
    const before = elapsed;
    elapsed += dt;
    if (elapsed < claw.impact) {
      warning.show(actor, elapsed / claw.impact);
    } else if (before < claw.impact) {
      warning.hide();
      onStrike(strikeReaches(actor.position, player.position, actor.rotation.y, claw));
    }
    if (mode === 'swing' && elapsed >= swipe.duration) {
      pause = recovery;
      enter('recover', clips.idle, true);
    }
  }

  return {
    get intent() {
      if (mode !== 'swing') return mode;
      return elapsed < claw.impact ? 'warning' : 'strike';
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

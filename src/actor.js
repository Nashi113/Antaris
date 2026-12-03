import { AnimationClip, AnimationMixer, LoopOnce, LoopRepeat } from 'three';

export function requireClip(clips, name) {
  const clip = AnimationClip.findByName(clips, name);
  if (!clip) throw new Error(`Animasi ${name} tidak ditemukan.`);
  return clip;
}

export function createAnimator(model) {
  const mixer = new AnimationMixer(model);
  let active = null;

  return {
    play(clip, { loop = false, restart = false } = {}) {
      if (!restart && active?.getClip() === clip) return;
      mixer.stopAllAction();
      active = mixer.clipAction(clip).reset();
      active.setLoop(loop ? LoopRepeat : LoopOnce, loop ? Infinity : 1);
      active.clampWhenFinished = !loop;
      active.play();
      mixer.update(0);
    },

    update(dt) {
      mixer.update(dt);
    },
  };
}

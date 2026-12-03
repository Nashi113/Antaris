import {
  AnimationClip, AnimationMixer, Euler, Quaternion, QuaternionKeyframeTrack, Vector3,
} from 'three';

export const STRIKE = Object.freeze({
  duration: 0.61,
  impact: 0.275,
  reach: 2.05,
  halfAngle: Math.PI * 0.30,
});

const UP = new Vector3(0, 1, 0);

function setWorldRotation(node, rotation) {
  const parentRotation = node.parent.getWorldQuaternion(new Quaternion());
  node.quaternion.copy(parentRotation.invert().multiply(rotation));
}

function aimBone(node, origin, goal) {
  const rotation = node.getWorldQuaternion(new Quaternion());
  const axis = UP.clone().applyQuaternion(rotation);
  const direction = goal.clone().sub(origin).normalize();
  const turn = new Quaternion().setFromUnitVectors(axis, direction);
  setWorldRotation(node, turn.multiply(rotation));
}

function poseSwordArm(upper, lower, wrist, slot, reach, bladeDirection) {
  const shoulder = upper.getWorldPosition(new Vector3());
  const armLength = lower.position.length();
  const forearmLength = wrist.position.length();
  const distance = Math.min(reach.length(), armLength + forearmLength - 0.008);
  const forward = reach.clone().normalize();
  const elbowAlong = (distance ** 2 + armLength ** 2 - forearmLength ** 2) / (2 * distance);
  const elbowOut = Math.sqrt(Math.max(0, armLength ** 2 - elbowAlong ** 2));
  const pole = new Vector3(-0.35, -1, 0.15);
  pole.addScaledVector(forward, -pole.dot(forward)).normalize();

  const elbow = shoulder.clone().addScaledVector(forward, elbowAlong).addScaledVector(pole, elbowOut);
  const hand = shoulder.clone().addScaledVector(forward, distance);
  aimBone(upper, shoulder, elbow);
  aimBone(lower, elbow, hand);

  // KayKit's sword extends along the hand slot's +Y axis.
  const bladeRotation = new Quaternion().setFromUnitVectors(UP, bladeDirection.normalize());
  setWorldRotation(slot, bladeRotation);
}

function neutralTrack(track, duration) {
  const sample = Array.from(track.createInterpolant().evaluate(0));
  return new track.constructor(track.name, [0, duration], [...sample, ...sample]);
}

export function createSwordAttack(model, idle, { name = 'KnightSlash', impact = STRIKE.impact } = {}) {
  const duration = impact + STRIKE.duration - STRIKE.impact;
  const names = ['chest', 'head', 'upperarmr', 'lowerarmr', 'wristr', 'handslotr'];
  const joints = names.map((name) => model.getObjectByName(name));
  if (joints.some((joint) => !joint)) throw new Error('Rig animasi serangan tidak lengkap.');

  const [chest, head, upper, lower, wrist, slot] = joints;
  const sampler = new AnimationMixer(model);
  sampler.clipAction(idle).play();
  sampler.update(0);
  const rest = joints.map((joint) => joint.quaternion.clone());

  const poses = [
    { time: 0 },
    { time: 0.115, chestYaw: -0.22, headYaw: 0.14, pitch: 0.01, reach: [-0.34, 0.17, 0.03], blade: [-0.38, 0.90, -0.16] },
    { time: 0.195, chestYaw: -0.53, headYaw: 0.40, pitch: -0.07, reach: [-0.32, 0.31, -0.15], blade: [-0.67, 0.65, -0.32] },
    { time: 0.231, chestYaw: -0.21, headYaw: 0.18, pitch: 0.07, reach: [-0.37, 0.22, 0.20], blade: [-0.87, 0.22, 0.46] },
    { time: STRIKE.impact, chestYaw: 0.14, headYaw: -0.12, pitch: 0.13, reach: [-0.11, 0.13, 0.47], blade: [-0.06, 0.06, 1] },
    { time: 0.335, chestYaw: 0.61, headYaw: -0.48, pitch: 0.1, reach: [0.35, -0.01, 0.35], blade: [0.81, -0.12, 0.64] },
    { time: 0.395, chestYaw: 0.47, headYaw: -0.37, pitch: 0.04, reach: [0.41, -0.13, 0.22], blade: [0.94, -0.24, 0.24] },
    { time: 0.49, chestYaw: 0.20, headYaw: -0.13, pitch: 0, reach: [-0.12, -0.20, 0.23], blade: [0.46, 0.32, 0.82] },
    { time: STRIKE.duration },
  ];
  const trackNames = new Set(joints.map((joint) => `${joint.name}.quaternion`));
  const samples = joints.map(() => []);
  const tilt = new Quaternion();

  for (const pose of poses) {
    joints.forEach((joint, i) => joint.quaternion.copy(rest[i]));
    if (pose.reach) {
      chest.quaternion.multiply(tilt.setFromEuler(new Euler(pose.pitch, pose.chestYaw, 0, 'YXZ')));
      head.quaternion.multiply(tilt.setFromAxisAngle(UP, pose.headYaw));
      poseSwordArm(upper, lower, wrist, slot, new Vector3(...pose.reach), new Vector3(...pose.blade));
    }

    joints.forEach((joint, i) => {
      const q = joint.quaternion;
      const previous = samples[i];
      const end = previous.length;
      const sign = end >= 4 && q.x * previous[end - 4] + q.y * previous[end - 3]
        + q.z * previous[end - 2] + q.w * previous[end - 1] < 0 ? -1 : 1;
      previous.push(q.x * sign, q.y * sign, q.z * sign, q.w * sign);
    });
  }

  const tracks = idle.tracks.filter((track) => !trackNames.has(track.name))
    .map((track) => neutralTrack(track, duration));
  // Stretch the preparation while keeping the speed of the actual sweep.
  const times = poses.map(({ time }) => time <= STRIKE.impact
    ? time * impact / STRIKE.impact
    : impact + time - STRIKE.impact);
  joints.forEach((joint, i) => {
    tracks.push(new QuaternionKeyframeTrack(`${joint.name}.quaternion`, times, samples[i]));
  });

  sampler.stopAllAction();
  return new AnimationClip(name, duration, tracks);
}

export function strikeReaches(player, target, yaw, shape = STRIKE) {
  const x = target.x - player.x;
  const z = target.z - player.z;
  const distance = Math.hypot(x, z);
  if (distance > shape.reach || distance < Number.EPSILON) return false;
  return x * Math.sin(yaw) + z * Math.cos(yaw) >= distance * Math.cos(shape.halfAngle);
}

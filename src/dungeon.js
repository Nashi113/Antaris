import * as THREE from 'three';

export function addLights(scene) {
  scene.add(new THREE.HemisphereLight(0xd9e7f4, 0x615443, 1.85));

  const key = new THREE.DirectionalLight(0xffe5be, 2.4);
  key.position.set(-7, 14, 6);
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {
    left: -13,
    right: 13,
    top: 11,
    bottom: -11,
    near: 0.5,
    far: 35,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.035;
  key.shadow.bias = -0.0001;
  scene.add(key);

  for (const x of [-5.4, 5.4]) {
    const torch = new THREE.PointLight(0xffa548, 36, 9);
    torch.position.set(x, 2.9, -6.7);
    scene.add(torch);
  }

  return key;
}

export function addDungeon(scene, { floor, chippedFloor, wall, pillarWall, door, torch }, layout) {
  const room = new THREE.Group();
  room.visible = false;
  scene.add(room);
  let gate = null;
  function place(model, x, y, z, yaw = 0, scaleY = 1, castShadow = true) {
    const instance = model.clone();
    instance.position.set(x, y, z);
    instance.rotation.y = yaw;
    instance.scale.y = scaleY;
    instance.traverse((object) => {
      if (object.isMesh) {
        object.castShadow = castShadow;
        object.receiveShadow = true;
      }
    });
    room.add(instance);
    return instance;
  }

  for (let x = -8; x <= 8; x += 4) {
    for (let z = -6; z <= 6; z += 4) {
      if (x === layout.thresholdX && z === -6) {
        // Four flat 2 × 2 tiles give the doorway a worn threshold.
        for (const dx of [-1, 1]) {
          for (const dz of [-1, 1]) place(chippedFloor, dx, -0.05, z + dz, dx === 1 ? Math.PI : 0, 1, false);
        }
      } else {
        place(floor, x, -0.05, z, 0, 1, false);
      }
    }
    if (x === layout.exitX) {
      const doorway = place(door, x, 0, -8, 0, 0.75);
      gate = doorway.getObjectByName('wall_doorway_door');
      if (!gate) throw new Error('Model pintu KayKit tidak memiliki daun pintu.');
    } else {
      place(layout.wallPillars.includes(x) ? pillarWall : wall, x, 0, -8, 0, 0.75);
    }
  }

  for (const x of [-10, 10]) {
    for (const z of [-6, -2, 2, 6]) {
      place(wall, x, 0, z, Math.PI / 2, z < 0 ? 0.55 : 0.24);
    }
  }

  place(torch, -5.4, 1.9, -7.3);
  place(torch, 5.4, 1.9, -7.3);

  return {
    show(visible) {
      room.visible = visible;
    },
    setOpen(open) {
      if (gate) gate.rotation.y = open ? Math.PI * 0.5 : 0;
    },
  };
}

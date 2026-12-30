/* Western model integration
 * Uses the original Joe / Erika Archer FBX files and the original horse_game.glb.
 * Loaded after the world has been created: the procedural NPCs remain as safe fallbacks
 * until each FBX template has loaded successfully.
 */
(function () {
  'use strict';

  if (!window.THREE || !THREE.FBXLoader) {
    console.error('[Western assets] FBXLoader is unavailable.');
    return;
  }

  const FBX = new THREE.FBXLoader();
  const MODEL_PATHS = {
    joe: './models/joe.fbx',
    erika: './models/erika.fbx'
  };
  const targetHeight = 1.76;
  const axisX = new THREE.Vector3(1, 0, 0);
  const walkQuat = new THREE.Quaternion();
  const templates = {};

  function loadFBX(url) {
    return new Promise((resolve, reject) => {
      FBX.load(url, resolve, undefined, reject);
    });
  }

  function boneKey(name) {
    return String(name || '').replace(/^mixamorig\\d*:*/i, '').replace(/^mixamorig:?/i, '');
  }

  function prepareCharacter(source, kind) {
    const model = (THREE.SkeletonUtils && THREE.SkeletonUtils.clone)
      ? THREE.SkeletonUtils.clone(source)
      : source.clone(true);

    // Mixamo characters face +Z; this world uses -Z as forward.
    model.scale.setScalar(0.01);
    model.rotation.y = Math.PI;
    model.traverse(object => {
      if (object.isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
        object.frustumCulled = false;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          if (!material) continue;
          if (material.map) {
            material.map.anisotropy = Math.min(4, R.capabilities.getMaxAnisotropy());
          }
          if (material.transparent && !material.alphaTest) {
            material.alphaTest = 0.35;
            material.transparent = false;
          }
          if (/hair|lash|brow/i.test(material.name || '')) material.side = THREE.DoubleSide;
          material.needsUpdate = true;
        }
      }
    });

    // Normalize the downloaded FBX units to the same approximate height as the existing NPCs.
    model.updateMatrixWorld(true);
    let bounds = new THREE.Box3().setFromObject(model);
    const height = bounds.max.y - bounds.min.y;
    if (height > 0.001) model.scale.multiplyScalar(targetHeight / height);
    model.updateMatrixWorld(true);
    bounds = new THREE.Box3().setFromObject(model);
    model.position.y -= bounds.min.y;
    model.updateMatrixWorld(true);

    const bones = {};
    model.traverse(object => {
      if (object.isBone) {
        const key = boneKey(object.name);
        if (key && !bones[key]) bones[key] = object;
      }
    });

    const rest = {};
    for (const key of Object.keys(bones)) rest[key] = bones[key].quaternion.clone();

    return {
      model,
      bones,
      rest,
      mixer: model.animations && model.animations.length
        ? new THREE.AnimationMixer(model)
        : null,
      kind,
      phase: Math.random() * Math.PI * 2
    };
  }

  function attachCharacter(record, kind) {
    const group = record.g;
    const avatar = prepareCharacter(templates[kind], kind);

    // Hide only the original procedural body. Keep its root and movement controller.
    for (const child of group.children) child.visible = false;
    group.add(avatar.model);
    record.westernAvatar = avatar;

    if (avatar.mixer && templates[kind].animations && templates[kind].animations.length) {
      const clip = templates[kind].animations[0];
      avatar.mixer.clipAction(clip).play();
    }
  }

  function rotateFromRest(avatar, name, angle) {
    const bone = avatar.bones[name];
    const rest = avatar.rest[name];
    if (!bone || !rest) return;
    walkQuat.setFromAxisAngle(axisX, angle);
    bone.quaternion.copy(rest).multiply(walkQuat);
  }

  function animateCharacters(time, dt) {
    for (const record of KISILER) {
      const avatar = record.westernAvatar;
      if (!avatar) continue;
      if (avatar.mixer) {
        avatar.mixer.update(dt);
        continue;
      }

      // Lightweight Mixamo-bone gait for the character-only FBX files.
      const phase = time * 4.6 + avatar.phase;
      const left = Math.sin(phase);
      const right = Math.sin(phase + Math.PI);
      rotateFromRest(avatar, 'LeftUpLeg', left * 0.30);
      rotateFromRest(avatar, 'RightUpLeg', right * 0.30);
      rotateFromRest(avatar, 'LeftLeg', Math.max(0, -left) * 0.48);
      rotateFromRest(avatar, 'RightLeg', Math.max(0, -right) * 0.48);
      rotateFromRest(avatar, 'LeftArm', -left * 0.16);
      rotateFromRest(avatar, 'RightArm', -right * 0.16);
      rotateFromRest(avatar, 'LeftForeArm', 0.08);
      rotateFromRest(avatar, 'RightForeArm', 0.08);
      rotateFromRest(avatar, 'Spine', Math.sin(phase * 2) * 0.018);
    }
  }

  Promise.all([
    loadFBX(MODEL_PATHS.joe),
    loadFBX(MODEL_PATHS.erika)
  ]).then(([joe, erika]) => {
    templates.joe = joe;
    templates.erika = erika;

    // Keep the existing town population and movement. Three of the ten walkers use Erika.
    KISILER.forEach((record, index) => {
      const kind = index % 3 === 1 ? 'erika' : 'joe';
      attachCharacter(record, kind);
    });

    const originalCanlandir = canlandir;
    canlandir = function (time, dt) {
      originalCanlandir(time, dt);
      animateCharacters(time, dt);
    };

    console.info('[Western assets] Joe and Erika Archer loaded:', KISILER.length, 'NPCs updated.');
  }).catch(error => {
    console.error('[Western assets] Character FBX load failed; procedural NPCs remain visible.', error);
  });
})();

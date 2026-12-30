/* Western model integration
 * Joe / Erika town NPCs, two clearly marked showcase characters, and the player's
 * rideable horse all use the original repository assets. Source materials/textures
 * are preserved; only character scale and model orientation are normalized.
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
  const showcaseCharacters = [];
  let playerHorseLoaded = false;

  function loadFBX(url) {
    return new Promise((resolve, reject) => {
      FBX.load(url, resolve, undefined, reject);
    });
  }

  function boneKey(name) {
    return String(name || '')
      .replace(/^mixamorig\d*:*/i, '')
      .replace(/^mixamorig:?/i, '');
  }

  function prepareCharacter(source) {
    const model = (THREE.SkeletonUtils && THREE.SkeletonUtils.clone)
      ? THREE.SkeletonUtils.clone(source)
      : source.clone(true);

    // Mixamo characters face +Z; the Western world uses -Z as the default forward.
    model.scale.setScalar(0.01);
    model.rotation.y = Math.PI;
    model.traverse(object => {
      if (!object.isMesh) return;
      object.castShadow = true;
      object.receiveShadow = true;
      object.frustumCulled = false;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (!material) continue;
        if (material.map) {
          material.map.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy());
        }
        if (material.transparent && !material.alphaTest) {
          material.alphaTest = 0.35;
          material.transparent = false;
        }
        if (/hair|lash|brow/i.test(material.name || '')) {
          material.side = THREE.DoubleSide;
        }
        material.needsUpdate = true;
      }
    });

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
      if (!object.isBone) return;
      const key = boneKey(object.name);
      if (key && !bones[key]) bones[key] = object;
    });

    const rest = {};
    for (const key of Object.keys(bones)) {
      rest[key] = bones[key].quaternion.clone();
    }

    return {
      model,
      bones,
      rest,
      mixer: model.animations && model.animations.length
        ? new THREE.AnimationMixer(model)
        : null,
      phase: Math.random() * Math.PI * 2
    };
  }

  function attachCharacter(record, kind) {
    if (!record || !record.g) return;
    const avatar = prepareCharacter(templates[kind]);

    // Hide the old procedural body only after the replacement has loaded successfully.
    for (const child of record.g.children) child.visible = false;
    record.g.add(avatar.model);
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

      // Simple bone gait for character-only FBX files without embedded walk clips.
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

  function makeNameplate(text) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const context = canvas.getContext('2d');

    context.fillStyle = 'rgba(34, 20, 13, 0.92)';
    context.fillRect(8, 8, 496, 112);
    context.strokeStyle = '#d7b77a';
    context.lineWidth = 7;
    context.strokeRect(12, 12, 488, 104);
    context.fillStyle = '#f4e4c4';
    context.font = 'bold 58px Georgia, serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, 256, 66);

    const texture = new THREE.CanvasTexture(canvas);
    texture.encoding = THREE.sRGBEncoding;
    texture.anisotropy = Math.min(4, R.capabilities.getMaxAnisotropy());
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthWrite: false
    }));
    sprite.scale.set(1.55, 0.39, 1);
    sprite.position.y = 2.08;
    return sprite;
  }

  function addShowcaseCharacter(kind, x, z, label, phase) {
    const root = new THREE.Group();
    root.position.set(x, 0, z);
    // Face toward the player, who approaches town from the +Z side.
    root.rotation.y = Math.PI;

    const avatar = prepareCharacter(templates[kind]);
    root.add(avatar.model);
    root.add(makeNameplate(label));
    root.userData.westernShowcaseCharacter = label;
    S.add(root);

    const entry = { root, phase };
    showcaseCharacters.push(entry);
    return entry;
  }

  function animateShowcaseCharacters(time) {
    for (const person of showcaseCharacters) {
      person.root.position.y = Math.sin(time * 1.25 + person.phase) * 0.012;
      person.root.rotation.y = Math.PI + Math.sin(time * 0.42 + person.phase) * 0.045;
    }
  }

  function attachPlayerHorse(gltf) {
    const horse = (THREE.SkeletonUtils && THREE.SkeletonUtils.clone)
      ? THREE.SkeletonUtils.clone(gltf.scene)
      : gltf.scene.clone(true);

    // horse_game.glb is already facing -Z. Keep its source geometry and materials intact.
    horse.scale.setScalar(0.96);
    horse.rotation.y = 0;
    horse.position.set(0, 0, 0);
    horse.traverse(object => {
      if (!object.isMesh) return;
      object.castShadow = true;
      object.receiveShadow = true;
      object.frustumCulled = false;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (material && material.map) {
          material.map.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy());
          material.map.needsUpdate = true;
        }
      }
    });

    // Keep the rider's hands and reins; replace the procedural horse body and legs.
    const keepVisible = new Set();
    if (typeof eller !== 'undefined') {
      for (const hand of eller) keepVisible.add(hand);
    }
    if (typeof ipler !== 'undefined') {
      for (const rein of ipler) keepVisible.add(rein);
    }
    for (const child of [...at.children]) {
      if (keepVisible.has(child)) {
        // Keep reins and rider hands at their original screen-space height.
        child.position.y += 1.47;
      } else {
        child.visible = false;
      }
    }

    at.position.set(0, -2.62, -0.15);
    at.add(horse);
    playerHorseLoaded = true;
    console.info('[Western assets] Player is now riding horse_game.glb.');
  }

  // The GLB is also used by the farm; this reuses its existing loader/cache.
  farmGetGLTF('horse').then(attachPlayerHorse).catch(error => {
    console.error('[Western assets] Player horse failed to load; original horse remains visible.', error);
  });

  // Wrap the movement update once: keep the imported horse at saddle/ground height
  // while retaining the existing camera bob, lean, jump and riding controls.
  const originalCanlandir = canlandir;
  canlandir = function (time, dt) {
    originalCanlandir(time, dt);
    animateCharacters(time, dt);
    animateShowcaseCharacters(time);

    if (playerHorseLoaded) {
      const speedBlend = Math.min(1, Math.abs(hiz) / HIZ_KOS);
      at.position.y = -2.62 - Math.sin(yurFaz * 2) * 0.035 * speedBlend + jumpY * 0.02;
      at.position.z = -0.15;
    }
  };

  Promise.all([
    loadFBX(MODEL_PATHS.joe),
    loadFBX(MODEL_PATHS.erika)
  ]).then(([joe, erika]) => {
    templates.joe = joe;
    templates.erika = erika;

    // Continue replacing the existing town population with the imported characters.
    KISILER.forEach((record, index) => {
      const kind = index % 3 === 1 ? 'erika' : 'joe';
      attachCharacter(record, kind);
    });

    // Fixed, labelled pair beside the central main street: easy to find on every visit.
    addShowcaseCharacter('joe', -4.65, -6.5, 'JOE', 0.4);
    addShowcaseCharacter('erika', 4.65, -6.5, 'ERIKA', 2.1);

    console.info('[Western assets] Joe and Erika loaded; labelled pair placed at the town centre.');
  }).catch(error => {
    console.error('[Western assets] Character FBX load failed; procedural NPCs remain visible.', error);
  });
})();

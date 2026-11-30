import * as THREE from 'three';

/**
 * Creates a 19th-century flintlock dueling pistol oriented along -Z
 * so it aligns naturally with WebXR controller targetRaySpace.
 */
export function createFlintlockPistol({ scale = 1 } = {}) {
  const group = new THREE.Group();
  group.scale.setScalar(scale);

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x4b2816,
    roughness: 0.55,
    metalness: 0.08,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3b424c,
    roughness: 0.35,
    metalness: 0.85,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99c3c,
    roughness: 0.3,
    metalness: 0.88,
  });

  // Curved walnut grip
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.095, 0.036), woodMat);
  grip.position.set(0, -0.038, 0.042);
  grip.rotation.x = 0.42;
  group.add(grip);

  // Brass pommel cap
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 10), brassMat);
  pommel.position.set(0, -0.082, 0.064);
  group.add(pommel);

  // Fore-stock
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.026, 0.21), woodMat);
  stock.position.set(0, 0.004, -0.065);
  group.add(stock);

  // Octagonal steel barrel pointing along -Z
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.25, 8), steelMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.022, -0.105);
  group.add(barrel);

  // Brass front sight bead
  const sight = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.009, 0.008), brassMat);
  sight.position.set(0, 0.035, -0.22);
  group.add(sight);

  // Brass trigger guard & trigger
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.003, 6, 14, Math.PI), brassMat);
  guard.rotation.y = Math.PI / 2;
  guard.rotation.z = Math.PI;
  guard.position.set(0, -0.014, 0.002);
  group.add(guard);

  const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.015, 0.005), steelMat);
  trigger.position.set(0, -0.012, 0.005);
  trigger.rotation.x = 0.25;
  group.add(trigger);

  // Side lock plate
  const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.022, 0.055), brassMat);
  lockPlate.position.set(0.015, 0.013, -0.005);
  group.add(lockPlate);

  // Flintlock hammer pivot
  const hammerPivot = new THREE.Group();
  hammerPivot.position.set(0.018, 0.024, -0.012);
  const hammerArm = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.024, 0.008), steelMat);
  hammerArm.position.set(0, 0.011, 0.003);
  hammerArm.rotation.x = 0.45;
  hammerPivot.add(hammerArm);
  group.add(hammerPivot);

  // Muzzle anchor
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.022, -0.235);
  group.add(muzzle);

  // Muzzle flash sprite-like mesh
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xffcc55,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const flashMesh = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), flashMat);
  flashMesh.scale.set(0.9, 0.9, 2.1);
  flashMesh.position.copy(muzzle.position);
  flashMesh.position.z -= 0.03;
  group.add(flashMesh);

  return { group, muzzle, hammerPivot, flashMesh };
}

/**
 * Creates a white-gloved hand & coat cuff for VR controllers.
 */
export function createGlovedHand({ withPistol = false, coatColor = 0x1b263b } = {}) {
  const group = new THREE.Group();

  const gloveMat = new THREE.MeshStandardMaterial({ color: 0xeae4d7, roughness: 0.75 });
  const coatMat = new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.75 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.6 });

  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.058, 0.075), gloveMat);
  palm.position.set(0, -0.018, 0.038);
  palm.rotation.x = 0.25;
  group.add(palm);

  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.035, 10), cuffMat);
  cuff.rotation.x = Math.PI / 2 - 0.15;
  cuff.position.set(0, -0.035, 0.09);
  group.add(cuff);

  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.14, 10), coatMat);
  sleeve.rotation.x = Math.PI / 2 - 0.15;
  sleeve.position.set(0, -0.052, 0.165);
  group.add(sleeve);

  let pistol = null;
  if (withPistol) {
    pistol = createFlintlockPistol({ scale: 1.05 });
    group.add(pistol.group);
  }

  return { group, pistol };
}

/**
 * Creates a 19th-century duelist avatar.
 * When isPlayer is true, head/hat stay hidden from the first-person camera
 * while coat, waistcoat, cravat, legs, boots, and hitboxes remain active.
 */
export function createDuelistAvatar({
  isPlayer = false,
  coatColor = 0x1e222b,
  waistcoatColor = 0x6b1d26,
  hatBandColor = 0xb8892d,
} = {}) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const coatMat = new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.78 });
  const waistcoatMat = new THREE.MeshStandardMaterial({ color: waistcoatColor, roughness: 0.65 });
  const trouserMat = new THREE.MeshStandardMaterial({ color: 0x262830, roughness: 0.8 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x141210, roughness: 0.45 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf2eee4, roughness: 0.7 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9b394, roughness: 0.65 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.55 });
  const bandMat = new THREE.MeshStandardMaterial({ color: hatBandColor, roughness: 0.4, metalness: 0.5 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc99c3c, roughness: 0.3, metalness: 0.85 });

  // Legs & boots (0 to 0.85m)
  const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.72, 10), trouserMat);
  leftLeg.position.set(-0.11, 0.44, 0);
  bodyPivot.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.72, 10), trouserMat);
  rightLeg.position.set(0.11, 0.44, 0);
  bodyPivot.add(rightLeg);

  const leftBoot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.22), bootMat);
  leftBoot.position.set(-0.11, 0.07, -0.03);
  bodyPivot.add(leftBoot);

  const rightBoot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.22), bootMat);
  rightBoot.position.set(0.11, 0.07, -0.03);
  bodyPivot.add(rightBoot);

  // Torso (waistcoat + open tailcoat)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.58, 12), coatMat);
  torso.position.set(0, 1.12, 0);
  torso.scale.set(1.15, 1, 0.72);
  bodyPivot.add(torso);

  // Frock coat tails
  const coatTails = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.36, 12, 1, false, Math.PI * 0.15, Math.PI * 1.7), coatMat);
  coatTails.position.set(0, 0.74, 0.02);
  coatTails.scale.set(1.15, 1, 0.74);
  bodyPivot.add(coatTails);

  // Waistcoat front (-Z is avatar forward)
  const waistcoat = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.44, 0.05), waistcoatMat);
  waistcoat.position.set(0, 1.13, -0.115);
  bodyPivot.add(waistcoat);

  // Brass waistcoat buttons
  for (let i = 0; i < 4; i++) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), brassMat);
    btn.position.set(0, 1.24 - i * 0.075, -0.143);
    bodyPivot.add(btn);
  }

  // White cravat / collar
  const cravat = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.06), shirtMat);
  cravat.position.set(0, 1.37, -0.105);
  bodyPivot.add(cravat);

  // Left arm (resting calmly or slightly behind back, classic duel stance)
  const leftArmGroup = new THREE.Group();
  leftArmGroup.position.set(-0.24, 1.35, 0);
  const leftUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.48, 10), coatMat);
  leftUpper.position.set(-0.02, -0.22, 0.05);
  leftUpper.rotation.z = -0.12;
  leftUpper.rotation.x = -0.25;
  leftArmGroup.add(leftUpper);
  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), shirtMat);
  leftHand.position.set(-0.04, -0.46, 0.12);
  leftArmGroup.add(leftHand);
  bodyPivot.add(leftArmGroup);

  // Right arm (pistol arm)
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.24, 1.35, 0);
  const rightSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.5, 10), coatMat);
  rightSleeve.position.set(0, -0.24, 0);
  rightArmPivot.add(rightSleeve);

  const rightGlove = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), shirtMat);
  rightGlove.position.set(0, -0.5, 0);
  rightArmPivot.add(rightGlove);

  let pistol = null;
  if (!isPlayer) {
    pistol = createFlintlockPistol({ scale: 1.05 });
    // When arm hangs down (-Y), rotate pistol so raising arm forward (+PI/2 around X) aims along -Z
    pistol.group.position.set(0, -0.51, -0.02);
    pistol.group.rotation.x = -Math.PI / 2;
    rightArmPivot.add(pistol.group);
  }
  bodyPivot.add(rightArmPivot);

  // Head & Top Hat (hidden from first-person player camera so it never clips)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.56, 0);
  if (isPlayer) {
    headGroup.visible = false;
  }

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 14), skinMat);
  head.scale.set(0.92, 1.08, 0.96);
  headGroup.add(head);

  // Mustache / sideburns for 19th-century flair
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x2a1d17, roughness: 0.8 });
  const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.022, 0.03), hairMat);
  mustache.position.set(0, -0.032, -0.105);
  headGroup.add(mustache);

  // Eyes (facing -Z)
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x16161a });
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), eyeMat);
  leftEye.position.set(-0.038, 0.015, -0.102);
  headGroup.add(leftEye);
  const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), eyeMat);
  rightEye.position.set(0.038, 0.015, -0.102);
  headGroup.add(rightEye);

  // Tall Silk Top Hat
  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 0.1, 0);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.016, 18), hatMat);
  hatGroup.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.115, 0.21, 18), hatMat);
  crown.position.y = 0.11;
  hatGroup.add(crown);
  const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.117, 0.032, 18), bandMat);
  ribbon.position.y = 0.025;
  hatGroup.add(ribbon);
  headGroup.add(hatGroup);

  bodyPivot.add(headGroup);

  // Ground shadow blob (lightweight, crisp at 90/120Hz on Quest 3)
  const shadowMesh = new THREE.Mesh(
    new THREE.CircleGeometry(0.38, 20),
    new THREE.MeshBasicMaterial({
      color: 0x090b10,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    })
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.012;
  root.add(shadowMesh);

  // Invisible hitboxes for crisp raycasting against the avatar
  const hitMeshes = [];
  const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });

  const torsoHit = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.72, 10), hitboxMat);
  torsoHit.position.set(0, 1.08, 0);
  torsoHit.userData.hitZone = 'torso';
  bodyPivot.add(torsoHit);
  hitMeshes.push(torsoHit);

  const headHit = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 10), hitboxMat);
  headHit.position.set(0, 1.61, 0);
  headHit.userData.hitZone = 'head';
  bodyPivot.add(headHit);
  hitMeshes.push(headHit);

  const legHit = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.72, 10), hitboxMat);
  legHit.position.set(0, 0.38, 0);
  legHit.userData.hitZone = 'limbs';
  bodyPivot.add(legHit);
  hitMeshes.push(legHit);

  const chestAnchor = new THREE.Object3D();
  chestAnchor.position.set(0, 1.18, -0.14);
  bodyPivot.add(chestAnchor);

  function setAimAmount(t) {
    // 0 = lowered at side, 1 = raised aiming along -Z
    const clamped = Math.max(0, Math.min(1, t));
    rightArmPivot.rotation.x = clamped * (Math.PI / 2);
  }

  function setFallProgress(t) {
    const p = Math.max(0, Math.min(1, t));
    // Fall backward (+Z in avatar local space since -Z is forward)
    const eased = 1 - Math.pow(1 - p, 2);
    bodyPivot.rotation.x = eased * (Math.PI / 2.08);
    bodyPivot.position.y = eased * 0.14;
    hatGroup.position.y = 0.1 + Math.sin(eased * Math.PI) * 0.18;
    hatGroup.position.z = eased * 0.22;
    hatGroup.rotation.x = eased * 0.55;
  }

  function setHitRecoil(t) {
    // Player avatar stagger when hit by AI bullet
    const p = Math.max(0, Math.min(1, t));
    bodyPivot.rotation.x = Math.sin(p * Math.PI) * 0.28 + p * 0.16;
  }

  function resetPose() {
    bodyPivot.rotation.set(0, 0, 0);
    bodyPivot.position.set(0, 0, 0);
    rightArmPivot.rotation.set(0, 0, 0);
    hatGroup.position.set(0, 0.1, 0);
    hatGroup.rotation.set(0, 0, 0);
  }

  return {
    root,
    bodyPivot,
    pistol,
    hitMeshes,
    chestAnchor,
    setAimAmount,
    setFallProgress,
    setHitRecoil,
    resetPose,
  };
}

/**
 * Builds the 19th-century misty dawn meadow clearing.
 */
export function createDawnMeadowEnvironment(scene) {
  scene.fog = new THREE.FogExp2(0x8899a8, 0.022);

  // Dawn gradient sky dome
  const skyGeo = new THREE.SphereGeometry(90, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x1f2f4d) },
      midColor: { value: new THREE.Color(0x7c8ea3) },
      horizonColor: { value: new THREE.Color(0xe3b18a) },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition).y;
        vec3 col = mix(horizonColor, midColor, smoothstep(-0.02, 0.22, h));
        col = mix(col, topColor, smoothstep(0.18, 0.72, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // Rising sun glow behind the AI's horizon (-Z)
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(3.8, 24),
    new THREE.MeshBasicMaterial({ color: 0xffd7a3, fog: false })
  );
  sun.position.set(14, 11, -68);
  sun.lookAt(0, 1.6, 0);
  scene.add(sun);

  // Lighting
  const hemiLight = new THREE.HemisphereLight(0xcfd9e8, 0x2f3b28, 1.05);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffcfa0, 1.75);
  sunLight.position.set(14, 16, -24);
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight(0x88a2c4, 0.55);
  fillLight.position.set(-12, 8, 18);
  scene.add(fillLight);

  // Dewy grass ground plane
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(75, 48),
    new THREE.MeshStandardMaterial({ color: 0x35472b, roughness: 0.95 })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  // Subtle worn dueling strip between player (+5) and AI (-5)
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 13.5),
    new THREE.MeshStandardMaterial({ color: 0x454f34, roughness: 0.96 })
  );
  strip.rotation.x = -Math.PI / 2;
  strip.position.y = 0.004;
  scene.add(strip);

  // Stone duel markers at both positions
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x77797d, roughness: 0.9 });
  [-5.6, 5.6].forEach((zPos) => {
    const marker = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.18), stoneMat);
    marker.position.set(1.25, 0.14, zPos);
    scene.add(marker);
  });

  // Wooden split-rail fence along edges of clearing
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x4b3828, roughness: 0.9 });
  for (let side of [-6.5, 6.5]) {
    for (let z = -12; z <= 12; z += 4) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.05, 7), fenceMat);
      post.position.set(side, 0.52, z);
      scene.add(post);
    }
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 24), fenceMat);
    railTop.position.set(side, 0.85, 0);
    scene.add(railTop);
    const railMid = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 24), fenceMat);
    railMid.position.set(side, 0.52, 0);
    scene.add(railMid);
  }

  // Stylized pine & cypress silhouettes ringing the clearing
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x35251a, roughness: 0.95 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x223322, roughness: 0.9 });

  const treeCount = 34;
  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2;
    const radius = 15 + ((i * 37) % 14);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    // Keep the immediate duel corridor clear
    if (Math.abs(x) < 4.5 && Math.abs(z) < 12) continue;

    const hScale = 0.85 + ((i * 19) % 10) * 0.09;
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 2.2 * hScale, 7), trunkMat);
    trunk.position.y = 1.1 * hScale;
    tree.add(trunk);

    const cone1 = new THREE.Mesh(new THREE.ConeGeometry(1.4 * hScale, 3.4 * hScale, 7), foliageMat);
    cone1.position.y = 3.1 * hScale;
    tree.add(cone1);

    const cone2 = new THREE.Mesh(new THREE.ConeGeometry(1.05 * hScale, 2.8 * hScale, 7), foliageMat);
    cone2.position.y = 4.6 * hScale;
    tree.add(cone2);

    tree.position.set(x, 0, z);
    scene.add(tree);
  }

  // Gentle drifting ground mist particles
  const mistCount = 65;
  const mistGeo = new THREE.BufferGeometry();
  const mistPositions = new Float32Array(mistCount * 3);
  for (let i = 0; i < mistCount; i++) {
    mistPositions[i * 3] = (Math.random() - 0.5) * 24;
    mistPositions[i * 3 + 1] = 0.15 + Math.random() * 0.85;
    mistPositions[i * 3 + 2] = (Math.random() - 0.5) * 26;
  }
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPositions, 3));
  const mistPoints = new THREE.Points(
    mistGeo,
    new THREE.PointsMaterial({
      color: 0xdbe5ef,
      size: 0.45,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    })
  );
  scene.add(mistPoints);

  return {
    update(dt) {
      const pos = mistGeo.attributes.position;
      for (let i = 0; i < mistCount; i++) {
        let x = pos.getX(i) + dt * 0.18;
        if (x > 12) x = -12;
        pos.setX(i, x);
      }
      pos.needsUpdate = true;
    },
  };
}

/**
 * Creates a crisp 3D parchment & brass UI board for WebXR interaction.
 */
export function createDiegeticBoard() {
  const group = new THREE.Group();

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const boardGeo = new THREE.PlaneGeometry(1.75, 1.09);
  const boardMat = new THREE.MeshBasicMaterial({ map: texture, transparent: true });
  const boardMesh = new THREE.Mesh(boardGeo, boardMat);
  group.add(boardMesh);

  // Brass frame behind board
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(1.82, 1.16, 0.025),
    new THREE.MeshStandardMaterial({ color: 0x3b2a1a, roughness: 0.65 })
  );
  frame.position.z = -0.018;
  group.add(frame);

  // Raycastable invisible button hitbox matching the drawn button region on canvas
  // Canvas button region: x [262..762] (width 500), y [455..565] (height 110)
  // Normalized UV center: x = 0, y = -(510/640 - 0.5) * 1.09 = -0.323
  const buttonMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 0.19),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  buttonMesh.position.set(0, -0.324, 0.01);
  buttonMesh.userData.isActionButton = true;
  group.add(buttonMesh);

  let isHovered = false;
  let lastStateKey = '';

  function render({
    title = '19TH-CENTURY DUEL',
    subtitle = 'Dawn at Ten Paces',
    lines = [],
    buttonLabel = 'BEGIN DUEL',
    accent = '#7a1f28',
    hovered = false,
  }) {
    const key = `${title}|${subtitle}|${lines.join(';')}|${buttonLabel}|${accent}|${hovered}`;
    if (key === lastStateKey) return;
    lastStateKey = key;

    // Parchment background
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, '#f4ead2');
    grad.addColorStop(1, '#e2d0ab');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Inner ornamental border
    ctx.strokeStyle = '#5a3d24';
    ctx.lineWidth = 8;
    ctx.strokeRect(22, 22, canvas.width - 44, canvas.height - 44);
    ctx.strokeStyle = '#b88b32';
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);

    // Title
    ctx.fillStyle = '#241811';
    ctx.textAlign = 'center';
    ctx.font = 'bold 54px Georgia, serif';
    ctx.fillText(title, canvas.width / 2, 118);

    // Subtitle
    ctx.fillStyle = accent;
    ctx.font = 'italic 32px Georgia, serif';
    ctx.fillText(subtitle, canvas.width / 2, 170);

    // Divider
    ctx.strokeStyle = '#8b6a3e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(160, 196);
    ctx.lineTo(canvas.width - 160, 196);
    ctx.stroke();

    // Body lines
    ctx.fillStyle = '#2c2017';
    ctx.font = '28px Georgia, serif';
    lines.forEach((line, idx) => {
      ctx.fillText(line, canvas.width / 2, 256 + idx * 46);
    });

    // Action button
    const bx = 262;
    const by = 455;
    const bw = 500;
    const bh = 110;
    ctx.fillStyle = hovered ? '#962833' : accent;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#d4af5a';
    ctx.lineWidth = 4;
    ctx.strokeRect(bx + 4, by + 4, bw - 8, bh - 8);

    ctx.fillStyle = '#fbf4e4';
    ctx.font = 'bold 36px Georgia, serif';
    ctx.fillText(buttonLabel, canvas.width / 2, by + 68);

    texture.needsUpdate = true;
  }

  function setHovered(hovered) {
    if (isHovered !== hovered) {
      isHovered = hovered;
    }
  }

  return { group, buttonMesh, render, setHovered };
}

/**
 * Creates a floating 3D countdown & 1.00s draw timer display.
 */
export function createCountdownHUD() {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.85, 0.77),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthTest: false })
  );
  mesh.renderOrder = 10;

  let lastDraw = '';

  function update({ heading = '', mainText = '', subText = '', progress = -1, urgent = false }) {
    const key = `${heading}|${mainText}|${subText}|${progress.toFixed(2)}|${urgent}`;
    if (key === lastDraw) return;
    lastDraw = key;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Translucent dark slate pill
    ctx.fillStyle = urgent ? 'rgba(92, 16, 22, 0.84)' : 'rgba(22, 20, 22, 0.78)';
    ctx.beginPath();
    ctx.roundRect(24, 18, canvas.width - 48, canvas.height - 36, 24);
    ctx.fill();

    ctx.strokeStyle = urgent ? '#ffcf66' : '#c99c3c';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#e7d5b0';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.fillText(heading, canvas.width / 2, 74);

    ctx.fillStyle = urgent ? '#ffe28a' : '#ffffff';
    ctx.font = 'bold 92px Georgia, serif';
    ctx.fillText(mainText, canvas.width / 2, 176);

    ctx.fillStyle = '#e5dcc8';
    ctx.font = '26px Georgia, serif';
    ctx.fillText(subText, canvas.width / 2, 228);

    if (progress >= 0) {
      const barX = 94;
      const barY = 252;
      const barW = canvas.width - 188;
      const barH = 22;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(barX, barY, barW, barH);
      ctx.fillStyle = urgent ? '#ff5c4d' : '#e0b34c';
      ctx.fillRect(barX, barY, Math.max(0, Math.min(1, progress)) * barW, barH);
      ctx.strokeStyle = '#d8c08a';
      ctx.lineWidth = 2;
      ctx.strokeRect(barX, barY, barW, barH);
    }

    texture.needsUpdate = true;
  }

  return { mesh, update };
}

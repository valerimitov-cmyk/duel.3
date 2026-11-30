import * as THREE from 'three';
import { duelAudio } from './audio.js';
import {
  createFlintlockPistol,
  createGlovedHand,
  createDuelistAvatar,
  createDawnMeadowEnvironment,
  createDiegeticBoard,
  createCountdownHUD,
} from './models.js';

// Game constants
const COOLDOWN_SECONDS = 3.0;
const DRAW_WINDOW_SECONDS = 1.0;
const PLAYER_Z = 4.5;
const AI_Z = -4.5;

const STATE = {
  READY: 'READY',
  COUNTDOWN: 'COUNTDOWN',
  DRAW: 'DRAW',
  PLAYER_WIN: 'PLAYER_WIN',
  AI_WIN: 'AI_WIN',
};

// DOM elements
const landingOverlay = document.getElementById('landing-overlay');
const enterVrBtn = document.getElementById('enter-vr-btn');
const desktopBtn = document.getElementById('desktop-btn');
const vrSupportText = document.getElementById('vr-support-text');
const desktopHud = document.getElementById('desktop-hud');
const hudPhase = document.getElementById('hud-phase');
const hudTimer = document.getElementById('hud-timer');
const hudAmmo = document.getElementById('hud-ammo');
const hudPrompt = document.getElementById('hud-prompt');
const hudOutcome = document.getElementById('hud-outcome');
const hudOutcomeTitle = document.getElementById('hud-outcome-title');
const hudOutcomeSub = document.getElementById('hud-outcome-sub');
const hudRestartBtn = document.getElementById('hud-restart-btn');
const damageVignette = document.getElementById('damage-vignette');

// Renderer & Scene
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.05, 140);
camera.position.set(0, 1.65, 0);

// Player rig (moved/rotated in world space; VR headset moves camera inside rig)
const playerRig = new THREE.Group();
playerRig.position.set(0, 0, PLAYER_Z);
scene.add(playerRig);
playerRig.add(camera);

// Environment
const meadow = createDawnMeadowEnvironment(scene);

// AI Opponent Avatar (at z = AI_Z, facing +Z toward player)
const aiAvatar = createDuelistAvatar({
  isPlayer: false,
  coatColor: 0x1d1d24,
  waistcoatColor: 0x7b1d26,
  hatBandColor: 0xc99c3c,
});
aiAvatar.root.position.set(0, 0, AI_Z);
aiAvatar.root.rotation.y = Math.PI;
scene.add(aiAvatar.root);

// Player Avatar (follows player position & yaw; body visible when looking down, targetable by AI)
const playerAvatar = createDuelistAvatar({
  isPlayer: true,
  coatColor: 0x19283c,
  waistcoatColor: 0x2f5a44,
  hatBandColor: 0xd4af5a,
});
playerAvatar.root.position.set(0, 0, PLAYER_Z);
scene.add(playerAvatar.root);

// Desktop viewmodel pistol (attached to camera when not in VR)
const desktopPistol = createFlintlockPistol({ scale: 0.9 });
desktopPistol.group.position.set(0.22, -0.2, -0.42);
camera.add(desktopPistol.group);

// VR Controllers & Gloved Hands
const controllers = [];
let activeHand = 'right'; // switches if left trigger starts duel

function setupVRController(index) {
  const controller = renderer.xr.getController(index);
  controller.userData.index = index;
  controller.userData.handedness = index === 0 ? 'right' : 'left';
  controller.userData.prevSnapX = 0;

  const handObj = createGlovedHand({ withPistol: true, coatColor: 0x19283c });
  controller.add(handObj.group);
  controller.userData.handObj = handObj;

  // UI / Aim pointer line
  const lineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, -0.24),
    new THREE.Vector3(0, 0, -5.0),
  ]);
  const lineMat = new THREE.LineBasicMaterial({
    color: 0xe6c36a,
    transparent: true,
    opacity: 0.45,
  });
  const rayLine = new THREE.Line(lineGeo, lineMat);
  controller.add(rayLine);
  controller.userData.rayLine = rayLine;

  controller.addEventListener('connected', (event) => {
    if (event.data && event.data.handedness) {
      controller.userData.handedness = event.data.handedness;
      controller.userData.inputSource = event.data;
    }
    updateControllerVisibility();
  });

  controller.addEventListener('disconnected', () => {
    controller.userData.inputSource = null;
  });

  controller.addEventListener('selectstart', () => {
    duelAudio.init();
    const hand = controller.userData.handedness || 'right';
    onControllerTrigger(controller, hand);
  });

  playerRig.add(controller);
  controllers.push(controller);
}

setupVRController(0);
setupVRController(1);

function updateControllerVisibility() {
  const inVR = renderer.xr.isPresenting;
  desktopPistol.group.visible = !inVR;

  controllers.forEach((ctrl) => {
    const isShooter = (ctrl.userData.handedness || 'right') === activeHand;
    const { handObj, rayLine } = ctrl.userData;
    ctrl.visible = inVR;
    if (handObj && handObj.pistol) {
      handObj.pistol.group.visible = isShooter;
    }
    if (rayLine) {
      const showUiRay =
        isShooter && (gameState === STATE.READY || gameState === STATE.PLAYER_WIN || gameState === STATE.AI_WIN);
      const showAimGuide = isShooter && gameState === STATE.DRAW && shotsRemaining > 0;
      rayLine.visible = showUiRay || showAimGuide;
      rayLine.material.opacity = showUiRay ? 0.72 : 0.16;
      rayLine.material.color.setHex(showUiRay ? 0xf5d47a : 0xffdf8e);
    }
  });
}

// 3D Diegetic UI Board (for Ready / Win / Lose in VR)
const diegeticBoard = createDiegeticBoard();
scene.add(diegeticBoard.group);

// Two synchronized 3D HUD panels:
// 1. Start-direction HUD (+Z, visible during 3s countdown before turning)
// 2. Duel-direction HUD (-Z above AI, visible once player turns 180° on DRAW!)
const startHud = createCountdownHUD();
startHud.mesh.position.set(0, 1.85, PLAYER_Z + 2.35);
startHud.mesh.rotation.y = Math.PI;
scene.add(startHud.mesh);

const duelHud = createCountdownHUD();
duelHud.mesh.position.set(0, 2.48, AI_Z + 0.6);
scene.add(duelHud.mesh);

// VR red hit overlay mesh attached to camera for AI_WIN impact feedback
const vrHitFlashMat = new THREE.MeshBasicMaterial({
  color: 0x990c14,
  transparent: true,
  opacity: 0,
  depthTest: false,
  depthWrite: false,
});
const vrHitFlashMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), vrHitFlashMat);
vrHitFlashMesh.position.z = -0.2;
vrHitFlashMesh.renderOrder = 20;
camera.add(vrHitFlashMesh);

// Transient VFX (smoke puffs, bullet tracers, sparks)
const vfxList = [];

function spawnTracer(start, end, color = 0xffe49c) {
  const dist = start.distanceTo(end);
  const mid = start.clone().lerp(end, 0.5);
  const geo = new THREE.CylinderGeometry(0.006, 0.006, dist, 6);
  geo.rotateX(Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(mid);
  mesh.lookAt(end);
  scene.add(mesh);
  vfxList.push({ mesh, life: 0.24, maxLife: 0.24, type: 'fade' });
}

function spawnSmokePlume(origin, count = 8) {
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xdcdad2,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.055 + Math.random() * 0.05, 8, 8), mat);
    puff.position.copy(origin);
    const vel = new THREE.Vector3(
      (Math.random() - 0.5) * 0.55,
      0.28 + Math.random() * 0.45,
      (Math.random() - 0.5) * 0.55
    );
    scene.add(puff);
    vfxList.push({ mesh: puff, vel, life: 1.25, maxLife: 1.25, type: 'smoke' });
  }
}

function spawnImpactSparks(origin, color = 0xffb347) {
  for (let i = 0; i < 10; i++) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), mat);
    spark.position.copy(origin);
    const vel = new THREE.Vector3(
      (Math.random() - 0.5) * 2.8,
      0.5 + Math.random() * 2.2,
      (Math.random() - 0.5) * 2.8
    );
    scene.add(spark);
    vfxList.push({ mesh: spark, vel, life: 0.45, maxLife: 0.45, type: 'spark' });
  }
}

function triggerMuzzleFlash(pistol) {
  if (!pistol) return;
  pistol.flashMesh.material.opacity = 1;
  pistol.flashMesh.scale.setScalar(1.2);
  vfxList.push({
    mesh: pistol.flashMesh,
    life: 0.08,
    maxLife: 0.08,
    type: 'flash',
  });
}

// Game State
let gameState = STATE.READY;
let countdownRemaining = COOLDOWN_SECONDS;
let lastTickSecond = 4;
let drawElapsed = 0;
let shotsRemaining = 1;
let outcomeTimer = 0;
let reactionTime = 0;
let hitFlashAlpha = 0;
let desktopActive = false;

// Desktop camera look state
let desktopYaw = Math.PI; // Starts facing 180 deg away from AI
let desktopPitch = 0;
const keysPressed = new Set();

function positionBoardInFrontOfPlayer() {
  const forward = new THREE.Vector3(0, 0, -1);
  if (renderer.xr.isPresenting) {
    const camWorldQuat = new THREE.Quaternion();
    camera.getWorldQuaternion(camWorldQuat);
    forward.applyQuaternion(camWorldQuat);
  } else {
    forward.applyEuler(new THREE.Euler(0, desktopYaw, 0, 'YXZ'));
  }
  forward.y = 0;
  if (forward.lengthSq() < 0.001) forward.set(0, 0, 1);
  forward.normalize();

  const camWorldPos = new THREE.Vector3();
  if (renderer.xr.isPresenting) {
    camera.getWorldPosition(camWorldPos);
  } else {
    camWorldPos.set(playerRig.position.x, 1.55, playerRig.position.z);
  }

  diegeticBoard.group.position.set(
    camWorldPos.x + forward.x * 2.35,
    1.52,
    camWorldPos.z + forward.z * 2.35
  );
  diegeticBoard.group.lookAt(camWorldPos.x, 1.52, camWorldPos.z);
}

function refreshDiegeticBoard(hovered = false) {
  if (gameState === STATE.READY) {
    diegeticBoard.group.visible = true;
    diegeticBoard.render({
      title: 'DAWN AT TEN PACES',
      subtitle: '19th-Century WebXR Duel',
      lines: [
        '1. You start facing 180° away from your rival.',
        '2. Wait 3 seconds for the brass bell to ring.',
        '3. Turn 180° and shoot your rival within 1.00s.',
        '4. You have 1 flintlock shot — make it count!',
      ],
      buttonLabel: 'BEGIN DUEL',
      accent: '#7a1f28',
      hovered,
    });
  } else if (gameState === STATE.PLAYER_WIN) {
    diegeticBoard.group.visible = true;
    diegeticBoard.render({
      title: 'VICTORY!',
      subtitle: `Rival felled in ${reactionTime.toFixed(2)}s`,
      lines: [
        'Your steady hand beat the 1.00s clock.',
        'Honour is satisfied upon the dawn meadow.',
        '',
        'Point & pull trigger to step back to the mark.',
      ],
      buttonLabel: 'DUEL AGAIN',
      accent: '#23593a',
      hovered,
    });
  } else if (gameState === STATE.AI_WIN) {
    diegeticBoard.group.visible = true;
    diegeticBoard.render({
      title: 'DEFEATED',
      subtitle: 'Your rival fired at 1.00s',
      lines: [
        shotsRemaining === 0
          ? 'Your single shot missed the mark.'
          : 'You did not shoot down your rival within 1.00s.',
        'Your avatar was struck by your opponent.',
        '',
        'Point & pull trigger for another round.',
      ],
      buttonLabel: 'DUEL AGAIN',
      accent: '#7a1f28',
      hovered,
    });
  } else {
    diegeticBoard.group.visible = false;
  }
}

function calibrateStartFacingAwayFromAI() {
  // AI is at -Z. Facing AI is world yaw 0. Facing 180 deg away is world yaw Math.PI (+Z).
  if (renderer.xr.isPresenting) {
    const camLocalForward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const localYaw = Math.atan2(-camLocalForward.x, -camLocalForward.z);
    playerRig.rotation.y = Math.PI - localYaw;
  } else {
    playerRig.rotation.y = 0;
    desktopYaw = Math.PI;
    desktopPitch = 0;
  }
}

function startDuel() {
  duelAudio.init();
  gameState = STATE.COUNTDOWN;
  countdownRemaining = COOLDOWN_SECONDS;
  lastTickSecond = 4;
  drawElapsed = 0;
  shotsRemaining = 1;
  outcomeTimer = 0;
  hitFlashAlpha = 0;
  damageVignette.style.opacity = '0';

  aiAvatar.resetPose();
  aiAvatar.setAimAmount(0);
  playerAvatar.resetPose();

  calibrateStartFacingAwayFromAI();

  diegeticBoard.group.visible = false;
  startHud.mesh.visible = true;
  duelHud.mesh.visible = true;
  hudOutcome.classList.add('hidden');

  updateControllerVisibility();
  updateDesktopHUD();
}

function finishPlayerWin() {
  gameState = STATE.PLAYER_WIN;
  reactionTime = drawElapsed;
  outcomeTimer = 0;
  duelAudio.playHit();
  duelAudio.playOutcome(true);

  startHud.mesh.visible = false;
  duelHud.mesh.visible = false;

  positionBoardInFrontOfPlayer();
  refreshDiegeticBoard(false);
  updateControllerVisibility();
  updateDesktopHUD();
}

function finishAIWin() {
  gameState = STATE.AI_WIN;
  outcomeTimer = 0;

  // AI fires at the player's avatar chest
  aiAvatar.setAimAmount(1);
  aiAvatar.root.updateMatrixWorld(true);
  playerAvatar.root.updateMatrixWorld(true);

  const aiMuzzlePos = new THREE.Vector3();
  aiAvatar.pistol.muzzle.getWorldPosition(aiMuzzlePos);

  const playerChestPos = new THREE.Vector3();
  playerAvatar.chestAnchor.getWorldPosition(playerChestPos);

  triggerMuzzleFlash(aiAvatar.pistol);
  spawnSmokePlume(aiMuzzlePos, 9);
  spawnTracer(aiMuzzlePos, playerChestPos, 0xff9b42);
  spawnImpactSparks(playerChestPos, 0xff4d3b);
  spawnSmokePlume(playerChestPos, 4);

  duelAudio.playGunshot(true);
  duelAudio.playHit();
  duelAudio.playOutcome(false);

  hitFlashAlpha = 0.72;
  damageVignette.style.opacity = '0.75';

  // Haptic shock on both Quest controllers
  pulseHaptics(null, 1.0, 220);

  startHud.mesh.visible = false;
  duelHud.mesh.visible = false;

  positionBoardInFrontOfPlayer();
  refreshDiegeticBoard(false);
  updateControllerVisibility();
  updateDesktopHUD();
}

function pulseHaptics(targetController, intensity = 0.85, durationMs = 110) {
  controllers.forEach((ctrl) => {
    if (targetController && ctrl !== targetController) return;
    const gp = ctrl.userData.inputSource?.gamepad;
    if (gp && gp.hapticActuators && gp.hapticActuators.length > 0) {
      gp.hapticActuators[0].pulse(intensity, durationMs).catch(() => {});
    }
  });
}

function firePlayerShot(origin, direction, pistolObj, sourceController = null) {
  if (gameState !== STATE.DRAW) return;

  if (shotsRemaining <= 0) {
    duelAudio.playDryClick();
    return;
  }

  shotsRemaining = 0;
  duelAudio.playGunshot(false);
  triggerMuzzleFlash(pistolObj);

  const muzzlePos = new THREE.Vector3();
  if (pistolObj && pistolObj.muzzle) {
    pistolObj.muzzle.getWorldPosition(muzzlePos);
  } else {
    muzzlePos.copy(origin);
  }
  spawnSmokePlume(muzzlePos, 8);

  if (sourceController) {
    pulseHaptics(sourceController, 0.95, 130);
  }

  // Raycast against AI avatar hitboxes
  const raycaster = new THREE.Raycaster(origin, direction.clone().normalize(), 0.1, 60);
  const hits = raycaster.intersectObjects(aiAvatar.hitMeshes, false);

  if (hits.length > 0) {
    const hitPoint = hits[0].point;
    spawnTracer(muzzlePos, hitPoint, 0xffe8a3);
    spawnImpactSparks(hitPoint, 0xffcb57);
    finishPlayerWin();
  } else {
    const missEnd = origin.clone().add(direction.clone().normalize().multiplyScalar(28));
    spawnTracer(muzzlePos, missEnd, 0xffe8a3);
    updateDesktopHUD();
  }
}

const uiRaycaster = new THREE.Raycaster();

function getControllerRay(controller) {
  const origin = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  controller.getWorldPosition(origin);
  controller.getWorldQuaternion(quat);
  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(quat).normalize();
  return { origin, dir };
}

function isControllerHittingBoardButton(controller) {
  if (!diegeticBoard.group.visible) return false;
  const { origin, dir } = getControllerRay(controller);
  uiRaycaster.set(origin, dir);
  const hits = uiRaycaster.intersectObject(diegeticBoard.buttonMesh, false);
  return hits.length > 0;
}

function onControllerTrigger(controller, hand) {
  if (gameState === STATE.READY || gameState === STATE.PLAYER_WIN || gameState === STATE.AI_WIN) {
    if (isControllerHittingBoardButton(controller)) {
      activeHand = hand;
      startDuel();
    }
    return;
  }

  if (gameState === STATE.COUNTDOWN) {
    // Allow switching shooting hand before DRAW if desired; safety stays on
    activeHand = hand;
    updateControllerVisibility();
    duelAudio.playDryClick();
    return;
  }

  if (gameState === STATE.DRAW) {
    if (hand !== activeHand) return;
    const { origin, dir } = getControllerRay(controller);
    const pistolObj = controller.userData.handObj?.pistol;
    firePlayerShot(origin, dir, pistolObj, controller);
  }
}

// Desktop Input Handling
function fireDesktopShot() {
  if (!desktopActive || renderer.xr.isPresenting) return;
  if (gameState !== STATE.DRAW) return;

  const origin = new THREE.Vector3();
  const dir = new THREE.Vector3();
  camera.getWorldPosition(origin);
  camera.getWorldDirection(dir);
  firePlayerShot(origin, dir, desktopPistol, null);
}

window.addEventListener('keydown', (e) => {
  keysPressed.add(e.code);
  if (!desktopActive || renderer.xr.isPresenting) return;

  if (e.code === 'Space') {
    if (gameState === STATE.READY || gameState === STATE.PLAYER_WIN || gameState === STATE.AI_WIN) {
      startDuel();
    } else if (gameState === STATE.DRAW) {
      fireDesktopShot();
    }
  } else if (e.code === 'KeyR') {
    startDuel();
  }
});

window.addEventListener('keyup', (e) => {
  keysPressed.delete(e.code);
});

renderer.domElement.addEventListener('mousedown', (e) => {
  if (!desktopActive || renderer.xr.isPresenting) return;
  if (e.button !== 0) return;

  if (!document.pointerLockElement && gameState === STATE.DRAW) {
    renderer.domElement.requestPointerLock?.();
  }

  if (gameState === STATE.DRAW) {
    fireDesktopShot();
  }
});

window.addEventListener('mousemove', (e) => {
  if (!desktopActive || renderer.xr.isPresenting) return;
  if (document.pointerLockElement === renderer.domElement || e.buttons === 1) {
    const sensitivity = 0.0024;
    desktopYaw -= e.movementX * sensitivity;
    desktopPitch = Math.max(-1.2, Math.min(1.2, desktopPitch - e.movementY * sensitivity));
  }
});

// Landing & VR Session Buttons
async function checkVRSupport() {
  if (!('xr' in navigator)) {
    vrSupportText.textContent = 'WebXR not detected in this browser. Open on Meta Quest 3 Browser via HTTPS/localhost, or use Desktop Preview below.';
    enterVrBtn.disabled = true;
    return;
  }
  try {
    const supported = await navigator.xr.isSessionSupported('immersive-vr');
    if (supported) {
      vrSupportText.textContent = 'Meta Quest 3 / WebXR immersive-vr ready.';
      enterVrBtn.disabled = false;
    } else {
      vrSupportText.textContent = 'WebXR immersive-vr not available on this device. Use Desktop Preview or open in Meta Quest 3 Browser.';
      enterVrBtn.disabled = true;
    }
  } catch {
    vrSupportText.textContent = 'Unable to query WebXR (requires HTTPS or localhost). Desktop Preview is available.';
    enterVrBtn.disabled = true;
  }
}

enterVrBtn.addEventListener('click', async () => {
  duelAudio.init();
  try {
    const session = await navigator.xr.requestSession('immersive-vr', {
      optionalFeatures: ['local-floor', 'bounded-floor'],
    });
    session.addEventListener('end', () => {
      landingOverlay.classList.remove('hidden');
      updateControllerVisibility();
    });
    await renderer.xr.setSession(session);
    landingOverlay.classList.add('hidden');
    desktopHud.classList.add('hidden');
    desktopActive = false;
    gameState = STATE.READY;
    calibrateStartFacingAwayFromAI();
    positionBoardInFrontOfPlayer();
    refreshDiegeticBoard(false);
    startHud.mesh.visible = false;
    duelHud.mesh.visible = false;
    updateControllerVisibility();
  } catch (err) {
    vrSupportText.textContent = `Could not start WebXR session: ${err.message}`;
  }
});

desktopBtn.addEventListener('click', () => {
  duelAudio.init();
  landingOverlay.classList.add('hidden');
  desktopHud.classList.remove('hidden');
  desktopActive = true;
  renderer.domElement.requestPointerLock?.();
  startDuel();
});

hudRestartBtn.addEventListener('click', () => {
  duelAudio.init();
  renderer.domElement.requestPointerLock?.();
  startDuel();
});

function updateDesktopHUD() {
  if (!desktopActive) return;

  hudAmmo.textContent = `Shots: ${shotsRemaining} / 1`;

  if (gameState === STATE.COUNTDOWN) {
    hudPhase.textContent = 'COOLDOWN — HOLD FIRE';
    hudTimer.textContent = `${Math.ceil(countdownRemaining)}s`;
    hudPrompt.textContent = 'Facing 180° away from rival. Wait for the bell, then turn around!';
    hudOutcome.classList.add('hidden');
  } else if (gameState === STATE.DRAW) {
    const left = Math.max(0, DRAW_WINDOW_SECONDS - drawElapsed);
    hudPhase.textContent = 'DRAW & FIRE!';
    hudTimer.textContent = `${left.toFixed(2)}s`;
    hudPrompt.textContent = 'Turn 180° (Mouse / A-D / Q-E) and Click or Space to shoot!';
    hudOutcome.classList.add('hidden');
  } else if (gameState === STATE.PLAYER_WIN) {
    hudPhase.textContent = 'VICTORY';
    hudTimer.textContent = `${reactionTime.toFixed(2)}s`;
    hudPrompt.textContent = 'Press R or Space to duel again.';
    hudOutcomeTitle.textContent = 'VICTORY!';
    hudOutcomeSub.textContent = `You shot down your rival in ${reactionTime.toFixed(2)}s.`;
    hudOutcome.classList.remove('hidden');
  } else if (gameState === STATE.AI_WIN) {
    hudPhase.textContent = 'DEFEATED';
    hudTimer.textContent = '1.00s';
    hudPrompt.textContent = 'Press R or Space to duel again.';
    hudOutcomeTitle.textContent = 'DEFEATED';
    hudOutcomeSub.textContent =
      shotsRemaining === 0
        ? 'Your single shot missed. Your rival shot your avatar at 1.00s.'
        : 'Too slow! Your rival shot your avatar after 1.00s.';
    hudOutcome.classList.remove('hidden');
  }
}

// Handle VR thumbstick snap-turn & face-button start shortcut
function pollVRGamepadExtras() {
  if (!renderer.xr.isPresenting) return;
  let hovered = false;

  controllers.forEach((ctrl) => {
    const hand = ctrl.userData.handedness || 'right';
    if (hand === activeHand && isControllerHittingBoardButton(ctrl)) {
      hovered = true;
    }

    const gp = ctrl.userData.inputSource?.gamepad;
    if (!gp) return;

    // Optional snap turn on thumbstick X (axes[2]) for seated Quest 3 players
    const stickX = gp.axes.length >= 3 ? gp.axes[2] : 0;
    const prevX = ctrl.userData.prevSnapX || 0;
    if (Math.abs(stickX) > 0.65 && Math.abs(prevX) <= 0.65) {
      playerRig.rotation.y -= Math.sign(stickX) * (Math.PI / 4);
    }
    ctrl.userData.prevSnapX = stickX;

    // Face button A/X (index 4) shortcut to begin/restart when board is visible
    const btnA = gp.buttons[4]?.pressed;
    const prevA = ctrl.userData.prevBtnA || false;
    if (btnA && !prevA) {
      if (gameState === STATE.READY || gameState === STATE.PLAYER_WIN || gameState === STATE.AI_WIN) {
        activeHand = hand;
        startDuel();
      }
    }
    ctrl.userData.prevBtnA = !!btnA;
  });

  if (diegeticBoard.group.visible) {
    refreshDiegeticBoard(hovered);
  }
}

function updatePlayerAvatarTransform() {
  if (renderer.xr.isPresenting) {
    const headWorldPos = new THREE.Vector3();
    const headWorldQuat = new THREE.Quaternion();
    camera.getWorldPosition(headWorldPos);
    camera.getWorldQuaternion(headWorldQuat);

    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(headWorldQuat);
    const yaw = Math.atan2(-forward.x, -forward.z);
    forward.y = 0;
    if (forward.lengthSq() > 0.0001) forward.normalize();

    // Offset avatar slightly behind head center so coat doesn't clip near plane
    playerAvatar.root.position.set(
      headWorldPos.x - forward.x * 0.05,
      0,
      headWorldPos.z - forward.z * 0.05
    );
    playerAvatar.root.rotation.y = yaw;
  } else {
    playerAvatar.root.position.set(playerRig.position.x, 0, playerRig.position.z);
    playerAvatar.root.rotation.y = desktopYaw;
  }
}

function updateVFX(dt) {
  for (let i = vfxList.length - 1; i >= 0; i--) {
    const item = vfxList[i];
    item.life -= dt;
    if (item.life <= 0) {
      if (item.type === 'flash') {
        item.mesh.material.opacity = 0;
      } else {
        scene.remove(item.mesh);
        item.mesh.geometry?.dispose();
        item.mesh.material?.dispose();
      }
      vfxList.splice(i, 1);
      continue;
    }

    const t = item.life / item.maxLife;
    if (item.type === 'smoke') {
      item.mesh.position.addScaledVector(item.vel, dt);
      item.mesh.scale.addScalar(dt * 1.4);
      item.mesh.material.opacity = 0.55 * t;
    } else if (item.type === 'spark') {
      item.vel.y -= 6.5 * dt;
      item.mesh.position.addScaledVector(item.vel, dt);
      item.mesh.material.opacity = t;
    } else if (item.type === 'fade') {
      item.mesh.material.opacity = t;
    } else if (item.type === 'flash') {
      item.mesh.material.opacity = t;
    }
  }
}

// Main Animation Loop (WebXR compatible)
let lastTime = performance.now();

renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  meadow.update(dt);
  updateVFX(dt);

  // Desktop look controls (keyboard turn assist + mouse look)
  if (desktopActive && !renderer.xr.isPresenting) {
    const turnSpeed = 3.2;
    if (keysPressed.has('KeyA') || keysPressed.has('KeyQ') || keysPressed.has('ArrowLeft')) {
      desktopYaw += turnSpeed * dt;
    }
    if (keysPressed.has('KeyD') || keysPressed.has('KeyE') || keysPressed.has('ArrowRight')) {
      desktopYaw -= turnSpeed * dt;
    }
    camera.rotation.order = 'YXZ';
    camera.rotation.y = desktopYaw;
    camera.rotation.x = desktopPitch;
  }

  pollVRGamepadExtras();
  updatePlayerAvatarTransform();

  // State machine updates
  if (gameState === STATE.COUNTDOWN) {
    countdownRemaining -= dt;
    const sec = Math.ceil(countdownRemaining);
    if (sec >= 1 && sec <= 3 && sec < lastTickSecond) {
      lastTickSecond = sec;
      duelAudio.playTick(sec);
    }

    const displaySec = Math.max(1, sec);
    const frac = Math.max(0, countdownRemaining / COOLDOWN_SECONDS);

    startHud.update({
      heading: 'FACING 180° AWAY — STAND READY',
      mainText: `${displaySec}`,
      subText: 'Turn 180° & fire when the bell rings!',
      progress: frac,
      urgent: false,
    });
    duelHud.update({
      heading: 'HOLD FIRE',
      mainText: `${displaySec}`,
      subText: 'Wait for the bell...',
      progress: frac,
      urgent: false,
    });

    updateDesktopHUD();

    if (countdownRemaining <= 0) {
      gameState = STATE.DRAW;
      drawElapsed = 0;
      duelAudio.playDrawSignal();
      updateControllerVisibility();
      updateDesktopHUD();
    }
  } else if (gameState === STATE.DRAW) {
    drawElapsed += dt;
    const remaining = Math.max(0, DRAW_WINDOW_SECONDS - drawElapsed);

    // AI smoothly raises pistol toward player's avatar over 0.95s
    const aiAim = Math.min(1, drawElapsed / 0.92);
    aiAvatar.setAimAmount(aiAim);

    startHud.update({
      heading: 'TURN 180° NOW!',
      mainText: 'DRAW!',
      subText: `Rival behind you — ${remaining.toFixed(2)}s left!`,
      progress: remaining / DRAW_WINDOW_SECONDS,
      urgent: true,
    });

    duelHud.update({
      heading: shotsRemaining > 0 ? 'SHOOT WITHIN 1 SECOND!' : 'CHAMBER EMPTY!',
      mainText: `${remaining.toFixed(2)}s`,
      subText: shotsRemaining > 0 ? '1 Shot — Aim & Pull Trigger' : 'Missed your 1 shot!',
      progress: remaining / DRAW_WINDOW_SECONDS,
      urgent: true,
    });

    updateDesktopHUD();

    if (drawElapsed >= DRAW_WINDOW_SECONDS) {
      finishAIWin();
    }
  } else if (gameState === STATE.PLAYER_WIN) {
    outcomeTimer += dt;
    aiAvatar.setFallProgress(Math.min(1, outcomeTimer / 0.65));
  } else if (gameState === STATE.AI_WIN) {
    outcomeTimer += dt;
    playerAvatar.setHitRecoil(Math.min(1, outcomeTimer / 0.45));
  }

  // Hit flash decay
  if (hitFlashAlpha > 0) {
    hitFlashAlpha = Math.max(0, hitFlashAlpha - dt * 0.9);
    vrHitFlashMat.opacity = hitFlashAlpha * 0.65;
    damageVignette.style.opacity = String(hitFlashAlpha);
  }

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Initialize
calibrateStartFacingAwayFromAI();
positionBoardInFrontOfPlayer();
refreshDiegeticBoard(false);
startHud.mesh.visible = false;
duelHud.mesh.visible = false;
updateControllerVisibility();
checkVRSupport();

import * as THREE from 'three';
import nipplejs from 'nipplejs';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Third-person (default) & First-person museum controller:
 * - Playable 3D Milk Frog avatar (naiwa-refined.glb) with cute waddle walk & idle bob
 * - Smooth spring-arm third-person camera with wall collision avoidance
 * - Press V or toggle button to switch between Third-Person and First-Person
 * - Natural non-inverted mouse drag & pointer lock look
 * - Smooth glide teleportation & Auto Guided Tour
 */
export class GalleryController {
  constructor(camera, domElement, colliders, scene) {
    this.camera = camera;
    this.domElement = domElement;
    this.colliders = colliders;
    this.scene = scene;

    this.eyeHeight = 1.68;
    this.playerRadius = 0.44;
    this.playerPos = new THREE.Vector3(0, 0, 4.0);
    this.yaw = 0;
    this.pitch = -0.14; // Slight downward third-person angle looking over the Milk Frog
    this.avatarYaw = 0;

    // Camera mode: 'third' (default) or 'first'
    this.mode = 'third';
    this.armDistance = 3.15;
    this.currentArmDistance = 3.15;
    this.onModeChange = null;

    this.keys = {};
    this.touchMovement = new THREE.Vector2();
    this.lookTouchId = null;
    this.velocity = new THREE.Vector3();
    this.walkPhase = 0;
    this.idlePhase = 0;

    this.enabled = false;
    this.isPointerLocked = false;
    this.isDragging = false;
    this.dragMoved = false;
    this.lastPointer = { x: 0, y: 0 };

    // Smooth teleport / glide animation
    this.glide = null;

    // Auto Guided Tour state
    this.tourActive = false;
    this.tourEntries = [];
    this.tourIndex = 0;
    this.tourPauseTimer = 0;
    this.onTourChange = null;

    // Build playable 3D Milk Frog avatar
    this.avatarRoot = new THREE.Group();
    this.avatarBobGroup = new THREE.Group();
    this.avatarRoot.add(this.avatarBobGroup);
    this.avatarRoot.position.copy(this.playerPos);
    this.scene.add(this.avatarRoot);
    this._loadPlayerAvatar();

    this.camera.rotation.order = 'YXZ';
    this._updateCameraTransform(1);
    this._bindEvents();
  }

  _loadPlayerAvatar() {
    // Soft grounded contact shadow under Milk Frog's feet
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sctx = shadowCanvas.getContext('2d');
    const grad = sctx.createRadialGradient(64, 64, 6, 64, 64, 58);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
    grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.16)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 128, 128);
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);

    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.15),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.012;
    this.avatarRoot.add(shadowDisc);

    // Load open-source Milk Frog 3D model for the playable character
    const loader = new GLTFLoader();
    loader.load(
      '/models/naiwa-refined.glb',
      (gltf) => {
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        box.getSize(size);

        // Cute visitor height ~1.22m
        const targetHeight = 1.22;
        const scale = size.y > 0 ? targetHeight / size.y : 1;
        model.scale.setScalar(scale);

        const scaledBox = new THREE.Box3().setFromObject(model);
        const scaledCenter = new THREE.Vector3();
        scaledBox.getCenter(scaledCenter);
        model.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);

        // Align model front to local -Z so avatarYaw = 0 faces forward (-Z)
        const facingWrapper = new THREE.Group();
        facingWrapper.rotation.y = 0.88 + Math.PI;
        facingWrapper.add(model);

        this.avatarBobGroup.add(facingWrapper);
      },
      undefined,
      (err) => console.error('Failed to load playable Milk Frog avatar:', err)
    );
  }

  toggleMode() {
    this.setMode(this.mode === 'third' ? 'first' : 'third');
    return this.mode;
  }

  setMode(mode) {
    this.mode = mode;
    this.avatarRoot.visible = mode === 'third';
    if (mode === 'third') {
      this.pitch = THREE.MathUtils.clamp(this.pitch, -0.45, 0.35);
    } else {
      this.pitch = THREE.MathUtils.clamp(this.pitch, -Math.PI * 0.38, Math.PI * 0.38);
    }
    if (this.onModeChange) this.onModeChange(mode);
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) {
      this.touchMovement.set(0, 0);
      this.lookTouchId = null;
    }
  }

  bindMovementJoystick(zone) {
    const joystick = nipplejs.create({
      zone,
      mode: 'static',
      position: { left: '50%', top: '50%' },
      size: 96,
      color: getComputedStyle(zone).getPropertyValue('--gold').trim(),
      restOpacity: 0.8,
      dynamicPage: true,
    });

    joystick.on('move', ({ data: { vector } }) => {
      if (!this.enabled) return;
      const strength = Math.hypot(vector.x, vector.y);
      if (strength <= 0.12) {
        this.touchMovement.set(0, 0);
        return;
      }
      this.stopTour();
      this.glide = null;
      this.touchMovement.set(vector.x, vector.y).multiplyScalar(
        (Math.min(strength, 1) - 0.12) / (0.88 * strength)
      );
    });

    const reset = () => this.touchMovement.set(0, 0);
    joystick.on('end', reset);
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) reset();
    });
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      this.keys[e.code] = true;
      if (
        this.tourActive &&
        ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)
      ) {
        this.stopTour();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    window.addEventListener('blur', () => {
      this.keys = {};
      document.body.classList.remove('third-person-moving');
    });

    document.addEventListener('pointerlockchange', () => {
      this.isPointerLocked = document.pointerLockElement === this.domElement;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (this.isPointerLocked) {
        this._rotate(e.movementX * 0.0022, e.movementY * 0.0022);
      } else if (this.isDragging) {
        const dx = e.clientX - this.lastPointer.x;
        const dy = e.clientY - this.lastPointer.y;
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) this.dragMoved = true;
        this.lastPointer = { x: e.clientX, y: e.clientY };
        this._rotate(dx * 0.0036, dy * 0.0036);
      }
    });

    this.domElement.addEventListener('mousedown', (e) => {
      if (!this.enabled || e.button !== 0) return;
      this.isDragging = true;
      this.dragMoved = false;
      this.lastPointer = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('mouseup', () => {
      this.isDragging = false;
    });

    // Mouse wheel adjusts third-person camera distance smoothly
    this.domElement.addEventListener(
      'wheel',
      (e) => {
        if (!this.enabled || this.mode !== 'third') return;
        this.armDistance = THREE.MathUtils.clamp(this.armDistance + e.deltaY * 0.0025, 1.85, 4.8);
      },
      { passive: true }
    );

    // Touch drag support
    this.domElement.addEventListener(
      'touchstart',
      (e) => {
        if (!this.enabled || this.lookTouchId !== null) return;
        const touch = e.changedTouches[0];
        this.lookTouchId = touch.identifier;
        this.dragMoved = false;
        this.lastPointer = { x: touch.clientX, y: touch.clientY };
      },
      { passive: true }
    );

    this.domElement.addEventListener(
      'touchmove',
      (e) => {
        if (!this.enabled || this.lookTouchId === null) return;
        const touch = Array.from(e.changedTouches).find((touch) => touch.identifier === this.lookTouchId);
        if (!touch) return;
        const dx = touch.clientX - this.lastPointer.x;
        const dy = touch.clientY - this.lastPointer.y;
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) this.dragMoved = true;
        this.lastPointer = { x: touch.clientX, y: touch.clientY };
        this._rotate(dx * 0.0045, dy * 0.0045);
      },
      { passive: true }
    );

    const endTouchLook = (e) => {
      if (Array.from(e.changedTouches).some((touch) => touch.identifier === this.lookTouchId)) {
        this.lookTouchId = null;
      }
    };
    this.domElement.addEventListener('touchend', endTouchLook);
    this.domElement.addEventListener('touchcancel', endTouchLook);
  }

  _rotate(dYaw, dPitch) {
    if (this.glide) this.glide = null;
    if (this.tourActive) this.stopTour();
    this.yaw -= dYaw;
    const minP = this.mode === 'third' ? -0.52 : -Math.PI * 0.38;
    const maxP = this.mode === 'third' ? 0.36 : Math.PI * 0.38;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dPitch, minP, maxP);
  }

  requestPointerLock() {
    if (this.domElement.requestPointerLock) {
      try {
        this.domElement.requestPointerLock();
      } catch {
        // Fallback drag-to-look remains active
      }
    }
  }

  exitPointerLock() {
    if (document.pointerLockElement && document.exitPointerLock) {
      document.exitPointerLock();
    }
  }

  _shortestAngleDiff(from, to) {
    let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  glideTo(targetX, targetZ, targetYaw, duration = 0.85) {
    const deltaYaw = this._shortestAngleDiff(this.yaw, targetYaw);
    const deltaAvatar = this._shortestAngleDiff(this.avatarYaw, targetYaw);

    this.glide = {
      startPos: this.playerPos.clone(),
      endPos: new THREE.Vector3(targetX, 0, targetZ),
      startYaw: this.yaw,
      endYaw: this.yaw + deltaYaw,
      startAvatarYaw: this.avatarYaw,
      endAvatarYaw: this.avatarYaw + deltaAvatar,
      startPitch: this.pitch,
      endPitch: this.mode === 'third' ? -0.1 : 0.03,
      elapsed: 0,
      duration,
    };
  }

  startTour(paintingEntries, startIndex = 0) {
    this.tourEntries = paintingEntries;
    this.tourIndex = startIndex % paintingEntries.length;
    this.tourActive = true;
    this.tourPauseTimer = 0;
    this._glideToCurrentTourStop();
    if (this.onTourChange) this.onTourChange(true);
  }

  stopTour() {
    if (!this.tourActive) return;
    this.tourActive = false;
    this.glide = null;
    if (this.onTourChange) this.onTourChange(false);
  }

  _glideToCurrentTourStop() {
    const entry = this.tourEntries[this.tourIndex];
    if (!entry) return;
    const dist = Math.hypot(entry.viewPos.x - this.playerPos.x, entry.viewPos.z - this.playerPos.z);
    const dur = THREE.MathUtils.clamp(dist / 4.2, 1.2, 3.8);
    this.glideTo(entry.viewPos.x, entry.viewPos.z, entry.viewYaw, dur);
  }

  _collidesAt(x, z, radius = this.playerRadius) {
    const inAtrium = Math.abs(x) <= 6.75 && Math.abs(z) <= 6.75;
    const inZCorridor = Math.abs(x) <= 5.55 && Math.abs(z) <= 26.55;
    const inXCorridor = Math.abs(z) <= 5.55 && Math.abs(x) <= 26.55;
    if (!inAtrium && !inZCorridor && !inXCorridor) return true;

    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (x + radius > c.minX && x - radius < c.maxX && z + radius > c.minZ && z - radius < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  _updateCameraTransform(smoothFactor) {
    if (this.mode === 'first') {
      const bob = Math.hypot(this.velocity.x, this.velocity.z) > 0.2 ? Math.sin(this.walkPhase) * 0.025 : 0;
      this.camera.position.set(this.playerPos.x, this.eyeHeight + bob, this.playerPos.z);
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
      return;
    }

    // Third-person spring-arm camera positioned behind and slightly above the Milk Frog
    const pivotY = 1.28;
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const cosP = Math.cos(this.pitch);
    const sinP = Math.sin(this.pitch);

    // Direction from pivot backward to camera: (+sinY * cosP, -sinP, +cosY * cosP)
    const dirX = sinY * cosP;
    const dirY = -sinP;
    const dirZ = cosY * cosP;

    // Wall-aware spring arm shortening so camera never clips outside rooms
    let safeDist = this.armDistance;
    const steps = 14;
    for (let i = 1; i <= steps; i++) {
      const testDist = (this.armDistance * i) / steps;
      const tx = this.playerPos.x + dirX * testDist;
      const tz = this.playerPos.z + dirZ * testDist;
      if (this._collidesAt(tx, tz, 0.26)) {
        safeDist = Math.max(0.9, (this.armDistance * (i - 1)) / steps);
        break;
      }
    }

    this.currentArmDistance = THREE.MathUtils.lerp(
      this.currentArmDistance,
      safeDist,
      Math.min(1, smoothFactor)
    );

    const camX = this.playerPos.x + dirX * this.currentArmDistance;
    const camZ = this.playerPos.z + dirZ * this.currentArmDistance;
    const camY = THREE.MathUtils.clamp(pivotY + dirY * this.currentArmDistance + 0.28, 0.65, 4.65);

    this.camera.position.set(camX, camY, camZ);
    // Look slightly ahead of the Milk Frog's head so paintings are framed cleanly
    this.camera.lookAt(
      this.playerPos.x - sinY * 1.4,
      pivotY + 0.15 + sinP * 1.2,
      this.playerPos.z - cosY * 1.4
    );
  }

  update(dt) {
    const clampedDt = Math.min(dt, 0.05);
    this.idlePhase += clampedDt * 2.2;

    const keyForward = (this.keys.KeyW || this.keys.ArrowUp ? 1 : 0) - (this.keys.KeyS || this.keys.ArrowDown ? 1 : 0);
    const keyStrafe = (this.keys.KeyD || this.keys.ArrowRight ? 1 : 0) - (this.keys.KeyA || this.keys.ArrowLeft ? 1 : 0);
    document.body.classList.toggle(
      'third-person-moving',
      this.enabled && this.mode === 'third' && !this.glide && !this.tourActive &&
      (keyForward !== 0 || keyStrafe !== 0)
    );

    // Handle active smooth glide (teleport or guided tour)
    if (this.glide) {
      this.glide.elapsed += clampedDt;
      const t = Math.min(this.glide.elapsed / this.glide.duration, 1);
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      this.playerPos.lerpVectors(this.glide.startPos, this.glide.endPos, ease);
      this.yaw = THREE.MathUtils.lerp(this.glide.startYaw, this.glide.endYaw, ease);
      this.avatarYaw = THREE.MathUtils.lerp(this.glide.startAvatarYaw, this.glide.endAvatarYaw, ease);
      this.pitch = THREE.MathUtils.lerp(this.glide.startPitch, this.glide.endPitch, ease);

      // Cute waddle hop while gliding
      this.walkPhase += clampedDt * 10;
      this.avatarRoot.position.copy(this.playerPos);
      this.avatarRoot.rotation.y = this.avatarYaw;
      this.avatarBobGroup.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.07;
      this.avatarBobGroup.rotation.z = Math.sin(this.walkPhase) * 0.07;

      this._updateCameraTransform(clampedDt * 12);

      if (t >= 1) {
        this.glide = null;
        if (this.tourActive) {
          this.tourPauseTimer = 3.2;
        }
      }
      return;
    }

    // Handle guided tour pause
    if (this.tourActive) {
      this.avatarBobGroup.position.y = Math.sin(this.idlePhase) * 0.015;
      this.avatarBobGroup.rotation.z = THREE.MathUtils.lerp(this.avatarBobGroup.rotation.z, 0, clampedDt * 8);
      this._updateCameraTransform(clampedDt * 10);
      this.tourPauseTimer -= clampedDt;
      if (this.tourPauseTimer <= 0) {
        this.tourIndex = (this.tourIndex + 1) % this.tourEntries.length;
        this._glideToCurrentTourStop();
      }
      return;
    }

    if (!this.enabled) {
      this.avatarRoot.position.copy(this.playerPos);
      this.avatarRoot.rotation.y = this.avatarYaw;
      this.avatarBobGroup.position.y = Math.sin(this.idlePhase) * 0.015;
      this._updateCameraTransform(clampedDt * 10);
      return;
    }

    // Keyboard and joystick movement relative to camera yaw
    const forward = keyForward + this.touchMovement.y;
    const strafe = keyStrafe + this.touchMovement.x;
    const speed = this.keys.ShiftLeft || this.keys.ShiftRight ? 7.0 : 4.2;

    const moveDir = new THREE.Vector3();
    if (forward !== 0 || strafe !== 0) {
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      moveDir.x = -sinY * forward + cosY * strafe;
      moveDir.z = -cosY * forward - sinY * strafe;
      moveDir.clampLength(0, 1).multiplyScalar(speed);
    }

    const accel = 1 - Math.exp(-12 * clampedDt);
    this.velocity.lerp(moveDir, accel);

    const nextX = this.playerPos.x + this.velocity.x * clampedDt;
    const nextZ = this.playerPos.z + this.velocity.z * clampedDt;

    if (!this._collidesAt(nextX, this.playerPos.z)) {
      this.playerPos.x = nextX;
    } else {
      this.velocity.x = 0;
    }

    if (!this._collidesAt(this.playerPos.x, nextZ)) {
      this.playerPos.z = nextZ;
    } else {
      this.velocity.z = 0;
    }

    // Animate playable Milk Frog avatar (smooth turn toward walk direction + bouncy waddle)
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (horizSpeed > 0.25) {
      const targetFacing = Math.atan2(-this.velocity.x, -this.velocity.z);
      const diff = this._shortestAngleDiff(this.avatarYaw, targetFacing);
      this.avatarYaw += diff * Math.min(1, clampedDt * 11);

      this.walkPhase += clampedDt * (horizSpeed * 2.5);
      const hop = Math.abs(Math.sin(this.walkPhase)) * 0.085;
      const waddle = Math.sin(this.walkPhase) * 0.095;
      this.avatarBobGroup.position.y = THREE.MathUtils.lerp(this.avatarBobGroup.position.y, hop, clampedDt * 18);
      this.avatarBobGroup.rotation.z = THREE.MathUtils.lerp(this.avatarBobGroup.rotation.z, waddle, clampedDt * 14);
      this.avatarBobGroup.rotation.x = THREE.MathUtils.lerp(this.avatarBobGroup.rotation.x, -0.07, clampedDt * 10);
    } else {
      const idleBob = Math.sin(this.idlePhase) * 0.015;
      this.avatarBobGroup.position.y = THREE.MathUtils.lerp(this.avatarBobGroup.position.y, idleBob, clampedDt * 10);
      this.avatarBobGroup.rotation.z = THREE.MathUtils.lerp(this.avatarBobGroup.rotation.z, 0, clampedDt * 10);
      this.avatarBobGroup.rotation.x = THREE.MathUtils.lerp(this.avatarBobGroup.rotation.x, 0, clampedDt * 10);
    }

    this.avatarRoot.position.copy(this.playerPos);
    this.avatarRoot.rotation.y = this.avatarYaw;

    this._updateCameraTransform(clampedDt * 14);
  }
}

import * as THREE from 'three';

/**
 * First-person museum navigation controller:
 * - Supports both Pointer Lock AND smooth Drag-to-Look (no pointer lock required!)
 * - WASD / Arrow Keys walking with gentle footstep head-bob and Shift sprint
 * - Smooth sliding collision against all walls, pedestals, and gallery benches
 * - Smooth camera glide teleportation and Auto Guided Tour mode
 */
export class GalleryController {
  constructor(camera, domElement, colliders) {
    this.camera = camera;
    this.domElement = domElement;
    this.colliders = colliders;

    this.eyeHeight = 1.68;
    this.playerRadius = 0.42;
    this.yaw = 0;
    this.pitch = 0;

    this.keys = {};
    this.velocity = new THREE.Vector3();
    this.walkBobPhase = 0;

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

    this.camera.rotation.order = 'YXZ';
    this.camera.position.set(0, this.eyeHeight, 3.6);

    this._bindEvents();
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

    // Touch support for trackpads/tablets
    this.domElement.addEventListener('touchstart', (e) => {
      if (!this.enabled || e.touches.length !== 1) return;
      this.isDragging = true;
      this.dragMoved = false;
      this.lastPointer = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }, { passive: true });

    this.domElement.addEventListener('touchmove', (e) => {
      if (!this.enabled || !this.isDragging || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - this.lastPointer.x;
      const dy = e.touches[0].clientY - this.lastPointer.y;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) this.dragMoved = true;
      this.lastPointer = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      this._rotate(dx * 0.0045, dy * 0.0045);
    }, { passive: true });

    this.domElement.addEventListener('touchend', () => {
      this.isDragging = false;
    });
  }

  _rotate(dYaw, dPitch) {
    if (this.glide) this.glide = null;
    if (this.tourActive) this.stopTour();
    this.yaw -= dYaw;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dPitch, -Math.PI * 0.38, Math.PI * 0.38);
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

  glideTo(targetX, targetZ, targetYaw, duration = 0.85) {
    // Shortest angular interpolation
    let deltaYaw = ((targetYaw - this.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;

    this.glide = {
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(targetX, this.eyeHeight, targetZ),
      startYaw: this.yaw,
      endYaw: this.yaw + deltaYaw,
      startPitch: this.pitch,
      endPitch: 0.03,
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
    const dist = this.camera.position.distanceTo(entry.viewPos);
    const dur = THREE.MathUtils.clamp(dist / 4.2, 1.2, 3.8);
    this.glideTo(entry.viewPos.x, entry.viewPos.z, entry.viewYaw, dur);
  }

  _collidesAt(x, z) {
    const r = this.playerRadius;
    // Outer cross museum bounds safety clamp
    const inAtrium = Math.abs(x) <= 6.75 && Math.abs(z) <= 6.75;
    const inZCorridor = Math.abs(x) <= 5.55 && Math.abs(z) <= 26.55;
    const inXCorridor = Math.abs(z) <= 5.55 && Math.abs(x) <= 26.55;
    if (!inAtrium && !inZCorridor && !inXCorridor) return true;

    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  update(dt) {
    const clampedDt = Math.min(dt, 0.05);

    // Handle active smooth glide (teleport or guided tour)
    if (this.glide) {
      this.glide.elapsed += clampedDt;
      const t = Math.min(this.glide.elapsed / this.glide.duration, 1);
      // Smooth cubic ease-in-out
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      this.camera.position.lerpVectors(this.glide.startPos, this.glide.endPos, ease);
      this.yaw = THREE.MathUtils.lerp(this.glide.startYaw, this.glide.endYaw, ease);
      this.pitch = THREE.MathUtils.lerp(this.glide.startPitch, this.glide.endPitch, ease);
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');

      if (t >= 1) {
        this.glide = null;
        if (this.tourActive) {
          this.tourPauseTimer = 3.2; // Pause to admire painting
        }
      }
      return;
    }

    // Handle guided tour pause before moving to next painting
    if (this.tourActive) {
      this.tourPauseTimer -= clampedDt;
      if (this.tourPauseTimer <= 0) {
        this.tourIndex = (this.tourIndex + 1) % this.tourEntries.length;
        this._glideToCurrentTourStop();
      }
      return;
    }

    if (!this.enabled) {
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
      return;
    }

    // First-person keyboard movement
    const forward = (this.keys.KeyW || this.keys.ArrowUp ? 1 : 0) - (this.keys.KeyS || this.keys.ArrowDown ? 1 : 0);
    const strafe = (this.keys.KeyD || this.keys.ArrowRight ? 1 : 0) - (this.keys.KeyA || this.keys.ArrowLeft ? 1 : 0);
    const speed = this.keys.ShiftLeft || this.keys.ShiftRight ? 7.2 : 4.2;

    const moveDir = new THREE.Vector3();
    if (forward !== 0 || strafe !== 0) {
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      // Forward vector is (-sinY, 0, -cosY), Right vector is (cosY, 0, -sinY)
      moveDir.x = -sinY * forward + cosY * strafe;
      moveDir.z = -cosY * forward - sinY * strafe;
      moveDir.normalize().multiplyScalar(speed);
    }

    // Smooth acceleration & damping
    const accel = 1 - Math.exp(-12 * clampedDt);
    this.velocity.lerp(moveDir, accel);

    const curX = this.camera.position.x;
    const curZ = this.camera.position.z;
    const nextX = curX + this.velocity.x * clampedDt;
    const nextZ = curZ + this.velocity.z * clampedDt;

    // Independent axis sliding collision
    if (!this._collidesAt(nextX, curZ)) {
      this.camera.position.x = nextX;
    } else {
      this.velocity.x = 0;
    }

    if (!this._collidesAt(this.camera.position.x, nextZ)) {
      this.camera.position.z = nextZ;
    } else {
      this.velocity.z = 0;
    }

    // Gentle museum footstep head-bob
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (horizSpeed > 0.2) {
      this.walkBobPhase += clampedDt * (horizSpeed * 2.15);
      this.camera.position.y = this.eyeHeight + Math.sin(this.walkBobPhase) * 0.026;
    } else {
      this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, this.eyeHeight, 0.15);
    }

    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}

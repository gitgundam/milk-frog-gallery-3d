import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  createParquetTexture,
  createMarbleTexture,
  createPlasterBumpTexture,
  createWingSignTexture,
} from './textures.js';

export const HALL_META = {
  atrium: {
    id: 'atrium',
    zh: '中庭 · 镇馆之宝厅',
    en: 'Grand Atrium',
    numeral: '0',
    spawn: { x: 0, z: 3.4, yaw: 0 },
  },
  renaissance_baroque: {
    id: 'renaissance_baroque',
    zh: '文艺复兴与巴洛克厅',
    en: 'Renaissance & Baroque',
    numeral: 'I',
    wallColor: 0x4e2828,
    spawn: { x: 0, z: -10.5, yaw: 0 },
  },
  rococo_romantic: {
    id: 'rococo_romantic',
    zh: '洛可可与浪漫主义厅',
    en: 'Rococo & Romanticism',
    numeral: 'II',
    wallColor: 0x2a394a,
    spawn: { x: 10.5, z: 0, yaw: -Math.PI / 2 },
  },
  realism_preraph: {
    id: 'realism_preraph',
    zh: '写实与拉斐尔前派厅',
    en: 'Realism & Pre-Raphaelite',
    numeral: 'III',
    wallColor: 0x243b31,
    spawn: { x: 0, z: 10.5, yaw: Math.PI },
  },
  impression_modern: {
    id: 'impression_modern',
    zh: '印象派与现代艺术厅',
    en: 'Impressionism & Modern',
    numeral: 'IV',
    wallColor: 0xd6cfc2,
    spawn: { x: -10.5, z: 0, yaw: Math.PI / 2 },
  },
};

export function detectHall(x, z) {
  if (z < -7) return 'renaissance_baroque';
  if (x > 7) return 'rococo_romantic';
  if (z > 7) return 'realism_preraph';
  if (x < -7) return 'impression_modern';
  return 'atrium';
}

/**
 * Builds the 5-room Cross-Palace Museum and returns:
 * - group: THREE.Group
 * - paintingSlots: Map<hallId, Array<{ pos, normal, maxW, maxH }>>
 * - colliders: Array<{ minX, maxX, minZ, maxZ }>
 * - statueGroup: THREE.Group (for gentle ambient rotation/glow if desired)
 */
export function buildArchitecture(scene) {
  const group = new THREE.Group();
  const colliders = [];
  const paintingSlots = {
    atrium: [],
    renaissance_baroque: [],
    rococo_romantic: [],
    realism_preraph: [],
    impression_modern: [],
  };

  const plasterBump = createPlasterBumpTexture();
  const marbleTex = createMarbleTexture();
  marbleTex.repeat.set(5, 5);
  const parquetTex = createParquetTexture();
  parquetTex.repeat.set(4, 7);

  // Shared materials
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xeae3d5,
    roughness: 0.65,
    metalness: 0.05,
  });
  const darkWalnutMat = new THREE.MeshStandardMaterial({
    color: 0x2b2017,
    roughness: 0.55,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc9a354,
    roughness: 0.3,
    metalness: 0.85,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0xf1ece2,
    roughness: 0.9,
  });
  const skylightMat = new THREE.MeshStandardMaterial({
    color: 0xfff9ee,
    emissive: 0xfff2d6,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });

  const makeWallMat = (hex) =>
    new THREE.MeshStandardMaterial({
      color: hex,
      roughness: 0.88,
      metalness: 0.02,
      bumpMap: plasterBump,
      bumpScale: 0.012,
    });

  // Helper: add a box wall + optional collider
  const addBox = (w, h, d, x, y, z, mat, collide = true, rotY = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (collide && rotY === 0) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
      });
    }
    return mesh;
  };

  // =========================================================================
  // 1. CENTRAL OCTAGONAL GRAND ATRIUM (x in [-7, 7], z in [-7, 7], H = 6.6m)
  // =========================================================================
  const H_ATRIUM = 6.6;
  const ARCH_W = 4.4;
  const ARCH_H = 3.9;
  const atriumWallMat = makeWallMat(0x2d2823);

  // Atrium marble floor
  const atriumFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(14.6, 14.6),
    new THREE.MeshStandardMaterial({
      map: marbleTex,
      roughness: 0.28,
      metalness: 0.06,
    })
  );
  atriumFloor.rotation.x = -Math.PI / 2;
  atriumFloor.receiveShadow = true;
  group.add(atriumFloor);

  // Atrium ceiling + glowing central skylight coffer
  const atriumCeil = new THREE.Mesh(new THREE.PlaneGeometry(14.4, 14.4), ceilingMat);
  atriumCeil.rotation.x = Math.PI / 2;
  atriumCeil.position.y = H_ATRIUM;
  group.add(atriumCeil);

  const skylight = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), skylightMat);
  skylight.rotation.x = Math.PI / 2;
  skylight.position.y = H_ATRIUM - 0.04;
  group.add(skylight);

  // Skylight dark-bronze grid mullions
  for (let i = -1; i <= 1; i++) {
    addBox(7.4, 0.14, 0.12, 0, H_ATRIUM - 0.09, i * 2.4, darkWalnutMat, false);
    addBox(0.12, 0.14, 7.4, i * 2.4, H_ATRIUM - 0.09, 0, darkWalnutMat, false);
  }
  // Skylight perimeter frame
  addBox(7.6, 0.24, 0.24, 0, H_ATRIUM - 0.12, -3.7, trimMat, false);
  addBox(7.6, 0.24, 0.24, 0, H_ATRIUM - 0.12, 3.7, trimMat, false);
  addBox(0.24, 0.24, 7.6, -3.7, H_ATRIUM - 0.12, 0, trimMat, false);
  addBox(0.24, 0.24, 7.6, 3.7, H_ATRIUM - 0.12, 0, trimMat, false);

  // 4 Cardinal Archway Walls at ±7 (open in [-2.2, 2.2] up to y = 3.9)
  const buildArchWall = (axis, sign, wingMeta) => {
    const T = 0.5;
    const pos = sign * 7;
    // Left & right piers from 2.2 to 4.1 (1.9m wide)
    const pierW = 1.9;
    const pierCenter = 2.2 + pierW / 2;
    const headerH = H_ATRIUM - ARCH_H;

    if (axis === 'z') {
      addBox(pierW, H_ATRIUM, T, -pierCenter, H_ATRIUM / 2, pos, atriumWallMat, true);
      addBox(pierW, H_ATRIUM, T, pierCenter, H_ATRIUM / 2, pos, atriumWallMat, true);
      addBox(ARCH_W + 0.2, headerH, T, 0, ARCH_H + headerH / 2, pos, atriumWallMat, false);
      // Archway trim frame
      addBox(0.18, ARCH_H, T + 0.12, -ARCH_W / 2, ARCH_H / 2, pos, trimMat, false);
      addBox(0.18, ARCH_H, T + 0.12, ARCH_W / 2, ARCH_H / 2, pos, trimMat, false);
      addBox(ARCH_W + 0.36, 0.2, T + 0.14, 0, ARCH_H + 0.06, pos, trimMat, false);

      // Wing signage plaque facing into the Atrium
      const signTex = createWingSignTexture(wingMeta.numeral, wingMeta.zh, wingMeta.en);
      const signMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(3.4, 0.64),
        new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4, metalness: 0.1 })
      );
      signMesh.position.set(0, ARCH_H + 0.62, pos - sign * (T / 2 + 0.03));
      signMesh.rotation.y = sign > 0 ? Math.PI : 0;
      group.add(signMesh);
    } else {
      addBox(T, H_ATRIUM, pierW, pos, H_ATRIUM / 2, -pierCenter, atriumWallMat, true);
      addBox(T, H_ATRIUM, pierW, pos, H_ATRIUM / 2, pierCenter, atriumWallMat, true);
      addBox(T, headerH, ARCH_W + 0.2, pos, ARCH_H + headerH / 2, 0, atriumWallMat, false);
      // Archway trim frame
      addBox(T + 0.12, ARCH_H, 0.18, pos, ARCH_H / 2, -ARCH_W / 2, trimMat, false);
      addBox(T + 0.12, ARCH_H, 0.18, pos, ARCH_H / 2, ARCH_W / 2, trimMat, false);
      addBox(T + 0.14, 0.2, ARCH_W + 0.36, pos, ARCH_H + 0.06, 0, trimMat, false);

      // Wing signage plaque facing into the Atrium
      const signTex = createWingSignTexture(wingMeta.numeral, wingMeta.zh, wingMeta.en);
      const signMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(3.4, 0.64),
        new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4, metalness: 0.1 })
      );
      signMesh.position.set(pos - sign * (T / 2 + 0.03), ARCH_H + 0.62, 0);
      signMesh.rotation.y = sign > 0 ? -Math.PI / 2 : Math.PI / 2;
      group.add(signMesh);
    }
  };

  buildArchWall('z', -1, HALL_META.renaissance_baroque);
  buildArchWall('x', 1, HALL_META.rococo_romantic);
  buildArchWall('z', 1, HALL_META.realism_preraph);
  buildArchWall('x', -1, HALL_META.impression_modern);

  // 4 Diagonal Chamfer Walls in the Atrium corners -> hold the 4 Atrium Masterpieces!
  // Connecting (±4.0, ±7.0) to (±7.0, ±4.0), length = 4.243m, center at (±5.5, ±5.5)
  const diagLen = Math.hypot(3.0, 3.0) + 0.35;
  const corners = [
    { sx: -1, sz: -1, rotY: Math.PI / 4 },   // NW -> faces SE (+x, +z)
    { sx: 1, sz: -1, rotY: -Math.PI / 4 },   // NE -> faces SW (-x, +z)
    { sx: 1, sz: 1, rotY: Math.PI / 4 },     // SE -> faces NW (-x, -z)
    { sx: -1, sz: 1, rotY: -Math.PI / 4 },   // SW -> faces NE (+x, -z)
  ];
  corners.forEach(({ sx, sz, rotY }) => {
    const cx = sx * 5.5;
    const cz = sz * 5.5;
    addBox(diagLen, H_ATRIUM, 0.45, cx, H_ATRIUM / 2, cz, atriumWallMat, false, rotY);
    // Baseboard & crown molding on diagonal wall
    addBox(diagLen, 0.24, 0.52, cx, 0.12, cz, trimMat, false, rotY);
    addBox(diagLen, 0.2, 0.52, cx, H_ATRIUM - 0.1, cz, trimMat, false, rotY);

    // Approximate diagonal collision with 3 small stepping AABBs so player slides smoothly
    for (let t = 0.2; t <= 0.81; t += 0.3) {
      const px = sx * (4.0 + 3.0 * t);
      const pz = sz * (7.0 - 3.0 * t);
      colliders.push({ minX: px - 0.65, maxX: px + 0.65, minZ: pz - 0.65, maxZ: pz + 0.65 });
    }

    // Normal pointing inward toward (0,0)
    const inv = 1 / Math.SQRT2;
    const nx = -sx * inv;
    const nz = -sz * inv;
    const wallSurfaceOffset = 0.24;
    paintingSlots.atrium.push({
      pos: new THREE.Vector3(cx + nx * wallSurfaceOffset, 2.25, cz + nz * wallSurfaceOffset),
      normal: new THREE.Vector3(nx, 0, nz),
      maxW: 2.55,
      maxH: 2.1,
    });
  });

  // =========================================================================
  // 2. CENTRAL PEDESTAL & GOLDEN MILK FROG SCULPTURE
  // =========================================================================
  const pedestalGroup = new THREE.Group();
  const pedMarble = new THREE.MeshStandardMaterial({
    color: 0xe9e2d6,
    roughness: 0.25,
    metalness: 0.05,
  });
  const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.6, 0.22, 8), pedMarble);
  pedBase.position.y = 0.11;
  pedestalGroup.add(pedBase);

  const pedBody = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 1.05, 8), pedMarble);
  pedBody.position.y = 0.72;
  pedestalGroup.add(pedBody);

  const pedCap = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 0.98, 0.14, 8), brassMat);
  pedCap.position.y = 1.28;
  pedestalGroup.add(pedCap);

  // Open-source 3D Milk Frog Sculpture (gyz6666/naiwa-static-model) on pedestal
  const statueGroup = new THREE.Group();
  statueGroup.position.y = 1.35;

  const gltfLoader = new GLTFLoader();
  gltfLoader.load(
    '/models/naiwa-refined.glb',
    (gltf) => {
      const model = gltf.scene;
      // Measure bounds, normalize to a majestic 1.95m museum sculpture height
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const targetHeight = 1.95;
      const scale = size.y > 0 ? targetHeight / size.y : 1;
      model.scale.setScalar(scale);

      // Recompute bounds after scaling so feet rest flush on the pedestal cap (y = 0)
      const scaledBox = new THREE.Box3().setFromObject(model);
      const scaledCenter = new THREE.Vector3();
      scaledBox.getCenter(scaledCenter);
      model.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);

      model.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });

      statueGroup.add(model);
    },
    undefined,
    (err) => {
      console.error('Failed to load Milk Frog GLB model:', err);
    }
  );

  pedestalGroup.add(statueGroup);

  // 8 Brass stanchions + red velvet ropes around central pedestal
  const stanchionR = 2.05;
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x7c1f25, roughness: 0.75 });
  for (let i = 0; i < 8; i++) {
    const a1 = (i / 8) * Math.PI * 2;
    const a2 = ((i + 1) / 8) * Math.PI * 2;
    const x1 = Math.cos(a1) * stanchionR;
    const z1 = Math.sin(a1) * stanchionR;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.78, 10), brassMat);
    post.position.set(x1, 0.39, z1);
    pedestalGroup.add(post);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), brassMat);
    knob.position.set(x1, 0.8, z1);
    pedestalGroup.add(knob);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.04, 12), brassMat);
    foot.position.set(x1, 0.02, z1);
    pedestalGroup.add(foot);

    // Velvet rope catenary curve between posts
    const x2 = Math.cos(a2) * stanchionR;
    const z2 = Math.sin(a2) * stanchionR;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(x1, 0.72, z1),
      new THREE.Vector3((x1 + x2) / 2, 0.56, (z1 + z2) / 2),
      new THREE.Vector3(x2, 0.72, z2)
    );
    const rope = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.022, 8, false), ropeMat);
    pedestalGroup.add(rope);
  }

  group.add(pedestalGroup);
  colliders.push({ minX: -2.15, maxX: 2.15, minZ: -2.15, maxZ: 2.15 });

  // =========================================================================
  // 3. FOUR THEMED EXHIBITION WINGS (12m wide x 20m long, H = 5.2m)
  // =========================================================================
  const H_WING = 5.2;
  const W_WING = 12.0;
  const L_WING = 20.0;
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x2a1f19, roughness: 0.55 });

  const buildWing = (hallId, dirX, dirZ) => {
    const meta = HALL_META[hallId];
    const wallMat = makeWallMat(meta.wallColor);
    const isZ = dirZ !== 0; // North (-1) or South (+1)
    const sign = isZ ? dirZ : dirX;

    // Wing center in world coordinates: starts at ±7, ends at ±27 -> center at ±17
    const cx = isZ ? 0 : sign * (7 + L_WING / 2);
    const cz = isZ ? sign * (7 + L_WING / 2) : 0;

    // Parquet floor
    const floorW = isZ ? W_WING + 0.4 : L_WING + 0.4;
    const floorD = isZ ? L_WING + 0.4 : W_WING + 0.4;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(floorW, floorD),
      new THREE.MeshStandardMaterial({
        map: parquetTex,
        roughness: 0.36,
        metalness: 0.05,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0.002, cz);
    floor.receiveShadow = true;
    group.add(floor);

    // Ceiling & glowing skylight strip
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(floorW, floorD), ceilingMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(cx, H_WING, cz);
    group.add(ceil);

    const skyW = isZ ? 4.4 : 14.5;
    const skyD = isZ ? 14.5 : 4.4;
    const wingSky = new THREE.Mesh(new THREE.PlaneGeometry(skyW, skyD), skylightMat);
    wingSky.rotation.x = Math.PI / 2;
    wingSky.position.set(cx, H_WING - 0.03, cz);
    group.add(wingSky);

    // Ceiling skylight perimeter molding + dark lighting track rails
    const trackOffsets = [-3.6, 3.6];
    trackOffsets.forEach((off) => {
      if (isZ) {
        addBox(0.08, 0.08, 17.6, off, H_WING - 0.14, cz, darkWalnutMat, false);
      } else {
        addBox(17.6, 0.08, 0.08, cx, H_WING - 0.14, off, darkWalnutMat, false);
      }
    });

    const T = 0.4;
    // Two long side walls + far end wall + connector shoulders at ±7 (from ±4.0 to ±6.0)
    if (isZ) {
      // Left (-6) & Right (+6) long walls
      addBox(T, H_WING, L_WING, -W_WING / 2, H_WING / 2, cz, wallMat, true);
      addBox(T, H_WING, L_WING, W_WING / 2, H_WING / 2, cz, wallMat, true);
      // Baseboards & crown moldings
      [-1, 1].forEach((s) => {
        addBox(0.08, 0.24, L_WING, s * (W_WING / 2 - 0.22), 0.12, cz, trimMat, false);
        addBox(0.1, 0.18, L_WING, s * (W_WING / 2 - 0.22), H_WING - 0.09, cz, trimMat, false);
      });

      // Far end wall at z = sign * 27
      const endZ = sign * (7 + L_WING);
      addBox(W_WING + T, H_WING, T, 0, H_WING / 2, endZ, wallMat, true);
      addBox(W_WING, 0.24, 0.08, 0, 0.12, endZ - sign * 0.22, trimMat, false);
      addBox(W_WING, 0.18, 0.1, 0, H_WING - 0.09, endZ - sign * 0.22, trimMat, false);

      // Shoulder return walls connecting Atrium archway (±4.0) to wing side walls (±6.0) at z = sign * 7
      addBox(2.2, H_WING, T, -5.0, H_WING / 2, sign * 7.05, wallMat, true);
      addBox(2.2, H_WING, T, 5.0, H_WING / 2, sign * 7.05, wallMat, true);

      // 4 painting slots on Left wall (-6) facing +X, 4 on Right wall (+6) facing -X
      const along = [3.2, 7.6, 12.0, 16.4];
      along.forEach((d) => {
        const zPos = sign * (7 + d);
        paintingSlots[hallId].push({
          pos: new THREE.Vector3(-W_WING / 2 + T / 2 + 0.02, 2.08, zPos),
          normal: new THREE.Vector3(1, 0, 0),
          maxW: 2.35,
          maxH: 1.95,
        });
      });
      along.forEach((d) => {
        const zPos = sign * (7 + d);
        paintingSlots[hallId].push({
          pos: new THREE.Vector3(W_WING / 2 - T / 2 - 0.02, 2.08, zPos),
          normal: new THREE.Vector3(-1, 0, 0),
          maxW: 2.35,
          maxH: 1.95,
        });
      });
      // 2 painting slots on Far end wall facing back toward Atrium (-sign Z)
      [-2.85, 2.85].forEach((xPos) => {
        paintingSlots[hallId].push({
          pos: new THREE.Vector3(xPos, 2.15, endZ - sign * (T / 2 + 0.02)),
          normal: new THREE.Vector3(0, 0, -sign),
          maxW: 2.55,
          maxH: 2.05,
        });
      });
    } else {
      // East (+X) or West (-X) wing
      addBox(L_WING, H_WING, T, cx, H_WING / 2, -W_WING / 2, wallMat, true);
      addBox(L_WING, H_WING, T, cx, H_WING / 2, W_WING / 2, wallMat, true);
      [-1, 1].forEach((s) => {
        addBox(L_WING, 0.24, 0.08, cx, 0.12, s * (W_WING / 2 - 0.22), trimMat, false);
        addBox(L_WING, 0.18, 0.1, cx, H_WING - 0.09, s * (W_WING / 2 - 0.22), trimMat, false);
      });

      const endX = sign * (7 + L_WING);
      addBox(T, H_WING, W_WING + T, endX, H_WING / 2, 0, wallMat, true);
      addBox(0.08, 0.24, W_WING, endX - sign * 0.22, 0.12, 0, trimMat, false);
      addBox(0.1, 0.18, W_WING, endX - sign * 0.22, H_WING - 0.09, 0, trimMat, false);

      // Shoulder walls at x = sign * 7
      addBox(T, H_WING, 2.2, sign * 7.05, H_WING / 2, -5.0, wallMat, true);
      addBox(T, H_WING, 2.2, sign * 7.05, H_WING / 2, 5.0, wallMat, true);

      const along = [3.2, 7.6, 12.0, 16.4];
      along.forEach((d) => {
        const xPos = sign * (7 + d);
        paintingSlots[hallId].push({
          pos: new THREE.Vector3(xPos, 2.08, -W_WING / 2 + T / 2 + 0.02),
          normal: new THREE.Vector3(0, 0, 1),
          maxW: 2.35,
          maxH: 1.95,
        });
      });
      along.forEach((d) => {
        const xPos = sign * (7 + d);
        paintingSlots[hallId].push({
          pos: new THREE.Vector3(xPos, 2.08, W_WING / 2 - T / 2 - 0.02),
          normal: new THREE.Vector3(0, 0, -1),
          maxW: 2.35,
          maxH: 1.95,
        });
      });
      [-2.85, 2.85].forEach((zPos) => {
        paintingSlots[hallId].push({
          pos: new THREE.Vector3(endX - sign * (T / 2 + 0.02), 2.15, zPos),
          normal: new THREE.Vector3(-sign, 0, 0),
          maxW: 2.55,
          maxH: 2.05,
        });
      });
    }

    // Classic museum leather bench in center of each wing
    const benchW = isZ ? 1.15 : 3.2;
    const benchD = isZ ? 3.2 : 1.15;
    addBox(benchW, 0.16, benchD, cx, 0.46, cz, leatherMat, true);
    addBox(benchW - 0.16, 0.38, benchD - 0.16, cx, 0.19, cz, darkWalnutMat, false);
    // Brass base trim on bench
    addBox(benchW - 0.12, 0.05, benchD - 0.12, cx, 0.03, cz, brassMat, false);

    // Warm gallery wing ceiling point lights (2 per wing for even, natural museum wash)
    const lightOffsets = [6.5, 14.5];
    lightOffsets.forEach((d) => {
      const lx = isZ ? 0 : sign * (7 + d);
      const lz = isZ ? sign * (7 + d) : 0;
      const pt = new THREE.PointLight(0xfff1dc, 16, 22, 1.55);
      pt.position.set(lx, H_WING - 0.6, lz);
      group.add(pt);
    });
  };

  buildWing('renaissance_baroque', 0, -1);
  buildWing('rococo_romantic', 1, 0);
  buildWing('realism_preraph', 0, 1);
  buildWing('impression_modern', -1, 0);

  // Atrium lighting: bright airy skylight + warm accent on Golden Milk Frog
  const hemi = new THREE.HemisphereLight(0xfff8ec, 0x3b2f24, 1.05);
  group.add(hemi);

  const atriumLight = new THREE.PointLight(0xfff5e4, 24, 24, 1.4);
  atriumLight.position.set(0, H_ATRIUM - 0.8, 0);
  group.add(atriumLight);

  const statueSpot = new THREE.SpotLight(0xffe7b8, 22, 14, Math.PI / 5, 0.5, 1.2);
  statueSpot.position.set(0, H_ATRIUM - 0.3, 0.2);
  statueSpot.target = statueGroup;
  group.add(statueSpot);

  scene.add(group);
  return { group, paintingSlots, colliders, statueGroup };
}

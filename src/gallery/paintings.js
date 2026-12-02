import * as THREE from 'three';
import { createPlaqueTexture } from './textures.js';

/**
 * Mounts all 44 milk frog oil paintings onto their wall slots with:
 * - Accurate aspect-ratio sizing
 * - Multi-layered 3D gilded museum frame + linen mat
 * - Brass gallery picture lamp above each artwork
 * - High-DPI museum wall label plaque beside each artwork
 * - Precomputed ideal viewing position & yaw for teleport / guided tour
 */
export function mountPaintings(scene, paintingsData, paintingSlots, onProgress) {
  const group = new THREE.Group();
  const interactables = [];
  const paintingEntries = [];

  const loader = new THREE.TextureLoader();

  // Shared materials for frames & lamps
  const outerFrameMat = new THREE.MeshStandardMaterial({
    color: 0xb68d46,
    roughness: 0.34,
    metalness: 0.72,
  });
  const innerFrameMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a14,
    roughness: 0.55,
    metalness: 0.3,
  });
  const matBoardMat = new THREE.MeshStandardMaterial({
    color: 0xeee6d6,
    roughness: 0.85,
  });
  const lampBrassMat = new THREE.MeshStandardMaterial({
    color: 0xc9a354,
    roughness: 0.28,
    metalness: 0.85,
  });
  const lampGlowMat = new THREE.MeshBasicMaterial({
    color: 0xfff3d4,
  });

  // Group paintings by hall so each gets its assigned slots in order
  const hallCursor = {
    atrium: 0,
    renaissance_baroque: 0,
    rococo_romantic: 0,
    realism_preraph: 0,
    impression_modern: 0,
  };

  let loadedCount = 0;
  const total = paintingsData.length;

  paintingsData.forEach((p, index) => {
    const slots = paintingSlots[p.hall];
    const slotIdx = hallCursor[p.hall]++;
    if (!slots || slotIdx >= slots.length) return;

    const slot = slots[slotIdx];
    const aspect = p.aspect || 1;
    let w = slot.maxW;
    let h = w / aspect;
    if (h > slot.maxH) {
      h = slot.maxH;
      w = h * aspect;
    }

    const artGroup = new THREE.Group();
    artGroup.position.copy(slot.pos);
    // Orient local +Z along the wall inward normal
    const targetLook = slot.pos.clone().add(slot.normal);
    artGroup.lookAt(targetLook);

    // 1. Subtle backing shadow plate
    const backing = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.26, h + 0.26, 0.04),
      innerFrameMat
    );
    backing.position.z = 0.02;
    artGroup.add(backing);

    // 2. Outer ornate gilded frame (4 molding bars)
    const fw = 0.095;
    const fd = 0.085;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(w + fw * 2 + 0.08, fw, fd), outerFrameMat);
    topBar.position.set(0, h / 2 + fw / 2 + 0.04, fd / 2);
    artGroup.add(topBar);

    const botBar = new THREE.Mesh(new THREE.BoxGeometry(w + fw * 2 + 0.08, fw, fd), outerFrameMat);
    botBar.position.set(0, -(h / 2 + fw / 2 + 0.04), fd / 2);
    artGroup.add(botBar);

    const leftBar = new THREE.Mesh(new THREE.BoxGeometry(fw, h + 0.08, fd), outerFrameMat);
    leftBar.position.set(-(w / 2 + fw / 2 + 0.04), 0, fd / 2);
    artGroup.add(leftBar);

    const rightBar = new THREE.Mesh(new THREE.BoxGeometry(fw, h + 0.08, fd), outerFrameMat);
    rightBar.position.set(w / 2 + fw / 2 + 0.04, 0, fd / 2);
    artGroup.add(rightBar);

    // 3. Cream linen inner passe-partout lip
    const matPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 0.08, h + 0.08),
      matBoardMat
    );
    matPlane.position.z = 0.046;
    artGroup.add(matPlane);

    // 4. Oil painting canvas mesh
    const canvasMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.42,
      metalness: 0.04,
      emissive: 0x16120d,
      emissiveIntensity: 0.22,
    });
    const canvasMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), canvasMat);
    canvasMesh.position.z = 0.055;
    canvasMesh.userData = { paintingIndex: index, painting: p };
    artGroup.add(canvasMesh);
    interactables.push(canvasMesh);

    // Load oil painting texture asynchronously
    loader.load(
      p.image,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        canvasMat.map = tex;
        canvasMat.needsUpdate = true;
        loadedCount++;
        if (onProgress) onProgress(loadedCount, total);
      },
      undefined,
      () => {
        loadedCount++;
        if (onProgress) onProgress(loadedCount, total);
      }
    );

    // 5. Brass museum picture lamp above the frame
    const lampW = Math.min(w * 0.52, 0.92);
    const lampY = h / 2 + fw + 0.22;
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 8), lampBrassMat);
    armL.rotation.x = Math.PI / 2;
    armL.position.set(-lampW * 0.3, lampY, 0.13);
    artGroup.add(armL);

    const armR = armL.clone();
    armR.position.x = lampW * 0.3;
    artGroup.add(armR);

    const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, lampW, 12), lampBrassMat);
    hood.rotation.z = Math.PI / 2;
    hood.position.set(0, lampY, 0.26);
    artGroup.add(hood);

    const glowStrip = new THREE.Mesh(new THREE.PlaneGeometry(lampW * 0.88, 0.035), lampGlowMat);
    glowStrip.rotation.x = Math.PI / 2;
    glowStrip.position.set(0, lampY - 0.032, 0.26);
    artGroup.add(glowStrip);

    // 6. Wall label plaque to the lower right of the frame
    const plaqueTex = createPlaqueTexture(p);
    const plaqueMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.19, 0.016),
      [
        lampBrassMat, lampBrassMat, lampBrassMat, lampBrassMat,
        new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.5 }),
        lampBrassMat,
      ]
    );
    plaqueMesh.position.set(w / 2 + fw + 0.3, -h / 2 + 0.14, 0.012);
    artGroup.add(plaqueMesh);

    group.add(artGroup);

    // Precompute ideal standing spot directly in front of the painting
    const dist = Math.max(2.35, Math.max(w, h) * 1.18);
    const viewPos = slot.pos.clone().addScaledVector(slot.normal, dist);
    viewPos.y = 1.68;
    // Yaw looking from viewPos back toward slot.pos
    const dx = slot.pos.x - viewPos.x;
    const dz = slot.pos.z - viewPos.z;
    const viewYaw = Math.atan2(-dx, -dz);

    paintingEntries.push({
      index,
      data: p,
      mesh: canvasMesh,
      worldPos: slot.pos.clone(),
      normal: slot.normal.clone(),
      viewPos,
      viewYaw,
      visited: false,
    });
  });

  scene.add(group);
  return { group, interactables, paintingEntries };
}

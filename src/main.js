import * as THREE from 'three';
import paintingsData from './data/paintings.json';
import { buildArchitecture, HALL_META, detectHall } from './gallery/architecture.js';
import { mountPaintings } from './gallery/paintings.js';
import { GalleryController } from './gallery/controls.js';
import { GalleryMinimap } from './gallery/minimap.js';
import { GalleryAudio } from './gallery/audio.js';
import { triggerThanosSnap, resetCardSnapStyles } from './gallery/thanosSnap.js';

const ERA_LABELS = {
  renaissance: 'Renaissance · 文艺复兴',
  baroque: 'Baroque · 巴洛克',
  rococo: 'Rococo · 洛可可',
  neoclassicism: 'Neoclassicism · 新古典主义',
  romanticism: 'Romanticism · 浪漫主义',
  realism: 'Realism · 写实主义',
  'pre-raphaelite': 'Pre-Raphaelite · 拉斐尔前派',
  impressionism: 'Impressionism · 印象派',
  postimpressionism: 'Post-Impressionism · 后印象派',
  modern: 'Modern Art · 现代艺术',
};

// DOM references
const container = document.getElementById('canvas-container');
const entranceOverlay = document.getElementById('entrance-overlay');
const loadingBarFill = document.getElementById('loading-bar-fill');
const loadingText = document.getElementById('loading-text');
const enterBtn = document.getElementById('enter-btn');
const hud = document.getElementById('hud');

const currentHallEn = document.getElementById('current-hall-en');
const currentHallZh = document.getElementById('current-hall-zh');
const visitedCountEl = document.getElementById('visited-count');
const crosshair = document.getElementById('crosshair');
const hoverLabel = document.getElementById('hover-label');
const hoverTitle = document.getElementById('hover-title');
const hoverSub = document.getElementById('hover-sub');

const wingNav = document.getElementById('wing-nav');
const btnCatalog = document.getElementById('btn-catalog');
const btnTour = document.getElementById('btn-tour');
const tourLabel = document.getElementById('tour-label');
const btnView = document.getElementById('btn-view');
const viewLabel = document.getElementById('view-label');
const btnAudio = document.getElementById('btn-audio');
const audioLabel = document.getElementById('audio-label');
const audioIconOff = document.getElementById('audio-icon-off');
const audioIconOn = document.getElementById('audio-icon-on');

// Modal elements
const modal = document.getElementById('artwork-modal');
const modalBackdrop = document.getElementById('modal-backdrop');
const modalClose = document.getElementById('modal-close');
const modalImg = document.getElementById('modal-img');
const modalEra = document.getElementById('modal-era');
const modalTitleZh = document.getElementById('modal-title-zh');
const modalTitleEn = document.getElementById('modal-title-en');
const modalOrig = document.getElementById('modal-orig');
const modalArtist = document.getElementById('modal-artist');
const modalYear = document.getElementById('modal-year');
const modalHall = document.getElementById('modal-hall');
const modalStory = document.getElementById('modal-story');
const modalCounter = document.getElementById('modal-counter');
const modalPrev = document.getElementById('modal-prev');
const modalNext = document.getElementById('modal-next');
const modalTeleport = document.getElementById('modal-teleport');

// Catalog drawer elements
const catalogDrawer = document.getElementById('catalog-drawer');
const catalogBackdrop = document.getElementById('catalog-backdrop');
const catalogClose = document.getElementById('catalog-close');
const catalogTabs = document.getElementById('catalog-tabs');
const catalogGrid = document.getElementById('catalog-grid');

// Update announcement modal elements
const btnUpdateNotice = document.getElementById('btn-update-notice');
const updateModal = document.getElementById('update-modal');
const updateModalBackdrop = document.getElementById('update-modal-backdrop');
const updateModalCard = updateModal?.querySelector('.update-modal-card');
const updateModalClose = document.getElementById('update-modal-close');
const updateModalConfirm = document.getElementById('update-modal-confirm');

// =========================================================================
// Three.js Scene Setup
// =========================================================================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x14110e);
scene.fog = new THREE.FogExp2(0x1a1612, 0.012);

const camera = new THREE.PerspectiveCamera(
  62,
  window.innerWidth / window.innerHeight,
  0.1,
  90
);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
container.appendChild(renderer.domElement);

// Build Museum Architecture & Mount 44 Milk Frog Oil Paintings
const { paintingSlots, colliders, statueGroup } = buildArchitecture(scene);

const { interactables, paintingEntries } = mountPaintings(
  scene,
  paintingsData,
  paintingSlots,
  (loaded, total) => {
    const pct = Math.round((loaded / total) * 100);
    loadingBarFill.style.width = `${pct}%`;
    loadingText.textContent =
      loaded < total
        ? `正在布展挂画 (${loaded} / ${total})...`
        : `全部 ${total} 幅奶蛙油画已就位`;
    if (loaded >= total) {
      enterBtn.disabled = false;
    }
  }
);

// Fallback unlock in case textures finish synchronously from cache
setTimeout(() => {
  enterBtn.disabled = false;
}, 2500);

// Navigation Controller, Minimap & Audio
const controller = new GalleryController(camera, renderer.domElement, colliders, scene);
controller.bindMovementJoystick(document.getElementById('movement-joystick'));
const audio = new GalleryAudio();

let activeHall = 'atrium';
let hoveredEntry = null;
let currentModalIndex = -1;
let modalOpen = false;
let catalogOpen = false;
let updateModalOpen = Boolean(updateModal && !updateModal.classList.contains('hidden'));

const teleportToHall = (hallId) => {
  const meta = HALL_META[hallId];
  if (!meta) return;
  controller.stopTour();
  controller.glideTo(meta.spawn.x, meta.spawn.z, meta.spawn.yaw, 0.9);
};

const minimap = new GalleryMinimap(
  document.getElementById('minimap-canvas'),
  paintingEntries,
  teleportToHall
);

const updateVisitedCount = () => {
  const count = paintingEntries.reduce((acc, e) => acc + (e.visited ? 1 : 0), 0);
  visitedCountEl.textContent = String(count);
};

const markVisited = (entry) => {
  if (!entry || entry.visited) return;
  entry.visited = true;
  updateVisitedCount();
};

// =========================================================================
// Entrance & UI Interactions
// =========================================================================
const mousePointer = window.matchMedia('(any-pointer: fine)');

enterBtn.addEventListener('click', (e) => {
  entranceOverlay.classList.add('fade-out');
  hud.classList.remove('hidden');
  controller.setEnabled(true);
  if (mousePointer.matches && e.pointerType !== 'touch') {
    controller.requestPointerLock();
  }
});

// Wing Quick-Jump Buttons
wingNav.querySelectorAll('.wing-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    teleportToHall(btn.dataset.hall);
  });
});

// Auto Guided Tour Toggle
controller.onTourChange = (active) => {
  btnTour.classList.toggle('active', active);
  tourLabel.textContent = active ? '停止导览' : '自动导览';
};

btnTour.addEventListener('click', () => {
  if (controller.tourActive) {
    controller.stopTour();
  } else {
    controller.exitPointerLock();
    // Start tour from nearest painting
    let bestIdx = 0;
    let bestDist = Infinity;
    paintingEntries.forEach((e, i) => {
      const d = camera.position.distanceTo(e.worldPos);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    });
    controller.startTour(paintingEntries, bestIdx);
  }
});

// Third-Person / First-Person Camera Toggle
controller.onModeChange = (mode) => {
  btnView.classList.toggle('active', mode === 'third');
  viewLabel.textContent = mode === 'third' ? '第三人称' : '第一人称';
};

btnView.addEventListener('click', () => {
  controller.toggleMode();
});

// Ambient Audio Toggle
btnAudio.addEventListener('click', () => {
  const playing = audio.toggle();
  btnAudio.classList.toggle('active', playing);
  audioLabel.textContent = playing ? '展厅音乐' : '静音';
  audioIconOff.classList.toggle('hidden', playing);
  audioIconOn.classList.toggle('hidden', !playing);
});

// =========================================================================
// Artwork Inspection Lightbox Modal
// =========================================================================
function openModal(index) {
  const entry = paintingEntries[index];
  if (!entry) return;
  currentModalIndex = index;
  modalOpen = true;
  controller.setEnabled(false);
  controller.exitPointerLock();
  markVisited(entry);

  const p = entry.data;
  modalImg.src = p.image;
  modalImg.alt = p.zh;
  modalEra.textContent = ERA_LABELS[p.era] || p.era;
  modalTitleZh.textContent = p.zh;
  modalTitleEn.textContent = p.en || '';
  modalOrig.textContent = p.orig || '经典油画二创';
  modalArtist.textContent = p.artist || 'Unknown';
  modalYear.textContent = p.year || '';
  modalHall.textContent = HALL_META[p.hall]?.zh || p.hall;
  modalStory.textContent = p.story || '这幅奶蛙油画以古典笔触重塑了艺术史经典构图。';
  modalCounter.textContent = `${index + 1} / ${paintingEntries.length}`;

  modal.classList.remove('hidden');
}

function closeModal() {
  modalOpen = false;
  modal.classList.add('hidden');
  if (!catalogOpen && !updateModalOpen && entranceOverlay.classList.contains('fade-out')) {
    controller.setEnabled(true);
  }
}

modalClose.addEventListener('click', closeModal);
modalBackdrop.addEventListener('click', closeModal);
modalPrev.addEventListener('click', () => {
  openModal((currentModalIndex - 1 + paintingEntries.length) % paintingEntries.length);
});
modalNext.addEventListener('click', () => {
  openModal((currentModalIndex + 1) % paintingEntries.length);
});
modalTeleport.addEventListener('click', () => {
  const entry = paintingEntries[currentModalIndex];
  closeModal();
  if (entry) {
    controller.stopTour();
    controller.glideTo(entry.viewPos.x, entry.viewPos.z, entry.viewYaw, 0.95);
  }
});

// =========================================================================
// Catalog Drawer (All 44 Oil Paintings)
// =========================================================================
let currentCatalogFilter = 'all';

function renderCatalog(filter) {
  currentCatalogFilter = filter;
  catalogGrid.innerHTML = '';
  const list =
    filter === 'all'
      ? paintingEntries
      : paintingEntries.filter((e) => e.data.hall === filter);

  list.forEach((entry) => {
    const p = entry.data;
    const card = document.createElement('div');
    card.className = 'cat-card';
    card.innerHTML = `
      <img class="cat-card-thumb" src="${p.image}" alt="${p.zh}" loading="lazy" />
      <div class="cat-card-body">
        <div class="cat-card-title">${p.zh}</div>
        <div class="cat-card-meta">${p.artist} · ${p.year}</div>
      </div>
    `;
    card.addEventListener('click', () => {
      closeCatalog();
      controller.stopTour();
      controller.glideTo(entry.viewPos.x, entry.viewPos.z, entry.viewYaw, 0.95);
      markVisited(entry);
    });
    catalogGrid.appendChild(card);
  });
}

function openCatalog() {
  catalogOpen = true;
  controller.setEnabled(false);
  controller.exitPointerLock();
  renderCatalog(currentCatalogFilter);
  catalogDrawer.classList.remove('hidden');
}

function closeCatalog() {
  catalogOpen = false;
  catalogDrawer.classList.add('hidden');
  if (!modalOpen && !updateModalOpen && entranceOverlay.classList.contains('fade-out')) {
    controller.setEnabled(true);
  }
}

// =========================================================================
// Update Announcement Modal (with Thanos Snap Disintegration)
// =========================================================================
let updateModalSnapping = false;

function openUpdateModal() {
  if (!updateModal || updateModalSnapping) return;
  resetCardSnapStyles(updateModalCard, updateModalBackdrop);
  updateModalOpen = true;
  controller.setEnabled(false);
  controller.exitPointerLock();
  updateModal.classList.remove('hidden');
}

async function closeUpdateModal() {
  if (!updateModal || !updateModalOpen || updateModalSnapping) return;
  updateModalSnapping = true;
  await triggerThanosSnap(updateModal, updateModalCard, updateModalBackdrop);
  updateModalSnapping = false;
  updateModalOpen = false;
  updateModal.classList.add('hidden');
  if (!modalOpen && !catalogOpen && entranceOverlay.classList.contains('fade-out')) {
    controller.setEnabled(true);
  }
}

btnUpdateNotice?.addEventListener('click', openUpdateModal);
updateModalClose?.addEventListener('click', closeUpdateModal);
updateModalBackdrop?.addEventListener('click', closeUpdateModal);
updateModalConfirm?.addEventListener('click', closeUpdateModal);

btnCatalog.addEventListener('click', openCatalog);
catalogClose.addEventListener('click', closeCatalog);
catalogBackdrop.addEventListener('click', closeCatalog);
catalogTabs.querySelectorAll('.cat-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    catalogTabs.querySelectorAll('.cat-tab').forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    renderCatalog(tab.dataset.filter);
  });
});

// =========================================================================
// Raycasting & Keyboard Shortcuts
// =========================================================================
const raycaster = new THREE.Raycaster();
const centerNDC = new THREE.Vector2(0, 0);
const pointerNDC = new THREE.Vector2(0, 0);

window.addEventListener('mousemove', (e) => {
  pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
});

renderer.domElement.addEventListener('click', async (e) => {
  if (!controller.enabled || modalOpen || catalogOpen || updateModalOpen) return;
  if (controller.dragMoved) return; // Ignore end of a drag-to-look gesture

  if (!controller.isPointerLocked && mousePointer.matches && e.pointerType !== 'touch') {
    if (await controller.requestPointerLock()) return;
    if (!controller.enabled) return;
  }

  const ndc = controller.isPointerLocked
    ? centerNDC
    : pointerNDC.set((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2);
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(interactables, false);
  if (hits.length > 0 && hits[0].distance < 14) {
    const idx = hits[0].object.userData.paintingIndex;
    openModal(idx);
  }
});

window.addEventListener('keydown', (e) => {
  if (updateModalOpen) {
    if (e.code === 'Escape' || e.code === 'Enter') closeUpdateModal();
    return;
  }
  if (modalOpen) {
    if (e.code === 'Escape') closeModal();
    else if (e.code === 'ArrowLeft') modalPrev.click();
    else if (e.code === 'ArrowRight') modalNext.click();
    return;
  }
  if (catalogOpen) {
    if (e.code === 'Escape' || e.code === 'KeyC') closeCatalog();
    return;
  }
  if (!controller.enabled) return;

  if (e.code === 'Escape' && controller.isPointerLocked) {
    controller.exitPointerLock();
  } else if (e.code === 'KeyE' && hoveredEntry) {
    openModal(hoveredEntry.index);
  } else if (e.code === 'KeyC') {
    openCatalog();
  } else if (e.code === 'KeyT') {
    btnTour.click();
  } else if (e.code === 'KeyV') {
    controller.toggleMode();
  } else if (e.code === 'KeyM') {
    btnAudio.click();
  }
});

// Resize handler
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// =========================================================================
// Main Animation Loop
// =========================================================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  const elapsed = clock.getElapsedTime();

  // Gentle museum turntable rotation on the open-source Milk Frog 3D sculpture
  statueGroup.rotation.y = 0.88 + elapsed * 0.22;

  controller.update(dt);

  // Update active hall badge & wing nav highlight (based on Milk Frog's position)
  const hall = detectHall(controller.playerPos.x, controller.playerPos.z);
  if (hall !== activeHall) {
    activeHall = hall;
    const meta = HALL_META[hall];
    currentHallEn.textContent = meta.en.toUpperCase();
    currentHallZh.textContent = meta.zh;
    wingNav.querySelectorAll('.wing-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.hall === hall);
    });
  }

  // Raycast for hover crosshair & auto-marking visited paintings
  if (controller.enabled && !modalOpen && !catalogOpen && !updateModalOpen) {
    raycaster.setFromCamera(controller.isPointerLocked ? centerNDC : pointerNDC, camera);
    const hits = raycaster.intersectObjects(interactables, false);
    if (hits.length > 0 && hits[0].distance < 13) {
      const idx = hits[0].object.userData.paintingIndex;
      const entry = paintingEntries[idx];
      hoveredEntry = entry;
      crosshair.classList.add('targeting');
      hoverLabel.classList.remove('hidden');
      hoverTitle.textContent = entry.data.zh;
      hoverSub.textContent = `${entry.data.artist} (${entry.data.year}) · 点击或按 E 赏画`;
      if (hits[0].distance < 7.5) {
        markVisited(entry);
      }
    } else {
      hoveredEntry = null;
      crosshair.classList.remove('targeting');
      hoverLabel.classList.add('hidden');
    }
  }

  // Render live 2D minimap using Milk Frog's world position
  minimap.render(controller.playerPos, controller.yaw, activeHall);

  renderer.render(scene, camera);
}

animate();

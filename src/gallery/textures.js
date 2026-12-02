import * as THREE from 'three';

/**
 * Generates a warm herringbone oak parquet floor texture for gallery wings.
 */
export function createParquetTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#5c4128';
  ctx.fillRect(0, 0, size, size);

  const plankW = 64;
  const plankH = 16;
  const tones = ['#6e4f32', '#64472c', '#775637', '#5d4128', '#705134', '#694a2f'];

  for (let row = 0; row < size / plankH; row++) {
    const offset = (row % 2) * (plankW / 2);
    for (let col = -1; col < size / plankW + 1; col++) {
      const x = col * plankW + offset;
      const y = row * plankH;
      const tone = tones[(row * 7 + col * 13 + 99) % tones.length];
      ctx.fillStyle = tone;
      ctx.fillRect(x + 1, y + 1, plankW - 2, plankH - 2);

      // Subtle wood grain lines
      ctx.strokeStyle = 'rgba(35, 22, 10, 0.14)';
      ctx.lineWidth = 1;
      for (let g = 0; g < 3; g++) {
        const gy = y + 3 + g * 4;
        ctx.beginPath();
        ctx.moveTo(x + 2, gy);
        ctx.lineTo(x + plankW - 2, gy + ((col + g) % 2 ? 0.6 : -0.6));
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates a polished travertine marble tile texture for the Grand Atrium.
 */
export function createMarbleTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#d9d1c3';
  ctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  for (let i = 0; i < tiles; i++) {
    for (let j = 0; j < tiles; j++) {
      const shade = 212 + ((i * 5 + j * 11) % 14);
      ctx.fillStyle = `rgb(${shade}, ${shade - 8}, ${shade - 18})`;
      ctx.fillRect(i * step + 2, j * step + 2, step - 4, step - 4);

      // Soft marble veining
      ctx.strokeStyle = 'rgba(135, 120, 100, 0.16)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(i * step + 6, j * step + 18 + (i * 17) % 40);
      ctx.bezierCurveTo(
        i * step + step * 0.35, j * step + step * 0.25,
        i * step + step * 0.65, j * step + step * 0.75,
        i * step + step - 8, j * step + step - 20
      );
      ctx.stroke();
    }
  }

  // Subtle grout lines
  ctx.strokeStyle = 'rgba(110, 98, 84, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= tiles; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(size, i * step);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates a fine matte plaster bump map so gallery walls catch light organically.
 */
export function createPlasterBumpTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 120 + Math.floor(Math.random() * 26);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 3);
  return tex;
}

/**
 * Creates a crisp museum wall plaque texture beside each painting.
 */
export function createPlaqueTexture(painting) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Warm museum card background
  ctx.fillStyle = '#f5f0e6';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle gold inner border
  ctx.strokeStyle = '#b9934c';
  ctx.lineWidth = 5;
  ctx.strokeRect(12, 12, 488, 232);

  // Chinese title
  ctx.fillStyle = '#1b1713';
  ctx.font = '600 34px "Noto Serif SC", Georgia, serif';
  const title = painting.zh.length > 13 ? painting.zh.slice(0, 12) + '…' : painting.zh;
  ctx.fillText(title, 34, 78);

  // Original artist & year
  ctx.fillStyle = '#5c4d3c';
  ctx.font = '400 22px Georgia, serif';
  ctx.fillText(`${painting.artist}`, 34, 132);

  ctx.fillStyle = '#8b7355';
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText(`${painting.orig || ''} · ${painting.year || ''}`, 34, 174);

  // Tiny museum seal at bottom
  ctx.fillStyle = '#a88442';
  ctx.font = '600 16px Georgia, serif';
  ctx.fillText('MUSÉE DU MILK FROG · OIL ON CANVAS', 34, 218);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Creates a grand archway lintel plaque texture for entering each gallery wing.
 */
export function createWingSignTexture(numeral, zhName, enName) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  // Deep obsidian marble plate
  ctx.fillStyle = '#191613';
  ctx.fillRect(0, 0, 1024, 192);

  // Double gold hairline border
  ctx.strokeStyle = '#c8a258';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 1004, 172);
  ctx.strokeStyle = 'rgba(200, 162, 88, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(20, 20, 984, 152);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#e5c686';
  ctx.font = '500 22px Georgia, serif';
  ctx.fillText(`${numeral}  ·  ${enName.toUpperCase()}`, 512, 68);

  ctx.fillStyle = '#faf5eb';
  ctx.font = '500 50px "Noto Serif SC", Georgia, serif';
  ctx.fillText(zhName, 512, 138);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

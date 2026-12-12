/**
 * Thanos Snap disintegration effect ("化为灰烬")
 * Dissolves a DOM modal card into drifting ash & golden dust particles
 * sampled directly from the card and its embedded image.
 */

function playSnapSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // 1. Crisp finger-snap transient (bandpass noise burst)
    const snapDur = 0.055;
    const snapBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * snapDur), ctx.sampleRate);
    const snapData = snapBuffer.getChannelData(0);
    for (let i = 0; i < snapData.length; i++) {
      const env = Math.pow(1 - i / snapData.length, 3.2);
      snapData[i] = (Math.random() * 2 - 1) * env;
    }
    const snapSource = ctx.createBufferSource();
    snapSource.buffer = snapBuffer;

    const snapFilter = ctx.createBiquadFilter();
    snapFilter.type = 'bandpass';
    snapFilter.frequency.setValueAtTime(2200, now);
    snapFilter.Q.setValueAtTime(2.4, now);

    const snapGain = ctx.createGain();
    snapGain.gain.setValueAtTime(0.45, now);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + snapDur);

    snapSource.connect(snapFilter).connect(snapGain).connect(ctx.destination);
    snapSource.start(now);

    // 2. Subtle woody pop body
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.032);
    oscGain.gain.setValueAtTime(0.22, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(oscGain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);

    // 3. Soft cosmic dust wind sweeping away
    const windDur = 1.15;
    const windBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * windDur), ctx.sampleRate);
    const windData = windBuffer.getChannelData(0);
    for (let i = 0; i < windData.length; i++) {
      const t = i / windData.length;
      const env = Math.sin(Math.min(1, t * 5) * Math.PI * 0.5) * Math.pow(1 - t, 1.8);
      windData[i] = (Math.random() * 2 - 1) * env;
    }
    const windSource = ctx.createBufferSource();
    windSource.buffer = windBuffer;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.setValueAtTime(680, now + 0.04);
    windFilter.frequency.exponentialRampToValueAtTime(1600, now + windDur);
    windFilter.Q.setValueAtTime(0.9, now + 0.04);

    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.09, now + 0.04);
    windGain.gain.exponentialRampToValueAtTime(0.001, now + windDur);

    windSource.connect(windFilter).connect(windGain).connect(ctx.destination);
    windSource.start(now + 0.04);

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1500);
  } catch {
    // Ignore audio errors when autoplay is restricted
  }
}

/**
 * Sample pixel colors from the card area (using real image pixels where the <img> sits
 * and accurate card theme tones elsewhere) to build the dust particle field.
 */
function buildParticlesFromCard(cardEl, rect) {
  const sampleW = Math.max(40, Math.round(rect.width));
  const sampleH = Math.max(40, Math.round(rect.height));

  const offscreen = document.createElement('canvas');
  offscreen.width = sampleW;
  offscreen.height = sampleH;
  const octx = offscreen.getContext('2d', { willReadFrequently: true });

  // Paint base dark-gold card background
  const bgGrad = octx.createLinearGradient(0, 0, 0, sampleH);
  bgGrad.addColorStop(0, '#261f16');
  bgGrad.addColorStop(1, '#120f0b');
  octx.fillStyle = bgGrad;
  octx.fillRect(0, 0, sampleW, sampleH);

  // Paint subtle gold border
  octx.strokeStyle = '#d4b06a';
  octx.lineWidth = 4;
  octx.strokeRect(2, 2, sampleW - 4, sampleH - 4);

  // Paint the meme image into its exact relative bounding box
  const imgEl = cardEl.querySelector('img');
  if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
    const imgRect = imgEl.getBoundingClientRect();
    const ix = imgRect.left - rect.left;
    const iy = imgRect.top - rect.top;
    try {
      octx.drawImage(imgEl, ix, iy, imgRect.width, imgRect.height);
    } catch {
      // Fallback if image cannot be drawn
    }
  }

  // Paint the golden confirm button area so bottom particles have gold dust
  const btnEl = cardEl.querySelector('.update-confirm-btn');
  if (btnEl) {
    const bRect = btnEl.getBoundingClientRect();
    octx.fillStyle = '#dfb96d';
    octx.fillRect(bRect.left - rect.left, bRect.top - rect.top, bRect.width, bRect.height);
  }

  // Paint title area with warm parchment ivory
  const titleEl = cardEl.querySelector('.update-modal-title');
  if (titleEl) {
    const tRect = titleEl.getBoundingClientRect();
    octx.fillStyle = '#f5e7c8';
    octx.fillRect(tRect.left - rect.left + 20, tRect.top - rect.top + 8, Math.max(20, tRect.width - 40), Math.max(8, tRect.height - 16));
  }

  let imgData;
  try {
    imgData = octx.getImageData(0, 0, sampleW, sampleH).data;
  } catch {
    imgData = null;
  }

  const particles = [];
  // Target ~2,400 particles across the card for dense, cinematic ash
  const targetCount = window.innerWidth < 600 ? 1500 : 2500;
  const step = Math.max(4, Math.round(Math.sqrt((sampleW * sampleH) / targetCount)));

  for (let y = 0; y < sampleH; y += step) {
    for (let x = 0; x < sampleW; x += step) {
      const px = Math.min(sampleW - 1, x + Math.floor(Math.random() * step));
      const py = Math.min(sampleH - 1, y + Math.floor(Math.random() * step));

      let r = 180;
      let g = 152;
      let b = 104;
      if (imgData) {
        const idx = (py * sampleW + px) * 4;
        r = imgData[idx];
        g = imgData[idx + 1];
        b = imgData[idx + 2];
      }

      // Mix a fraction of charred grey ash & glowing golden embers for authentic movie feel
      const roll = Math.random();
      let isEmber = false;
      if (roll < 0.16) {
        const ash = 70 + Math.floor(Math.random() * 65);
        r = ash + 10;
        g = ash + 4;
        b = ash - 4;
      } else if (roll > 0.9) {
        r = 248;
        g = 205 + Math.floor(Math.random() * 35);
        b = 100 + Math.floor(Math.random() * 45);
        isEmber = true;
      }

      // Diagonal disintegration wave: right-top dissolves first, sweeping to bottom-left
      // Normalized 0..1 across diagonal + organic jitter
      const nx = px / sampleW;
      const ny = py / sampleH;
      const diag = (1 - nx) * 0.72 + ny * 0.28;
      const delay = Math.max(0, Math.min(0.68, diag * 0.56 + (Math.random() - 0.5) * 0.16));

      const size = isEmber
        ? 1.8 + Math.random() * 2.6
        : 2.0 + Math.random() * (step * 0.42);

      particles.push({
        x: rect.left + px,
        y: rect.top + py,
        r,
        g,
        b,
        isEmber,
        size,
        delay,
        life: 0.55 + Math.random() * 0.55,
        // Drift upward and to the right like Infinity War cosmic wind
        vx: 45 + Math.random() * 140,
        vy: -(30 + Math.random() * 115),
        swirlFreq: 2.5 + Math.random() * 4.5,
        swirlAmp: 12 + Math.random() * 32,
        swirlPhase: Math.random() * Math.PI * 2,
        angle: Math.random() * Math.PI * 2,
        vAngle: (Math.random() - 0.5) * 7,
        aspect: 0.55 + Math.random() * 0.9,
      });
    }
  }

  return particles;
}

/**
 * Trigger the Thanos Snap disintegration on the update modal.
 * Resolves once the modal has completely turned to dust.
 */
export function triggerThanosSnap(modalEl, cardEl, backdropEl) {
  return new Promise((resolve) => {
    if (!modalEl || !cardEl) {
      resolve();
      return;
    }

    const rect = cardEl.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) {
      resolve();
      return;
    }

    playSnapSound();

    // Build particles before hiding/masking the card
    const particles = buildParticlesFromCard(cardEl, rect);

    // Create full-viewport FX canvas
    const canvas = document.createElement('canvas');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    canvas.className = 'thanos-snap-canvas';
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    // Brief golden snap flash + micro-shake on the card
    modalEl.classList.add('is-snapping');
    cardEl.classList.add('snap-shaking');

    const totalDuration = 1.38; // seconds
    const startTime = performance.now();

    function frame(now) {
      const elapsed = (now - startTime) / 1000;

      ctx.clearRect(0, 0, vw, vh);

      // 1. Golden snap shockwave flash in first 160ms
      if (elapsed < 0.18) {
        const flashAlpha = (1 - elapsed / 0.18) * 0.42;
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        const radius = Math.max(rect.width, rect.height) * (0.55 + elapsed * 2.2);
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        grad.addColorStop(0, `rgba(255, 232, 165, ${flashAlpha})`);
        grad.addColorStop(0.5, `rgba(232, 178, 72, ${flashAlpha * 0.45})`);
        grad.addColorStop(1, 'rgba(232, 178, 72, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, vw, vh);
      }

      // 2. Sweep diagonal feathered mask across the DOM card (from right-top to left-bottom)
      //    so the solid card visibly crumbles right behind the particle front!
      const maskProgress = Math.min(1, Math.max(0, (elapsed - 0.04) / 0.62));
      if (maskProgress >= 1) {
        cardEl.style.opacity = '0';
      } else {
        // Gradient goes from bottom-left (opaque) to top-right (transparent)
        const cut = (1 - maskProgress) * 135 - 15; // 120% -> -15%
        const feather = cut + 24;
        const maskValue = `linear-gradient(65deg, rgba(0,0,0,1) ${cut}%, rgba(0,0,0,0) ${feather}%)`;
        cardEl.style.webkitMaskImage = maskValue;
        cardEl.style.maskImage = maskValue;
        cardEl.style.opacity = String(Math.max(0, 1 - maskProgress * 0.35));
      }

      // Fade out modal backdrop smoothly as dust disperses
      if (backdropEl) {
        const bgFade = Math.min(1, Math.max(0, (elapsed - 0.15) / 0.95));
        backdropEl.style.opacity = String(1 - bgFade);
      }

      // 3. Update & render drifting ash particles
      let aliveCount = 0;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const age = elapsed - p.delay;
        if (age < 0) {
          aliveCount++;
          continue;
        }
        const t = age / p.life;
        if (t >= 1) continue;

        aliveCount++;
        const easeIn = t * t;
        const driftX = p.vx * (t * 0.45 + easeIn * 0.95) + Math.sin(age * p.swirlFreq + p.swirlPhase) * p.swirlAmp * t;
        const driftY = p.vy * (t * 0.5 + easeIn * 0.85) + Math.cos(age * p.swirlFreq * 0.8 + p.swirlPhase) * (p.swirlAmp * 0.45) * t;

        const curX = p.x + driftX;
        const curY = p.y + driftY;

        // Smooth fade-in right as the particle detaches, then fade out to nothing
        const fadeIn = Math.min(1, age / 0.06);
        const fadeOut = Math.pow(1 - t, 1.45);
        const alpha = fadeIn * fadeOut;

        // Gradually turn colored pixels toward dusty ash grey as they float away
        const ashMix = p.isEmber ? t * 0.25 : Math.min(0.85, t * 1.15);
        const lum = p.r * 0.3 + p.g * 0.59 + p.b * 0.11;
        const cr = Math.round(p.r * (1 - ashMix) + (lum * 0.72 + 20) * ashMix);
        const cg = Math.round(p.g * (1 - ashMix) + (lum * 0.68 + 16) * ashMix);
        const cb = Math.round(p.b * (1 - ashMix) + (lum * 0.62 + 12) * ashMix);

        const curSize = p.size * (1 - t * 0.55);

        ctx.save();
        ctx.translate(curX, curY);
        ctx.rotate(p.angle + p.vAngle * age);
        ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${alpha.toFixed(3)})`;
        ctx.fillRect(-curSize * 0.5, -curSize * p.aspect * 0.5, curSize, curSize * p.aspect);
        ctx.restore();
      }

      if (elapsed < totalDuration && aliveCount > 0) {
        requestAnimationFrame(frame);
      } else {
        canvas.remove();
        modalEl.classList.remove('is-snapping');
        cardEl.classList.remove('snap-shaking');
        resetCardSnapStyles(cardEl, backdropEl);
        resolve();
      }
    }

    requestAnimationFrame(frame);
  });
}

export function resetCardSnapStyles(cardEl, backdropEl) {
  if (cardEl) {
    cardEl.style.webkitMaskImage = '';
    cardEl.style.maskImage = '';
    cardEl.style.opacity = '';
  }
  if (backdropEl) {
    backdropEl.style.opacity = '';
  }
}

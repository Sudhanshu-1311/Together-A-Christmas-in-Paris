import * as THREE from 'three';

/**
 * Generates a tileable Parisian cobblestone plaza albedo + grayscale bump map.
 */
export function createCobblestoneTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Dreamy lavender-tinted twilight mortar base (matches anime Paris reference palette)
  ctx.fillStyle = '#5e5676';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#252525';
  bCtx.fillRect(0, 0, size, size);

  const rows = 12;
  const cols = 8;
  const cellH = size / rows;
  const cellW = size / cols;

  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cellW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cellW + offset + 3;
      const y = r * cellH + 3;
      const w = cellW - 6;
      const h = cellH - 6;

      const base = 132 + Math.floor(rand() * 34);
      const rose = Math.floor(rand() * 18);
      const lav = Math.floor(rand() * 16);
      ctx.fillStyle = `rgb(${base + rose}, ${base + 4}, ${base + 18 + lav})`;

      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 6);
      ctx.fill();

      // Soft warm specular bevel along top edge
      if (rand() > 0.35) {
        ctx.fillStyle = 'rgba(255, 240, 246, 0.28)';
        ctx.beginPath();
        ctx.roundRect(x + 2, y + 2, w - 4, h * 0.32, 4);
        ctx.fill();
      }

      const bVal = 175 + Math.floor(rand() * 65);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.beginPath();
      bCtx.roundRect(x, y, w, h, 6);
      bCtx.fill();
    }
  }

  // Soft pastel snow wisps & warm light fleck settled in cobble joints
  for (let i = 0; i < 42; i++) {
    const sx = rand() * size;
    const sy = rand() * size;
    const sr = 10 + rand() * 26;
    const grad = ctx.createRadialGradient(sx, sy, 2, sx, sy, sr);
    grad.addColorStop(0, 'rgba(248, 240, 255, 0.35)');
    grad.addColorStop(1, 'rgba(248, 240, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(9, 9);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(9, 9);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Soft dreamy anime winter snowfield texture with lavender-periwinkle twilight bounce & pearly drifts.
 */
export function createSnowGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#dddaf0';
  ctx.fillRect(0, 0, size, size);

  let seed = 8821;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 72; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 34;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    const kind = rand();
    grad.addColorStop(
      0,
      kind > 0.55
        ? 'rgba(255,250,255,0.52)'
        : kind > 0.25
          ? 'rgba(190,185,232,0.34)'
          : 'rgba(245,212,230,0.22)',
    );
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 24);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates a soft circular contact shadow disc texture for grounded actors & props.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(6, 12, 28, 0.72)');
  grad.addColorStop(0.55, 'rgba(6, 12, 28, 0.34)');
  grad.addColorStop(1, 'rgba(6, 12, 28, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let sharedContactShadowTex: THREE.CanvasTexture | null = null;
export function getSharedContactShadowTexture(): THREE.CanvasTexture {
  if (!sharedContactShadowTex) {
    sharedContactShadowTex = createContactShadowTexture();
  }
  return sharedContactShadowTex;
}

/**
 * Generates a soft circular snowflake sprite texture.
 */
export function createSnowflakeTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.45, 'rgba(235, 244, 255, 0.85)');
  grad.addColorStop(1, 'rgba(220, 235, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an expressive anime character face texture mapped onto the front of the head sphere.
 * Supports live facial expressions: neutral, happy, shy, shocked, and romantic.
 */
export function createAnimeFaceTexture(options: {
  skinHex: string;
  eyeHex: string;
  role: 'BOYFRIEND' | 'GIRLFRIEND';
  expression?: 'neutral' | 'happy' | 'shy' | 'shocked' | 'romantic' | 'dizzy';
  size?: number;
}): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const targetSize = options.size ?? 512;
  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d')!;
  if (targetSize !== 1024) {
    ctx.scale(targetSize / 1024, targetSize / 1024);
  }

  const expr = options.expression ?? 'neutral';

  // Soft anime skin base with subtle peachy gradient under chin/brow
  const skinGrad = ctx.createLinearGradient(0, 0, 0, h);
  skinGrad.addColorStop(0, options.skinHex);
  skinGrad.addColorStop(0.65, options.skinHex);
  skinGrad.addColorStop(1, '#f4d2c6');
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, w, h);

  const isGirl = options.role === 'GIRLFRIEND';
  const cx = w * 0.5;
  const eyeY = h * 0.54;
  const eyeOffsetX = isGirl ? 82 : 84;
  const eyeW = isGirl ? 56 : 48;
  const eyeH = isGirl ? 68 : 52;

  // Soft anime cheek blush + delicate diagonal blush strokes (amplified for shy/romantic/happy!)
  const blushBoost = expr === 'shy' ? 1.85 : expr === 'romantic' ? 1.5 : expr === 'happy' ? 1.25 : 1.0;
  for (const dir of [-1, 1]) {
    const bx = cx + dir * (eyeOffsetX + 24);
    const by = eyeY + 74;
    const radius = expr === 'shy' ? 76 : 58;
    const blush = ctx.createRadialGradient(bx, by, 4, bx, by, radius);
    const baseAlpha = (isGirl ? 0.48 : 0.3) * blushBoost;
    blush.addColorStop(0, `rgba(248, 108, 140, ${Math.min(0.86, baseAlpha)})`);
    blush.addColorStop(1, 'rgba(248, 126, 152, 0)');
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.arc(bx, by, radius, 0, Math.PI * 2);
    ctx.fill();

    // Cute anime blush lines (extra prominent on shy & romantic)
    const lineAlpha = Math.min(0.88, (isGirl ? 0.45 : 0.28) * blushBoost);
    ctx.strokeStyle = `rgba(232, 74, 114, ${lineAlpha})`;
    ctx.lineWidth = expr === 'shy' ? 4.5 : 3;
    ctx.lineCap = 'round';
    const lineCount = expr === 'shy' ? 2 : 1;
    for (let k = -lineCount; k <= lineCount; k++) {
      ctx.beginPath();
      ctx.moveTo(bx + k * 14 - 5, by + 8);
      ctx.lineTo(bx + k * 14 + 5, by - 8);
      ctx.stroke();
    }
  }

  // Expressive high-detail Anime Eyes per expression
  for (const dir of [-1, 1]) {
    const ex = cx + dir * eyeOffsetX;

    if (expr === 'happy') {
      // Joyful curved anime smiling eyes (^ ^)
      ctx.strokeStyle = '#24141b';
      ctx.lineWidth = isGirl ? 14 : 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - eyeW + 4, eyeY + 12);
      ctx.quadraticCurveTo(ex, eyeY - eyeH * 0.72, ex + eyeW - 4, eyeY + 12);
      ctx.stroke();

      // Joyful raised brows
      ctx.strokeStyle = isGirl ? '#4c2c26' : '#2a1d20';
      ctx.lineWidth = isGirl ? 7 : 9;
      ctx.beginPath();
      ctx.moveTo(ex - eyeW + 8, eyeY - eyeH - 28);
      ctx.quadraticCurveTo(ex, eyeY - eyeH - 46, ex + eyeW - 8, eyeY - eyeH - 28);
      ctx.stroke();
      continue;
    }

    if (expr === 'dizzy') {
      // Classic anime dizzy spiral eyes (@ @) for snowball chakkar!
      ctx.fillStyle = '#fffdfe';
      ctx.beginPath();
      ctx.arc(ex, eyeY, eyeW * 0.92, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#251822';
      ctx.lineWidth = 8.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let step = 0; step <= 44; step++) {
        const theta = step * 0.42 * dir;
        const r = 4 + (step / 44) * (eyeW * 0.78);
        const sx = ex + Math.cos(theta) * r;
        const sy = eyeY + Math.sin(theta) * r;
        if (step === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      // Wobbly dizzy brows
      ctx.strokeStyle = isGirl ? '#4c2c26' : '#2a1d20';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(ex - eyeW + 8, eyeY - eyeH - 24);
      ctx.quadraticCurveTo(ex, eyeY - eyeH - 8, ex + eyeW - 8, eyeY - eyeH - 34);
      ctx.stroke();
      continue;
    }

    const curEyeH = expr === 'shocked' ? eyeH * 1.18 : expr === 'romantic' ? eyeH * 0.84 : eyeH;
    const pupilShiftX = expr === 'shy' ? 14 : 0;

    // Soft sclera
    ctx.fillStyle = '#fffdfe';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, eyeW, curEyeH * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle upper eye shadow across top of sclera
    ctx.fillStyle = 'rgba(145, 130, 165, 0.24)';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY - curEyeH * 0.35, eyeW * 0.94, curEyeH * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Multi-stop luminous anime iris gradient
    const irisScale = expr === 'shocked' ? 0.56 : 0.76;
    const irisGrad = ctx.createLinearGradient(ex, eyeY - curEyeH * 0.72, ex, eyeY + curEyeH * 0.75);
    irisGrad.addColorStop(0, '#1e1218');
    irisGrad.addColorStop(0.28, '#3d2224');
    irisGrad.addColorStop(0.62, options.eyeHex);
    irisGrad.addColorStop(0.92, isGirl ? '#f7ba8c' : '#9c6c56');
    irisGrad.addColorStop(1, '#ffebd2');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(ex + pupilShiftX, eyeY + 4, eyeW * irisScale, curEyeH * (irisScale + 0.04), 0, 0, Math.PI * 2);
    ctx.fill();

    // Deep glossy pupil (tiny & contracted on shocked!)
    const pupilScale = expr === 'shocked' ? 0.22 : 0.35;
    ctx.fillStyle = '#1b1116';
    ctx.beginPath();
    ctx.ellipse(ex + pupilShiftX, eyeY + 2, eyeW * pupilScale, curEyeH * (pupilScale + 0.04), 0, 0, Math.PI * 2);
    ctx.fill();

    // Luminous lower iris crescent glow
    ctx.fillStyle =
      expr === 'romantic'
        ? 'rgba(255, 180, 210, 0.78)'
        : isGirl
          ? 'rgba(255, 224, 178, 0.65)'
          : 'rgba(220, 185, 165, 0.48)';
    ctx.beginPath();
    ctx.ellipse(ex + pupilShiftX, eyeY + curEyeH * 0.34, eyeW * 0.42, curEyeH * 0.2, 0, 0, Math.PI);
    ctx.fill();

    // Crisp anime starlight specular catchlights (pink heart catchlight on romantic!)
    ctx.fillStyle = expr === 'romantic' ? '#ffe0ee' : '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex + pupilShiftX - dir * 14, eyeY - 16, 15, 13, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + pupilShiftX + dir * 16, eyeY + 18, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex + pupilShiftX + dir * 10, eyeY - 24, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Thick sculpted upper anime eyelash
    ctx.strokeStyle = '#24141b';
    ctx.lineWidth = isGirl ? 13 : 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - eyeW - 5, eyeY - 8);
    ctx.quadraticCurveTo(ex, eyeY - curEyeH - 12, ex + eyeW + 9, eyeY - 6);
    ctx.stroke();

    // Double-eyelid crease line
    ctx.strokeStyle = 'rgba(92, 54, 52, 0.55)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(ex - eyeW * 0.75, eyeY - curEyeH - 16);
    ctx.quadraticCurveTo(ex, eyeY - curEyeH - 28, ex + eyeW * 0.78, eyeY - curEyeH - 15);
    ctx.stroke();

    // Thin lower lash accent
    ctx.strokeStyle = 'rgba(54, 32, 36, 0.58)';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(ex - eyeW * 0.55, eyeY + curEyeH * 0.76);
    ctx.quadraticCurveTo(ex, eyeY + curEyeH * 0.88, ex + eyeW * 0.55, eyeY + curEyeH * 0.76);
    ctx.stroke();

    // Expressive eyebrows per mood
    ctx.strokeStyle = isGirl ? '#4c2c26' : '#2a1d20';
    ctx.lineWidth = isGirl ? 7 : 9;
    ctx.beginPath();
    if (expr === 'shocked') {
      ctx.moveTo(ex - eyeW + 4, eyeY - curEyeH - 52);
      ctx.quadraticCurveTo(ex, eyeY - curEyeH - 74, ex + eyeW - 4, eyeY - curEyeH - 50);
    } else if (expr === 'shy') {
      // Soft upturned inner worry/shy brows
      ctx.moveTo(ex - dir * (eyeW - 6), eyeY - curEyeH - 52);
      ctx.quadraticCurveTo(ex, eyeY - curEyeH - 42, ex + dir * (eyeW - 6), eyeY - curEyeH - 34);
    } else {
      ctx.moveTo(ex - eyeW + 4, eyeY - curEyeH - 40);
      ctx.quadraticCurveTo(ex, eyeY - curEyeH - 52, ex + eyeW - 4, eyeY - curEyeH - 38);
    }
    ctx.stroke();
  }

  // Classic anime sweatdrop on temple when shocked!
  if (expr === 'shocked') {
    const sx = cx + eyeOffsetX + 94;
    const sy = eyeY - 82;
    ctx.fillStyle = '#92d8ff';
    ctx.strokeStyle = '#3b7cb8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 34);
    ctx.bezierCurveTo(sx + 22, sy, sx + 22, sy + 24, sx, sy + 28);
    ctx.bezierCurveTo(sx - 22, sy + 24, sx - 22, sy, sx, sy - 34);
    ctx.fill();
    ctx.stroke();
  }

  // Tiny anime nose dot
  ctx.fillStyle = 'rgba(182, 120, 106, 0.62)';
  ctx.beginPath();
  ctx.ellipse(cx, eyeY + 72, 4, 6, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Expressive anime mouth per mood
  ctx.strokeStyle = '#a84f5c';
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  if (expr === 'happy') {
    // Open joyful D-smile
    ctx.fillStyle = '#e56f82';
    ctx.beginPath();
    ctx.moveTo(cx - 38, eyeY + 114);
    ctx.quadraticCurveTo(cx, eyeY + 108, cx + 38, eyeY + 114);
    ctx.quadraticCurveTo(cx, eyeY + 166, cx - 38, eyeY + 114);
    ctx.fill();
    ctx.stroke();
  } else if (expr === 'shocked') {
    // Surprised open O mouth
    ctx.fillStyle = '#d96277';
    ctx.beginPath();
    ctx.ellipse(cx, eyeY + 132, 22, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expr === 'dizzy') {
    // Wobbly dazed anime squiggle mouth
    ctx.beginPath();
    ctx.moveTo(cx - 32, eyeY + 130);
    ctx.quadraticCurveTo(cx - 16, eyeY + 114, cx, eyeY + 130);
    ctx.quadraticCurveTo(cx + 16, eyeY + 146, cx + 32, eyeY + 128);
    ctx.stroke();
  } else if (expr === 'shy') {
    // Cute tiny flustered wavy mouth
    ctx.beginPath();
    ctx.moveTo(cx - 20, eyeY + 124);
    ctx.quadraticCurveTo(cx - 8, eyeY + 116, cx, eyeY + 124);
    ctx.quadraticCurveTo(cx + 8, eyeY + 132, cx + 20, eyeY + 122);
    ctx.stroke();
  } else if (expr === 'romantic') {
    // Warm tender smile with rosy gloss
    ctx.beginPath();
    ctx.moveTo(cx - 30, eyeY + 116);
    ctx.quadraticCurveTo(cx, eyeY + 144, cx + 30, eyeY + 116);
    ctx.stroke();
    ctx.fillStyle = 'rgba(245, 114, 146, 0.45)';
    ctx.beginPath();
    ctx.ellipse(cx, eyeY + 132, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Sweet neutral anime smile
    ctx.beginPath();
    ctx.moveTo(cx - 32, eyeY + 118);
    ctx.quadraticCurveTo(cx, eyeY + 142, cx + 32, eyeY + 118);
    ctx.stroke();
    if (isGirl) {
      ctx.fillStyle = 'rgba(242, 134, 154, 0.35)';
      ctx.beginPath();
      ctx.ellipse(cx, eyeY + 132, 18, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an anime-inspired Parisian Haussmann building facade texture with cream limestone,
 * warm glowing windows, wrought-iron Juliet balconies, and cozy ground-floor shopfronts.
 */
export function createParisFacadeTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Warm Haussmann limestone base with gentle vertical ambient occlusion
  const wallGrad = ctx.createLinearGradient(0, 0, 0, h);
  wallGrad.addColorStop(0, '#c7baa7');
  wallGrad.addColorStop(0.75, '#b6a793');
  wallGrad.addColorStop(1, '#8c7e6f');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle stone block courses
  ctx.strokeStyle = 'rgba(72, 62, 54, 0.18)';
  ctx.lineWidth = 1.5;
  for (let y = 0; y < h; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Ornate horizontal string-course moldings between floors
  for (let y = 84; y < h; y += 92) {
    ctx.fillStyle = '#ddd2c1';
    ctx.fillRect(0, y, w, 7);
    ctx.fillStyle = 'rgba(42, 38, 52, 0.25)';
    ctx.fillRect(0, y + 7, w, 3);
  }

  let seed = 1091;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Upper 4 residential stories with arched Parisian windows, shutters & wrought-iron balconies
  for (let row = 0; row < 4; row++) {
    const wy = 18 + row * 92;
    for (let col = 0; col < 4; col++) {
      const wx = 26 + col * 124;
      const lit = rand() > 0.22;

      // Stone window surround
      ctx.fillStyle = '#dfd4c4';
      ctx.fillRect(wx - 6, wy - 5, 76, 66);

      // Decorative shutters
      ctx.fillStyle = '#384b5c';
      ctx.fillRect(wx - 16, wy - 2, 12, 60);
      ctx.fillRect(wx + 68, wy - 2, 12, 60);

      // Window glass gradient (warm golden candle glow vs twilight blue)
      const winGrad = ctx.createLinearGradient(wx, wy, wx, wy + 56);
      if (lit) {
        winGrad.addColorStop(0, '#ffdf9a');
        winGrad.addColorStop(0.65, '#f4b75d');
        winGrad.addColorStop(1, '#cf873c');
      } else {
        winGrad.addColorStop(0, '#2c3957');
        winGrad.addColorStop(1, '#1d253b');
      }
      ctx.fillStyle = winGrad;
      ctx.fillRect(wx, wy, 64, 56);

      // Mullion crossbars
      ctx.strokeStyle = '#3b3230';
      ctx.lineWidth = 3;
      ctx.strokeRect(wx, wy, 64, 56);
      ctx.beginPath();
      ctx.moveTo(wx + 32, wy);
      ctx.lineTo(wx + 32, wy + 56);
      ctx.moveTo(wx, wy + 26);
      ctx.lineTo(wx + 64, wy + 26);
      ctx.stroke();

      // Wrought-iron Juliet balcony rail along bottom of window
      ctx.strokeStyle = '#1f2630';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(wx - 4, wy + 38, 72, 20);
      for (let bx = wx + 6; bx < wx + 64; bx += 10) {
        ctx.beginPath();
        ctx.moveTo(bx, wy + 38);
        ctx.lineTo(bx, wy + 58);
        ctx.stroke();
      }
    }
  }

  // Ground-floor warm Parisian boutique shopfronts
  ctx.fillStyle = '#2d3b4d';
  ctx.fillRect(0, 392, w, 120);
  for (let col = 0; col < 2; col++) {
    const sx = 24 + col * 246;
    const shopGrad = ctx.createLinearGradient(sx, 408, sx, 504);
    shopGrad.addColorStop(0, '#ffe3a3');
    shopGrad.addColorStop(1, '#e89d4c');
    ctx.fillStyle = shopGrad;
    ctx.fillRect(sx, 408, 214, 92);
    ctx.strokeStyle = '#d9b56a';
    ctx.lineWidth = 4;
    ctx.strokeRect(sx, 408, 214, 92);
    // Warm shopfront awning stripe
    ctx.fillStyle = col === 0 ? '#9c2437' : '#1e5c45';
    ctx.fillRect(sx - 4, 396, 222, 18);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Generates warm Parisian cream limestone ashlar stone blocks for the Private House & townhouses.
 */
export function createLimestoneAshlarTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#dfd4c2';
  ctx.fillRect(0, 0, size, size);

  let seed = 3317;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const rows = 10;
  const cols = 4;
  const rh = size / rows;
  const cw = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + offset;
      const y = r * rh;
      const v = Math.floor(rand() * 14) - 7;
      ctx.fillStyle = `rgb(${224 + v}, ${213 + v}, ${195 + v})`;
      ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
      // Soft top highlight & bottom bevel (anime painterly stone finish)
      ctx.fillStyle = 'rgba(255, 250, 240, 0.28)';
      ctx.fillRect(x + 2, y + 2, cw - 4, 5);
      ctx.fillStyle = 'rgba(110, 96, 82, 0.22)';
      ctx.fillRect(x + 2, y + rh - 5, cw - 4, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates authentic Parisian zinc-slate mansard roof shingle texture with frost dusting.
 */
export function createSlateRoofTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2c384e';
  ctx.fillRect(0, 0, size, size);

  let seed = 9187;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const rows = 8;
  const cols = 6;
  const rh = size / rows;
  const cw = size / cols;

  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + off;
      const y = r * rh;
      const tone = 44 + Math.floor(rand() * 20);
      ctx.fillStyle = `rgb(${tone}, ${tone + 10}, ${tone + 28})`;
      ctx.fillRect(x + 1.5, y + 1.5, cw - 3, rh - 3);
      // Light snow frost along shingle edge
      if (rand() > 0.45) {
        ctx.fillStyle = 'rgba(225, 238, 255, 0.22)';
        ctx.fillRect(x + 2, y + rh - 6, cw - 4, 4);
      }
      ctx.strokeStyle = 'rgba(18, 24, 36, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 1, y + 1, cw - 2, rh - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates warm honey-oak wood plank floor texture for the Private House interior.
 */
export function createHardwoodPlankTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8b5d3b';
  ctx.fillRect(0, 0, size, size);

  let seed = 5501;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const planks = 8;
  const ph = size / planks;
  for (let p = 0; p < planks; p++) {
    const y = p * ph;
    const v = Math.floor(rand() * 24) - 12;
    ctx.fillStyle = `rgb(${144 + v}, ${96 + Math.floor(v * 0.7)}, ${60 + Math.floor(v * 0.5)})`;
    ctx.fillRect(0, y + 1, size, ph - 2);
    // Subtle wood grain lines
    ctx.fillStyle = 'rgba(65, 38, 20, 0.16)';
    for (let g = 0; g < 3; g++) {
      ctx.fillRect(0, y + 5 + g * 9, size, 1.5);
    }
    // Plank vertical seam
    const seamX = Math.floor(rand() * size);
    ctx.fillStyle = 'rgba(48, 28, 14, 0.45)';
    ctx.fillRect(seamX, y, 2, ph);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates an ornate Parisian crimson-and-gold woven parlor carpet texture.
 */
export function createParisianRugTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Soft cream-lavender modern anime living room rug (matches reference board interior)
  ctx.fillStyle = '#ddd6df';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#c4b8cb';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, w - 24, h - 24);
  ctx.strokeStyle = '#f2edf5';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  // Subtle soft woven stripes
  ctx.fillStyle = 'rgba(170, 152, 182, 0.16)';
  for (let y = 34; y < h - 34; y += 16) {
    ctx.fillRect(28, y, w - 56, 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a warm animated-looking anime snowy Paris illustration for the Living Room TV.
 */
export function createWinterTvSceneTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 144;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#1c1d52');
  sky.addColorStop(0.55, '#594b92');
  sky.addColorStop(1, '#f0a6a8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#fff5dc';
  ctx.beginPath();
  ctx.arc(198, 34, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e5dff2';
  ctx.fillRect(0, 108, w, 36);

  // Golden glowing Eiffel silhouette on TV
  ctx.fillStyle = '#ffd57a';
  ctx.beginPath();
  ctx.moveTo(128, 20);
  ctx.lineTo(148, 112);
  ctx.lineTo(108, 112);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 36; i++) {
    ctx.beginPath();
    ctx.arc((i * 37) % w, (i * 23) % 105, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a 4-band anime cel-shading gradient map for MeshToonMaterial.
 */
export function createAnimeToonGradient(): THREE.DataTexture {
  const data = new Uint8Array([
    132, 132, 132, 255,
    182, 182, 182, 255,
    228, 228, 228, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

let sharedToonGradTex: THREE.DataTexture | null = null;
export function getSharedAnimeToonGradient(): THREE.DataTexture {
  if (!sharedToonGradTex) {
    sharedToonGradTex = createAnimeToonGradient();
  }
  return sharedToonGradTex;
}

/**
 * Generates a soft additive radial bloom/halo texture for streetlamps, Eiffel sparkles, and Christmas lights.
 */
export function createGlowHaloTexture(
  coreColor = 'rgba(255, 245, 210, 0.95)',
  midColor = 'rgba(255, 188, 92, 0.42)',
  outerColor = 'rgba(255, 140, 110, 0)',
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, coreColor);
  grad.addColorStop(0.28, midColor);
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a warm golden ground light-pool decal placed beneath streetlamps and house windows.
 */
export function createLightPoolTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 214, 132, 0.46)');
  grad.addColorStop(0.48, 'rgba(255, 178, 98, 0.22)');
  grad.addColorStop(1, 'rgba(255, 165, 92, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}



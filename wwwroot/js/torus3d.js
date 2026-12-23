const MOOD_PALETTES = {
  idle: { primary: [217, 79, 43], secondary: [36, 104, 133], rim: [255, 248, 236] },
  win: { primary: [23, 120, 88], secondary: [52, 211, 153], rim: [255, 252, 240] },
  lose: { primary: [191, 45, 71], secondary: [217, 79, 43], rim: [255, 240, 242] },
  draw: { primary: [36, 104, 133], secondary: [100, 149, 200], rim: [255, 255, 255] },
};

export function createTorusStage(canvas) {
  if (!canvas) return { setMood() { }, pulse() { } };
  const ctx = canvas.getContext("2d");
  if (!ctx) return { setMood() { }, pulse() { } };

  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
  let mood = "idle";
  let spinBoost = 0;
  let targetMouseX = 0;
  let targetMouseY = 0;
  let mouseX = 0;
  let mouseY = 0;
  let rotX = 0.65;
  let rotY = 0.25;

  const U_SEG = 28;
  const V_SEG = 16;
  const R = 1.18;
  const r = 0.48;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(120, Math.round(rect.width * dpr));
    const h = Math.max(120, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  window.addEventListener("pointermove", (e) => {
    targetMouseX = (e.clientX / window.innerWidth - 0.5) * 0.7;
    targetMouseY = (e.clientY / window.innerHeight - 0.5) * 0.7;
  }, { passive: true });

  function project(x, y, z, cx, cy, scale) {
    const camDist = 4.3;
    const persp = camDist / (camDist - z);
    return {
      sx: cx + x * scale * persp,
      sy: cy + y * scale * persp,
      z,
      persp,
    };
  }

  function rotatePoint(x, y, z, ax, ay) {

    const cosX = Math.cos(ax), sinX = Math.sin(ax);
    const y1 = y * cosX - z * sinX;
    const z1 = y * sinX + z * cosX;
    const cosY = Math.cos(ay), sinY = Math.sin(ay);
    const x2 = x * cosY + z1 * sinY;
    const z2 = -x * sinY + z1 * cosY;
    return [x2, y1, z2];
  }

  function drawFrame() {
    resize();
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    mouseX += (targetMouseX - mouseX) * 0.06;
    mouseY += (targetMouseY - mouseY) * 0.06;

    if (!reducedMotion) {
      rotY += 0.011 + spinBoost;
      rotX += 0.0045 + spinBoost * 0.4;
      spinBoost *= 0.92;
    }

    const ax = rotX + mouseY * 0.85;
    const ay = rotY + mouseX * 0.85;
    const cx = w / 2;
    const cy = h / 2;
    const scale = Math.min(w, h) * 0.255;

    const palette = MOOD_PALETTES[mood] || MOOD_PALETTES.idle;

    const quads = [];
    for (let i = 0; i < U_SEG; i++) {
      const u0 = (i / U_SEG) * Math.PI * 2;
      const u1 = ((i + 1) / U_SEG) * Math.PI * 2;
      for (let j = 0; j < V_SEG; j++) {
        const v0 = (j / V_SEG) * Math.PI * 2;
        const v1 = ((j + 1) / V_SEG) * Math.PI * 2;

        const pts = [
          [u0, v0],
          [u1, v0],
          [u1, v1],
          [u0, v1],
        ].map(([u, v]) => {
          const cu = Math.cos(u), su = Math.sin(u);
          const cv = Math.cos(v), sv = Math.sin(v);
          const px = (R + r * cv) * cu;
          const py = (R + r * cv) * su;
          const pz = r * sv;
          const [rx, ry, rz] = rotatePoint(px, py, pz, ax, ay);
          return { rx, ry, rz, proj: project(rx, ry, rz, cx, cy, scale) };
        });

        const uc = (u0 + u1) * 0.5;
        const vc = (v0 + v1) * 0.5;
        const nx0 = Math.cos(vc) * Math.cos(uc);
        const ny0 = Math.cos(vc) * Math.sin(uc);
        const nz0 = Math.sin(vc);
        const [nx, ny, nz] = rotatePoint(nx0, ny0, nz0, ax, ay);

        if (nz <= -0.18) continue;

        const avgZ = (pts[0].rz + pts[1].rz + pts[2].rz + pts[3].rz) * 0.25;

        const l1 = Math.max(0, nx * -0.45 + ny * -0.55 + nz * 0.7);
        const l2 = Math.max(0, nx * 0.65 + ny * 0.35 + nz * 0.66);
        const spec = Math.pow(Math.max(0, nz * 0.85 - ny * 0.35 - nx * 0.25), 14);

        const mix = 0.5 + 0.5 * Math.sin(uc * 2 + vc);
        const cR = Math.min(255, Math.round(
          42 +
          palette.primary[0] * l1 * 0.72 +
          palette.secondary[0] * l2 * 0.45 +
          palette.rim[0] * spec * 0.65 +
          mix * 14
        ));
        const cG = Math.min(255, Math.round(
          38 +
          palette.primary[1] * l1 * 0.72 +
          palette.secondary[1] * l2 * 0.45 +
          palette.rim[1] * spec * 0.65
        ));
        const cB = Math.min(255, Math.round(
          36 +
          palette.primary[2] * l1 * 0.72 +
          palette.secondary[2] * l2 * 0.45 +
          palette.rim[2] * spec * 0.65
        ));

        quads.push({
          pts,
          avgZ,
          fill: `rgba(${cR}, ${cG}, ${cB}, ${0.84 + Math.max(0, nz) * 0.14})`,
          stroke: `rgba(255, 250, 242, ${0.14 + spec * 0.35})`,
        });
      }
    }

    quads.sort((a, b) => a.avgZ - b.avgZ);

    for (let k = 0; k < quads.length; k++) {
      const q = quads[k];
      const p = q.pts;
      ctx.beginPath();
      ctx.moveTo(p[0].proj.sx, p[0].proj.sy);
      ctx.lineTo(p[1].proj.sx, p[1].proj.sy);
      ctx.lineTo(p[2].proj.sx, p[2].proj.sy);
      ctx.lineTo(p[3].proj.sx, p[3].proj.sy);
      ctx.closePath();
      ctx.fillStyle = q.fill;
      ctx.fill();
      ctx.strokeStyle = q.stroke;
      ctx.lineWidth = 0.75;
      ctx.stroke();
    }

    if (!reducedMotion) {
      requestAnimationFrame(drawFrame);
    }
  }

  requestAnimationFrame(drawFrame);

  return {
    setMood(nextMood) {
      mood = MOOD_PALETTES[nextMood] ? nextMood : "idle";
      if (reducedMotion) drawFrame();
    },
    pulse() {
      spinBoost = 0.14;
    },
  };
}

const MOVE_ACCENTS = [
  "#ff6b4a", // coral
  "#8b5cf6", // iris
  "#19e6a8", // mint
  "#54c7ff", // sky
  "#fbbf24", // gold
  "#f472b6", // pink
  "#2dd4bf", // teal
  "#818cf8", // indigo
  "#fb923c", // orange
];

let uidCounter = 0;

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getMoveAccent(name, index = 0) {
  const key = (name || "").trim().toLowerCase();
  if (key === "rock") return "#94a3b8";
  if (key === "paper") return "#54c7ff";
  if (key === "scissors") return "#ff4d6d";
  if (key === "lizard") return "#19e6a8";
  if (key === "spock") return "#8b5cf6";
  if (key === "fire") return "#ff6b4a";
  if (key === "osiris") return "#fbbf24";
  if (key === "borg") return "#2dd4bf";
  return MOVE_ACCENTS[(index + hashString(key)) % MOVE_ACCENTS.length];
}

export function getMoveIconSvg(name, size = 32) {
  const key = (name || "").trim().toLowerCase();
  const id = `g${++uidCounter}`;
  const accent = getMoveAccent(name);

  if (key === "rock") {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="${id}a" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#e2e8f0"/><stop offset="55%" stop-color="#64748b"/><stop offset="100%" stop-color="#334155"/>
        </linearGradient>
        <linearGradient id="${id}b" x1="8" y1="6" x2="20" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.7"/><stop offset="100%" stop-color="#94a3b8" stop-opacity="0.1"/>
        </linearGradient>
      </defs>
      <polygon points="8,26 4,16 10,6 22,5 28,13 25,24 16,28" fill="url(#${id}a)" stroke="rgba(255,255,255,0.28)" stroke-width="1"/>
      <polygon points="10,6 22,5 17,15 8,14" fill="url(#${id}b)"/>
      <polygon points="17,15 28,13 25,24 16,28" fill="rgba(15,23,42,0.35)"/>
    </svg>`;
  }

  if (key === "paper") {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="${id}p" x1="6" y1="3" x2="26" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#bae6fd"/><stop offset="55%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0284c7"/>
        </linearGradient>
      </defs>
      <path d="M8 4h11l6 6v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" fill="url(#${id}p)" stroke="rgba(255,255,255,0.35)" stroke-width="1"/>
      <path d="M19 4v6h6" fill="rgba(255,255,255,0.45)"/>
      <rect x="10" y="14" width="11" height="2" rx="1" fill="rgba(255,255,255,0.72)"/>
      <rect x="10" y="19" width="8" height="2" rx="1" fill="rgba(255,255,255,0.52)"/>
    </svg>`;
  }

  if (key === "scissors") {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="${id}s" x1="6" y1="4" x2="26" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#fda4af"/><stop offset="55%" stop-color="#fb7185"/><stop offset="100%" stop-color="#be123c"/>
        </linearGradient>
      </defs>
      <path d="M11 21 24 5.5c.8-1 2.3-.3 2 .9L19 20Z" fill="url(#${id}s)" stroke="rgba(255,255,255,0.35)" stroke-width="0.9"/>
      <path d="M21 21 8 5.5c-.8-1-2.3-.3-2 .9L13 20Z" fill="url(#${id}s)" stroke="rgba(255,255,255,0.35)" stroke-width="0.9"/>
      <circle cx="9.5" cy="23.5" r="4.2" fill="#1e1b2e" stroke="#fda4af" stroke-width="2.4"/>
      <circle cx="22.5" cy="23.5" r="4.2" fill="#1e1b2e" stroke="#fda4af" stroke-width="2.4"/>
      <circle cx="16" cy="16" r="1.6" fill="#fff"/>
    </svg>`;
  }

  if (key === "fire") {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="${id}f" x1="16" y1="3" x2="16" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#fde047"/><stop offset="45%" stop-color="#fb923c"/><stop offset="100%" stop-color="#dc2626"/>
        </linearGradient>
      </defs>
      <path d="M17 3c1 5.5 7 8 7 14.5A8 8 0 1 1 8 17.5c0-3.5 1.8-6.5 3.6-8.4.1 2.8 1.9 4.2 3.4 3.7-.7-3.4-.3-6.8 2-9.8Z" fill="url(#${id}f)" stroke="rgba(255,255,255,0.3)" stroke-width="1"/>
      <path d="M16 26.5a3.8 3.8 0 0 0 3.8-3.8c0-2.3-1.9-3.7-3.8-5.8-1.9 2.1-3.8 3.5-3.8 5.8a3.8 3.8 0 0 0 3.8 3.8Z" fill="#fef08a"/>
    </svg>`;
  }

  if (key === "osiris") {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="${id}o" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#fef08a"/><stop offset="55%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#92400e"/>
        </radialGradient>
      </defs>
      <circle cx="16" cy="11" r="5.5" fill="url(#${id}o)" stroke="rgba(255,255,255,0.4)" stroke-width="1.2"/>
      <circle cx="16" cy="11" r="2.2" fill="#0f172a"/>
      <path d="M16 16.5V28M10.5 21h11" stroke="url(#${id}o)" stroke-width="3" stroke-linecap="round"/>
      <path d="M5 13c3-5.5 19-5.5 22 0" stroke="#fde68a" stroke-width="1.6" stroke-linecap="round" opacity="0.75"/>
    </svg>`;
  }

  if (key === "borg") {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="${id}b1" x1="5" y1="5" x2="27" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#5eead4"/><stop offset="100%" stop-color="#0f766e"/>
        </linearGradient>
      </defs>
      <polygon points="16,4 27,10 16,16 5,10" fill="#99f6e4" opacity="0.9"/>
      <polygon points="5,10 16,16 16,28 5,22" fill="url(#${id}b1)"/>
      <polygon points="27,10 16,16 16,28 27,22" fill="#115e59"/>
      <circle cx="16" cy="16" r="2.5" fill="#ccfbf1"/>
    </svg>`;
  }

  const variant = hashString(key) % 4;
  const shapes = [
    `<polygon points="16,3 28,12 23,27 9,27 4,12" fill="url(#${id}v)" stroke="rgba(255,255,255,0.38)" stroke-width="1"/>
     <polygon points="16,3 28,12 16,16 4,12" fill="rgba(255,255,255,0.28)"/>`,
    `<circle cx="16" cy="16" r="11" fill="url(#${id}v)" stroke="rgba(255,255,255,0.38)" stroke-width="1"/>
     <ellipse cx="12.5" cy="11.5" rx="4.5" ry="2.5" transform="rotate(-25 12.5 11.5)" fill="rgba(255,255,255,0.42)"/>`,
    `<polygon points="16,3 27,16 16,29 5,16" fill="url(#${id}v)" stroke="rgba(255,255,255,0.38)" stroke-width="1"/>
     <polygon points="16,3 27,16 16,16" fill="rgba(255,255,255,0.28)"/>`,
    `<path d="M16 3l3.6 8.2L28 15l-8.4 3.8L16 27l-3.6-8.2L4 15l8.4-3.8L16 3Z" fill="url(#${id}v)" stroke="rgba(255,255,255,0.4)" stroke-width="1"/>`,
  ];

  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="${id}v" cx="32%" cy="28%" r="75%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.92"/>
        <stop offset="35%" stop-color="${accent}"/>
        <stop offset="100%" stop-color="#0f1021"/>
      </radialGradient>
    </defs>
    ${shapes[variant]}
  </svg>`;
}

export function renderRulesRing(container, moves, { size = 280, interactive = true } = {}) {
  if (!container) return;
  const n = moves.length;
  if (n < 3 || n % 2 === 0) {
    container.innerHTML = `<div class="text-xs text-slate-400 text-center py-8">Add an odd number of moves (≥ 3) to preview the nontransitive ring.</div>`;
    return;
  }

  const half = (n - 1) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.35;
  const nodeR = n <= 5 ? 20 : n <= 9 ? 15 : 11;
  const markerIdWin = `arrow-win-${Math.random().toString(36).slice(2, 7)}`;
  const markerIdLose = `arrow-lose-${Math.random().toString(36).slice(2, 7)}`;
  const markerIdIdle = `arrow-idle-${Math.random().toString(36).slice(2, 7)}`;

  const points = moves.map((name, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return {
      name,
      index: i,
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
      lx: cx + (radius + nodeR + 14) * Math.cos(angle),
      ly: cy + (radius + nodeR + 14) * Math.sin(angle),
      angle,
    };
  });

  const edges = [];
  for (let i = 0; i < n; i++) {
    for (let step = 1; step <= half; step++) {
      const target = (i - step + n) % n;
      edges.push({ from: i, to: target, step });
    }
  }

  const showAllEdges = n <= 7;
  const edgeSvg = edges
    .map((e) => {
      const p1 = points[e.from];
      const p2 = points[e.to];
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist;
      const uy = dy / dist;
      const x1 = p1.x + ux * (nodeR + 2);
      const y1 = p1.y + uy * (nodeR + 2);
      const x2 = p2.x - ux * (nodeR + 6);
      const y2 = p2.y - uy * (nodeR + 6);

      const defaultOpacity = showAllEdges ? (e.step === 1 ? 0.65 : 0.25) : e.step === 1 ? 0.55 : 0;
      const defaultStroke = e.step === 1 ? "#d94f2b" : "#7d7569";

      return `<line class="ring-edge" data-from="${e.from}" data-to="${e.to}" data-step="${e.step}"
        x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"
        stroke="${defaultStroke}" stroke-width="${e.step === 1 ? 1.8 : 1.1}" stroke-opacity="${defaultOpacity}"
        marker-end="url(#${markerIdIdle})" />`;
    })
    .join("");

  const labelFontSize = n <= 5 ? 11 : n <= 9 ? 9.5 : 8;
  const nodesSvg = points
    .map((p) => {
      const accent = getMoveAccent(p.name, p.index);
      const shortLabel = p.name.length > 9 ? p.name.slice(0, 8) + "…" : p.name;
      const textAnchor =
        Math.cos(p.angle) > 0.35 ? "start" : Math.cos(p.angle) < -0.35 ? "end" : "middle";
      const labelY = Math.sin(p.angle) > 0.7 ? p.ly + 4 : Math.sin(p.angle) < -0.7 ? p.ly : p.ly + 3;

      return `<g class="ring-node" data-node="${p.index}" tabindex="0" role="button" aria-label="${escapeAttr(p.name)} matchups">
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${nodeR}" fill="#fbf8f3" stroke="${accent}" stroke-width="2.2" />
        <text x="${p.x.toFixed(1)}" y="${(p.y + 3.5).toFixed(1)}" text-anchor="middle" fill="#1f1c18" font-size="${n <= 9 ? 10 : 8.5}" font-family="Bricolage Grotesque, sans-serif" font-weight="700">${p.index + 1}</text>
        <text x="${p.lx.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="${textAnchor}" fill="#1f1c18" font-size="${labelFontSize}" font-family="Plus Jakarta Sans, sans-serif" font-weight="600">${escapeHtml(shortLabel)}</text>
      </g>`;
    })
    .join("");

  container.innerHTML = `
    <svg viewBox="0 0 ${size} ${size}" class="w-full h-auto max-w-[320px] mx-auto select-none" role="img" aria-label="Nontransitive move dominance ring">
      <defs>
        <marker id="${markerIdIdle}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 1 L10 5 L0 9 z" fill="#94a3b8"/>
        </marker>
        <marker id="${markerIdWin}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
          <path d="M0 1 L10 5 L0 9 z" fill="#19e6a8"/>
        </marker>
        <marker id="${markerIdLose}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
          <path d="M0 1 L10 5 L0 9 z" fill="#ff4d6d"/>
        </marker>
      </defs>
      <circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="rgba(31,28,24,0.14)" stroke-dasharray="4 6" stroke-width="1.2"/>
      ${edgeSvg}
      ${nodesSvg}
    </svg>
    <p class="ring-caption text-[11px] text-[#575148] text-center mt-1">
      Hover a numbered node to highlight <span class="text-[#177858] font-semibold">beats</span> &amp; <span class="text-[#bf2d47] font-semibold">loses to</span>.
    </p>
  `;

  if (!interactive) return;

  const caption = container.querySelector(".ring-caption");
  const allEdges = container.querySelectorAll(".ring-edge");
  const defaultCaption = caption.innerHTML;

  function highlight(nodeIdx) {
    const moveName = moves[nodeIdx];
    const beats = [];
    const loses = [];
    for (let s = 1; s <= half; s++) {
      beats.push(moves[(nodeIdx - s + n) % n]);
      loses.push(moves[(nodeIdx + s) % n]);
    }

    allEdges.forEach((line) => {
      const from = Number(line.dataset.from);
      const to = Number(line.dataset.to);
      if (from === nodeIdx) {
        line.setAttribute("stroke", "#177858");
        line.setAttribute("stroke-width", "2.2");
        line.setAttribute("stroke-opacity", "0.95");
        line.setAttribute("marker-end", `url(#${markerIdWin})`);
      } else if (to === nodeIdx) {
        line.setAttribute("stroke", "#bf2d47");
        line.setAttribute("stroke-width", "2.2");
        line.setAttribute("stroke-opacity", "0.9");
        line.setAttribute("marker-end", `url(#${markerIdLose})`);
      } else {
        line.setAttribute("stroke-opacity", "0.08");
        line.setAttribute("stroke-width", "1");
      }
    });

    caption.innerHTML = `<span class="text-[#1f1c18] font-semibold">${escapeHtml(moveName)}</span>: <span class="text-[#177858] font-medium">beats</span> ${escapeHtml(beats.join(", "))} · <span class="text-[#bf2d47] font-medium">loses to</span> ${escapeHtml(loses.join(", "))}`;
  }

  function reset() {
    allEdges.forEach((line) => {
      const step = Number(line.dataset.step);
      const op = showAllEdges ? (step === 1 ? 0.65 : 0.25) : step === 1 ? 0.55 : 0;
      line.setAttribute("stroke", step === 1 ? "#d94f2b" : "#7d7569");
      line.setAttribute("stroke-width", step === 1 ? "1.8" : "1.1");
      line.setAttribute("stroke-opacity", String(op));
      line.setAttribute("marker-end", `url(#${markerIdIdle})`);
    });
    caption.innerHTML = defaultCaption;
  }

  container.querySelectorAll(".ring-node").forEach((node) => {
    const idx = Number(node.dataset.node);
    node.addEventListener("mouseenter", () => highlight(idx));
    node.addEventListener("focus", () => highlight(idx));
    node.addEventListener("mouseleave", reset);
    node.addEventListener("blur", reset);
  });
}

function escapeHtml(text) {
  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function escapeAttr(text) {
  return escapeHtml(text).replaceAll("'", "&#39;");
}

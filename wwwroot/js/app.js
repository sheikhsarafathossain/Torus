import { api } from "./api.js";
import { computeHmacSha256Hex, truncateHash } from "./crypto.js";
import { getMoveAccent, getMoveIconSvg, renderRulesRing } from "./ring.js";
import { createTorusStage } from "./torus3d.js";

const DEFAULT_MOVES = ["Rock", "Paper", "Scissors"];
const PRESETS = {
  classic: ["Rock", "Paper", "Scissors"],
  rpsls: ["Rock", "Spock", "Paper", "Lizard", "Scissors"],
  mythic: ["Osiris", "Fire", "Borg", "Valkyrie", "Phoenix", "Titan", "Nova"],
};

const LOCAL_FALLBACK_NAMES = [
  "Osiris", "Fire", "Borg", "Valkyrie", "Phoenix", "Kraken", "Nova", "Obsidian",
  "Zephyr", "Chronos", "Hydra", "Aegis", "Titan", "Echo", "Orion", "Vortex",
  "Cobalt", "Siren", "Phantom", "Pulse", "Mythos", "Atlas", "Nebula", "Solaris",
];

const state = {
  moves: [...DEFAULT_MOVES],
  pendingRound: null,
  lastRound: null,
  isBusy: false,
  draftMoves: [...DEFAULT_MOVES],
  dragIndex: null,
  aiStatus: { externalConfigured: false, model: "Local Solver", mode: "local-fallback" },
  toastTimer: null,
  torus: null,
};

const els = {
  torusCanvas: document.getElementById("torusCanvas"),
  headerMoveBadge: document.getElementById("headerMoveBadge"),
  pendingHmacText: document.getElementById("pendingHmacText"),
  hmacLabel: document.getElementById("hmacLabel"),
  copyPendingHmacBtn: document.getElementById("copyPendingHmacBtn"),
  verifyLastBtn: document.getElementById("verifyLastBtn"),
  arenaShell: document.getElementById("arenaShell"),
  arenaIdle: document.getElementById("arenaIdle"),
  arenaResult: document.getElementById("arenaResult"),
  resultBanner: document.getElementById("resultBanner"),
  resultPlayerSlot: document.getElementById("resultPlayerSlot"),
  resultPlayerName: document.getElementById("resultPlayerName"),
  resultCpuSlot: document.getElementById("resultCpuSlot"),
  resultCpuName: document.getElementById("resultCpuName"),
  resultReason: document.getElementById("resultReason"),
  inlineProofBadge: document.getElementById("inlineProofBadge"),
  openVerifyBtn: document.getElementById("openVerifyBtn"),
  askBotAboutRoundBtn: document.getElementById("askBotAboutRoundBtn"),
  movesGrid: document.getElementById("movesGrid"),
  deckHint: document.getElementById("deckHint"),
  gameError: document.getElementById("gameError"),
  gameErrorText: document.getElementById("gameErrorText"),
  retryRoundBtn: document.getElementById("retryRoundBtn"),

  // Settings Modal
  settingsModal: document.getElementById("settingsModal"),
  openSettingsBtn: document.getElementById("openSettingsBtn"),
  moveCountInput: document.getElementById("moveCountInput"),
  applyCountBtn: document.getElementById("applyCountBtn"),
  addPairBtn: document.getElementById("addPairBtn"),
  removePairBtn: document.getElementById("removePairBtn"),
  settingsError: document.getElementById("settingsError"),
  settingsRuleSummary: document.getElementById("settingsRuleSummary"),
  settingsHalfBadge: document.getElementById("settingsHalfBadge"),
  settingsMoveList: document.getElementById("settingsMoveList"),
  settingsRingContainer: document.getElementById("settingsRingContainer"),
  rerollAllBtn: document.getElementById("rerollAllBtn"),
  saveSettingsBtn: document.getElementById("saveSettingsBtn"),

  // Rules Modal
  rulesModal: document.getElementById("rulesModal"),
  openRulesBtn: document.getElementById("openRulesBtn"),
  rulesModalSubtitle: document.getElementById("rulesModalSubtitle"),
  rulesRingContainer: document.getElementById("rulesRingContainer"),
  rulesMatrixWrap: document.getElementById("rulesMatrixWrap"),

  // Verify Modal
  verifyModal: document.getElementById("verifyModal"),
  verifyStatusCard: document.getElementById("verifyStatusCard"),
  verifyStatusIcon: document.getElementById("verifyStatusIcon"),
  verifyStatusHeading: document.getElementById("verifyStatusHeading"),
  verifyStatusSub: document.getElementById("verifyStatusSub"),
  resetProofBtn: document.getElementById("resetProofBtn"),
  verifyCommittedHmac: document.getElementById("verifyCommittedHmac"),
  verifyMessageInput: document.getElementById("verifyMessageInput"),
  verifyKeyInput: document.getElementById("verifyKeyInput"),
  verifyComputedHmac: document.getElementById("verifyComputedHmac"),
  verifyOpenSsl: document.getElementById("verifyOpenSsl"),
  verifyPowerShell: document.getElementById("verifyPowerShell"),

  // AI Drawer
  aiDrawer: document.getElementById("aiDrawer"),
  aiBackdrop: document.getElementById("aiBackdrop"),
  openAiBtn: document.getElementById("openAiBtn"),
  closeAiBtn: document.getElementById("closeAiBtn"),
  aiNavDot: document.getElementById("aiNavDot"),
  aiModeBadge: document.getElementById("aiModeBadge"),
  aiMessages: document.getElementById("aiMessages"),
  aiQuickPrompts: document.getElementById("aiQuickPrompts"),
  aiForm: document.getElementById("aiForm"),
  aiInput: document.getElementById("aiInput"),
  aiSendBtn: document.getElementById("aiSendBtn"),

  toast: document.getElementById("toast"),
};

// -------------------- Utilities --------------------

function escapeHtml(text) {
  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("is-visible");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    els.toast.classList.remove("is-visible");
  }, 2200);
}

async function copyText(text, label = "Copied to clipboard") {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    showToast(label);
  } catch {
    showToast("Copy unavailable — select text manually");
  }
}

function showError(message) {
  if (!message) {
    els.gameError.classList.add("hidden");
    return;
  }
  els.gameErrorText.textContent = message;
  els.gameError.classList.remove("hidden");
}

function openModal(el) {
  el.classList.remove("hidden");
}

function closeModal(el) {
  el.classList.add("hidden");
}

function getBeatsIndices(count, idx) {
  const half = (count - 1) / 2;
  const set = new Set();
  for (let s = 1; s <= half; s++) {
    set.add((idx - s + count) % count);
  }
  return set;
}

function getLosesIndices(count, idx) {
  const half = (count - 1) / 2;
  const set = new Set();
  for (let s = 1; s <= half; s++) {
    set.add((idx + s) % count);
  }
  return set;
}

// -------------------- 3D Tilt Interaction --------------------

function attach3dTilt(card) {
  card.addEventListener("pointermove", (e) => {
    if (card.disabled) return;
    const rect = card.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * 18;
    const rx = (0.5 - py) * 18;
    card.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
    card.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
    card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
    card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
  });

  card.addEventListener("pointerleave", () => {
    card.style.setProperty("--rx", "0deg");
    card.style.setProperty("--ry", "0deg");
  });
}

// -------------------- Game Loop --------------------

function renderHeaderBadge() {
  const n = state.moves.length;
  const tag = n === 3 && state.moves.every((m, i) => m === DEFAULT_MOVES[i])
    ? "3 Moves · Classic"
    : `${n} Moves · Custom`;
  els.headerMoveBadge.textContent = tag;
  els.deckHint.textContent = n <= 9 ? `Click a token or press 1–${n}` : `Click any of the ${n} tokens`;
}

function renderMoveDeck() {
  const n = state.moves.length;
  const half = (n - 1) / 2;

  els.movesGrid.className = "grid gap-4 ";
  if (n === 3) {
    els.movesGrid.className += "grid-cols-1 sm:grid-cols-3 max-w-2xl mx-auto w-full";
  } else if (n === 5) {
    els.movesGrid.className += "grid-cols-2 sm:grid-cols-3 md:grid-cols-5";
  } else if (n === 7) {
    els.movesGrid.className += "grid-cols-2 sm:grid-cols-4";
  } else {
    els.movesGrid.className += "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5";
  }

  els.movesGrid.innerHTML = state.moves
    .map((move, i) => {
      const accent = getMoveAccent(move, i);
      const keyHint = i < 9 ? `<span class="absolute top-3 right-3 text-[10px] font-mono-code text-slate-400/80 bg-white/5 border border-white/10 rounded-full px-1.5 py-0.5">${i + 1}</span>` : "";
      return `
        <button type="button" class="move-card" data-move-index="${i}" style="--move-accent:${accent}" ${state.isBusy ? "disabled" : ""} aria-label="Play ${escapeHtml(move)}">
          <div class="w-full flex items-start justify-between gap-2">
            <span class="move-icon-wrap">${getMoveIconSvg(move, 30)}</span>
            ${keyHint ? `<span class="text-[10px] font-mono-code font-semibold text-[#575148] bg-[#e5dfd3] border border-[#1f1c18]/10 rounded-lg px-2 py-0.5 shadow-inner">${i + 1}</span>` : ""}
          </div>
          <div class="w-full">
            <div class="font-display font-bold text-lg tracking-tight text-[#1f1c18] truncate">${escapeHtml(move)}</div>
            <div class="text-[11px] text-[#7d7569] font-medium">Beats ${half} · Loses ${half}</div>
          </div>
        </button>
      `;
    })
    .join("");

  const cards = Array.from(els.movesGrid.querySelectorAll(".move-card"));
  cards.forEach((card) => {
    const idx = Number(card.dataset.moveIndex);
    attach3dTilt(card);
    card.addEventListener("click", () => handlePlayMove(state.moves[idx]));

    card.addEventListener("mouseenter", () => {
      const beats = getBeatsIndices(n, idx);
      const loses = getLosesIndices(n, idx);
      cards.forEach((other) => {
        const j = Number(other.dataset.moveIndex);
        other.classList.toggle("is-beat-highlight", beats.has(j));
        other.classList.toggle("is-lose-highlight", loses.has(j));
      });
    });

    card.addEventListener("mouseleave", () => {
      cards.forEach((other) => {
        other.classList.remove("is-beat-highlight", "is-lose-highlight");
      });
    });
  });
}

function setDeckDisabled(disabled) {
  state.isBusy = disabled;
  els.movesGrid.querySelectorAll(".move-card").forEach((btn) => {
    btn.disabled = disabled;
  });
}

async function startFreshRound({ preserveArenaResult = false } = {}) {
  showError("");
  els.pendingHmacText.textContent = "Generating HMAC-SHA256 commitment…";
  try {
    const round = await api.startRound(state.moves);
    state.pendingRound = round;
    els.pendingHmacText.textContent = round.hmac;
    els.hmacLabel.textContent = preserveArenaResult ? "Next Round Locked" : "CPU Move Locked";
  } catch (err) {
    state.pendingRound = null;
    els.pendingHmacText.textContent = "Unavailable — click Retry";
    showError(err.message || "Could not start a new fair round.");
  }

  if (!preserveArenaResult) {
    resetArenaToIdle();
  }
}

function resetArenaToIdle() {
  els.arenaShell.classList.remove("outcome-win", "outcome-lose", "outcome-draw");
  els.arenaIdle.classList.remove("hidden");
  els.arenaResult.classList.add("hidden");
  state.torus?.setMood("idle");
}

async function handlePlayMove(playerMove) {
  if (state.isBusy) return;
  if (!state.pendingRound) {
    await startFreshRound();
    if (!state.pendingRound) return;
  }

  showError("");
  setDeckDisabled(true);

  try {
    const roundToPlay = state.pendingRound;
    state.pendingRound = null;

    const result = await api.playRound(roundToPlay.roundId, playerMove);
    state.lastRound = result;
    await renderRoundResult(result);

    await startFreshRound({ preserveArenaResult: true });
  } catch (err) {
    showError(err.message || "Could not resolve round.");
    await startFreshRound({ preserveArenaResult: Boolean(state.lastRound) });
  } finally {
    setDeckDisabled(false);
  }
}

async function renderRoundResult(r) {
  els.arenaIdle.classList.add("hidden");
  els.arenaResult.classList.remove("hidden");
  els.arenaResult.classList.remove("animate-reveal");
  void els.arenaResult.offsetWidth;
  els.arenaResult.classList.add("animate-reveal");

  els.arenaShell.classList.remove("outcome-win", "outcome-lose", "outcome-draw");
  els.arenaShell.classList.add(`outcome-${r.result}`);
  state.torus?.setMood(r.result);
  state.torus?.pulse();

  const bannerConfig = {
    win: { text: "You took it!", cls: "text-[#177858]" },
    lose: { text: "Torus wins", cls: "text-[#bf2d47]" },
    draw: { text: "Dead even", cls: "text-[#246885]" },
  }[r.result];

  els.resultBanner.textContent = bannerConfig.text;
  els.resultBanner.className = `font-display font-extrabold text-3xl sm:text-4xl tracking-tight uppercase ${bannerConfig.cls}`;

  const pIdx = state.moves.indexOf(r.playerMove);
  const cIdx = state.moves.indexOf(r.computerMove);

  els.resultPlayerSlot.innerHTML = getMoveIconSvg(r.playerMove, 48);
  els.resultPlayerSlot.style.color = getMoveAccent(r.playerMove, Math.max(0, pIdx));
  els.resultPlayerSlot.className = `fighter-slot ${r.result === "win" ? "winner" : r.result === "lose" ? "loser" : "draw"}`;

  els.resultCpuSlot.innerHTML = getMoveIconSvg(r.computerMove, 48);
  els.resultCpuSlot.style.color = getMoveAccent(r.computerMove, Math.max(0, cIdx));
  els.resultCpuSlot.className = `fighter-slot ${r.result === "lose" ? "winner" : r.result === "win" ? "loser" : "draw"}`;

  els.resultPlayerName.textContent = r.playerMove;
  els.resultCpuName.textContent = r.computerMove;
  els.resultReason.textContent = r.reason;

  els.verifyLastBtn.classList.remove("hidden");

  try {
    const recomputed = await computeHmacSha256Hex(r.key, r.message);
    const matches = recomputed.toUpperCase() === r.hmac.toUpperCase();
    if (matches) {
      els.inlineProofBadge.className = "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border border-[#177858]/35 bg-[#177858]/10 text-[#177858]";
      els.inlineProofBadge.textContent = `✓ Verified (${truncateHash(r.hmac, 6, 4)})`;
    } else {
      els.inlineProofBadge.className = "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border border-[#bf2d47]/35 bg-[#bf2d47]/10 text-[#bf2d47]";
      els.inlineProofBadge.textContent = "⚠ Hash mismatch";
    }
  } catch {
    els.inlineProofBadge.className = "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border border-[#1f1c18]/15 bg-[#e5dfd3] text-[#575148]";
    els.inlineProofBadge.textContent = "Inspect HMAC proof";
  }
}

// -------------------- Settings Modal & Drag-n-Drop --------------------

function setSettingsError(msg) {
  if (!msg) {
    els.settingsError.classList.add("hidden");
    return;
  }
  els.settingsError.textContent = msg;
  els.settingsError.classList.remove("hidden");
}

async function fetchNiceNames(count, excludeList) {
  try {
    const res = await api.getRandomNames(count, excludeList);
    if (Array.isArray(res.names) && res.names.length > 0) {
      return res.names;
    }
  } catch {
    // Fallback pool
  }
  const used = new Set(excludeList.map((s) => s.toLowerCase()));
  const pool = LOCAL_FALLBACK_NAMES.filter((n) => !used.has(n.toLowerCase()));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

function openSettings() {
  state.draftMoves = [...state.moves];
  els.moveCountInput.value = String(state.draftMoves.length);
  setSettingsError("");
  renderSettingsEditor();
  openModal(els.settingsModal);
}

function validateDraftLocally(moves) {
  if (moves.length < 3) return "You need at least 3 moves.";
  if (moves.length % 2 === 0) return `Move count must be an odd number ≥ 3 (currently ${moves.length}).`;
  const seen = new Set();
  for (let i = 0; i < moves.length; i++) {
    const cleaned = (moves[i] || "").trim();
    if (!cleaned) return `Move #${i + 1} cannot be empty.`;
    if (cleaned.length > 32) return `Move #${i + 1} exceeds 32 characters.`;
    const k = cleaned.toLowerCase();
    if (seen.has(k)) return `Duplicate move name: "${cleaned}". Each move must be unique.`;
    seen.add(k);
  }
  return null;
}

function updateSettingsPreview() {
  const n = state.draftMoves.length;
  const half = (n - 1) / 2;
  els.moveCountInput.value = String(n);
  els.settingsHalfBadge.textContent = `±${half}`;
  els.settingsRuleSummary.textContent = `With ${n} moves, each move beats the ${half} move${half === 1 ? "" : "s"} before it (wrapping around) and loses to the ${half} move${half === 1 ? "" : "s"} after it.`;
  els.removePairBtn.disabled = n <= 3;

  const trimmed = state.draftMoves.map((m) => (m || "").trim());
  const invalid = validateDraftLocally(trimmed);
  if (!invalid) {
    renderRulesRing(els.settingsRingContainer, trimmed, { size: 280, interactive: true });
  } else {
    renderRulesRing(els.settingsRingContainer, [], { size: 280, interactive: false });
  }
}

function renderSettingsEditor() {
  const n = state.draftMoves.length;
  els.settingsMoveList.innerHTML = state.draftMoves
    .map((move, i) => {
      const accent = getMoveAccent(move, i);
      return `
        <div class="move-row" draggable="true" data-index="${i}">
          <span class="drag-handle" title="Drag to reorder" aria-label="Drag handle for ${escapeHtml(move)}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" />
              <circle cx="9" cy="12" r="1.6" /><circle cx="15" cy="12" r="1.6" />
              <circle cx="9" cy="18" r="1.6" /><circle cx="15" cy="18" r="1.6" />
            </svg>
          </span>
          <span class="w-6 text-center font-mono-code text-xs text-[#7d7569]">#${i + 1}</span>
          <span class="w-8 h-8 rounded-xl bg-[#1f1c18] border border-white/10 flex items-center justify-center shrink-0 shadow-sm" style="color:${accent}">
            ${getMoveIconSvg(move, 20)}
          </span>
          <input
            type="text"
            maxlength="32"
            value="${escapeHtml(move)}"
            data-rename-index="${i}"
            aria-label="Title for move #${i + 1}"
            class="morphic-input flex-1 min-w-0 px-3 py-1.5 text-sm"
          />
          <button type="button" data-reroll-index="${i}" class="btn-glass w-8 h-8 flex items-center justify-center shrink-0" title="Generate random nice name" aria-label="Randomize name for move #${i + 1}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="3" />
              <circle cx="8.5" cy="8.5" r="1" fill="currentColor" />
              <circle cx="15.5" cy="15.5" r="1" fill="currentColor" />
              <circle cx="12" cy="12" r="1" fill="currentColor" />
            </svg>
          </button>
          <div class="flex flex-col gap-0.5 shrink-0">
            <button type="button" data-move-up="${i}" class="text-slate-400 hover:text-[#ff937a] disabled:opacity-25 leading-none p-0.5" ${i === 0 ? "disabled" : ""} aria-label="Move #${i + 1} up">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="m18 15-6-6-6 6" /></svg>
            </button>
            <button type="button" data-move-down="${i}" class="text-slate-400 hover:text-[#ff937a] disabled:opacity-25 leading-none p-0.5" ${i === n - 1 ? "disabled" : ""} aria-label="Move #${i + 1} down">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="m6 9 6 6 6-6" /></svg>
            </button>
          </div>
        </div>
      `;
    })
    .join("");

  els.settingsMoveList.querySelectorAll("[data-rename-index]").forEach((input) => {
    input.addEventListener("input", (e) => {
      const idx = Number(e.target.dataset.renameIndex);
      state.draftMoves[idx] = e.target.value;
      setSettingsError("");
      updateSettingsPreview();
    });
  });

  els.settingsMoveList.querySelectorAll("[data-reroll-index]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const idx = Number(btn.dataset.rerollIndex);
      const exclude = state.draftMoves.filter((_, j) => j !== idx);
      const [name] = await fetchNiceNames(1, exclude);
      if (name) {
        state.draftMoves[idx] = name;
        setSettingsError("");
        renderSettingsEditor();
      }
    });
  });

  els.settingsMoveList.querySelectorAll("[data-move-up]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.moveUp);
      if (idx <= 0) return;
      const item = state.draftMoves.splice(idx, 1)[0];
      state.draftMoves.splice(idx - 1, 0, item);
      renderSettingsEditor();
    });
  });

  els.settingsMoveList.querySelectorAll("[data-move-down]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.moveDown);
      if (idx >= state.draftMoves.length - 1) return;
      const item = state.draftMoves.splice(idx, 1)[0];
      state.draftMoves.splice(idx + 1, 0, item);
      renderSettingsEditor();
    });
  });

  const rows = els.settingsMoveList.querySelectorAll(".move-row");
  rows.forEach((row) => {
    const idx = Number(row.dataset.index);

    row.addEventListener("dragstart", (e) => {
      if (e.target.tagName === "INPUT") {
        e.preventDefault();
        return;
      }
      state.dragIndex = idx;
      row.classList.add("is-dragging");
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", String(idx));
    });

    row.addEventListener("dragend", () => {
      state.dragIndex = null;
      rows.forEach((r) => r.classList.remove("is-dragging", "drag-over-top", "drag-over-bottom"));
    });

    row.addEventListener("dragover", (e) => {
      if (state.dragIndex === null || state.dragIndex === idx) return;
      e.preventDefault();
      const rect = row.getBoundingClientRect();
      const isBefore = e.clientY < rect.top + rect.height / 2;
      row.classList.toggle("drag-over-top", isBefore);
      row.classList.toggle("drag-over-bottom", !isBefore);
    });

    row.addEventListener("dragleave", () => {
      row.classList.remove("drag-over-top", "drag-over-bottom");
    });

    row.addEventListener("drop", (e) => {
      e.preventDefault();
      const fromIdx = state.dragIndex;
      row.classList.remove("drag-over-top", "drag-over-bottom");
      if (fromIdx === null || fromIdx === idx) return;

      const rect = row.getBoundingClientRect();
      const insertBefore = e.clientY < rect.top + rect.height / 2;
      const moved = state.draftMoves.splice(fromIdx, 1)[0];

      let targetIdx = idx;
      if (fromIdx < targetIdx) targetIdx -= 1;
      if (!insertBefore) targetIdx += 1;

      state.draftMoves.splice(targetIdx, 0, moved);
      state.dragIndex = null;
      renderSettingsEditor();
    });
  });

  updateSettingsPreview();
}

async function resizeDraftMoves(targetCount) {
  if (!Number.isInteger(targetCount) || targetCount < 3) {
    setSettingsError("Move count must be an odd number greater than or equal to 3.");
    return;
  }
  if (targetCount % 2 === 0) {
    setSettingsError(`Move count must be odd (try ${targetCount - 1} or ${targetCount + 1}).`);
    return;
  }
  if (targetCount > 99) {
    setSettingsError("Maximum supported move count is 99.");
    return;
  }

  setSettingsError("");
  const current = state.draftMoves.length;
  if (targetCount > current) {
    const needed = targetCount - current;
    const newNames = await fetchNiceNames(needed, state.draftMoves);
    state.draftMoves.push(...newNames);
  } else if (targetCount < current) {
    state.draftMoves = state.draftMoves.slice(0, targetCount);
  }

  renderSettingsEditor();
}

async function saveSettings() {
  const cleaned = state.draftMoves.map((m) => (m || "").trim());
  const localErr = validateDraftLocally(cleaned);
  if (localErr) {
    setSettingsError(localErr);
    return;
  }

  try {
    await api.validateRules(cleaned);
    state.moves = cleaned;
    state.lastRound = null;
    els.verifyLastBtn.classList.add("hidden");
    closeModal(els.settingsModal);
    renderHeaderBadge();
    renderMoveDeck();
    renderAiQuickPrompts();
    await startFreshRound({ preserveArenaResult: false });
    showToast(`Applied ${state.moves.length} moves — new HMAC round started!`);
  } catch (err) {
    setSettingsError(err.message || "Could not apply move settings.");
  }
}

// -------------------- Rules Ring Modal --------------------

function openRulesModal() {
  const n = state.moves.length;
  const half = (n - 1) / 2;
  els.rulesModalSubtitle.textContent = `Each move beats the ${half} move${half === 1 ? "" : "s"} behind it (wrapping around) and loses to the ${half} ahead.`;
  renderRulesRing(els.rulesRingContainer, state.moves, { size: 320, interactive: true });

  const headerCells = state.moves.map((m) => `<th>${escapeHtml(m)}</th>`).join("");
  const bodyRows = state.moves
    .map((rowMove, i) => {
      const beats = getBeatsIndices(n, i);
      const cells = state.moves
        .map((_, j) => {
          if (i === j) return `<td class="matrix-cell-draw">Draw</td>`;
          if (beats.has(j)) return `<td class="matrix-cell-win">Win</td>`;
          return `<td class="matrix-cell-lose">Lose</td>`;
        })
        .join("");
      return `<tr><th class="text-left text-white bg-white/5">${escapeHtml(rowMove)}</th>${cells}</tr>`;
    })
    .join("");

  els.rulesMatrixWrap.innerHTML = `
    <table class="matrix-table w-full border-collapse">
      <thead class="bg-white/5 text-slate-200">
        <tr><th class="text-left text-slate-400">You \\ CPU</th>${headerCells}</tr>
      </thead>
      <tbody>${bodyRows}</tbody>
    </table>
  `;

  openModal(els.rulesModal);
}

// -------------------- HMAC Verify Modal --------------------

async function recomputeVerifyModal() {
  const committed = (els.verifyCommittedHmac.value || "").trim().toUpperCase();
  const moveText = els.verifyMessageInput.value;
  const keyText = els.verifyKeyInput.value;

  try {
    const computed = await computeHmacSha256Hex(keyText, moveText);
    els.verifyComputedHmac.value = computed;
    const isMatch = computed === committed;

    if (isMatch) {
      els.verifyStatusCard.className = "rounded-2xl border border-[#177858]/35 bg-[#177858]/10 px-4 py-3 flex items-center justify-between gap-3";
      els.verifyStatusIcon.className = "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 bg-[#177858]/15 text-[#177858]";
      els.verifyStatusIcon.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`;
      els.verifyStatusHeading.className = "font-display font-bold text-sm text-[#177858]";
      els.verifyStatusHeading.textContent = "VERIFIED MATCH — Fair Play Confirmed";
      els.verifyStatusSub.textContent = "Recomputed HMAC-SHA256 matches the hash committed before your move.";
      els.verifyComputedHmac.className = "morphic-input w-full font-mono-code text-xs !border-[#177858]/50 text-[#177858] px-3 py-2";
    } else {
      els.verifyStatusCard.className = "rounded-2xl border border-[#bf2d47]/35 bg-[#bf2d47]/10 px-4 py-3 flex items-center justify-between gap-3";
      els.verifyStatusIcon.className = "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 bg-[#bf2d47]/15 text-[#bf2d47]";
      els.verifyStatusIcon.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>`;
      els.verifyStatusHeading.className = "font-display font-bold text-sm text-[#bf2d47]";
      els.verifyStatusHeading.textContent = "MISMATCH — Input Was Modified";
      els.verifyStatusSub.textContent = "Changing even a single character in the move or key produces a completely different HMAC.";
      els.verifyComputedHmac.className = "morphic-input w-full font-mono-code text-xs !border-[#bf2d47]/50 text-[#bf2d47] px-3 py-2";
    }
  } catch (err) {
    els.verifyComputedHmac.value = err.message;
  }
}

function populateVerifyModal() {
  const r = state.lastRound;
  if (!r) return;
  els.verifyCommittedHmac.value = r.hmac;
  els.verifyMessageInput.value = r.message;
  els.verifyKeyInput.value = r.key;
  els.verifyOpenSsl.value = r.openSslCommand;
  els.verifyPowerShell.value = r.powerShellCommand;
  recomputeVerifyModal();
}

function openVerifyModal() {
  if (!state.lastRound) return;
  populateVerifyModal();
  openModal(els.verifyModal);
}

// -------------------- AI Help Bot Drawer --------------------

function openAiDrawer() {
  els.aiDrawer.classList.add("is-open");
  els.aiBackdrop.classList.add("is-open");
  els.aiDrawer.setAttribute("aria-hidden", "false");
  renderAiQuickPrompts();
  setTimeout(() => els.aiInput.focus(), 180);
}

function closeAiDrawer() {
  els.aiDrawer.classList.remove("is-open");
  els.aiBackdrop.classList.remove("is-open");
  els.aiDrawer.setAttribute("aria-hidden", "true");
}

function renderAiStatus() {
  if (state.aiStatus.externalConfigured) {
    els.aiNavDot.className = "w-2 h-2 rounded-full bg-[#177858] ring-2 ring-[#177858]/25";
    els.aiNavDot.title = `Connected to ${state.aiStatus.model}`;
    els.aiModeBadge.innerHTML = `<span class="text-[#177858] font-semibold">Live AI</span> · ${escapeHtml(state.aiStatus.model)}`;
  } else {
    els.aiNavDot.className = "w-2 h-2 rounded-full bg-[#246885] ring-2 ring-[#246885]/25";
    els.aiNavDot.title = "Using built-in Local Solver (configure AI_API_KEY in .env for LLM)";
    els.aiModeBadge.innerHTML = `<span class="text-[#246885] font-semibold">Local Solver</span> · Set AI_API_KEY in .env`;
  }
}

function renderAiQuickPrompts() {
  const m0 = state.moves[0] || "Rock";
  const m1 = state.moves[1] || "Paper";
  const prompts = [
    `What move wins against ${m0}?`,
    `Does ${m1} beat ${m0}?`,
    "What is the best possible strategy?",
    "How does HMAC verify fairness?",
  ];

  els.aiQuickPrompts.innerHTML = prompts
    .map(
      (q) =>
        `<button type="button" data-quick-prompt="${escapeHtml(q)}" class="btn-glass text-[11px] px-3 py-1 text-slate-200">${escapeHtml(q)}</button>`
    )
    .join("");

  els.aiQuickPrompts.querySelectorAll("[data-quick-prompt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      askAiQuestion(btn.dataset.quickPrompt);
    });
  });
}

function renderSafeMarkdown(raw) {
  const escaped = escapeHtml(raw);
  const lines = escaped.split(/\r?\n/);
  const formatInline = (line) =>
    line
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong class=\"font-bold text-[#1f1c18]\">$1</strong>");
  const blocks = [];
  let listType = null;
  let listItems = [];

  const flushList = () => {
    if (!listType) return;
    blocks.push(`<${listType}>${listItems.map((i) => `<li>${i}</li>`).join("")}</${listType}>`);
    listType = null;
    listItems = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushList();
      continue;
    }

    const bulletMatch = trimmed.match(/^[•*-]\s+(.*)$/);
    const numMatch = trimmed.match(/^\d+\.\s+(.*)$/);

    if (bulletMatch) {
      if (listType !== "ul") flushList();
      listType = "ul";
      listItems.push(formatInline(bulletMatch[1]));
    } else if (numMatch) {
      if (listType !== "ol") flushList();
      listType = "ol";
      listItems.push(formatInline(numMatch[1]));
    } else {
      flushList();
      blocks.push(`<p>${formatInline(trimmed)}</p>`);
    }
  }
  flushList();
  return blocks.join("");
}

function appendAiMessage({ role, text, sourceLabel, note }) {
  const wrap = document.createElement("div");
  wrap.className = role === "user" ? "flex justify-end" : "flex justify-start";

  if (role === "user") {
    wrap.innerHTML = `<div class="max-w-[85%] rounded-2xl rounded-br-sm bg-[#d94f2b] px-3.5 py-2 text-sm text-[#fffaf5] shadow-sm">${escapeHtml(text)}</div>`;
  } else {
    const meta = sourceLabel
      ? `<div class="mt-2 pt-1.5 border-t border-[#1f1c18]/10 flex items-center justify-between gap-2 text-[10px] text-[#7d7569]">
           <span class="font-semibold text-[#246885]">${escapeHtml(sourceLabel)}</span>
           ${note ? `<span class="truncate" title="${escapeHtml(note)}">${escapeHtml(note)}</span>` : ""}
         </div>`
      : "";
    wrap.innerHTML = `<div class="bot-msg max-w-[92%] rounded-2xl rounded-bl-sm bg-[#fbf8f3] border border-[#1f1c18]/10 px-3.5 py-2.5 text-sm text-[#1f1c18] leading-relaxed shadow-sm">${renderSafeMarkdown(text)}${meta}</div>`;
  }

  els.aiMessages.appendChild(wrap);
  els.aiMessages.scrollTop = els.aiMessages.scrollHeight;
}

function appendTypingIndicator() {
  const el = document.createElement("div");
  el.id = "aiTyping";
  el.className = "flex justify-start";
  el.innerHTML = `<div class="rounded-2xl rounded-bl-sm bg-[#fbf8f3] border border-[#1f1c18]/10 px-3.5 py-2.5 typing-dots"><span></span><span></span><span></span></div>`;
  els.aiMessages.appendChild(el);
  els.aiMessages.scrollTop = els.aiMessages.scrollHeight;
}

async function askAiQuestion(rawQuestion) {
  const question = (rawQuestion || "").trim();
  if (!question) return;

  els.aiInput.value = "";
  appendAiMessage({ role: "user", text: question });
  appendTypingIndicator();
  els.aiSendBtn.disabled = true;

  try {
    const lastCtx = state.lastRound
      ? {
        playerMove: state.lastRound.playerMove,
        computerMove: state.lastRound.computerMove,
        result: state.lastRound.result,
        hmac: state.lastRound.hmac,
      }
      : null;

    const reply = await api.askAi(question, state.moves, lastCtx);
    document.getElementById("aiTyping")?.remove();
    appendAiMessage({
      role: "bot",
      text: reply.answer,
      sourceLabel: reply.source === "ai" ? `AI · ${reply.model}` : "Local Solver",
      note: reply.note,
    });
  } catch (err) {
    document.getElementById("aiTyping")?.remove();
    appendAiMessage({
      role: "bot",
      text: `Sorry, something went wrong: ${err.message}`,
      sourceLabel: "Error",
    });
  } finally {
    els.aiSendBtn.disabled = false;
    els.aiInput.focus();
  }
}

async function loadAiStatus() {
  try {
    state.aiStatus = await api.getAiStatus();
  } catch {
    state.aiStatus = { externalConfigured: false, model: "Local Solver", mode: "local-fallback" };
  }
  renderAiStatus();
}

// -------------------- Event Wiring --------------------

function bindEvents() {
  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.dataset.close);
      if (target) closeModal(target);
    });
  });

  [els.settingsModal, els.rulesModal, els.verifyModal].forEach((modal) => {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal(modal);
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeModal(els.settingsModal);
      closeModal(els.rulesModal);
      closeModal(els.verifyModal);
      closeAiDrawer();
      return;
    }

    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (
      !els.settingsModal.classList.contains("hidden") ||
      !els.rulesModal.classList.contains("hidden") ||
      !els.verifyModal.classList.contains("hidden") ||
      els.aiDrawer.classList.contains("is-open")
    ) {
      return;
    }

    const num = Number(e.key);
    if (Number.isInteger(num) && num >= 1 && num <= 9 && num <= state.moves.length) {
      handlePlayMove(state.moves[num - 1]);
    }
  });

  els.copyPendingHmacBtn.addEventListener("click", () => {
    copyText(state.pendingRound?.hmac, "Pending HMAC copied!");
  });

  document.querySelectorAll("[data-copy-target]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = document.getElementById(btn.dataset.copyTarget);
      if (input) copyText(input.value, "Copied!");
    });
  });

  els.retryRoundBtn.addEventListener("click", () => startFreshRound({ preserveArenaResult: Boolean(state.lastRound) }));
  els.openSettingsBtn.addEventListener("click", openSettings);
  els.openRulesBtn.addEventListener("click", openRulesModal);
  els.openVerifyBtn.addEventListener("click", openVerifyModal);
  els.verifyLastBtn.addEventListener("click", openVerifyModal);
  els.askBotAboutRoundBtn.addEventListener("click", () => {
    if (!state.lastRound) return;
    openAiDrawer();
    askAiQuestion(`Why did ${state.lastRound.playerMove} vs ${state.lastRound.computerMove} end in a ${state.lastRound.result}?`);
  });

  els.verifyMessageInput.addEventListener("input", recomputeVerifyModal);
  els.verifyKeyInput.addEventListener("input", recomputeVerifyModal);
  els.resetProofBtn.addEventListener("click", populateVerifyModal);

  els.addPairBtn.addEventListener("click", () => resizeDraftMoves(state.draftMoves.length + 2));
  els.removePairBtn.addEventListener("click", () => resizeDraftMoves(state.draftMoves.length - 2));
  els.applyCountBtn.addEventListener("click", () => resizeDraftMoves(Number(els.moveCountInput.value)));
  els.moveCountInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      resizeDraftMoves(Number(els.moveCountInput.value));
    }
  });

  document.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = PRESETS[btn.dataset.preset];
      if (!preset) return;
      state.draftMoves = [...preset];
      setSettingsError("");
      renderSettingsEditor();
    });
  });

  els.rerollAllBtn.addEventListener("click", async () => {
    const names = await fetchNiceNames(state.draftMoves.length, []);
    if (names.length === state.draftMoves.length) {
      state.draftMoves = names;
      setSettingsError("");
      renderSettingsEditor();
    }
  });

  els.saveSettingsBtn.addEventListener("click", saveSettings);

  els.openAiBtn.addEventListener("click", openAiDrawer);
  els.closeAiBtn.addEventListener("click", closeAiDrawer);
  els.aiBackdrop.addEventListener("click", closeAiDrawer);
  els.aiForm.addEventListener("submit", (e) => {
    e.preventDefault();
    askAiQuestion(els.aiInput.value);
  });
}

// -------------------- Boot --------------------

async function init() {
  state.torus = createTorusStage(els.torusCanvas);
  bindEvents();
  renderHeaderBadge();
  renderMoveDeck();

  appendAiMessage({
    role: "bot",
    text: "Welcome! I track your active move ring and nontransitive rules.\n\nAsk me things like **\"What move wins against Rock?\"**, **\"Does Paper beat Rock?\"**, **\"What is the best possible strategy?\"**, or **\"How does HMAC verify fairness?\"**.",
    sourceLabel: "Torus AI Coach",
  });

  await Promise.all([startFreshRound(), loadAiStatus()]);
}

init();

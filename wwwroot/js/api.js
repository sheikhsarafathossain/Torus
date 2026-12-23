async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!response.ok) {
    const err = new Error(data?.error || `Request failed (${response.status})`);
    err.status = response.status;
    throw err;
  }

  return data;
}

export const api = {
  startRound(moves) {
    return requestJson("/api/game/start", {
      method: "POST",
      body: JSON.stringify({ moves }),
    });
  },

  playRound(roundId, playerMove) {
    return requestJson("/api/game/play", {
      method: "POST",
      body: JSON.stringify({ roundId, playerMove }),
    });
  },

  validateRules(moves) {
    return requestJson("/api/moves/rules", {
      method: "POST",
      body: JSON.stringify({ moves }),
    });
  },

  getRandomNames(count, exclude = []) {
    const params = new URLSearchParams({ count: String(count) });
    if (exclude.length > 0) {
      params.set("exclude", exclude.join(","));
    }
    return requestJson(`/api/moves/random-names?${params.toString()}`);
  },

  getAiStatus() {
    return requestJson("/api/ai/status");
  },

  askAi(question, moves, lastRound) {
    return requestJson("/api/ai/ask", {
      method: "POST",
      body: JSON.stringify({ question, moves, lastRound }),
    });
  },
};

export async function computeHmacSha256Hex(keyText, messageText) {
  if (!window.crypto || !window.crypto.subtle) {
    throw new Error("Web Crypto API is unavailable in this browser context.");
  }

  const encoder = new TextEncoder();
  const keyBytes = encoder.encode(String(keyText ?? ""));
  const messageBytes = encoder.encode(String(messageText ?? ""));

  const cryptoKey = await window.crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await window.crypto.subtle.sign("HMAC", cryptoKey, messageBytes);
  const bytes = new Uint8Array(signature);

  let hex = "";
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex.toUpperCase();
}

export function truncateHash(hash, head = 12, tail = 8) {
  if (!hash || hash.length <= head + tail + 3) {
    return hash || "";
  }
  return `${hash.slice(0, head)}…${hash.slice(-tail)}`;
}

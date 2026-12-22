// Pure helpers shared by the domain and runtime layers. No host dependencies.

/** Deterministic JSON serialization with sorted object keys. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map((v) => stableStringify(v === undefined ? null : v)).join(',') + ']';
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).filter((k) => obj[k] !== undefined).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + stableStringify(obj[k])).join(',') + '}';
}

// ---- SHA-256 (synchronous, UTF-8) -------------------------------------------------------------
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01,
  0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
  0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08,
  0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

/** The UTF-8 bytes of a string, worked out here: the core asks nothing of where it runs but the language itself
 *  (an embedded engine has no TextEncoder). A half of a pair on its own is U+FFFD, as TextEncoder has it. */
export function utf8(str: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length && (str.charCodeAt(i + 1) & 0xfc00) === 0xdc00) c = 0x10000 + ((c - 0xd800) << 10) + (str.charCodeAt(++i) - 0xdc00);
    else if (c >= 0xd800 && c <= 0xdfff) c = 0xfffd;
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return Uint8Array.from(out);
}

export function sha256(input: string): string {
  const msg = utf8(input);
  const len = msg.length;
  const bitLenHi = Math.floor((len * 8) / 0x100000000);
  const bitLenLo = (len * 8) >>> 0;
  const padded = new Uint8Array(((len + 9 + 63) >> 6) << 6);
  padded.set(msg);
  padded[len] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padded.length - 8, bitLenHi);
  dv.setUint32(padded.length - 4, bitLenLo);
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const W = new Uint32Array(64);
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const w15 = W[i - 15], w2 = W[i - 2];
      const s0 = ((w15 >>> 7) | (w15 << 25)) ^ ((w15 >>> 18) | (w15 << 14)) ^ (w15 >>> 3);
      const s1 = ((w2 >>> 17) | (w2 << 15)) ^ ((w2 >>> 19) | (w2 << 13)) ^ (w2 >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  return Array.from(H, (x) => x.toString(16).padStart(8, '0')).join('');
}

export function hashObject(value: unknown): string {
  return sha256(stableStringify(value));
}

/** Fast 53-bit hash of a string (cyrb53), as hex: for running digests computed at every replay, where a
 *  cryptographic hash per step would cost more than the replay itself. Not for identities that are stored as keys. */
export function quickHash(str: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

/** Opaque random id. Never derived from array index, display name or timestamps. */
export function newId(prefix: string): string {
  const bytes = new Uint8Array(12);
  (globalThis as unknown as { crypto: { getRandomValues(b: Uint8Array): void } }).crypto.getRandomValues(bytes);
  return prefix + '_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function deepClone<T>(v: T): T {
  return v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T);
}

/** Normalize whitespace for evidence-quote comparison. */
export function normalizeText(s: string): string {
  return String(s ?? '').replace(/\s+/g, ' ').trim();
}

/** True when `quote` occurs verbatim (modulo whitespace) inside `text`, or is spans of it in order joined by an
 *  ellipsis ("A……B", "A...B": models stitch the words they cite so; live, a fighter was dropped for it), or does so
 *  without the quotation marks it is wrapped in (a model citing the first sentence of a speech closes the quotation
 *  after it, where the text goes on: live, "Fine, six." for «"Fine, six. But you…», and an agreed meeting was lost).
 *  Empty quotes, and a stitched span under two characters, never match. */
export function quoteInText(quote: string, text: string): boolean {
  const whole = normalizeText(quote).toLowerCase();
  if (whole.length < 2) return false;
  const t = normalizeText(text).toLowerCase();
  if (t.includes(whole)) return true;
  const q = whole.replace(/^["“”„‟'‘’「」『』«»\s]+|["“”„‟'‘’「」『』«»\s]+$/g, '');
  if (q.length < 2) return false;
  if (q !== whole && t.includes(q)) return true;
  const parts = q.split(/\s*(?:…+|\.{3,}|。{3,})\s*/).filter(Boolean);
  if (parts.length < 2 || parts.some((p) => p.length < 2)) return false;
  let at = 0;
  for (const p of parts) { const i = t.indexOf(p, at); if (i < 0) return false; at = i + p.length; }
  return true;
}

export function uniq<T>(arr: Iterable<T>): T[] {
  return [...new Set(arr)];
}

/** Error carrying a stable, actionable category. The kernel throws one kind; a layer above adds its own kinds to
 *  this interface by declaration (the game's are in game/types.ts). */
// eslint-disable-next-line @typescript-eslint/no-empty-interface
export interface EngineErrorKinds { invalid_input: true }
export type EngineErrorKind = keyof EngineErrorKinds;

export class EngineError extends Error {
  kind: EngineErrorKind;
  details?: unknown;
  constructor(kind: EngineErrorKind, message: string, details?: unknown) {
    super(message);
    this.kind = kind;
    this.details = details;
  }
}

/** Extract the first balanced JSON object from model text (handles code fences / prose around it). */
export function extractJson(text: string): unknown {
  const s = String(text ?? '').replace(/^﻿/, '');
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates = fence ? [fence[1], s] : [s];
  for (const c of candidates) {
    const start = c.indexOf('{');
    if (start < 0) continue;
    let depth = 0, inStr = false, esc = false;
    for (let i = start; i < c.length; i++) {
      const ch = c[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') inStr = true;
      else if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          try { return JSON.parse(c.slice(start, i + 1)); } catch { break; }
        }
      }
    }
  }
  throw new Error('no parseable JSON object in model output');
}

/** What arrived whole of a JSON object that was cut off: its top-level fields that are complete, and of a top-level
 *  list that was cut the items that are complete (the unfinished last item is dropped). null when nothing of an
 *  object is there. whole: the object closed. */
export function wholeParts(text: string): { parts: Record<string, unknown>; whole: boolean } | null {
  const s = String(text ?? '');
  let i = s.indexOf('{');
  if (i < 0) return null;
  const ws = () => { while (i < s.length && /[ \t\n\r]/.test(s[i])) i++; };
  /** The end (exclusive) of the value that starts at p, or -1 when the text ends inside it. */
  const end = (p: number): number => {
    const c = s[p];
    if (c === '"') { for (let k = p + 1; k < s.length; k++) { if (s[k] === '\\') k++; else if (s[k] === '"') return k + 1; } return -1; }
    if (c === '{' || c === '[') {
      let depth = 0, inStr = false;
      for (let k = p; k < s.length; k++) {
        const ch = s[k];
        if (inStr) { if (ch === '\\') k++; else if (ch === '"') inStr = false; continue; }
        if (ch === '"') inStr = true;
        else if (ch === '{' || ch === '[') depth++;
        else if ((ch === '}' || ch === ']') && --depth === 0) return k + 1;
      }
      return -1;
    }
    let k = p;
    while (k < s.length && !/[,}\] \t\n\r]/.test(s[k])) k++;
    return k < s.length ? k : -1;       // a number or a word the text ends in may be half of one
  };
  const value = (): { v: unknown } | null => {
    const e = end(i);
    if (e < 0) return null;
    try { const v = JSON.parse(s.slice(i, e)) as unknown; i = e; return { v }; } catch { return null; }
  };
  const parts: Record<string, unknown> = {};
  i++;
  for (;;) {
    ws();
    if (s[i] === ',') { i++; continue; }
    if (s[i] === '}') return { parts, whole: true };
    if (s[i] !== '"') break;
    const key = value();
    if (!key || typeof key.v !== 'string') break;
    ws();
    if (s[i] !== ':') break;
    i++; ws();
    if (s[i] === '[') {
      const items: unknown[] = [];
      let closed = false;
      i++;
      for (;;) {
        ws();
        if (s[i] === ',') { i++; continue; }
        if (s[i] === ']') { i++; closed = true; break; }
        if (i >= s.length) break;
        const item = value();
        if (!item) break;
        items.push(item.v);
      }
      if (closed || items.length) parts[key.v] = items;
      if (!closed) break;
    } else {
      if (i >= s.length) break;
      const v = value();
      if (!v) break;
      parts[key.v] = v.v;
    }
  }
  return { parts, whole: false };
}

/** Two parts of one answer as one: lists one after the other (an item given again is left out), of anything else
 *  the first given. */
export function joinParts(a: Record<string, unknown>, b: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...a };
  for (const [k, v] of Object.entries(b)) {
    if (!(k in out)) out[k] = v;
    else if (Array.isArray(out[k]) && Array.isArray(v)) { const have = new Set((out[k] as unknown[]).map((x) => JSON.stringify(x))); out[k] = [...(out[k] as unknown[]), ...v.filter((x) => !have.has(JSON.stringify(x)))]; }
  }
  return out;
}

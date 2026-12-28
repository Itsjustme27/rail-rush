// Embedded binary files: <script type="application/octet-stream;base64" id="asset-NAME">
const cache = new Map();
export const has = n => !!document.getElementById('asset-' + n);
export async function asset(n) { if (cache.has(n)) return cache.get(n); const e = document.getElementById('asset-' + n); if (!e) return null; const s = atob(e.textContent.trim()), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); e.remove(); cache.set(n, b.buffer); return b.buffer; }
export const release = n => cache.delete(n);
export async function inflate(buf) { return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(); }

// Binary files. Offline build: embedded as <script type="application/octet-stream;base64" id="asset-NAME">. Website: window.RAIL_FILES = { NAME: [content hash, bytes] }, fetched from assets/ when needed.
const cache = new Map(), busy = new Map(), files = globalThis.RAIL_FILES || {}, STORE = 'rail-rush', url = n => new URL(`assets/${n}?v=${files[n][0]}`, document.baseURI).href;
/** website: big files come when they are needed. Offline page: everything is in it already */
export const lazy = !!globalThis.RAIL_FILES;
/** true while the network gives nothing back */
export const net = { down: false };
export const has = n => !!files[n] || !!document.getElementById('asset-' + n);
export async function asset(n) { if (cache.has(n)) return cache.get(n); if (busy.has(n)) return busy.get(n).p; const e = document.getElementById('asset-' + n); if (!e) return files[n] ? get(n) : null; const s = atob(e.textContent.trim()), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); e.remove(); cache.set(n, b.buffer); return b.buffer; }
export const release = n => cache.delete(n);
/** share of these files that has arrived, 0..1 */
export function arrived(names) { let got = 0, all = 0; for (const n of names) { const s = files[n]?.[1] || 0; all += s; got += busy.has(n) ? Math.min(s, busy.get(n).got) : s; } return all ? got / all : 1; }
function get(n) { const q = { got: 0, p: null }; busy.set(n, q); q.p = load(n, q).then(b => { cache.set(n, b); return b; }).finally(() => busy.delete(n)); return q.p; }
async function load(n, q) {
  const u = url(n); let store = null; try { store = await caches.open(STORE); const r = await store.match(u); if (r) { const b = await r.arrayBuffer(); if (b.byteLength === files[n][1]) return b; } } catch { store = null; }      // no storage (private window, file://): only the browser's own cache
  for (let k = 0; ; k++) {
    try { q.got = 0; const r = await fetch(u); if (!r.ok) throw Object.assign(Error(`${n}: ${r.status}`), { gone: r.status < 500 && r.status !== 429 }); const parts = [], rd = r.body.getReader(); for (let c; !(c = await rd.read()).done;) { parts.push(c.value); q.got += c.value.length; net.down = false; }
      const b = await new Blob(parts).arrayBuffer(); if (store && b.byteLength === files[n][1]) store.put(u, new Response(b)).catch(() => { }); return b;
    } catch (e) { if (e.gone && k >= 3) throw e; net.down = !e.gone; await new Promise(r => setTimeout(r, Math.min(8000, 600 * 2 ** k))); }      // connection lost: keep trying
  }
}
/** forget stored files of older versions */
export async function tidy() { try { const s = await caches.open(STORE), keep = new Set(Object.keys(files).map(url)); if (keep.size) for (const r of await s.keys()) if (!keep.has(r.url)) await s.delete(r); } catch { } }
export async function inflate(buf) { return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(); }

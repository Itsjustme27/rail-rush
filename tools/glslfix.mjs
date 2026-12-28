// esbuild plugin: smoothstep(a,b,x) with a > b is undefined in GLSL; rewrite it as 1.-smoothstep(b,a,x)
import { readFile } from 'node:fs/promises';
export function fixSmoothstep(s) {
  const re = /smoothstep\(\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*,/g; let out = '', at = 0, m, n = 0;
  while ((m = re.exec(s))) { if (parseFloat(m[1]) <= parseFloat(m[2]) || /Math\.$/.test(s.slice(m.index - 5, m.index))) continue; let d = 1, i = re.lastIndex; while (d && i < s.length) { if (s[i] === '(') d++; else if (s[i] === ')') d--; i++; } if (d) throw Error('unbalanced smoothstep'); out += s.slice(at, m.index) + `(1.-smoothstep(${m[2]},${m[1]},` + fixSmoothstep(s.slice(re.lastIndex, i)).text + ')'; at = i; re.lastIndex = i; n++; }
  return { text: out + s.slice(at), n };
}
export const glslfix = { name: 'glslfix', setup(b) { b.onLoad({ filter: /[\\/]src[\\/].*\.js$/ }, async a => { const s = await readFile(a.path, 'utf8'); return { contents: s.includes('smoothstep') ? fixSmoothstep(s).text : s, loader: 'js' }; }); } };

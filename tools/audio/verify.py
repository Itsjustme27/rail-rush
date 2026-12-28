"""Checks the shipped assets: decodes every clip like the game does (including its 5 ms seam fade) and prints a table. usage: verify.py [name-prefix ...]
step  = sample jump across the loop seam / 99.9th percentile of all sample jumps (below 1 = no click)      lvl = level change between the 10 ms before and after the seam, and the 95th percentile of such changes inside the loop"""
from pack import *
M = json.load(open(AS + '/snd_meta.json')); raw = {f: open(f'{AS}/{f}', 'rb').read() for f in {c['f'] for c in M['clips'].values()}}; bad = []
def row(k):
    c = M['clips'][k]; x = dec_(raw[c['f']][c['o']:c['o'] + c['l']], c['ch']); st = np.repeat(x, 2, 0)[:2]; n = c['n']; s = ''
    if 'pre' in c:
        S, E, X = c['pre'], c['pre'] + n, 240; assert x.shape[1] >= E + 8, k; w = .5 - .5 * np.cos(np.pi * (np.arange(X) + 1) / X); x[:, E - X:E] += (x[:, S - X:S] - x[:, E - X:E]) * w; y = x[:, S:E]; st = np.repeat(y, 2, 0)[:2] if len(y) == 1 else y
        d = np.abs(np.diff(y, axis=1)).max(0); j = np.abs(y[:, 0] - y[:, -1]).max() / np.percentile(d, 99.9); z = np.roll(y, n // 2, 1); m = 480; q = n // m; e = 10 * np.log10((z[:, :q * m] ** 2).reshape(len(z), q, m).mean((0, 2)) + 1e-9); i = (n // 2) // m; a = 10 * np.log10((np.roll(y, m, 1)[:, :m] ** 2).mean() + 1e-9); b = 10 * np.log10((y[:, :m] ** 2).mean() + 1e-9); p95 = np.percentile(np.abs(np.diff(e)), 95); s = f'step {j:4.2f}  lvl {b-a:+5.1f} dB (inside: 95% < {p95:.1f})'
        if j > 1.5: bad.append(k)
    tp = tpeak(st); g = lufs(np.tile(st, 3) if 'pre' in c and n < 5 * SR else st, gate=False); dc = np.abs(st.mean(1)).max(); f = np.fft.rfftfreq(st.shape[1], 1 / SR); P = (np.abs(np.fft.rfft(st)) ** 2).sum(0); cen = (P * f).sum() / P.sum()
    if tp > .5 or not np.isfinite(st).all(): bad.append(k)
    print(f'{k:14s} {c["ch"]}ch {n/SR:7.3f} s {c["l"]/1000:7.1f} kB  {g:6.1f} LUFS  peak {tp:5.1f} dBTP  DC {dc:.0e}  centroid {cen:5.0f} Hz  {s}')
if __name__ == '__main__':
    for k in M['clips']: (not sys.argv[1:] or k.startswith(tuple(sys.argv[1:]))) and row(k)
    if not sys.argv[1:]:
        t = [k for k in M['clips'] if k.startswith('race_')]; n = {M['clips'][k]['n'] for k in t}; print('race stems equal length:', len(n) == 1, n, '= 44 bars of 16 x', Q16)
    print('PROBLEMS:', bad or 'none')

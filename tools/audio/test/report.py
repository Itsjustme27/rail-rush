"""Numbers from the test renders. usage: report.py <outdir>   (after run.cjs)"""
import sys, os, json; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from dsp import *
D = sys.argv[1]; TWIN = {'ev1': (1, .931), 'ev2': (1, 1.021, .943, .962)}      # the electric cars have several motors at slightly different ratios
MAIN = {'v8': (4, 8600), 'f6': (3, 9200), 'v12': (6, 9500), 'ev1': (2, 16500), 'ev2': (2, 20000)}
def rd(n): return np.fromfile(f'{D}/{n}.f32', '<f4').reshape(-1, 2).T.astype(float)
def track(e):
    """strongest partial within +-9 % of the expected order frequency, every 0.25 s (33 ms allowed for the smoothing of the rpm input)"""
    x = rd('sweep_' + e).mean(0); o, red = MAIN[e]; rows = []
    for t in np.arange(1.5, 13.6, .25):
        rel = np.interp(t - .033, [1, 9, 14], [.1, 1, .15]); f0 = rel * red / 60 * o; k = int((t - .1) * SR); w = x[k:k + int(.2 * SR)]; X = np.abs(np.fft.rfft(w * np.hanning(len(w)), 1 << 17)); f = np.fft.rfftfreq(1 << 17, 1 / SR); m = (f > f0 * .91) & (f < f0 * 1.09); i = np.argmax(X * m); f0 = min((f0 * r for r in TWIN.get(e, (1,))), key=lambda q: abs(q - f[i])); near = np.median(X[(f > f0 * .5) & (f < f0 * 1.5)]); rows.append((t, rel * red, f0, f[i], (f[i] / f0 - 1) * 100, 20 * np.log10(X[i] / near)))
    r = np.array(rows); print(f'{e:4s} order {o}: {len(r)} windows, frequency error median {np.median(np.abs(r[:,4])):.2f} %, worst {np.abs(r[:,4]).max():.2f} %, line above surroundings median {np.median(r[:,5]):.0f} dB, min {r[:,5].min():.0f} dB | ' + ' '.join('%.0f rpm %.0f/%.0f Hz' % (q[1], q[3], q[2]) for q in r[[0, 10, 20, 29, 40]]))
def clicks(x, name):
    """isolated sample jumps: |2nd difference| against the local level"""
    d = np.abs(np.diff(x, 2, axis=1)).max(0); loc = maximum_filter1d(np.convolve(d, np.ones(480) / 480, 'same'), 960) + 1e-5; r = d / loc; i = np.argsort(-r)[:3]; return ' '.join('%.2fs:%.0f' % (j / SR, r[j]) for j in i)
if __name__ == '__main__':
    F = set(f[:-4] for f in os.listdir(D) if f.endswith('.f32'))
    for e in MAIN:
        if 'sweep_' + e in F: track(e)
    for n in sorted(F):
        x = rd(n); m = [lufs(x, a, a + 3, False) for a in np.arange(0, x.shape[1] / SR - 3, 1.)]; print(f'{n:16s} {x.shape[1]/SR:5.1f} s  LUFS {lufs(x):6.1f}  loudest 3 s {max(m):6.1f}  true peak {tpeak(x):6.2f}  DC {np.abs(x.mean(1)).max():.1e}  sharpest steps {clicks(x, n)}')

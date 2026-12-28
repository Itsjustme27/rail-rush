"""Order analysis of the engine loops. usage: check_eng.py v8 ...   order = events per crank revolution"""
from dsp import *
BD = [(30, 60), (60, 120), (120, 250), (250, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 8000), (8000, 16000)]
for nm in sys.argv[1:]:
    print(nm, ' ' * 30, 'oct bands', *[b for a, b in BD])
    for m in json.load(open(f'{SCR}/r/e_{nm}.json')):
        x = load(f'e_{nm}_{m["i"]}{"on" if m["load"] else "off"}'); n = x.shape[1]; X = (np.abs(np.fft.rfft(x)) ** 2).sum(0) / n ** 2; f = np.fft.rfftfreq(n, 1 / SR); revs = m['revs']; k = np.arange(len(X)); half = (k * 2) % revs == 0; tot = X[1:].sum()
        o = [(j / 2, X[int(j * revs / 2)]) for j in range(1, 80) if j * revs / 2 < len(X) and (j * revs) % 2 == 0]; top = sorted(o, key=lambda q: -q[1])[:7]; cen = (X * f).sum() / X.sum(); d = np.abs(np.diff(np.concatenate([x, x[:, :1]], 1))); seam = d[:, -1].max() / np.percentile(d, 99.9)
        e = [10 * np.log10(X[(f >= a) & (f < b)].sum() / tot + 1e-9) for a, b in BD]; print(f'{m["i"]}{"on " if m["load"] else "off"} {m["rpm"]:7.0f} rpm cen {cen:5.0f} periodic {100*X[half].sum()/tot:3.0f}% crest {20*np.log10(np.abs(x).max()/rms(x)):4.1f} seam {seam:.2f} |', ' '.join('%4.0f' % v for v in e), '| orders', ' '.join(f'{a:g}:{10*np.log10(v/tot):.0f}' for a, v in sorted(top)))

"""Offline sweep idle -> red line -> overrun with the cross-fade law of the game (picture + level curve). usage: sweep.py out.png v8 ..."""
from dsp import *
from viz import show
from PIL import Image
def sweep(nm, d=9.):
    M = json.load(open(f'{SCR}/r/e_{nm}.json')); red = max(m['rpm'] / m['rel'] for m in M); n = int(d * SR); t = np.arange(n) / SR; rel = np.interp(t, [0, .5, 5.5, 5.6, 8.6, 9], [M[0]['rel'], M[0]['rel'], 1, 1, M[0]['rel'] * 1.3, M[0]['rel']]); load = np.interp(t, [0, .4, .6, 5.55, 5.7, 9], [.1, .1, 1, 1, 0, 0]); y = np.zeros((2, n)); L = sorted({m['i']: m['rel'] for m in M}.items())
    c = np.array([r for i, r in L]); lr = np.log(np.maximum(rel, 1e-3)); g = np.stack([np.interp(lr, np.log(c), np.eye(len(c))[k]) for k in range(len(c))])
    for m in M:
        x = load_(nm, m); N_ = x.shape[1]; ph = np.cumsum(rel / m['rel']) % N_; i = ph.astype(int); f = ph - i; a = g[m['i']] * (load if m['load'] else 1 - load); y += (x[:, i] * (1 - f) + x[:, (i + 1) % N_] * f) * a
    return y
def load_(nm, m): return load(f'e_{nm}_{m["i"]}{"on" if m["load"] else "off"}')
if __name__ == '__main__':
    ims = []
    for nm in sys.argv[2:]:
        y = sweep(nm); q = [lufs(y, a, a + .4, False) for a in np.arange(.5, 8.5, .4)]; print(nm, 'level LUFS each .4 s:', ' '.join('%.0f' % v for v in q)); ims.append(show(y, nm, Hh=300))
    o = Image.new('RGB', (ims[0].width, sum(i.height + 4 for i in ims))); yy = 0
    for i in ims: o.paste(i, (0, yy)); yy += i.height + 4
    o.save(sys.argv[1])

"""Balance and linked mastering of the music. usage: mix.py race|menu|stings
The three race stems get ONE gain curve computed from their sum, so summing them in the game gives exactly the mastered mix."""
from dsp import *
def lin(x, *bands): return circ(lambda y: eq(y, *bands, sr=SR), x, SR // 2)
def linked(parts, target, ceil=-1.5, wrap=True):
    """parts: dict name -> (2,n). bus compressor + look-ahead limiter on the sum, applied to every part"""
    n = next(iter(parts.values())).shape[1]; run = (lambda f, x: circ(f, x, 2 * SR)) if wrap else (lambda f, x: f(x)); s = sum(parts.values())
    c = run(lambda y: np.repeat(comp(y, -15, 1.7, .025, .2, ret=True)[1][None], 2, 0), s); parts = {k: v * c for k, v in parts.items()}; s = s * c; lo, hi = -20., 20.
    for _ in range(9):
        m = (lo + hi) / 2; g = run(lambda y: np.repeat(limit(y * db(m), ceil, .003, .08)[1][None], 2, 0), s); L = lufs(s * db(m) * g, gate=False); lo, hi = (m, hi) if L < target else (lo, m)
    print(f'  drive {m:.1f} dB, loudness {L:.1f} LUFS, true peak {tpeak(s*db(m)*g):.2f} dBTP, limiter max {20*np.log10(g.min()):.1f} mean {20*np.log10(g).mean():.2f} dB'); return {k: v * g * db(m) for k, v in parts.items()}
def table(x, bars, rows):
    BD = [(25, 60), (60, 120), (120, 250), (250, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 8000), (8000, 16000)]; print('%-8s %6s %6s %5s | ' % ('bars', 'LUFS', 'TP', 'corr') + ' '.join('%5d' % b for a, b in BD))
    for a, b in rows:
        s = x[:, a * 16 * Q16:b * 16 * Q16]; X = np.abs(np.fft.rfft(s)) ** 2; f = np.fft.rfftfreq(s.shape[1], 1 / SR); nn = s.shape[1]; e = [10 * np.log10(X[:, (f >= u) & (f < v)].sum() * 2 / nn / nn / 2 + 1e-12) for u, v in BD]; print('%-8s %6.1f %6.1f %5.2f | ' % (f'{a}-{b}', lufs(s, gate=False), tpeak(s), np.corrcoef(s)[0, 1]) + ' '.join('%5.0f' % v for v in e))
def bal(names, prefix): # name -> LUFS over the active part
    o = {}
    for k, L in names.items(): x = load(f'{prefix}_{k}'); o[k] = x * db(L - lufs(x))
    return o
def do_race():
    p = bal({'drums': -15.5, 'bass': -18.0, 'harm': -20.0, 'arps': -23.5, 'lead': -18.5, 'energy': -22.5}, 'race')
    p['harm'] = lin(p['harm'], ('pk', 330, -2.5, .7), ('pk', 3500, 2, .6), ('hs', 9000, 2.5, .7)); p['bass'] = lin(width_loop(p['bass'], 130), ('ls', 65, -2, .7)); p['drums'] = lin(p['drums'], ('ls', 65, -1.5, .7), ('pk', 380, -1.5, .8), ('pk', 3500, 3., .7), ('hs', 7000, 3., .7)); p['lead'] = lin(p['lead'], ('pk', 420, -2, .8), ('pk', 1000, -1.5, .9), ('pk', 3400, 1.5, .8), ('hs', 8000, 2, .7)); p['arps'] = lin(p['arps'], ('hs', 4000, 3, .6)); p['bass'] = lin(p['bass'], ('pk', 1500, 2.5, .7))
    # kick makes room for itself in bass + harmony (already side-chained); snare pushes the pads and lead a little
    k = circ(lambda y: np.repeat(comp(hp(y, 150, 2, SR), -24, 2., .002, .08, ret=True)[1][None], 2, 0), p['drums'], SR); k = np.maximum(k, db(-2.5)); p['harm'] *= k; p['lead'] *= np.maximum(k, db(-1.2))
    m = linked({'race_1': p['drums'] + p['bass'], 'race_2': p['harm'] + p['arps'], 'race_3': p['lead'] + p['energy']}, -14.5)
    rows = [(0, 4), (4, 8), (8, 16), (16, 24), (24, 32), (32, 35), (35, 36), (36, 44)]
    for q, v in m.items(): print(q); table(v, 44, rows); save('m_' + q, v)
    print('sum'); table(sum(m.values()), 44, rows)
def do_menu():
    p = bal({'ep': -20.5, 'pad': -23.5, 'gtr': -23.5, 'bass': -20.0, 'beat': -19.0, 'mel': -20.5}, 'menu'); p['pad'] = lin(p['pad'], ('pk', 350, -2, .7)); p['beat'] = lin(p['beat'], ('hs', 6000, 2, .7)); p['mel'] = lin(p['mel'], ('pk', 2800, 1, .8))
    m = linked({'menu': lin(sum(p.values()), ('pk', 260, -1.5, .7), ('pk', 4000, 1.5, .6), ('hs', 9000, 2, .7))}, -16.0); save('m_menu', m['menu']); table(m['menu'], 40, [(0, 8), (8, 16), (16, 24), (24, 32), (32, 40)])
def do_stings():
    for n, L in (('stinger_win', -12.5), ('stinger_ok', -16.0)): m = linked({'x': load(n)}, L, wrap=False)['x']; save('m_' + n, m)
def width_loop(x, f): return circ(lambda y: width_low(y, f), x, SR // 2)
if __name__ == '__main__':
    for a in sys.argv[1:]: globals()['do_' + a]()

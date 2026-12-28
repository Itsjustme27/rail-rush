"""Loops and one-shots, everything except music and engines. usage: sfx.py loops|train|hits|boom|ui
Loops are periodic by construction (circular noise, circular filters, events that wrap)."""
from inst import *
def wn(n, *key): return white(n, *key)
def pk(n, *key):                                       # circular pink noise
    X = np.fft.rfft(rng('pk', *key).standard_normal(n)); k = np.arange(len(X)); y = np.fft.irfft(X / np.sqrt(np.maximum(k, n / HR * 20)), n); return y / y.std()
def lf(n, rate, *key):                                 # circular smooth random control, ~N(0,1)
    X = np.fft.rfft(rng('lfc', *key).standard_normal(n)); f = np.fft.rfftfreq(n, 1 / HR); y = np.fft.irfft(X * np.exp(-(f / rate) ** 2) * (f > 0), n); return y / y.std()
def Cc(fn, x): return circ(fn, x, HR // 2)
def W2(n, k, fn=wn): return np.stack([fn(n, k, c) for c in range(2)])
def fb(x, a, b, o=2): return Cc(lambda y: bpf(y, a, b, o), x)
def loopf(x, f, q=.8, mode='bp'):                      # svf with a periodic cutoff curve
    n = x.shape[-1]; ff = np.broadcast_to(np.asarray(f, float), n); p = HR // 2; return svf(np.concatenate([x[..., -p:], x], -1), np.concatenate([ff[-p:], ff]), q, mode)[..., p:]
def L48(name, x, target): x = x - x.mean(-1, keepdims=True); y = cdown(x); y = y * db(target - lufs_loop(np.atleast_2d(y) if y.ndim == 2 else np.stack([y, y]))); p = np.abs(y).max(); y = y if p < .89 else circ(lambda z: limit(np.atleast_2d(z), -1.2)[0], np.atleast_2d(y), SR // 2); save(name, y)
def st_loops():
    n = int(2.4 * HR)                                  # dry tyre squeal: several stick-slip voices, each a slightly rough comb of partials
    def howl(f0, k):
        f = f0 * (1 + .045 * lf(n, 2.2, 'h', k) + .016 * lf(n, 28, 'h2', k)); ph = np.cumsum(f) / HR; ph *= round(ph[-1]) / ph[-1]; a = np.clip(.62 + .42 * lf(n, 9, 'h3', k), .05, 1.6); y = sat(sum(np.sin(TAU * ph * h + k) * g for h, g in ((1, 1), (2, .62), (3, .40), (4, .16), (5, .12))), 1.9); return (y * .55 + loopf(wn(n, 'h4', k), f * 1.02, 6.) * 1.5 + loopf(wn(n, 'h5', k), f * 2.03, 7.) * .7) * a
    a, b, c, d = (howl(f, k) for k, f in enumerate((785, 942, 1120, 668))); sc = fb(W2(n, 'sq'), 380, 3200, 1) * .30; L48('squeal', np.stack([a + .75 * c + .35 * b + .4 * d, b + .75 * c * 0 + .35 * a + .7 * d + .4 * np.roll(c, 700)]) * .5 + sc, -16)
    n = int(2.6 * HR); p = W2(n, 'wt', pk); g = 1 + .22 * lf(n, 7, 'wt')           # wet road: hiss of the tread, sheet spray, droplets on the arches
    dr = np.zeros((2, n)); r = rng('drops')
    for k in range(520): t = tm(.012); f = r.uniform(1400, 7000); cput(dr, np.sin(TAU * f * t * (1 + 6 * t)) * dec(t, r.uniform(.0006, .0022)), r.integers(n), r.pareto(2.4) * .25, r.uniform(-1, 1))
    L48('wet', (Cc(lambda y: hp(y, 1500, 1), p) * .55 + fb(p[::-1], 3600, 9500) * .55 + fb(p, 500, 1700) * .30) * g + np.clip(dr, -1, 1) * .5, -19)
    n = int(2.4 * HR); o = np.zeros((2, n)); r = rng('grav')                          # gravel / ballast: a rumble bed plus a dense rain of stone knocks
    for k in range(1500): t = tm(.03); f = r.uniform(280, 3600); cput(o, (np.sin(TAU * f * t + r.random() * 6) * .6 + wn(len(t), 'gr', k % 40) * .5) * dec(t, r.uniform(.0009, .0045)) * (1 - dec(t, .00012)), r.integers(n), min(1.6, r.pareto(1.9) * .3 + .1), r.uniform(-.9, .9))
    p = W2(n, 'gv', pk); L48('gravel', fb(o, 160, 7500) * .9 + fb(p, 45, 240) * .75 * (1 + .45 * lf(n, 11, 'gv')) + fb(p, 500, 2600) * .22, -17)
    n = int(2.6 * HR); p = W2(n, 'rd', pk); L48('road', fb(p, 55, 210) * .55 + fb(p[::-1], 520, 1250) * .75 * (1 + .10 * lf(n, 12, 'rd')) + Cc(lambda y: hp(y, 1800, 1), p) * .16, -19)
    # steel decks at 62 m/s: plate seams every 15.5/6 m, a wagon joint every sixth one, hit by both axles (2.76 m apart)
    n = int(2.0 * HR); o = np.zeros((2, n)); SE = 15.5 / 6
    def tick(k, big): t = tm(.30); r = rng('tick', k); w = wn(len(t), 'tick', k); f = np.array([82, 131, 196, 288, 455, 730, 1240, 2150]) * r.uniform(.94, 1.06); return sat(modes(.30, f, [1, .9, .7, .5, .35, .25, .16, .1], np.array([.045, .038, .03, .025, .02, .016, .012, .010]) * (1.5 if big else .9), .12, .01, 0.) * (1.15 if big else .5) + bpf(w, 500, 3800) * dec(t, .0035) * (.85 if big else .35) + (metal(.30, 700, 5200, 18, .10, .03, .4, k) * .30 if big else metal(.30, 1500, 6200, 8, .03, .015, .4, k) * .10), 1.3)
    TK = [[tick(k + 10 * b, b) for k in range(6)] for b in range(2)]; r = rng('sk')
    for i in range(48):
        for ax, dz in ((0, 0.), (1, 2.764)): big = i % 6 == 0; cput(o, TK[int(big)][r.integers(6)], (i * SE + dz) / 62 * HR + r.uniform(-60, 60), (.95 if big else .34) * r.uniform(.75, 1.1) * (1 if ax == 0 else .85), (.18 if ax == 0 else -.18) + r.uniform(-.1, .1))
    q = W2(n, 'dk', pk); ch = np.zeros((2, n)); [cput(ch, metal(.12, 1900, 8200, 9, .03, .01, .3, ('c', k % 9)), r.integers(n), r.uniform(.03, .13), r.uniform(-.9, .9)) for k in range(70)]      # loose chains
    L48('deck', o * .8 + ch + (fb(q, 60, 190) * .16 + fb(q, 640, 1500) * .10) * (1 + .3 * lf(n, 9, 'dk')), -16)
    n = int(4.6 * HR); w = W2(n, 'wi', pk); w2 = W2(n, 'wi2', pk); fm = 640 * np.exp(.24 * lf(n, .9, 'wf')); gu = np.clip(1 + .26 * lf(n, .7, 'w1') + .16 * lf(n, 2.6, 'w2'), .35, 1.8)
    L48('wind', (np.stack([loopf(w[0], fm, 1.5), loopf(w[1], fm * 1.13, 1.5)]) * .9 + np.stack([loopf(w[1], fm * 2.7, 2.2), loopf(w[0], fm * 2.45, 2.2)]) * .30 + fb(w2, 60, 230) * .34 * np.clip(1 + .5 * lf(n, 7, 'wb'), 0, 3) + Cc(lambda y: hp(y, 3600), w2) * .13) * gu, -19)
    n = int(3.8 * HR); o = np.zeros((2, n)); r = rng('rain')
    for k in range(2600): t = tm(.016); f = r.uniform(900, 7500); cput(o, (np.sin(TAU * f * t * (1 + r.uniform(0, 14) * t)) * .7 + wn(len(t), 'rn', k % 50) * .4) * dec(t, r.uniform(.0005, .003)), r.integers(n), min(1.2, r.pareto(2.1) * .16), r.uniform(-1, 1))
    p = W2(n, 'rn'); L48('rain', o * .8 + fb(p, 1300, 11000, 1) * .085 * (1 + .12 * lf(n, 2, 'rn')) + fb(W2(n, 'rn2', pk), 240, 900) * .06, -21)
    n = int(2.0 * HR); o = np.zeros((2, n))                                        # metal on stone / rail: grinding resonances with chatter
    for c in range(2): x = wn(n, 'sc', c) * np.clip(1 + .8 * lf(n, 85, 'sc', c), 0, 3); o[c] = sum(Cc(lambda y: bpf(y, f * .93, f * 1.07, 1), x) * g for f, g in ((430, .8), (820, 1.), (1510, 1.1), (2540, 1.), (3980, .7), (6300, .45))) + Cc(lambda y: hp(y, 2500), x) * .14
    L48('scrape', sat(o * np.clip(1 + .35 * lf(n, 14, 'sc2'), .2, 2) * .8, 1.6), -16)
    n = int(2.0 * HR); t = np.arange(n) / HR; u = (t * 2.) % 1.; s = u ** 1.6 * np.minimum(1, (1 - u) / .06); p = W2(n, 'rw', pk); f = 380 * 14 ** (1 - .85 * u)     # rewind: tape-like reversed gusts, two per second, over a falling whirr
    q = np.stack([loopf(p[0], f, 1.6), loopf(p[1], f * 1.12, 1.6)]) * (.25 + 1.1 * s); wh = sum(np.sin(TAU * k * t * 1. + 2.2 * np.sin(TAU * 2 * t + k)) * g for k, g in ((233, .5), (311, .35), (466, .3), (699, .16), (932, .10))); tr = .6 + .4 * np.sin(TAU * 12 * t); L48('rewind', q + np.stack([wh, np.roll(wh, 900)]) * .16 * tr * (.4 + s), -18)
def st_train():
    # at 46 m/s + the player's speed the 26 m coaches pass quickly; the loop holds four coaches
    n = int(2.4 * HR); p = W2(n, 'tr', pk); p2 = W2(n, 'tr2', pk); a = 1 + .22 * lf(n, 6, 'tr')
    L48('train_far', fb(p, 42, 150) * .85 * a + fb(p2, 330, 900) * .42 * a + fb(p[::-1], 1500, 3200) * .12 + sum(np.sin(TAU * round(f * n / HR) * np.arange(n) / n) * g for f, g in ((98, .10), (147, .07), (294, .035))) * a, -17)
    o = np.zeros((2, n)); L = n / 4
    for c in range(4):
        for k, b in enumerate((3.0, 5.6, 20.4, 23.0)): t = tm(.2); q = wn(len(t), 'bg', c, k); cput(o, (bpf(q, 260, 4200) * dec(np.abs(t - .03), .013) * 1.2 + np.sin(TAU * 78 * t) * dec(np.abs(t - .03), .022) * 1.1 + metal(.2, 900, 5200, 10, .03, .012, .4, (c, k)) * .25 * (t > .02)), (c + b / 26) * L, .6, .15 * (-1) ** k)
    x = (np.arange(n) / L) % 1.; gap = np.exp(-(x / .055) ** 2) + np.exp(-((x - 1) / .055) ** 2); r = fb(p2, 420, 2600, 1) * (.5 + .9 * gap) + Cc(lambda y: hp(y, 3000), p) * (.25 + .5 * gap) + fb(p, 50, 170) * .8 * (1 + .7 * gap); L48('train_near', o * .75 + r * .72, -14)
    # two-tone air horn with three trumpets, dry and at constant pitch: the game adds Doppler. long - long
    d = 3.3; n = int(d * HR); t = np.arange(n) / HR; h = np.zeros(n)
    for on, off in ((0., 1.15), (1.55, 2.75)):
        e = smooth(on, on + .05, t) * (1 - smooth(off, off + .14, t))
        for k, (f, g) in enumerate(((293.7, 1.), (370.0, .92), (440., .80), (587.3, .28))): fr = f * (1 - .05 * np.exp(-np.maximum(t - on, 0) / .035) * (t >= on)) * (1 - .03 * smooth(off, off + .14, t)); h += saws(fr, voices=2, cents=4, width=0, seed=('horn', k), vib=(.0008, 6.2), pw=.31)[0] * g * e
    h = sat(res(h, [(700, 1.6, .7), (1450, 1.8, 1.), (2600, 2.2, .7), (3900, 2.5, .3)]) + h * .35, 1.5, .1) + bpf(wn(n, 'hz'), 900, 5000) * .02 * (t < 2.9); shot('horn', np.stack([h, h]) * .4, .22, 'valley', mono=True)
def shot(name, x, wet=.2, sp='room', d=.35, mono=False, pkdb=-1.5, wet2=0.):
    y = down(np.pad(np.atleast_2d(x) if np.ndim(x) == 2 else np.stack([x, x]), ((0, 0), (0, int(d * HR))))); y = y + hp(verb(y, sp), 160, sr=SR) * wet + (hp(verb(y, 'valley'), 220, sr=SR) * wet2 if wet2 else 0); y = hp(y, 26, 2, SR); n = y.shape[1]; f = np.minimum(1, np.arange(n)[::-1] / (.12 * SR)); y *= f * f * (3 - 2 * f)
    pkv = np.abs(y).max(); y = y * (db(pkdb) * (1.35 if name[:2] == 'ui' or mono else 1.9) / pkv); y, _ = limit(y, pkdb, .0012, .05); save(name, y.mean(0, keepdims=True) if mono else y)
def wood(k, big=1.): r = rng('wood', k); d = .16; t = tm(d); f0 = r.uniform(240, 900) / big; return sat(modes(d, f0 * np.array([1, 2.35, 3.9, 5.6, 7.8]), [1, .7, .5, .35, .25], np.array([.016, .011, .008, .006, .004]) * big * r.uniform(.6, 1.6), .1, .004, 0.) + hp(wn(len(t), 'wood', k), 1500) * dec(t, .0022) * 1.2 + bpf(wn(len(t), 'wd2', k), 900, 6500) * dec(t, r.uniform(.004, .014)) * (wn(len(t), 'cr', k) > .8) * 1.6, 1.8)
def clang(k, f=(300, 5200), dur=.8, tc=.22, n=26): r = rng('cl', k); t = tm(dur); return metal(dur, f[0] * r.uniform(.7, 1.4), f[1] * r.uniform(.8, 1.2), n, tc * r.uniform(.6, 1.5), tc * .25, .35, k) * .22 + bpf(wn(len(t), 'cl', k), 1200, 9000) * dec(t, .003) * .5
def stone(k, big=1.): r = rng('stn', k); t = tm(.5 * big ** .5 + .1); n = len(t); return sat(bpf(wn(n, 'stn', k), 60 / big ** .5, 520 / big ** .3) * dec(t, .05 * big) * 1.6 + modes(n / HR, np.array([92, 171, 263, 410]) / big ** .6 * r.uniform(.8, 1.3), [1, .6, .4, .2], np.array([.07, .05, .03, .02]) * big, .3, .02, 0.) * .7 + bpf(wn(n, 'stn2', k), 800, 5000) * dec(t, .009) * .7, 1.5)
def thud(f0, f1, tb, td, k, lo=180, hi=1400, nz=1., crack=1.): t = tm(.6); w = wn(len(t), 'th', k); return sat(np.sin(TAU * np.cumsum(f1 + (f0 - f1) * dec(t, tb)) / HR) * dec(t, td) * 1.2 + bpf(w, lo, hi) * dec(t, .020) * nz + hp(w, 2500) * dec(t, .004) * crack, 2.)
def st_hits():
    for v in range(3):                                 # wooden barrier: crack, splintering, boards bouncing away
        o = bus(1.5); r = rng('bar', v); put(o, thud(150, 62, .012, .075, ('b', v)), 0, .85)
        for k in range(6): put(o, wood(k + 50 * v, 1.7), .0015 * k, .55, r.uniform(-.5, .5))
        for k in range(38): d = r.exponential(.09); put(o, wood(20 + k + 50 * v, r.uniform(.7, 1.6)), .006 + d, .50 * np.exp(-d / .22) * r.uniform(.3, 1), r.uniform(-.8, .8))
        for m in range(5):
            a = r.uniform(.22, .42); dt = r.uniform(.14, .28); g = r.uniform(.2, .36); p = r.uniform(-.8, .8)
            for b in range(5): a < 1.2 and put(o, wood(300 + v * 40 + m * 7 + b, r.uniform(1, 1.9)), a, g * .8, p); a += dt; dt *= r.uniform(.62, .78); g *= .7
        shot(f'wood{v}', o, .35, wet2=.18)
    for v in range(2):
        o = bus(.75); r = rng('crt', v); put(o, thud(190, 88, .010, .05, ('c', v), 250, 1800), 0, .7)         # crate
        for k in range(14): d = r.exponential(.06); put(o, wood(500 + k + 30 * v, r.uniform(.9, 1.5)), d, .6 * np.exp(-d / .15) * r.uniform(.4, 1), r.uniform(-.7, .7))
        shot(f'crate{v}', o, .3)
        t = tm(.3); r = rng('cone', v); f = np.array([210, 388, 640, 1010]) * (1, 1.17)[v]; x = modes(.3, f, [1, .7, .4, .2], [.035, .024, .015, .010], .25, .012, 0.) + bpf(wn(len(t), 'cn', v), 500, 4200) * dec(t, .007) * .7 + np.roll(modes(.3, f * 1.3, [.4, .3, .2, .1], [.02, .015, .01, .008], .2, .01, 0.), int(.055 * HR)) * (t > .055); shot(f'cone{v}', sat(x, 1.4), .3)
        o = bus(1.0); put(o, thud(170, 74, .012, .09, ('br', v), 200, 1500), 0, .6)                          # steel drum: ringing shell modes
        for a, g in ((0, 1.), (.17 + .05 * v, .42), (.36 + .07 * v, .25), (.48 + .1 * v, .14)): put(o, modes(.55, np.array([118, 186, 243, 361, 505, 742, 1130, 1820, 2760]) * (1, 1.09)[v] * (1 + .02 * g), [.9, 1, .8, .7, .55, .45, .35, .22, .15], [.16, .15, .14, .12, .10, .08, .06, .04, .03], .02, .02, seed=(v, a)) * .5 + bpf(wn(int(round(.55 * HR)), 'bd', v, a), 900, 7000) * dec(tm(.55), .004) * .6, a, g, .3 * (-1) ** int(a * 10))
        shot(f'barrel{v}', o, .35)
        o = bus(1.1); r = rng('car', v); put(o, thud(135 + 30 * v, 58, .016, .085, ('cc', v), 140, 1100, 1.4), 0, .95)     # body to body: dull crunch, panel, plastic, glass bits
        for k in range(4): put(o, clang(700 + k + 9 * v, (210, 3800), .7, .13, 24), .002 + .012 * k * r.random(), (.55, .4, .3, .25)[k], r.uniform(-.5, .5))
        t = tm(.35); put(o, sat(bpf(wn(len(t), 'cru', v), 300, 3400) * dec(t, .055) * np.clip(1 + 1.2 * lfnoise(len(t), 90, HR, 'cr', v), 0, 3), 2.) * .55, .004)
        for k in range(22): d = r.exponential(.13) + .02; put(o, clang(800 + k + 40 * v, (2200, 9500), .15, .02, 8), d, .17 * np.exp(-d / .3), r.uniform(-.9, .9))
        shot(f'carhit{v}', o, .3, wet2=.10)
    # landings
    t = tm(.7); n = len(t); W = np.stack([wn(n, 'll', c) for c in range(2)]); x = np.sin(TAU * np.cumsum(44 + 50 * dec(t, .028)) / HR) * dec(t, .10) * 1.1; x = np.stack([x, x]) + lp(W, 500) * dec(t, .035) * 1.3 + bpf(W, 700, 3200) * dec(t, .022) * .5; q = np.roll(x, int(.07 * HR), 1) * (t > .07) * .4; shot('land0', sat(x + q, 1.4), .3)
    o = bus(1.6); t = tm(1.5); n = len(t); W = np.stack([wn(n, 'ld', c) for c in range(2)]); slam = np.stack([metal(1.5, 118, 1900, 46, .30, .09, .45, 'a'), metal(1.5, 121, 1950, 46, .30, .09, .45, 'b')]) * .20 + np.stack([metal(1.5, 900, 9500, 60, .20, .04, .3, 'c'), metal(1.5, 910, 9400, 60, .20, .04, .3, 'd')]) * .12
    sub = np.sin(TAU * np.cumsum(39 + 105 * dec(t, .020) + 10 * dec(t, .2)) / HR) * dec(t, .20) * 1.5; put(o, sat(hp(W, 1400) * dec(t, .0035) + svf(W, 260 + 5200 * dec(t, .022), .8) * dec(t, .060) * 1.3 + slam + np.stack([sub, sub]), 1.7, .08), 0, .95)
    for a, g, p in ((.022, .5, .3), (.036, .4, -.3), (.19, .28, .1), (.33, .16, -.2)): put(o, clang(400 + int(a * 1000), (150, 3000), .8, .16, 26), a, g * .7, p); put(o, thud(112, 52, .02, .07, a, 90, 700, .5, .2), a, g * .8)
    m = int(.26 * HR); u = np.arange(m) / HR                     # tyres chirp as they spin up
    for k in range(3): f = (1180, 1040, 960)[k] * (1 - .22 * smooth(0, .2, u)) * (1 + .02 * lfnoise(m, 60, HR, 'tc', k)); put(o, sat(np.sin(TAU * np.cumsum(f) / HR) + .6 * np.sin(TAU * 2.02 * np.cumsum(f) / HR), 2.2) * np.sin(np.pi * np.clip(u / .17, 0, 1)) ** .6 * dec(u, .06), (.004, .012, .046)[k], .14, (.4, -.4, 0)[k])
    shot('land1', o, .3, wet2=.22)
    # puddle splash and a close pass
    t = tm(.8); W = np.stack([wn(len(t), 'sp', c) for c in range(2)]); x = svf(W, 700 + 4200 * dec(t, .09), .8, 'bp') * (dec(t, .07) + .4 * dec(t, .24)) * (1 - dec(t, .006)) + lp(W, 300) * dec(t, .04) * .8; r = rng('spl'); o = bus(.8); put(o, x, 0)
    for k in range(80): a = r.gamma(2., .09); u = tm(.03); f = r.uniform(900, 4600); put(o, np.sin(TAU * f * (u + 8 * u * u)) * dec(u, .004), .03 + a, .10 * r.uniform(.3, 1), r.uniform(-1, 1))
    shot('splash', o, .2)
    t = tm(.55); e = np.exp(-((t - .20) / .075) ** 2); W = np.stack([wn(len(t), 'nm', c) for c in range(2)]); shot('whoosh', svf(W, 500 + 2600 * np.exp(-((t - .19) / .09) ** 2), 1.1, 'bp') * e * np.stack([np.interp(t, [0, .4], [1, .35]), np.interp(t, [0, .4], [.35, 1])]), .2, d=.1)
def st_boom():
    d = tm(4.6); n = len(d); W = [np.stack([wn(n, 'bl', k, c) for c in range(2)]) for k in range(3)]; P_ = np.stack([pink(n, 'bl', c) for c in range(2)])
    crack = hp(W[0], 900) * (dec(d, .0045) * 1.7 + dec(d, .030) * .55) + W[1] * dec(d, .0011) * 1.4; body = svf(W[1], 140 + 7200 * dec(d, .045) + 1300 * dec(d, .42), .8) * (dec(d, .20) * 1.4 + dec(d, .75) * .40) * (1 - dec(d, .0012)); body = sat(body * 1.7, 2.4, .15)
    e = d - .045; wave = np.where(e > 0, np.sin(TAU * np.cumsum(27 + 74 * dec(e, .075) + 14 * dec(e, .5)) / HR) * dec(e, .50) * (1 - dec(e, .005)), 0) * 1.25; rum = lp(P_, 210) * (1 - dec(d, .08)) * dec(d, 1.3) * (1 + .5 * lfnoise(n, 9, HR, 'rm')) * .85
    fire = (svf(P_, 900 + 380 * lfnoise(n, 3, HR, 'fi'), .9, 'bp') * .60 + hp(W[2], 2600) * .055) * np.clip(1 + .55 * lfnoise(n, 13, HR, 'fl') + .3 * lfnoise(n, 31, HR, 'fl2'), 0, 3) * (1 - dec(d, .12)) * dec(d, 1.4); r = rng('deb'); o = bus(6.6); main = crack * .85 + body * .95 + np.stack([wave, wave]) * 1.1 + rum * .55; put(o, main + fire * .7, 0)
    for k in range(9): put(o, clang(200 + k, (170, 3600), 1.3, .36, 34), .03 + r.exponential(.16), r.uniform(.15, .36), r.uniform(-.8, .8))
    for k in range(30): a = .22 + r.gamma(2.4, .40); b = min(3.4, r.pareto(1.5) + .35); a < 4 and put(o, stone(k, b), a, .09 * b ** 1.5 * r.uniform(.4, 1) * math.exp(-a / 1.6), r.uniform(-.9, .9))
    src = main[:, :int(1.6 * HR)]; src = src * (dec(tm(1.6), .09) + .05 * dec(tm(1.6), .3))              # canyon: discrete slaps from both walls, darker and later
    for dl, g, pn, fc in ((.62, .85, .75, 1900), (.74, .36, .30, 1100), (1.28, .66, -.8, 1300), (1.42, .30, -.25, 800), (2.25, .30, .5, 700), (3.1, .16, -.5, 500)): put(o, hp(lp(src, fc, 2), 70).mean(0) * .8, dl, g, pn)
    x = down(o); x = x + hp(verb(x, 'valley'), 130, sr=SR) * .30; x = hp(x, 24, 2, SR); n2 = x.shape[1]; u = np.arange(n2) / SR; x *= .5 + .5 * np.cos(np.pi * np.clip((u - 5.) / 1.6, 0, 1)); x, _ = limit(x * db(-1.5) / np.abs(x).max() * 1.7, -1.5, .001, .12); save('boom', x)
    # masonry giving way, far off, and thunder for the storm
    d = 5.2; o = bus(d); r = rng('col'); n = int(d * HR); t = np.arange(n) / HR; p = np.stack([pink(n, 'col', c) for c in range(2)]); o += lp(p, 170) * smooth(0, .9, t) * dec(np.maximum(t - 1.2, 0), 1.1) * (1 + .5 * lfnoise(n, 7, HR, 'cl')) * .55
    for k in range(60): a = min(4.2, .1 + r.gamma(2.2, .55)); b = min(5, r.pareto(1.3) + .6); put(o, lp(stone(1000 + k, b), 1900 / b ** .3, 1), a, .10 * b ** 1.2 * r.uniform(.4, 1), r.uniform(-.7, .7))
    for k in range(4): put(o, lp(clang(1200 + k, (90, 1500), 2., .5, 30), 1500, 1), .5 + .62 * k, .35, r.uniform(-.5, .5))
    x = down(o); x = x + hp(verb(x, 'valley'), 90, sr=SR) * .5; u = np.arange(x.shape[1]) / SR; x *= .5 + .5 * np.cos(np.pi * np.clip((u - 3.9) / 1.3, 0, 1)); x, _ = limit(hp(x, 26, 2, SR) * (1.2 * db(-1.5) / np.abs(x).max()), -1.5, .002, .1); save('collapse', x)
    d = 5.0; n = int(d * HR); t = np.arange(n) / HR; p = np.stack([pink(n, 'thu', c) for c in range(2)]); r = rng('thu'); e = sum(np.where(t > a, (1 - dec(t - a, .03)) * dec(t - a, q), 0) * g for a, q, g in ((0, .25, 1), (.18, .5, .8), (.55, .4, .6), (1.0, .9, .7), (1.7, 1., .4))); x = down(svf(p, 90 + 900 * dec(t, .5) + 160 * e, .7) * e); x = x + verb(x, 'valley') * .4; u = np.arange(x.shape[1]) / SR; x *= .5 + .5 * np.cos(np.pi * np.clip((u - 3.6) / 1.4, 0, 1)); save('thunder', hp(x, 28, 2, SR) * (db(-2) / np.abs(x).max()))
def st_ui():
    def tone(f, d, v=1., a=.002, tc=.08, h=(1, .18, .06), det=0.): t = tm(d); return sum(np.sin(TAU * f * (k + 1) * (1 + det * k) * t) * g * dec(t, tc / (1 + .7 * k)) for k, g in enumerate(h)) * (1 - dec(t, a)) * np.minimum(1, (d - t) / .02) * v
    def mk(d, ev): o = bus(d); [put(o, x, t, g, p) for x, t, g, p in ev]; return o
    tk = lambda k, f=3000, d=.004: bpf(wn(int(.03 * HR), 'tk', k), f * .6, f * 1.7) * dec(tm(.03), d)
    shot('ui_move', mk(.10, [(tone(F('A5'), .09, 1, .001, .018), 0, .5, 0), (tk(1), 0, .5, 0)]), .08, d=.12, pkdb=-6)
    shot('ui_select', mk(.34, [(tone(F('D5'), .3, 1, .0015, .06), 0, .5, -.15), (tone(F('A5'), .3, 1, .0015, .09), .055, .5, .15), (tk(2, 4200), 0, .4, 0), (subnote(F('D3'), .09, .6), 0, .4, 0)]), .18, 'plate', d=.3, pkdb=-4)
    shot('ui_back', mk(.28, [(tone(F('A4'), .25, 1, .0015, .05), 0, .5, .15), (tone(F('D4'), .25, 1, .002, .07), .055, .5, -.15), (tk(3, 1800), 0, .35, 0)]), .14, 'plate', d=.25, pkdb=-5)
    shot('skill', mk(.22, [(tone(F('D6'), .2, 1, .001, .05, (1, .25, .1)), 0, .45, 0), (tone(F('A6'), .2, 1, .001, .035), .012, .22, .2), (tk(4, 6500, .002), 0, .35, 0)]), .16, 'plate', d=.25, pkdb=-5)
    shot('bank', mk(.75, [(kalimba(F(k), .9, i), .058 * i, .5, .35 * (-1) ** i) for i, k in enumerate(('D5', 'F5', 'A5', 'D6'))] + [(tone(F('D7'), .5, 1, .002, .16), .232, .16, 0), (shaker(1, 1, .12), .20, .10, 0), (subnote(F('D2') * 1, .22, .8), .0, .4, 0)]), .30, 'plate', d=.6, pkdb=-2.5)
    x = mk(.6, [(ladder(saws(F('Eb4') * np.interp(tm(.4), [0, .4], [1, .82]), voices=3, cents=14, width=.5, seed='ls'), 1500 * dec(tm(.4), .12) + 200, .3, 1.6) * dec(tm(.4), .12), 0, .5, 0), (ladder(saws(F('A3') * np.interp(tm(.4), [0, .4], [1, .82]), voices=3, cents=14, width=.5, seed='ls2'), 1300 * dec(tm(.4), .12) + 200, .3, 1.6) * dec(tm(.4), .12), 0, .5, 0), (thud(120, 48, .02, .09, 'ls', 100, 600, .4, .1), 0, .6, 0)]); shot('lost', x, .2, 'plate', d=.3, pkdb=-3)
    shot('checkpoint', mk(.9, [(pluck(F(k), .22, .95, i, 6000, .4, .08), .075 * i, .5, .3 * (-1) ** i) for i, k in enumerate(('F5', 'A5', 'D6'))] + [(tone(F('D6'), .7, 1, .003, .22), .15, .3, 0), (tone(F('A6'), .6, 1, .003, .16), .15, .14, .2), (subnote(F('D2'), .3, .9), .15, .45, 0), (noisehit(.5, 7000, 900, .12, 'cp', .5), .14, .16, 0)]), .28, 'hall', d=.8, pkdb=-2)
    shot('beep', mk(.36, [(tone(F('D5'), .30, 1, .002, .16, (1, .35, .22, .08)), 0, .6, 0), (subnote(F('D3'), .16, .7), 0, .5, 0), (tk(5, 2500), 0, .4, 0)]), .22, 'plate', d=.35, pkdb=-3)
    go = [(ssaw(F(k), .42, 1, i, 5200, .003, .35, 7, 16, 1., 5000, .18), 0, .22, (-.4, .4, -.2, .2, 0)[i]) for i, k in enumerate(('D4', 'A4', 'D5', 'F5', 'A5'))] + [(tone(F('D6'), .55, 1, .002, .24, (1, .3, .15)), 0, .45, 0), (boom(110, 36.7, 1.0, .28, .05), 0, .7, 0), (noisehit(.9, 9000, 1200, .2, 'go', .6), 0, .3, 0)]; shot('go', mk(1.1, go), .28, 'hall', d=.9, pkdb=-1.5)
    md = [(brass(F(k), .9, .85, ('md', i), .9, 5, rel=.6), .0, .16, (-.4, .4, 0, .2)[i]) for i, k in enumerate(('D4', 'A4', 'D5', 'F#5'))] + [(bell(F(k), .8, i, 2.2), .09 * i, .22, .5 * (-1) ** i) for i, k in enumerate(('D5', 'F#5', 'A5', 'D6', 'F#6'))] + [(crash(1, 'md', 2.2, .8), 0, .16, 0), (thud(130, 55, .02, .12, 'md', 120, 900, .4, .3), 0, .6, 0)]; shot('medal', mk(2.2, md), .28, 'hall', d=.6, pkdb=-1.5)
if __name__ == '__main__':
    for s in sys.argv[1:]: globals()['st_' + s]()

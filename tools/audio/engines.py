"""Engine loops. usage: engines.py v8|f6|v12|ev1|ev2|shots
Combustion: every cylinder is an exhaust event at its real firing angle (blow-down pulse + displacement bump, own amplitude, timing jitter and header length per cylinder, all of it repeating with the loop),
two bank pipes modelled as lossy waveguides with a cross-over, flow noise gated by the pulses, an intake of negative pulses 360 deg later through runner resonances, valve-train ticks, saturation, body EQ.
The simulation runs the loop twice and keeps the second pass, so the pipes are in their periodic steady state and the seam is exact. A loop holds a whole number of engine cycles and starts at cylinder 1:
the game can play all loops of one engine phase-locked and cross-fade them without beating."""
from dsp import *
OUT = {}
@njit(cache=True, fastmath=True)
def _sim(n, ov, M, T, ph, bank, hd, amp, jit, ta, tb, disp, ita, itk, nz, nb, thrn, D0, D1, r0, r1, lpk, xo, sr):
    """n = samples per loop (at sr), ov = passes. returns exhaust (2,n), intake (n), ticks (n)"""
    K = len(ph); ex = np.zeros((2, n)); it = np.zeros(n); tk = np.zeros(n); B = 16384; buf = np.zeros((2, B)); buf2 = np.zeros((2, B)); s0 = np.zeros(2); s1 = np.zeros(2); L = len(nz); lpn = 0.
    for i in range(n * ov):
        c = (i % n) * M / n; x0 = 0.; x1 = 0.; q = 0.; tt = 0.; w = nz[(i % n) % L]; lpn += (w - lpn) * .4
        for k in range(K):
            u = c - ph[k]; e = math.floor(u); tau = (u - e) * T - hd[k]; ei = int(e) % M
            tau -= jit[ei, k]
            if tau < 0: tau += T; ei = (ei - 1) % M
            a = amp[ei, k]; p = a * ((1 - math.exp(-tau / ta)) * math.exp(-tau / tb))
            z = tau / T * 4
            if z < 1: p += a * disp * math.sin(math.pi * z) ** 2
            p += p * w * nb
            if bank[k] == 0: x0 += p
            else: x1 += p
            v = (u + .5) % 1.
            if v < .30: h = math.sin(math.pi * v / .30); q -= itk[ei, k] * h * (1 + ita * lpn * h)
            y = v * T
            if y < .004: tt += w * math.exp(-y / .00028) * (1. if k % 2 else .8)
            y = ((u + .12) % 1.) * T
            if y < .004: tt += w * math.exp(-y / .00022) * .6
        j = i % B
        for b in range(2):
            x = x0 if b == 0 else x1; o = x1 if b == 0 else x0; x = x * (1 - xo) + o * xo
            y = buf[b, (j - (D0 if b == 0 else D1)) % B]; s0[b] += (y - s0[b]) * lpk; v = x - r0 * s0[b]; buf[b, j] = v
            y = buf2[b, (j - int((D0 if b == 0 else D1) * .37)) % B]; s1[b] += (y - s1[b]) * lpk * .8; o = v + r1 * s1[b]; buf2[b, j] = o
            if i >= n * (ov - 1): ex[b, i - n * (ov - 1)] = o
        if i >= n * (ov - 1): it[i - n * (ov - 1)] = q; tk[i - n * (ov - 1)] = tt
    return ex, it, tk
def C(fn, x): return circ(fn, x, HR // 2)
def cnoise(n, *key): return rng('en', *key).standard_normal(n)
def body(n_er, seed, wid=.35):
    """a few stereo reflections from road and body work, ~1-9 ms"""
    r = rng('body', seed); h = np.zeros((2, int(.012 * HR))); h[:, 0] = 1
    for _ in range(n_er): i = int(r.uniform(.0006, .009) * HR); g = r.uniform(-.5, .5) * math.exp(-i / HR / .005); h[0, i] += g * (1 + r.uniform(-wid, wid)); h[1, i + r.integers(-20, 20)] += g * (1 + r.uniform(-wid, wid))
    return h
# firing angles in crank degrees, bank 0 = left, 1 = right
SPEC = {
 'v8': dict(ang=[0, 90, 180, 270, 360, 450, 540, 630], bank=[0, 1, 1, 0, 1, 0, 0, 1], cyl=[1., .92, 1.06, .95, 1.03, .90, 1.05, .97], hdr=[.00, .55, .20, .75, .35, .10, .60, .30],      # 1-8-4-3-6-5-7-2: even overall, uneven per bank = the rumble
    rpm=[850, 1650, 2850, 4300, 6100, 8100], pipe=(2.35, 2.62), r=(.40, .20), asym=.48, edge=.15, lpk=.30, xo=.16, disp=.42, ta=.23, tb=1.75, noise=.22, itk=.30, ita=.9, jit=.045, tj=.35, drive=(1.9, 1.1), lp=(5200, 2100),
    eq=[('ls', 90, 3.5, .7), ('pk', 118, 3.0, 1.0), ('pk', 240, 2.0, 1.0), ('pk', 520, 3.0, 1.1), ('pk', 1150, 2.0, 1.1), ('pk', 2600, 2.5, .9), ('hs', 6000, -5, .7)], ires=[(190, 2.2, .9), (390, 2.6, .6), (900, 2, .25)], tick=.05, burble=.20),
 'f6': dict(ang=[0, 120, 240, 360, 480, 600], bank=[0, 1, 0, 1, 0, 1], cyl=[1., .95, 1.04, .98, 1.02, .94], hdr=[.05, .12, .0, .20, .10, .16],                                              # 1-6-2-4-3-5, even 120 deg, banks alternate
    rpm=[1100, 2150, 3500, 5200, 7000, 8900], pipe=(1.25, 1.31), r=(.34, .26), asym=.62, edge=.6, lpk=.52, xo=.10, disp=.26, ta=.10, tb=.95, noise=.28, itk=.55, ita=1.5, jit=.05, tj=.22, drive=(2.4, 1.3), lp=(9500, 3400),
    eq=[('ls', 110, -1, .7), ('pk', 300, 3.5, .9), ('pk', 760, 2.5, 1.2), ('pk', 1650, 5.0, 1.5), ('pk', 3100, 4.5, 1.6), ('hs', 8000, -3, .7)], ires=[(310, 2.6, .8), (640, 3.0, 1.0), (1380, 2.6, .55), (2700, 2.2, .3)], tick=.16, burble=.12),
 'v12': dict(ang=[60 * i for i in range(12)], bank=[0, 1] * 6, cyl=[1., .98, 1.02, .97, 1.01, .99, 1.02, .98, 1., .97, 1.03, .99], hdr=[.02, .0, .05, .03, .0, .04, .01, .05, .03, .02, .04, .0],      # two even straight sixes 60 deg apart
    rpm=[1000, 2050, 3500, 5300, 7300, 9300], pipe=(1.62, 1.70), r=(.32, .24), asym=.60, edge=1.1, lpk=.55, xo=.22, disp=.30, ta=.085, tb=.62, noise=.15, itk=.42, ita=1.1, jit=.03, tj=.14, drive=(2.2, 1.2), lp=(11000, 3800),
    eq=[('ls', 120, -2, .7), ('pk', 280, 2.0, 1.1), ('pk', 950, 1.0, 1.2), ('pk', 1900, 4.5, 1.2), ('pk', 3400, 5.0, 1.3), ('hs', 9000, -3, .7)], ires=[(260, 2.4, .7), (560, 2.8, .9), (1250, 2.6, .6), (2400, 2.2, .3)], tick=.10, burble=.06)}
def combustion(name):
    S = SPEC[name]; K = len(S['ang']); red = {'v8': 8600, 'f6': 9200, 'v12': 9500}[name]; ph = np.array(S['ang']) / 720.; bank = np.array(S['bank']); meta = []
    for ri, rpm0 in enumerate(S['rpm']):
        T0 = 120. / rpm0; M = max(8, int(round({0: 2.2, 1: 1.7}.get(ri, 1.35) / T0))); n48 = int(round(M * T0 * SR)); n48 += n48 % 2; n = n48 * 2; rpm = M * 120. * SR / n48; T = 120. / rpm; f = rpm / 4000.
        for load in (1, 0):
            r = rng(name, ri, load); amp = np.array(S['cyl'])[None] * (1 + S['jit'] * (1.6 if ri == 0 else 1) * (1 if load else 1.7) * r.standard_normal((M, K))); amp = np.maximum(amp, .15)
            if not load and ri > 0:      # overrun: weak uneven combustion, a few late burns
                m = r.random((M, K)); amp *= np.where(m < S['burble'], r.uniform(1.35, 1.9, (M, K)), np.where(m > .8, .72, 1.))
            jit = np.abs(r.normal(0, S['tj'] * 1e-3 * (.35 / f ** .7) * (1 if load else 2.), (M, K))); itk = S['itk'] * (1 + .10 * r.standard_normal((M, K))) * (1 if load else .35)
            cs = 540. if load else 470.; D = [int(2 * p / cs * HR) for p in S['pipe']]; ta = S['ta'] * 1e-3 / f ** .45 * (1 if load else 2.4); tb = S['tb'] * 1e-3 / f ** .50 * (1 if load else 1.25)
            nz = cnoise(n, name, ri, load); ex, it, tk = _sim(n, 3, M, T, ph, bank, np.array(S['hdr']) * 1e-3, amp, jit, ta, tb, S['disp'], S['ita'], itk, nz, S['noise'] * (1 if load else .8), .2, D[0], D[1], S['r'][0], S['r'][1], S['lpk'], S['xo'], float(HR))
            ex = C(lambda y: hp(y, 24, 2), ex); ex /= rms(ex); it = C(lambda y: hp(res(y, S['ires']) + .12 * y, 60), it); it /= rms(it) + 1e-9
            d = S['drive'][0 if load else 1]; lpf = S['lp'][0 if load else 1] * (.55 + .45 * min(1, rpm / red * 1.25)); x = ex * .55 + .45 * C(lambda y: hp(y, 380), ex); x = sat(x * .8, d, .22 if load else .1); x = x + S['edge'] * (1 if load else .5) * C(lambda y: hp(y, 1500, 1), x)      # steepened wave fronts + tail-pipe radiation: brighter with load
            x = C(lambda y: eq(svf(y, lpf, .8), *S['eq']), x); x[1] *= S['asym']; m = x[0] + x[1]; w = C(lambda y: hp(y, 260, 1), x[0] - x[1]) * .45; x = np.stack([m + w, m - w]); x /= rms(x)      # unequal banks keep the half orders alive in mono
            ig = (.42 if load else .10) * (1.25 if name != 'v8' else .8); ii = np.stack([it, np.roll(it, 23)]); mech = C(lambda y: bpf(y, 2600, 9000), tk); mech /= rms(mech) + 1e-9
            y = x + ii * ig + np.stack([mech, np.roll(mech, 41)]) * S['tick'] * (.6 if load else 1.0)
            if name == 'f6':                        # straight-cut gears whine with the crank (order 11.5, wrapped to the loop)
                for od, g in ((round(11.5 * 2 * M) / (2 * M), .055), (round(23.2 * 2 * M) / (2 * M), .028)): t = np.arange(n) / n; y += g * np.sin(TAU * od * 2 * M * t + .8 * np.sin(TAU * 2 * M * t)) * smooth(1800, 5200, rpm)
            y = cconv(y, body(7, name)); y = C(lambda q: hp(q, 26, 2), y); y = sat(y / rms(y) * .32, 1.15, .04); y -= y.mean(1, keepdims=True); z = crs(y, n48); finish(name, ri, load, z, rpm, M * 2, red, meta)
    return meta
def finish(name, ri, load, z, rpm, revs, red, meta):
    z = z * db(-17.5 - lufs_loop(z)); pk = np.abs(z).max(); z *= min(1, .84 / pk); save(f'e_{name}_{ri}{"on" if load else "off"}', z); meta.append(dict(i=ri, load=load, rpm=rpm, rel=rpm / red, n=z.shape[1], revs=revs)); json.dump(meta, open(f'{SCR}/r/e_{name}.json', 'w'))
# ---------------------------------------------------------------- electric drives
EV = {'ev1': dict(red=16500, rel=[.05, .13, .28, .52, .84]), 'ev2': dict(red=20000, rel=[.045, .12, .27, .50, .82])}
RES = {'ev1': [(310, 1.6, .9), (720, 2.2, 1.), (1500, 2.4, .75), (2900, 2.5, .4), (5200, 2.0, .18)], 'ev2': [(240, 1.5, .9), (560, 2.0, 1.), (1250, 2.6, 1.1), (2350, 2.8, 1.), (3900, 2.6, .75), (6200, 2.2, .4)]}
def electric(name):
    S = EV[name]; meta = []
    for ri, rel in enumerate(S['rel']):
        rpm0 = rel * S['red']; rev = rpm0 / 60; M = int(round(1.6 * rev)); M += M % 2; n48 = int(round(M / rev * SR)); n48 += n48 % 2; n = n48 * 2; rpm = M * 60. * SR / n48; f1 = rpm / 60; th = TAU * M * np.arange(n) / n; Q = lambda o: round(o * M) / M      # any order, snapped to the loop
        for load in (1, 0):
            r = rng(name, ri, load); o = np.zeros((2, n)); wob = sum(r.uniform(.3, 1) / k * np.sin(TAU * k * np.arange(n) / n + r.random() * TAU) for k in range(1, 7))      # slow loop-periodic drift
            def tone(od, g, p=0., fm=0., fo=1., am=0., bend=.0):
                if od * f1 > 15500: return
                x = np.sin(th * Q(od) + r.random() * TAU + fm * np.sin(th * Q(fo) + r.random() * TAU) + bend * wob) * (1 + am * np.sin(th * Q(fo) + r.random() * TAU)); o[:] = o + pan2(x, p) * g
            if name == 'ev1':        # refined: soft hum of two motors, clear but quiet gear whine, air
                for u, p in ((1., -.35), (.931, .35)):
                    for h, g in ((1, .55), (2, .85), (3, .48), (4, .55), (6, .30), (8, .22)): tone(h * u, g * (1 if load else .55), p * (.4 if h < 3 else 1), .10, .5, .05, .10)
                    for od, g in ((9.4, .62 if load else .22), (12, .56 if load else .46), (18.8, .28 if load else .10), (24, .30 if load else .14), (36, .06), (48, .05 if load else .02)): tone(od * u, g, p, .35, 1, .12, .25)
                nzg = .34 if load else .22
            else:                    # four motors with slightly different ratios, hard whine, growl from the intermodulation
                for u, p in ((1., -.6), (1.021, .6), (.943, -.25), (.962, .25)):
                    for h, g in ((1, .5), (2, .8), (3, .7), (5, .42), (6, .75), (7, .3)): tone(h * u, g * (1 if load else .45), p, .55 if load else .2, .5, .22, .12)
                    for od, g in ((8, .30 if load else .42), (12, .72 if load else .30), (16, .22 if load else .30), (18, .40 if load else .1), (24, .42 if load else .16), (30, .16), (48, .12 if load else .04)): tone(od * u, g, p, .9 if load else .4, 1, .30, .3)
                nzg = .42 if load else .26
            hard = o if name == 'ev1' else np.tanh(o * (.75 if load else .35)) * 1.6
            nzw = np.stack([cnoise(n, name, ri, load, c) for c in range(2)]); air = C(lambda y: bpf(y, 700, 7000, 1), nzw); air /= rms(air); air *= 1 + .5 * np.sin(th * Q(2)) * (1 if name == 'ev2' else .4)
            y = C(lambda q: res(q, RES[name]) + .22 * q, hard); y = y / rms(y) + air * nzg * (.35 + .5 * rel)
            if name == 'ev2' and load: y = sat(y * .55, 1.7, .15); y /= rms(y)
            y = cconv(y, body(6, name)); y = C(lambda q: hp(q, 34, 2), y); y = C(lambda q: lp(q, (9500 if load else 6500) if name == 'ev1' else (13000 if load else 8500), 2), y); y = y / rms(y) * .14; finish(name, ri, load, crs(y, n48), rpm, M, S['red'], meta)
    return meta
# ---------------------------------------------------------------- one-shots
def tail(x, wet=.25, sp='room', d=.4):
    x = down(np.pad(x, ((0, 0), (0, int(d * HR))))); x = x + hp(verb(x, sp), 150, sr=SR) * wet; return x * min(1, .8 / np.abs(x).max())
def st_shots():
    for k, (f0, br, g2) in enumerate(((78, 1., .7), (92, 1.3, 0), (66, .8, .9), (105, 1.6, .5))):       # overrun pops: single cracks and stutters
        d = tm(.34); o = np.zeros((2, len(d))); r = rng('pp', k); ts = [0.] + ([r.uniform(.03, .05)] if g2 else []) + ([r.uniform(.08, .11)] if k == 2 else [])
        for j, dt in enumerate(ts):
            t = tm(.22); w = white(len(t), 'pop', k, j); q = sine(f0 + 150 * br * dec(t, .009)) * dec(t, .026) * 1.1 + bpf(w, 220, 1900 * br) * dec(t, .010) * 1.2 + hp(w, 2300) * dec(t, .0042) * .9 * br; q = sat(q * 1.6, 2.6, .2); q = res(q, [(165, 3, .4), (420, 2.5, .5), (1250 * br, 2.5, .5)]) + q * .7; put(o, q, dt, (1, g2)[j > 0], .25 * (-1) ** j)
        save(f'pop{k}', tail(norm(o, .8), .35))
    for nm, f0, o1, lp_, crack in (('v8', 143, (1, .55, .35), 3200, .5), ('f6', 230, (1, .8, .6), 7000, .9), ('v12', 415, (1, .7, .5), 8000, .7)):    # up-shift: ignition cut gap, then the re-light bark
        t = tm(.30); n = len(t); w = white(n, 'sh', nm); a = np.where(t < .018, 1 - smooth(.0, .018, t), 0) * .0; b = np.maximum(t - .012, 0); e = (1 - dec(b, .0016)) * dec(b, .050); s = sum(np.sin(TAU * f0 * h * (t + .004 * np.exp(-t / .03)) + h) * g for h, g in zip((1, 2, 3), o1)); s = sat(s * e * 1.6 + bpf(w, 300, lp_) * e * .8 + hp(w, 2500) * dec(b, .006) * (t > .012) * crack, 2.4, .25)
        cl = modes(.30, np.array([310, 740, 1630, 2900, 4300]), [.5, .5, .45, .3, .2], [.02, .015, .012, .008, .006], .05, .004, 0.) * (.6 if nm == 'f6' else .25); save(f'shift_{nm}', tail(np.stack([s + cl + a, np.roll(s, 31) + cl]) * .5, .30))
    t = tm(.22); w = white(len(t), 'shev'); x = modes(.22, [140, 420, 980, 2100], [1, .5, .3, .2], [.03, .018, .01, .006], .2, .01, 0.) + bpf(w, 500, 4000) * dec(t, .006) * .5; save('shift_ev1', tail(np.stack([x, np.roll(x, 25)]) * .5, .2))
    t = tm(.30); x = sum(np.sin(TAU * np.cumsum(f * (1 - .32 * smooth(0, .16, t))) / HR) * g for f, g in ((1180, 1), (1770, .6), (2360, .5), (3540, .3))) * np.sin(np.pi * np.clip(t / .26, 0, 1)) ** .7 * dec(t, .10); save('shift_ev2', tail(np.stack([x, np.roll(x, 40)]) * .3, .2))
if __name__ == '__main__':
    for a in sys.argv[1:]: st_shots() if a == 'shots' else (combustion if a in SPEC else electric)(a)

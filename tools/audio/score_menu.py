"""Menu / garage loop: 40 bars of the race tempo felt in half time (20 slow bars, 70.3 BPM, 68.3 s), D minor / F major. Also the two finish stingers. usage: score_menu.py keys|beat|melody|stings
Form in slow bars: 0-7 groove with the race hook as a lazy answer phrase, 8-15 tune, 16-19 open air bridge that leads back."""
from inst import *
HB = 20; NL = HB * 32 * Q16; NLH = NL * 2
def P(b, s=0.): return int(round((b * 32 + s) * Q16 * 2))
_memo = {}
def M(fn, *a, **k):
    q = (fn.__name__, repr(a), repr(k))
    if q not in _memo: _memo[q] = fn(*a, **k)
    return _memo[q]
def lbus(): return np.zeros((2, NLH))
D9 = ('D2', ['F3', 'A3', 'C4', 'E4']); B9 = ('Bb1', ['D3', 'F3', 'A3', 'C4']); FA9 = ('A1', ['F3', 'A3', 'C4', 'G4']); C69 = ('C2', ['E3', 'G3', 'A3', 'D4']); G9 = ('G1', ['F3', 'A3', 'Bb3', 'D4']); C9s = ('C2', ['F3', 'G3', 'Bb3', 'D4']); C9 = ('C2', ['E3', 'G3', 'Bb3', 'D4']); A11 = ('A1', ['G3', 'C4', 'D4', 'E4']); F9 = ('F1', ['A3', 'C4', 'E4', 'G4']); EA = ('E2', ['G3', 'A3', 'C4', 'E4']); A7s = ('A1', ['G3', 'A3', 'D4', 'E4']); A7 = ('A1', ['G3', 'A3', 'C#4', 'E4']); BC = ('C2', ['F3', 'A3', 'Bb3', 'D4'])
H = [[(0, D9)], [(0, B9)], [(0, FA9)], [(0, C69)], [(0, D9)], [(0, B9)], [(0, G9)], [(0, C9s), (16, C9)], [(0, B9)], [(0, C69)], [(0, A11)], [(0, D9)], [(0, G9)], [(0, A11)], [(0, B9)], [(0, BC), (16, C9)], [(0, F9)], [(0, EA)], [(0, B9)], [(0, G9), (16, A7s), (24, A7)]]
def seg(b): l = H[b % HB]; return [(s, (l[i + 1][0] if i + 1 < len(l) else 32) - s, r, c) for i, (s, (r, c)) in enumerate(l)]
def at(b, s): return [c for k, c in H[b % HB] if k <= s][-1]
def sw(s): return s + (.42 if s % 4 == 2 else .2 if s % 2 else 0)      # lazy sixteenths
KICKS = [(b, s, v) for b in range(HB) if b not in (16, 17) for s, v in ([(0, 1), (14, .55), (20, .8)] if b % 2 == 0 else [(0, 1), (12, .45), (20, .85), (30, .4)])] + [(16, 0, .9), (17, 0, .7)]
def duck(depth, rel):
    g = np.ones(NL); W = int(.6 * SR); t = np.arange(W) / SR
    for b, s, v in KICKS: i = (P(b, sw(s)) // 2 + np.arange(W)) % NL; g[i] = np.minimum(g[i], 1 - depth * v * np.exp(-t / rel) * (1 - np.exp(-t / .002)))
    return g
def hpc(x, f): return circ(lambda y: hp(y, f, 2, SR), x, SR // 2)
def lpc(x, f): return circ(lambda y: lp(y, f, 2, SR), x, SR // 2)
def pong(x, steps, fb, n=6, lo=350, hi=5200):
    src = hpc(x, lo); w = np.zeros_like(x); d = int(steps * Q16)
    for k in range(1, n + 1): y = lpc(src, max(1300, hi - 700 * k)); w += np.roll(y[::-1] if k % 2 else y, d * k, 1) * fb ** k
    return w
def chorus(x, d=.012, dep=.0022, rate=.43):
    n = x.shape[1]; k = max(1, round(rate * n / SR)); t = np.arange(n); o = x.copy()
    for c in range(2): ph = TAU * k * t / n + c * np.pi / 2; q = (t - (d + dep * np.sin(ph)) * SR) % n; i = q.astype(int); f = q - i; o[c] = x[c] * .8 + .55 * (x[1 - c][i] * (1 - f) + x[1 - c][(i + 1) % n] * f)
    return o
def st_keys():
    ep, pd, gt, bs, ch = lbus(), lbus(), lbus(), lbus(), lbus()
    for b in range(HB):
        for s, d, r, c in seg(b):
            pat = [(0, 10, .72), (12, 3, .42), (20, 9, .58)] if b % 2 == 0 else [(0, 8, .7), (10, 2.5, .38), (14, 5, .5), (22, 8, .5)]
            if b in (16, 17): pat = [(0, 30, .62)]
            for ps, pd_, v in pat:
                if ps < s or ps >= s + d: continue
                if d < 32 and ps > s + 9: continue
                for i, k in enumerate(at(b, ps)[1]): cput(ep, M(rhodes, F(k), round(min(pd_, s + d - ps) * S16, 4), v - .05 * (i % 2), i), P(b, sw(ps)) + int(i * .006 * HR), .22, (-.35, -.1, .15, .4)[i])
            if s and not any(p[0] == s for p in pat):
                for i, k in enumerate(c): cput(ep, M(rhodes, F(k), round((d - 1) * S16, 4), .56, i), P(b, s) + int(i * .006 * HR), .22, (-.35, -.1, .15, .4)[i])
            fc = float(np.interp(b, [0, 8, 15, 16, 19], [900, 1500, 2100, 1100, 1900]))
            for i, k in enumerate([r[:-1] + str(int(r[-1]) + 1)] + c): cput(pd, M(ssaw, F(k), round(d * S16 * .99, 4), 1., i, round(fc, -1), .35, .5, 7, 12), P(b, s), .13, (0, -.5, .5, -.25, .3)[i])
            if b >= 16:
                for i, k in enumerate(c[1:]): cput(ch, M(choir, F(k) * (2 if i else 1), round(d * S16, 4), .5, i, .6, .9), P(b, s), .30, (-.5, .5, 0)[i])
            # bass: round sub with a soft second harmonic
            f = F(r); f = f if f > 40 else f * 2; nx = F(at(b + (s + d) // 32, (s + d) % 32)[0]); nx = nx if nx > 40 else nx * 2; q = [(0, 9, 1.), (12, 1.6, .6), (14, 5, .8), (20, 5, .95), (26, 1.7, .6)] if b < 16 else [(0, 14, .8), (16, 14, .7)]
            for ps, pd_, v in q:
                if s <= ps < s + d: cput(bs, M(subnote, f * (1.5 if ps == 26 and b % 2 else 1), round(pd_ * S16, 4), v, .42, .07), P(b, sw(ps)), .62)
            if s + d == 32 and b < 16: g = nx * 2 ** (-2 / 12) if b % 2 else nx * 2 ** (2 / 12); a = int(round(69 + 12 * np.log2(g / 440))); a = a if (a - 2) % 12 in (0, 2, 3, 5, 7, 8, 10) else a - 1; cput(bs, M(subnote, midi(a), round(2.8 * S16, 4), .7, .42, .07), P(b, 28), .62); cput(bs, M(subnote, nx, round(1.2 * S16, 4), .5, .42, .05), P(b, 31), .5)
        # muted guitar figure, sixteenths of the slow bar
        fig = [0, 2, 3, 1, 4, 3, 2, 4, 0, 3, 4, 2, 5, 4, 3, 2]
        for i in range(16):
            s = i * 2; r, c = at(b, s); ld = [F(c[0]), F(c[1]), F(c[2]), F(c[3]), F(c[1]) * 2, F(c[2]) * 2]; v = (.95, .4, .6, .75, .5, .8, .45, .62)[i % 8]
            if b < 16 and i in (1, 8) and b % 2: continue
            cput(gt, M(guitar, round(ld[fig[(i + 4 * (b % 2)) % 16]], 3), .20 if b < 16 else .5, v, i % 2, .55 if b < 16 else .15), P(b, sw(s)), .36 * (1 if b > 1 else .7), .45 if i % 2 else -.45)
    e, p, g, b, c = (cdown(x) for x in (ep, pd, gt, bs, ch)); e = chorus(circ(lambda y: eq(y, ('pk', 300, -2, .8), ('pk', 1800, 2, .8), sr=SR), e, SR)); g = hpc(g, 170); g = g + pong(g, 6, .40, 5)
    p = hpc(chorus(p), 150); save('menu_ep', (e + hpc(cverb(e, 'plate'), 200) * .20) * duck(.18, .16)); save('menu_pad', (p + hpc(cverb(p, 'hall'), 200) * .35) * duck(.42, .22) + (c + hpc(cverb(c, 'air'), 250) * .6) * .6)
    save('menu_gtr', g + hpc(cverb(g, 'plate'), 250) * .22); save('menu_bass', b * duck(.35, .09))
def st_beat():
    dry, room = lbus(), lbus()
    def D(x, b, s, g=1., p=0., r=.2): i = P(b, sw(s)); cput(dry, x, i, g, p); cput(room, x, i, g * r, p)
    for b, s, v in KICKS: D(M(kick, 1, 0, 50, .16), b, s, .80 * v, 0, .06)
    for b in range(HB):
        br = b in (16, 17)
        for s in (8, 24):
            if br: continue
            D(M(snare, .55, s % 3, .9), b, s, .62, .03, .5); D(M(clap, 1, b % 3, .14), b, s, .36, 0, .5); D(M(rim, 1, 1490), b, s, .10, -.2, .4)
        if not br:
            for s, v in ((6, .10), (18, .16), (30, .13)): b % 2 and D(M(snare, .5, 1, .5), b, s, v * 1.6, -.1, .5)
        for s in range(0, 32, 2):
            a = (1, .42, .72, .5)[(s // 2) % 4]
            if not br: D(M(hat, 1, s % 3), b, s, .20 * a, .32, .1); s % 16 == 12 and D(M(hat, 1, s % 3, True), b, s, .15, .3, .2)
            D(M(shaker, 1, s % 4, .075), b, s, .16 * (a if not br else a * .6), -.38, .15)
        for s, f, v in ((3 * 2, 196, .5), (11 * 2, 262, .7), (13 * 2, 196, .55), (15 * 2, 233, .8)) if b % 2 else ((5 * 2, 262, .6), (13 * 2, 196, .6)):
            (br or b > 1) and D(M(conga, f, .9, s, .22), b, s, .30 * v, .5 if f < 220 else .3, .35)
        if b in (7, 15):
            for i, s in enumerate((26, 27, 28, 29, 30, 31)): D(M(snare, .6, i % 3, .6), b, s, .16 + .06 * i, .1 * (-1) ** i, .5)
    for b, v in ((0, .5), (8, .7), (16, .6)): D(M(crash, 1, b, 3.2, .9), b, 0, .20 * v, .25, .4)
    for b, d in ((8, 2.2), (16, 2.), (0, 2.6)): x = revcym(d, 1, b); cput(dry, x, P(b) - x.shape[1], .16)
    x, r = cdown(dry), cdown(room); x = x + hpc(cverb(r, 'room'), 150) * .5 + hpc(cverb(r, 'plate'), 300) * .5; save('menu_beat', cgain(x, lambda y: comp(y, -16, 2., .02, .12)))
TUNE = {1: [(16, 3, 'D5'), (19, 3, 'F5'), (22, 2, 'E5'), (24, 3, 'C5'), (27, 3, 'D5'), (30, 8, 'A4')], 3: [(16, 3, 'G5'), (19, 3, 'E5'), (22, 2, 'D5'), (24, 3, 'E5'), (27, 5, 'C5')], 5: [(16, 3, 'D5'), (19, 3, 'F5'), (22, 2, 'E5'), (24, 3, 'C5'), (27, 3, 'D5'), (30, 8, 'A5')], 7: [(16, 3, 'G5'), (19, 3, 'E5'), (22, 2, 'D5'), (24, 8, 'E5')],
        8: [(0, 6, 'F5'), (6, 2, 'G5'), (8, 10, 'A5'), (20, 4, 'G5'), (24, 8, 'F5')], 9: [(0, 6, 'G5'), (6, 2, 'A5'), (8, 12, 'E5'), (24, 4, 'D5'), (28, 4, 'E5')], 10: [(0, 10, 'G5'), (12, 4, 'E5'), (16, 8, 'C6'), (24, 8, 'A5')], 11: [(0, 12, 'A5'), (16, 4, 'F5'), (20, 4, 'G5'), (24, 8, 'A5')], 12: [(0, 6, 'Bb5'), (6, 2, 'A5'), (8, 10, 'D6'), (20, 4, 'C6'), (24, 8, 'A5')], 13: [(0, 6, 'C6'), (6, 2, 'A5'), (8, 10, 'G5'), (20, 4, 'E5'), (24, 8, 'G5')], 14: [(0, 6, 'D6'), (6, 2, 'C6'), (8, 12, 'A5'), (24, 4, 'F5'), (28, 4, 'G5')], 15: [(0, 12, 'G5'), (16, 8, 'Bb5'), (24, 7, 'C6')],
        16: [(0, 10, 'C6'), (16, 8, 'G5')], 17: [(0, 10, 'A5'), (16, 8, 'E5')], 18: [(0, 10, 'F5'), (16, 8, 'D5')], 19: [(0, 8, 'A4'), (16, 7, 'D5'), (24, 7, 'C#5')]}
def st_melody():
    kb = lbus(); n = NLH + int(1. * HR)
    for b, l in TUNE.items():
        for s, d, k in l: cput(kb, M(kalimba, F(k), .9 if s % 8 == 0 else .7, s % 3), P(b, sw(s) if b < 8 else s), .42, .18); b >= 8 and d >= 8 and b < 16 and cput(kb, M(kalimba, F(k) * 2, .5, 1), P(b, s + 4), .22, -.4)
    nt = sorted(((b * 32 + s) * S16, d * S16 * .95, F(k) / 2, .9 if s % 8 == 0 else .75) for b, l in TUNE.items() if 8 <= b < 16 for s, d, k in l); x, e, f, v = line(nt, n, .05, 5, 12, .8, vib=.006, seed='ml', atk=.03, rel=.25); x = svf(np.tanh(x), 500 + f * 2.2 + 1600 * e * v, .8) * e * v
    y = x[:, :NLH].copy(); t = x[:, NLH:]; y[:, :t.shape[1]] += t; k, l = cdown(kb), hpc(cdown(y), 160); x = k + pong(k, 6, .42, 5) * .9 + hpc(cverb(k, 'hall'), 250) * .30; save('menu_mel', x + (l + pong(l, 6, .3, 3) * .6 + hpc(cverb(l, 'hall'), 220) * .35) * .34)
def st_stings():
    def fin(o, dur, wet, sp='hall'):
        x = down(o); x = x + hp(verb(x, sp), 160, sr=SR) * wet; u = np.arange(x.shape[1]) / SR; return hp(x, 28, 2, SR) * np.where(u > dur - 1.4, .5 + .5 * np.cos(np.pi * np.clip((u - dur + 1.4) / 1.4, 0, 1)), 1)
    T = lambda s: s * S16
    d = 6.2; o = bus(d)                                    # win: Bb - C - D major, brass and wide saws, bells climb out of the last chord
    for s, l, c, m in ((0, 2.7, ['Bb2', 'F3', 'Bb3', 'D4', 'F4'], 'F5'), (3, 2.7, ['C3', 'G3', 'C4', 'E4', 'G4'], 'G5'), (6, 1.8, ['C3', 'G3', 'E4', 'G4', 'Bb4'], 'Bb5'), (8, 20, ['D3', 'A3', 'D4', 'F#4', 'A4', 'D5'], 'A5')):
        long = s == 8; dd = l * S16 if not long else 2.4
        for i, k in enumerate(c): put(o, brass(F(k), dd, .95, (s, i), 1.0, 5, rel=.12 if not long else .9), T(s), .13, (-.45, .4, -.15, .25, 0, .1)[i]); put(o, ssaw(F(k), dd, 1, i, 3600 if not long else 4200, .006, .12 if not long else 1.2, 7, 18, 1., 3000, .3), T(s), .13, (-.4, .4, 0, -.2, .2, 0)[i])
        put(o, brass(F(m), dd, 1, (s, 'm'), .9, 7, rel=.12 if not long else .9, wid=.7), T(s), .22); put(o, sum(subnote(F(c[0]) / (2 if F(c[0]) > 70 else 1), dd, 1, .4, .12 if not long else .8) for _ in (0,)), T(s), .5); put(o, kick(1, 1), T(s), .8); s and put(o, snare(1, s), T(s), .6)
        put(o, taiko(60, 1, s), T(s), .4, .3)
    put(o, brass(F('F#5'), 1.9, .9, 'th', .9, 6, rel=.9), T(12), .14, -.3); put(o, brass(F('D6'), 1.5, .9, 'to', .8, 6, rel=.9), T(16), .14, .3)
    for i, k in enumerate(('D5', 'A5', 'D6', 'F#6', 'A6', 'D7')): put(o, bell(F(k), .8 - .08 * i, i, 2.4), T(10 + 2 * i), .13, .6 * (-1) ** i)
    put(o, crash(1, 'w', 3.2, 1.3), T(8), .42); put(o, crash(1, 'w0', 3.2, .8), 0, .2); put(o, boom(92, 36.7, 2.0, .5, .07), T(8), .6); [put(o, snare(.8, i, .6), T(6 + i * .5), .3 + .12 * i, .1 * (-1) ** i) for i in range(4)]
    save('stinger_win', fin(o, d, .30))
    d = 6.6; o = bus(d)                                    # not first: warm, unhurried, ends on an open F major ninth
    for s, l, r, c in ((0, 7.5, 'G1', ['F3', 'Bb3', 'D4', 'A4']), (8, 7.5, 'C2', ['F3', 'Bb3', 'D4', 'G4']), (16, 22, 'F1', ['A3', 'C4', 'E4', 'G4'])):
        for i, k in enumerate(c): put(o, rhodes(F(k), l * S16, .72, i), T(s) + .012 * i, .26, (-.35, -.1, .15, .4)[i]); put(o, ssaw(F(k), l * S16, 1, i, 1500, .12, .9, 7, 12), T(s), .07, (-.5, .5, -.2, .2)[i])
        put(o, subnote(F(r) * (2 if F(r) < 45 else 1), l * S16 * .9, .9, .42, .3), T(s), .42); put(o, kick(1, 0, 50, .16), T(s), .4)
    for s, k, v in ((0, 'A4', .8), (3, 'D5', .8), (6, 'C5', .75), (8, 'D5', .8), (11, 'F5', .85), (14, 'G5', .75), (16, 'A5', .9), (20, 'G5', .6), (24, 'E5', .6), (28, 'C6', .5)): put(o, kalimba(F(k), v, s), T(s), .34, .2); put(o, kalimba(F(k), v * .4, s), T(s + 3), .30, -.5)
    put(o, crash(1, 'l', 3.2, .9), T(16), .10); save('stinger_ok', fin(o, d, .34))
if __name__ == '__main__':
    for s in sys.argv[1:]: globals()['st_' + s]()

"""Race loop: 44 bars, D minor, 140.6 BPM (75.1 s). Form A1 A2 | B1 B2 | bridge | A3. usage: score_race.py drums|bass|harm|arps|lead|energy ...
All material is original. Bars 0-7 A1 (dark drive), 8-15 A2 (strings, stabs), 16-23 B1 (break beat, lifted harmony), 24-31 B2 (anthem, four on the floor), 32-35 bridge (half time, air), 36-43 A3 (everything)."""
from inst import *
BARS = 44; L16 = BARS * 16; NL = L16 * Q16; NLH = NL * 2; DURL = NL / SR
def P(b, s=0.): return int(round((b * 16 + s) * Q16 * 2))
def TM(b, s=0.): return (b * 16 + s) * S16
_memo = {}
def M(fn, *a, **k):
    q = (fn.__name__, repr(a), repr(k))
    if q not in _memo: _memo[q] = fn(*a, **k)
    return _memo[q]
def lbus(): return np.zeros((2, NLH))
# ---------------------------------------------------------------- harmony: (step, bass, voicing) per bar
Dm9 = ['D3', 'A3', 'F4', 'A4', 'E5']; Dm9b = ['D3', 'A3', 'F4', 'A4', 'D5']; DmC = ['D3', 'A3', 'F4', 'A4', 'C5']; BbM = ['Bb2', 'F3', 'D4', 'A4', 'D5']; Bb69 = ['Bb2', 'F3', 'D4', 'G4', 'C5']; Gm9 = ['G2', 'D3', 'Bb3', 'F4', 'A4']; Gm7 = ['G2', 'D3', 'Bb3', 'F4', 'D5']
Cad = ['C3', 'G3', 'E4', 'G4', 'D5']; As4 = ['A2', 'E3', 'D4', 'G4', 'A4']; A7 = ['A2', 'E3', 'C#4', 'G4', 'A4']; FA = ['A2', 'F3', 'C4', 'A4', 'C5']; DmF = ['F2', 'D3', 'A3', 'F4', 'D5']; CE = ['E3', 'G3', 'C4', 'G4', 'C5']; C7s = ['C3', 'G3', 'Bb3', 'F4', 'C5']; C_ = ['C3', 'G3', 'C4', 'E4', 'C5']
Bba = ['Bb2', 'F3', 'D4', 'F4', 'C5']; Ebm = ['Eb3', 'Bb3', 'D4', 'G4', 'Bb4']; Am7 = ['A2', 'E3', 'C4', 'G4', 'C5']; Fa9 = ['F2', 'C3', 'A3', 'G4', 'C5']; A7C = ['C#3', 'A3', 'E4', 'G4', 'A4']; C9s = ['C3', 'G3', 'Bb3', 'D4', 'F4']; Ds2 = ['D3', 'A3', 'D4', 'E4', 'A4']; BbD = ['D3', 'Bb3', 'D4', 'F4', 'Bb4']; GmD = ['D3', 'Bb3', 'D4', 'E4', 'G4']
H = {0: [(0, 'D1', Dm9)], 1: [(0, 'D1', Dm9b)], 2: [(0, 'Bb0', BbM)], 3: [(0, 'Bb0', Bb69)], 4: [(0, 'G1', Gm9)], 5: [(0, 'G1', Gm7)], 6: [(0, 'C1', Cad)], 7: [(0, 'A0', As4), (8, 'A0', A7)],
     8: [(0, 'D1', Dm9b)], 9: [(0, 'C1', DmC)], 10: [(0, 'Bb0', BbM)], 11: [(0, 'A0', FA)], 12: [(0, 'G1', Gm9)], 13: [(0, 'F1', DmF)], 14: [(0, 'E1', CE)], 15: [(0, 'C1', C7s), (8, 'C1', C_)],
     16: [(0, 'Bb0', Bba)], 17: [(0, 'C1', C_)], 18: [(0, 'D1', DmC)], 19: [(0, 'A0', FA)], 20: [(0, 'G1', Gm9)], 21: [(0, 'F1', DmF)], 22: [(0, 'Eb1', Ebm)], 23: [(0, 'A0', As4), (8, 'A0', A7)],
     24: [(0, 'Bb0', Bba)], 25: [(0, 'C1', C_)], 26: [(0, 'A0', Am7)], 27: [(0, 'D1', Dm9)], 28: [(0, 'G1', Gm9)], 29: [(0, 'C1', C9s), (8, 'C1', C_)], 30: [(0, 'F1', Fa9)], 31: [(0, 'C#1', A7C)],
     32: [(0, 'D1', Ds2)], 33: [(0, 'D1', BbD)], 34: [(0, 'D1', GmD)], 35: [(0, 'A0', As4), (8, 'A0', A7)],
     36: [(0, 'D1', Dm9)], 37: [(0, 'C1', DmC)], 38: [(0, 'Bb0', BbM)], 39: [(0, 'A0', FA)], 40: [(0, 'G1', Gm9)], 41: [(0, 'C1', C9s)], 42: [(0, 'Bb0', Bba), (8, 'C1', C_)], 43: [(0, 'A0', As4), (8, 'A0', A7)]}
def seg(b): l = H[b]; return [(s, (l[i + 1][0] if i + 1 < len(l) else 16) - s, r, c) for i, (s, r, c) in enumerate(l)]
def root(b, s): b, s = (b + int(s // 16)) % BARS, s % 16; return F([r for k, r, c in H[b] if k <= s][-1])
def chord(b, s): return [c for k, r, c in H[b % BARS] if k <= s][-1]
SEC = lambda b: 'A1' if b < 8 else 'A2' if b < 16 else 'B1' if b < 24 else 'B2' if b < 32 else 'BR' if b < 36 else 'A3'
# ---------------------------------------------------------------- kick pattern drives the side chain
KICKS = []
for b in range(BARS):
    q = SEC(b)
    if q in ('A1', 'A2', 'B2', 'A3'): l = [(0, 1), (4, .96), (8, 1), (12, .96)] + ([(14, .62)] if b % 4 == 3 else [(11, .5)] if q != 'A1' and b % 2 else [])
    elif q == 'B1': l = [(0, 1), (6, .85), (10, 1)] if b % 2 == 0 else [(0, 1), (3, .7), (7, .75), (10, 1), (14, .55)]
    else: l = [(0, 1)] if b < 35 else [(0, .9), (2, .5), (4, .8), (6, .6), (8, .85), (9, .6), (10, .8), (11, .7), (12, .85), (12.5, .6), (13, .8), (13.5, .7)]
    if b == 23: l = [(0, 1), (6, .85), (8, .9)]
    if b == 31: l = [(0, 1), (4, .95), (8, 1), (10, .7), (11, .8)]
    if b == 15: l = [(0, 1), (4, .95), (8, 1), (11, .7)]
    if b == 43: l = [(0, 1), (4, .95), (8, 1), (11, .8), (13, .7)]
    KICKS += [(b, s, v) for s, v in l]
def duck(depth, rel, sr=SR):
    n = NL * sr // SR; g = np.ones(n); W = int(.42 * sr); t = np.arange(W) / sr
    for b, s, v in KICKS: i = (P(b, s) * sr // HR + np.arange(W)) % n; g[i] = np.minimum(g[i], 1 - depth * v * np.exp(-t / rel) * (1 - np.exp(-t / .0012)))
    return g
def fx(x, name, g, lo=180): return circ(lambda y: hp(y, lo, 2, SR), cverb(x, name), SR // 2) * g
def pong(x, steps, fb, n=6, lo=350, hi=6000, dk=700):
    src = circ(lambda y: hp(y, lo, 2, SR), x, SR // 2); w = np.zeros_like(x); d = int(steps * Q16)
    for k in range(1, n + 1): y = circ(lambda z: lp(z, max(1500, hi - dk * k), 1, SR), src, 4800); y = y[::-1] if k % 2 else y; w += np.roll(y, d * k, 1) * fb ** k
    return w
# ================================================================ stem 1a: drums
def st_drums():
    dry, room, big = lbus(), lbus(), lbus()
    def D(x, b, s, g=1., p=0., r=.2, h=0.):
        i = P(b, s); cput(dry, x, i, g, p); r and cput(room, x, i, g * r, p); h and cput(big, x, i, g * h, p)
    for b, s, v in KICKS: D(M(kick, 1, int(s) % 3, 47, .135), b, s, 1.10 * v, 0, .05)
    for b in range(BARS):
        q = SEC(b); fill = b in (7, 15, 23, 31, 35, 43)
        if q != 'BR':
            for s in (4, 12):
                if b in (15, 31, 43) and s == 12: continue
                D(M(snare, 1, b % 3), b, s, .95, .02, .40, .10); D(M(clap, 1, b % 4), b, s, .50, 0, .35, .10)
        elif b in (33, 34): D(M(snare, 1, 1, 1.5), b, 8, 1.05, 0, .7, .45); D(M(clap, 1, 2, .2), b, 8, .5, 0, .5, .5)
        # ghost notes
        g = {'A1': [(7, .16), (15, .14)], 'A2': [(7, .22), (9, .2), (15, .2)], 'B1': [(2, .16), (7, .3), (9, .28), (11, .18), (15, .32)], 'B2': [(7, .2), (9, .22), (15, .24)], 'A3': [(7, .24), (9, .26), (14, .2), (15, .3)], 'BR': []}[q]
        for s, v in g: (not fill or s < 11) and D(M(snare, .5, 3 + s % 3, .6), b, s, v * 1.8, -.12, .4)
        # hats: offbeat open hat, sixteenth grid with accents that shift every other bar
        for s in range(16):
            if q == 'BR' and not (b >= 34 and s % 2 == 0): continue
            if b == 35 and s >= 13 or b in (15, 31, 43) and s >= 13: continue
            a = (.75, .34, .62, .42)[s % 4] * (1.12 if (s + 3 * (b % 2)) % 8 == 0 else 1) * {'A1': .8, 'A2': .95, 'B1': 1.05, 'B2': .95, 'A3': 1.05, 'BR': .5}[q]
            if q == 'A1' and s % 2 and b < 4: a *= .55
            D(M(hat, 1, s % 4), b, s + (.10 if s % 2 else 0), .42 * a, .30, .08)
            if s % 4 == 2 and q in ('A1', 'A2', 'B2', 'A3'): D(M(hat, 1, s % 3, True), b, s, (.40 if q != 'A1' else .34), -.26, .12)
        if q == 'B1' and b % 2: D(M(hat, 1, 1, True), b, 14, .30, -.3, .15)
        # percussion: 3-3-2 rim against the grid, congas in the lifted section
        if q in ('A1', 'A2', 'A3'):
            for s, v in ((3, .8), (6, .6), (11, .8), (14, .5)): D(M(rim, 1, (1720, 1490)[s % 2]), b, s, .15 * v, -.5, .25)
        if q in ('B1', 'B2'):
            for s, f, v in ((2, 260, .5), (3, 310, .8), (6, 210, .7), (10, 260, .6), (13, 310, .7), (14, 210, .8)): D(M(conga, f, 1, s), b, s, .20 * v, .5 if f > 250 else .25, .25)
    # fills
    T = lambda f, v, k: M(taiko, f, v, ('fl', k % 3), .8)
    for i, s in enumerate((12, 13, 14, 14.5, 15, 15.5)): D(M(snare, .8, i % 3, .7), 7, s, .34 + .08 * i, .1 * (-1) ** i, .4, .1)
    for i, s in enumerate((10, 11, 12, 13, 13.5, 14, 15)): D(T((132, 118, 132, 105, 118, 92, 74)[i], .85, i), 15, s, .56, .6 - .2 * i, .35, .15)
    for i, s in enumerate((9, 10, 12, 13, 14, 15)): D(M(snare, .9, i % 3), 23, s, (.35, .5, .9, .5, .75, .95)[i], 0, .5, .15)
    for i, s in enumerate((8.5, 9.5, 12, 12.5, 13, 14, 14.5, 15)): D(T((150, 132, 118, 118, 105, 92, 82, 70)[i], .9, i), 31, s, .55, .7 - .2 * i, .4, .2); s in (12, 14) and D(M(snare, 1, i % 3), 31, s, .85, 0, .5, .2)
    for i in range(24): s = 8 + i * .25 if i >= 0 else 0; s < 14 and D(M(snare, .8, i % 4, .6), 35, s, .16 + .55 * (i / 24) ** 1.3, .15 * (-1) ** i, .45, .15)
    for i in range(16): D(M(snare, .7, i % 4, .7), 34, i, .08 + .10 * i / 16, .15 * (-1) ** i, .5, .2) if i % 2 == 0 else None
    for i, s in enumerate((9, 10, 11, 12, 12.5, 13, 14, 14.5, 15, 15.5)): D(T((150, 118, 132, 118, 105, 105, 92, 82, 74, 66)[i], .95, i), 43, s, .55, .7 - .15 * i, .4, .2); s in (10, 12, 14, 15) and D(M(snare, 1, i % 3), 43, s, .8, 0, .5, .15)
    for b, v in ((0, .75), (8, .55), (16, .8), (24, .75), (32, .7), (36, .95)): D(M(crash, 1, b % 5, 3.2, 1.1), b, 0, .30 * v, .2 * (-1) ** (b // 8), .1, .2)
    dry, room, big = cdown(dry), cdown(room), cdown(big); w = fx(room, 'room', .5, 130) + fx(room, 'plate', .42, 280) + fx(big, 'hall', .75, 110)
    x = dry + w; x = cgain(x, lambda y: comp(y, -12, 2.2, .018, .10)) * 1.1; p = cgain(sat(x * 1.4, 2.2), lambda y: comp(y, -26, 6, .002, .09)); save('race_drums', x + circ(lambda y: hp(y, 90, sr=SR), p, SR // 2) * .16)
# ================================================================ stem 1b: bass
SC = [0, 2, 3, 5, 7, 8, 10]      # D natural minor (+ C# before D)
def passing(f0, f1):
    """scale tone next to the coming root, approached from the side of the current one"""
    a, b = (int(round(69 + 12 * np.log2(f / 440))) for f in (f0, f1)); sc = [m for m in range(20, 60) if (m - 2) % 12 in SC]
    if a == b: return midi(a + 7) if a < 32 else midi(a - 5)
    c = [m for m in sc if (m > b if a > b else m < b)]; return midi(c[0] if a > b else c[-1])
def st_bass():
    sb, md, rs = lbus(), lbus(), lbus()
    def N(f, b, s, d, v, br=1., sd=0): f = f * 2 if f < 27.6 else f; x, y = M(bassnote, round(f, 4), round(d * S16, 5), round(v, 2), sd % 3, br); cput(sb, x, P(b, s)); cput(md, y, P(b, s))
    A = [(0, 0, .8, .55), (2, 0, .85, .9), (3, 0, .8, .72), (5, 12, .7, .55), (6, 0, .9, .95), (7, 0, .8, .7), (10, 0, .9, .95), (11, 12, .7, .6), (13, 0, .8, .7), (14, 0, .85, .95)]
    A_ = [(0, 0, .8, .6), (2, 0, .85, .9), (3, 0, 1.6, .85), (6, 0, 1.6, .95), (9, 12, .7, .6), (10, 0, .85, .9), (11, 0, 1.6, .85), (14, 0, .85, .95)]
    for b in range(BARS):
        q = SEC(b); nxt = root(b + 1, 0)
        if q in ('A1', 'A2', 'A3'):
            br = {'A1': .55 + .07 * b, 'A2': 1.05, 'A3': 1.2}[q]
            for s, o, d, v in (A_ if q != 'A1' and b % 2 else A): N(root(b, s) * 2 ** (o / 12), b, s, d, v, round(br * (1.1 if s in (2, 6, 10, 14) else .85), 1), s)
            N(passing(root(b, 15), nxt), b, 15, .85, .8, round(br, 1), 1)
            if q == 'A3':
                for s, d, r, c in seg(b): cput(rs, M(reese, r_(r), round(d * S16 * .98, 4), .55, b % 2, 280, 1100), P(b, s))
        elif q in ('B1', 'B2'):
            for s, d, v in ((0, 5.6, 1), (6, 3.6, .9), (10, 4.4, .95)): f = root(b, s); cput(rs, M(reese, f, round(d * S16, 4), v, int(s) % 3, 320, 1700 if q == 'B2' else 1350), P(b, s)); cput(sb, M(subnote, f * 2 if f < 27.6 else f, round(d * S16, 4), v, .3), P(b, s), 1.05)
            f = passing(root(b, 15), nxt); cput(rs, M(reese, f, round(1.5 * S16, 4), .8, 1, 400, 1500), P(b, 14.5)); cput(sb, M(subnote, f, round(1.4 * S16, 4), .8, .3), P(b, 14.5))
            if q == 'B2':
                for s in (2, 3, 6, 7, 11, 14): N(root(b, s) * 2, b, s, .7, .42, .9, s)
        elif b < 35:
            for s in range(0, 16, 2): N(F('D1') * (2 if s in (6, 14) else 1), b, s, .9, (.35 + .1 * (b - 32)) * (1, .6, .8, .6)[(s // 2) % 4], round(.3 + .15 * (b - 32), 2), s)
            cput(sb, M(subnote, F('D1'), round(BAR * .96, 4), .55 if b > 32 else .8, .3, .1), P(b))
        else:
            for s in range(0, 14, 1): N(F('A0') * 2, b, s, .7, .35 + .045 * s, round(.5 + .06 * s, 1), s)
    a, m, r = cdown(sb), cdown(md), cdown(rs); m = eq(m, ('pk', 320, -2.5, 1.2), ('pk', 1900, 2, 1), ('hs', 7000, -4, .7), sr=SR); m = m + cverb(m, 'room') * .16; r = r + cverb(r, 'room') * .14
    save('race_bass', a * .50 * duck(.62, .075) + (m * .40 + r * .34) * duck(.70, .085))
def r_(r): f = F(r); return f * 2 if f < 27.6 else f
# ================================================================ stem 2a: pads, stabs, strings
def st_harm():
    pd, sb, st, air = lbus(), lbus(), lbus(), lbus()
    def cut(b): return float(np.interp(b, [0, 7, 8, 15, 16, 23, 24, 31, 32, 35, 36, 43], [600, 1900, 1500, 3800, 4200, 5200, 5600, 7200, 1100, 4800, 5200, 7500]))
    for b in range(BARS):
        q = SEC(b)
        for s, d, r, c in seg(b):
            for i, k in enumerate(c): cput(pd, M(ssaw, F(k), round(d * S16 * .985, 5), 1., i, round(cut(b), -1), .02, .10, 7, 15 if q[0] == 'A' else 19), P(b, s), .20 * (1, .9, .85, .8, .62)[i], (-.35, .3, -.15, .2, 0)[i])
            if q in ('B2', 'A3'): cput(pd, M(ssaw, F(c[-1]) * 2, round(d * S16 * .985, 5), .8, 9, 5200, .05, .1, 9, 22), P(b, s), .07)
        # syncopated chord stabs answer the hook
        for s, v in {'A1': [] if b < 4 else [(6, .6), (14, .7)], 'A2': [(3, .8), (6, .9), (11, .7), (14, .9)], 'B1': [], 'B2': [(2, .55), (6, .7), (10, .55), (14, .75)], 'BR': [], 'A3': [(3, .9), (6, 1), (11, .8), (14, 1)]}[q]:
            for i, k in enumerate(chord(b, s)[1:]): cput(sb, M(ssaw, F(k), round(1.1 * S16, 5), 1, i + 3, 700, .003, .05, 5, 14, .8, 3800, .06, .3), P(b, s), .17 * v, (-.6, .5, -.2, .3)[i])
        # short strings: 3-3-2 accents
        if q in ('A2', 'A3') or q == 'B2' and b >= 28:
            for s in range(16):
                a = (1, .5, .55, .95, .5, .55, .95, .6)[s % 8]; c = chord(b, s); f = F(c[(1, 2, 3, 2, 3, 4, 3, 2)[s % 8]]); f = f if f > 260 else f * 2
                cput(st, M(strings, f, .085, round(a, 2), s % 2, bright=1.2, voices=6, spic=True), P(b, s), .30, -.45); s % 2 == 0 and cput(st, M(strings, f / 2, .10, round(a, 2), s % 2, bright=.8, voices=5, spic=True), P(b, s), .30, .45)
        if q == 'B1' or q == 'B2':          # long high line behind the anthem
            for s, d, r, c in seg(b): cput(st, M(strings, F(c[3]) * (2 if F(c[3]) < 500 else 1), round(d * S16 * .97, 4), .7, 1, atk=.08, rel=.15, bright=1.2, voices=8), P(b, s), .12, .25)
        if q == 'BR':
            for s, d, r, c in seg(b):
                for j, k in enumerate(c[2:]): cput(air, M(choir, F(k), round(d * S16, 4), .5, j, .25, .5), P(b, s), .55, (-.5, .5, 0)[j])
    x, y, z, a = cdown(pd), cdown(sb), cdown(st), cdown(air); x = circ(lambda v: hp(v, 170, 2, SR), x, SR // 2); y = circ(lambda v: hp(v, 200, 2, SR), y, SR // 2); y = y + pong(y, 3, .36, 4)
    save('race_harm', x * duck(.78, .13) + fx(x, 'hall', .20) * duck(.5, .13) + (y + fx(y, 'plate', .25)) * .9 * duck(.4, .08) + (z + fx(z, 'hall', .40, 220)) * .85 * duck(.25, .08) + (a + fx(a, 'air', .55, 220)) * .42)
# ================================================================ stem 2b: arpeggios
def st_arps():
    o, bl = lbus(), lbus(); SQ = {'A1': [0, 2, 4, 3, 1, 2, 5, 4, 0, 3, 5, 2, 4, 1, 3, 5], 'A2': [0, 2, 4, 1, 3, 5, 2, 4, 0, 3, 5, 2, 6, 4, 3, 5], 'B1': [0, 3, 5, 6, 4, 3, 5, 2, 0, 3, 5, 6, 4, 5, 6, 7], 'B2': [0, 2, 4, 6, 1, 3, 5, 7, 0, 2, 4, 6, 7, 5, 3, 4]}
    SQ['A3'] = SQ['A2']; SQ['BR'] = SQ['A1']
    def lad(c): f = sorted(F(k) for k in c); f = [x if x > 230 else x * 2 for x in f]; f = sorted(set(round(x, 3) for x in f)); f += [x * 2 for x in f]; return [x for x in f if x < 2100] + [1174.66] * 4
    for b in range(BARS):
        q = SEC(b); fc = float(np.interp(b, [0, 7, 8, 15, 16, 24, 31, 32, 34.9, 35, 36, 43], [900, 4200, 2600, 7000, 6200, 7200, 8500, 1500, 5600, 7000, 7600, 9000])) * (.8 + .2 * math.sin(b * 1.3))
        for s in range(16):
            if q == 'A1' and b < 4 and s % 2: continue
            if b == 35 and s >= 14: continue
            v = (1, .5, .62, .92, .5, .65, .92, .58)[s % 8]; f = lad(chord(b, s))[SQ[q][s]]
            cput(o, M(pluck, f, .11, v, s % 3, round(fc, -2), .55, .05), P(b, s), .30, (-.4, .4, .12, -.12)[s % 4])
    for b, s, k, v in ((32, 0, 'A5', .8), (32, 6, 'E6', .5), (32, 11, 'D6', .55), (33, 0, 'F5', .8), (33, 6, 'D6', .5), (33, 10, 'Bb5', .6), (34, 0, 'G5', .8), (34, 6, 'E6', .55), (34, 11, 'Bb5', .6), (35, 0, 'A5', .8), (35, 8, 'C#6', .7)): cput(bl, M(bell, F(k), v, 0, 2.6), P(b, s), .13, .5 * math.sin(b * 16 + s))
    x, y = cdown(o), cdown(bl); x = x + pong(x, 3, .44, 6); save('race_arps', (x + fx(x, 'plate', .20)) * duck(.45, .10) + y + pong(y, 6, .4, 3) + fx(y, 'air', .5))
# ================================================================ stem 3a: melody
HOOK = {0: [(0, 3, 'D5'), (3, 3, 'F5'), (6, 2, 'E5'), (8, 3, 'C5'), (11, 3, 'D5'), (14, 4, 'A4')], 1: [(2, 2, 'C5'), (4, 7, 'D5'), (12, 2, 'E5'), (14, 2, 'F5')], 2: [(0, 3, 'G5'), (3, 3, 'F5'), (6, 2, 'D5'), (8, 3, 'F5'), (11, 3, 'E5'), (14, 4, 'D5')], 3: [(2, 2, 'C5'), (4, 4, 'D5'), (8, 5, 'A4'), (14, 2, 'A4')],
        4: [(0, 3, 'Bb4'), (3, 3, 'D5'), (6, 2, 'G5'), (8, 3, 'F5'), (11, 3, 'D5'), (14, 4, 'E5')], 5: [(2, 2, 'D5'), (4, 4, 'Bb4'), (8, 4, 'A4'), (12, 2, 'Bb4'), (14, 2, 'C5')], 6: [(0, 3, 'E5'), (3, 3, 'G5'), (6, 2, 'E5'), (8, 3, 'D5'), (11, 3, 'E5'), (14, 2, 'G5')], 7: [(0, 6, 'A5'), (6, 2, 'G5'), (8, 3, 'E5'), (11, 5, 'C#5')],
        12: [(0, 3, 'D5'), (3, 3, 'G5'), (6, 2, 'Bb5'), (8, 3, 'A5'), (11, 3, 'G5'), (14, 4, 'D5')], 13: [(2, 2, 'F5'), (4, 4, 'A5'), (8, 3, 'F5'), (11, 5, 'D5')], 14: [(0, 3, 'E5'), (3, 3, 'G5'), (6, 2, 'C6'), (8, 3, 'Bb5'), (11, 3, 'G5'), (14, 2, 'E5')], 15: [(0, 6, 'F5'), (6, 2, 'G5'), (8, 6, 'E5')],
        41: [(2, 2, 'F5'), (4, 4, 'A5'), (8, 3, 'G5'), (11, 3, 'F5'), (14, 2, 'G5')], 42: [(0, 6, 'A5'), (6, 2, 'F5'), (8, 3, 'G5'), (11, 3, 'E5'), (14, 2, 'G5')], 43: [(0, 6, 'A5'), (6, 2, 'G5'), (8, 3, 'A5'), (11, 5, 'C#6')]}
for a, c in ((8, 0), (9, 1), (10, 2), (11, 3), (36, 0), (37, 1), (38, 2), (39, 3), (40, 12)): HOOK[a] = HOOK[c]
ANTH = {16: [(0, 6, 'F5'), (6, 2, 'G5'), (8, 8, 'A5')], 17: [(0, 6, 'G5'), (6, 2, 'E5'), (8, 6, 'C5'), (14, 2, 'D5')], 18: [(0, 6, 'F5'), (6, 2, 'E5'), (8, 4, 'F5'), (12, 4, 'A5')], 19: [(0, 8, 'C6'), (8, 6, 'A5'), (14, 2, 'G5')], 20: [(0, 6, 'Bb5'), (6, 2, 'A5'), (8, 4, 'G5'), (12, 4, 'F5')], 21: [(0, 6, 'A5'), (6, 2, 'G5'), (8, 4, 'F5'), (12, 4, 'D5')], 22: [(0, 8, 'G5'), (8, 4, 'Bb5'), (12, 4, 'D6')], 23: [(0, 8, 'D6'), (8, 6, 'C#6'), (14, 2, 'A5')],
        24: [(0, 6, 'F5'), (6, 2, 'G5'), (8, 4, 'A5'), (12, 4, 'Bb5')], 25: [(0, 6, 'C6'), (6, 2, 'Bb5'), (8, 6, 'G5'), (14, 2, 'A5')], 26: [(0, 6, 'C6'), (6, 2, 'G5'), (8, 4, 'E5'), (12, 4, 'G5')], 27: [(0, 8, 'F5'), (8, 2, 'E5'), (10, 2, 'F5'), (12, 4, 'A5')], 28: [(0, 6, 'D6'), (6, 2, 'C6'), (8, 4, 'Bb5'), (12, 4, 'A5')], 29: [(0, 6, 'Bb5'), (6, 2, 'G5'), (8, 4, 'E5'), (12, 4, 'G5')], 30: [(0, 8, 'A5'), (8, 2, 'G5'), (10, 2, 'A5'), (12, 4, 'C6')], 31: [(0, 8, 'C#6'), (8, 7.5, 'E6')],
        36: [(0, 14, 'A5')], 37: [(0, 8, 'A5'), (8, 8, 'C6')], 38: [(0, 14, 'D6')], 39: [(0, 8, 'C6'), (8, 8, 'A5')], 40: [(0, 8, 'D6'), (8, 8, 'C6')], 41: [(0, 8, 'D6'), (8, 8, 'Bb5')], 42: [(0, 8, 'D6'), (8, 8, 'E6')], 43: [(0, 8, 'E6'), (8, 7.5, 'C#6')]}
def notes(tab, oct=1., gate=.92): return sorted((TM(b, s), d * S16 * (gate if d < 6 else .97), F(k) * oct, 1. if s % 8 == 0 else .86) for b, l in tab.items() for s, d, k in l)
def wrapl(x): y = x[:, :NLH].copy(); t = x[:, NLH:]; y[:, :t.shape[1]] += t; return y
def st_lead():
    n = NLH + int(.6 * HR); hk = notes(HOOK); an = notes(ANTH)
    x, e, f, v = line(hk, n, .035, 4, 9, .55, seed='h'); x2, _, _, _ = line(hk, n, .035, 2, 6, .3, .34, seed='h2'); t = np.arange(n) / HR
    bars = t / BAR; op = np.interp(bars, [0, 7.9, 8, 15.9, 36, 43.9], [.7, 1., 1., 1.25, 1.3, 1.45]); fc = np.minimum(15000, f * 1.2 + (3900 * op) * e ** 1.5 * v + 500); L = ladder(x * .8 + x2 * .45, fc, .34, 1.7); L = L + res(L, [(980, 1.8, .35), (2500, 2.4, .28)]); L = sat(L * e * v * 1.2, 1.5, .1)
    dbl = lbus()                                          # plucked octave double gives the hook its attack
    for t0, d, hz, vv in hk: cput(dbl, M(pluck, round(hz * 2, 3), .10, .8 * vv, 1, 4200, .5, .045), int(t0 * HR), .30, .25); cput(dbl, M(pluck, round(hz, 3), .13, .9 * vv, 2, 3600, .45, .05), int(t0 * HR), .30, -.25)
    y, e2, f2, v2 = line(an, n, .045, 9, 21, 1., vib=.0055, seed='a', atk=.014, rel=.16); y2, _, _, _ = line(notes(ANTH, .5), n, .045, 5, 13, .8, seed='a2', atk=.02, rel=.16); g = np.interp(bars, [0, 35.9, 36], [1, 1, .55]); fa = np.minimum(16000, 900 + f2 * 2.0 + np.interp(bars, [16, 23, 24, 31, 36, 43.9], [4200, 6000, 6800, 8600, 5200, 8000]) * e2); A = ladder(y * .75 + y2 * .55, fa, .12, 1.2) * e2 * v2 * g
    br = lbus()                                           # brass doubles the anthem an octave lower from B2 on, stabs in A3
    for b, l in ANTH.items():
        if 24 <= b < 32:
            for s, d, k in l: cput(br, M(brass, F(k) / 2, round(d * S16 * .93, 4), .9, 1, .85, 5, .3, .1, .04, .6), P(b, s), .20, -.15)
        if b >= 36:
            for s, v_ in ((0, 1), (3, .8), (6, 1)) if b % 2 == 0 else ((0, .9), (10, .8), (14, 1)):
                for i, k in enumerate(chord(b, s)[:4]): cput(br, M(brass, F(k), round(1.15 * S16, 4), .9, i, 1.05, 4), P(b, s), .15 * v_, (-.45, .4, -.15, .25)[i])
    h = cdown(wrapl(L * .42)) + cdown(dbl); a = cdown(wrapl(A * .55)); r = cdown(br); h = circ(lambda z: hp(z, 230, 2, SR), h, SR // 2); a = circ(lambda z: hp(z, 210, 2, SR), a, SR // 2)
    save('race_lead', (h + pong(h, 3, .34, 5) * .8 + fx(h, 'plate', .16) + fx(h, 'hall', .12)) + (a * duck(.28, .09) + pong(a, 6, .30, 3) * .55 + fx(a, 'hall', .24)) * 1.22 + (r + fx(r, 'hall', .3)) * .8)
# ================================================================ stem 3b: energy (rides, risers, hits)
def riser(d, f0, f1, seed, q=1.6, ton=None, trem=.5, p=2.):
    n = int(d * HR); u = np.linspace(0, 1, n); w = np.stack([white(n, 'ri', seed, c) for c in range(2)]); x = svf(w, f0 * (f1 / f0) ** u, q, 'bp') * .8 + svf(w, f0 * 2 * (f1 / f0) ** u, .8, 'hp') * .10
    if ton: a, b = ton; x += svf(saws(a * (b / a) ** (u ** 1.5), voices=9, cents=22, width=1, seed=('ri', seed)), 600 + 6500 * u ** 2, 1.2) * .32
    if trem: x *= 1 - trem * u * (.5 + .5 * np.sin(TAU * np.cumsum(4.686 + 14.06 * np.floor(u * 3) / 2) / HR))
    return x * u ** p * np.minimum(1, (1 - u) * d / .006)
def st_energy():
    o, big = lbus(), lbus()
    def Z(x, b, s, g, p=0., h=0.): i = P(b, s); cput(o, x, i, g, p); h and cput(big, x, i, g * h, p)
    for b in range(BARS):
        q = SEC(b)
        for s in range(16):
            if q in ('B2', 'A3') and s % 2 == 0 and not (b in (31, 43) and s > 10): Z(M(ride, 1, s % 4, .5 if s % 4 == 2 else .12), b, s, .17 * (1 if s % 4 == 2 else .7), .35, .1)
            if q in ('A2', 'B1', 'B2', 'A3') and not (b in (15, 31, 43) and s > 11): Z(M(shaker, 1, s % 4), b, s + (.12 if s % 2 else 0), .10 * (1, .55, .8, .6)[s % 4], -.4)
        if q == 'A3':
            for s, v in ((0, 1), (3, .6), (6, .75), (8, .6), (11, .65), (14, .7)): Z(M(taiko, 62 if s in (0, 6) else 92, .8, s % 3), b, s, .17 * v, .5 * (-1) ** s, .3)
    for b0, b1, s1, f0, f1, v, ton in ((6, 8, 0, 300, 7000, .20, None), (14, 16, 0, 260, 8000, .34, (146.8, 587.3)), (22, 24, 0, 300, 8000, .26, None), (33, 35, 14, 220, 9000, .46, (110, 880)), (42, 44, 0, 260, 8500, .30, (220, 587.3))): d = (b1 - b0) * BAR + s1 * S16; Z(riser(d, f0, f1, b0, ton=ton), b0, 0, v, 0, .3)
    for b, v in ((0, .7), (16, .9), (24, .9), (36, 1.)):    # down-lifter + impact on every arrival
        t = tm(1.9); w = np.stack([white(len(t), 'dl', b, c) for c in range(2)]); Z(svf(w, 300 + 6500 * dec(t, .55), .9, 'bp') * dec(t, .65), b, 0, .30 * v, 0, .4); Z(M(boom, 92, 36.7, 1.6, .42, .07), b, 0, .42 * v); Z(M(crash, 1, 7, 3.2, 1.2), b, 0, .26 * v, 0, .3)
    for b, d in ((8, 1.4), (16, 1.6), (24, 1.6), (32, 1.2), (36, 1.0), (0, 1.6)): x = revcym(d, 1, b); cput(o, x, P(b) - x.shape[1], .24)
    x, y = cdown(o), cdown(big); save('race_energy', circ(lambda z: hp(z, 30, 2, SR), x, SR // 2) + fx(y, 'hall', .7))
if __name__ == '__main__':
    for s in sys.argv[1:]: globals()['st_' + s]()

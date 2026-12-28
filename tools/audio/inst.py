"""Instruments: every function renders one note/hit at 96 kHz (HR). mono (n,) or stereo (2,n)."""
from dsp import *
from functools import lru_cache
F = note
# ---------------------------------------------------------------- instruments
def kick(v=1, seed=0, low=47, tail=.125):
    t = tm(.6); f = low + 95 * dec(t, .018) + 520 * dec(t, .0028) + 14 * dec(t, .12); b = sine(f) * dec(t, tail) * (1 - dec(t, .0004)); w = white(len(t), 'k', seed)
    return sat(b * 1.7 + hp(w, 1800) * dec(t, .0035) * .32 + bpf(w, 1800, 5200) * dec(t, .006) * .35 + bpf(w, 200, 900) * dec(t, .012) * .3, 1.7) * v
def snare(v=1, seed=0, big=1.):
    t = tm(.7); n = len(t); b = np.pad(modes(.45, [178, 331, 286, 452, 610], [1, .5, .4, .3, .2], [.085, .06, .07, .045, .03], .35, .012, 0.), (0, n))[:n]; a, c, d = (white(n, 'sn', seed, i) for i in range(3))
    x = b * .95 + bpf(a, 1300, 9500) * dec(t, .060 * big) * .46 + hp(c, 5200) * dec(t, .045) * .34 + bpf(d, 600, 2800) * dec(t, .010) * .7 + hp(d, 2500) * dec(t, .003) * .8
    for k, (dt, g) in enumerate(((.009, .30), (.017, .25), (.026, .35))): x += np.where(t > dt, bpf(c, 900, 4200) * dec(t - dt, .007 if k < 2 else .05) * g, 0)
    return sat(x, 1.7) * v
def taiko(f0, v=1, seed=0, dur=1.6):
    r = rng('tk', seed); q = np.array([1, 1.594, 2.136, 2.296, 2.653, 2.918, 3.156, 3.6, 4.06, 5.13]); a = np.array([1, .62, .42, .3, .26, .2, .16, .13, .1, .07]) * r.uniform(.75, 1.25, 10); x = modes(dur, f0 * q * r.uniform(.99, 1.01, 10), a, .42 * (75 / f0) ** .4 / q ** 1.05, .16 * v, .045, 0.); t = tm(dur); n = len(t); w = white(n, 'tk', seed)
    x += bpf(w, 900, 4200) * dec(t, .006) * .55 * v + bpf(w, 110, 480) * dec(t, .045) * .7 + bpf(w, 3000, 9000) * dec(t, .0022) * .3 * v; return sat(x * .9, 1.4 + v) * v
def hat(v=1, seed=0, op=False):
    d = .34 if op else .09; t = tm(d + .05); x = sum(np.sign(sine(f * 1.72, len(t) / HR, rng('h', seed, i).random() * 6)) for i, f in enumerate((205.3, 304.4, 369.6, 522.7, 540., 811.)))
    return hp(x * .12 + white(len(t), 'h', seed) * .5, 7400, 4) * dec(t, .11 if op else .02) * (1 - dec(t, .0006)) * v
def crash(v=1, seed=0, dur=3.2, dark=1.):
    r = rng('cr', seed); t = tm(dur); m = 240; f = 380 * (42 ** np.sort(r.random(m))); x = modes(dur, f, r.uniform(.3, 1, m) * (f / 3000) ** .15 * .05, .95 * dark / (f / 1500) ** .45 * r.uniform(.6, 1.4, m), seed=seed); w = np.stack([white(len(t), 'cr', seed, i) for i in range(2)])
    y = np.stack([x, np.roll(x, 90)]) * .55 + hp(w, 3800) * (dec(t, .5 * dark) * .30 + dec(t, .03) * .5) + bpf(w, 6500, 16000) * dec(t, .95 * dark) * .16; return hp(y, 320) * v * (1 - dec(t, .0008)) * np.minimum(1, (dur - t) / (dur * .4)) ** 1.5
def revcym(d, v=1, seed=0):
    x = crash(1, ('rev', seed), d + .5, 1.3)[:, :int(d * HR)][:, ::-1]; u = np.linspace(0, 1, x.shape[1]); return x * u ** 1.6 * np.minimum(1, (1 - u) * d * HR / 300) * v
def boom(f0=74, f1=30, dur=2.4, tc=.8, bend=.22, v=1, drive=1.5):
    t = tm(dur); return sat(sine(f1 + (f0 - f1) * dec(t, bend)) * dec(t, tc) * (1 - dec(t, .002)) * np.minimum(1, (dur - t) / .08), drive) * v
def noisehit(dur, f0, f1, tc, seed, v=1):
    t = tm(dur); w = np.stack([white(len(t), 'nh', seed, i) for i in range(2)]); return svf(w, f1 + (f0 - f1) * dec(t, tc * .5), .8) * dec(t, tc) * v
def brass(f, dur, v=1., seed=0, bright=1., voices=6, scoop=.35, rel=.12, atk=.035, wid=.55):
    n = int((dur + rel) * HR); t = np.arange(n) / HR; e = adsr(n, atk, .25, .78, rel); vib = 1 + .0035 * np.sin(TAU * 5.3 * t + rng('vb', seed).random() * 6) * smooth(.25, .7, t); fr = f * 2 ** (-scoop / 12 * dec(t, .022)) * vib * (1 + .0012 * lfnoise(n, 3, HR, 'br', seed, f))
    x = saws(fr, voices=voices, cents=9, width=wid, seed=('br', seed, round(f)), vib=(.001, 4.7)); fc = np.minimum(13000, 180 + f * 1.3 + (2600 * bright + f * 3.2) * v * e ** 1.7 * (1 + .55 * dec(t, .07))); x = ladder(x, fc, .32, 1.5)
    x = x + res(x, [(520, 1.6, .35), (1250, 2.0, .45 * bright), (2300, 2.5, .22 * bright)]); w = bpf(white(n, 'bra', seed, f), 500, 3800) * dec(t, .03) * .06; return (sat(x * e * 1.5, 1.3, .12) + w) * v
def braam(notes, dur, v=1., seed=0, bright=1., rel=.5):
    n = int((dur + rel) * HR); t = np.arange(n) / HR; e = adsr(n, .012, .7, .62, rel); o = np.zeros((2, n))
    for i, k in enumerate(notes): f = F(k) if isinstance(k, str) else k; fr = f * 2 ** ((-.5 * dec(t, .03) - .25 * smooth(dur * .6, dur + rel, t)) / 12); o += saws(fr, voices=7, cents=17, width=.75, seed=('bm', seed, i), vib=(.0014, 3.1)) * (1. if f < 90 else .8) + saws(fr, voices=2, cents=7, width=.4, seed=('bp', seed, i), pw=.36) * .5
    o *= 1 + .33 * np.sin(TAU * np.cumsum(27 - 9 * smooth(0, dur, t)) / HR) * dec(t, .55); fc = 140 + 4200 * bright * dec(t, .16) + 1300 * bright * dec(t, .9) + 260; o = ladder(o * .55, fc, .45, 2.6); o = sat(o * e, 2.6, .18); o = eq(o, ('pk', 210, 2.5, .9), ('pk', 850, 3, 1.1), ('pk', 2400, 2, 1.2)); return hp(o, 32) * v
def strings(f, dur, v=1., seed=0, atk=.12, rel=.25, bright=1., trem=0, voices=10, spic=False):
    n = int((dur + rel) * HR); t = np.arange(n) / HR; e = adsr(n, atk, .4, .85, rel) if not spic else (1 - dec(t, .004)) * dec(t, dur * .55) * np.minimum(1, (n / HR - t) / .02)
    x = saws(f * (1 + .0016 * lfnoise(n, 2.5, HR, 'st', seed, f)), voices=voices, cents=12, width=.9, vib=(.0032, 5.6), seed=('st', seed, round(f)))
    if trem: x = x * np.stack([.58 + .42 * np.clip(np.sin(TAU * trem * t + 1.2 * lfnoise(n, 3, HR, 'tr', seed, c, f)) + .35 * lfnoise(n, 14, HR, 'tr2', seed, c, f), -1, 1) for c in range(2)])
    x = x + np.stack([bpf(white(n, 'bow', seed, c, f), 2000, 7000) for c in range(2)]) * (.05 if not spic else .22 * dec(t, .012)); x = svf(x, 900 + f * 2.2 + 3200 * bright * (e if not spic else dec(t, .05)), .75)
    return hp(eq(x, ('pk', 290, 2.5, 2), ('pk', 470, 2, 2.4), ('pk', 1150, -2, 1.5), ('pk', 2700, 3, 1.6)), f * .7) * e * v
def pluck(f, dur=.16, v=1., seed=0, fc=4200, k=.55, dtc=.055):
    n = int((dur + .1) * HR); t = np.arange(n) / HR; x = saws(f, n / HR, 4, 11, .7, seed=('pl', seed)) + saws(f / 2, n / HR, 1, 0, 0, seed=('ps', seed), pw=.5) * .5
    return ladder(x, 260 + f * .8 + fc * v * dec(t, dtc), k, 1.6) * (1 - dec(t, .0015)) * dec(t, dur * .8) * np.minimum(1, (n / HR - t) / .015) * v
def bassnote(f, dur, v=1., seed=0, bright=1.):
    """returns sub (mono-ish) and distorted mid layers"""
    n = int((dur + .03) * HR); t = np.arange(n) / HR; e = (1 - dec(t, .003)) * np.minimum(1, (n / HR - t) / .03); fr = f * (1 + .5 * dec(t, .008)); s = (sine(fr) * .9 + sine(2 * fr) * .5) * e * (.75 + .25 * dec(t, .15)); g = 2 * f if f < 60 else f
    x = saws(np.full(n, g), voices=4, cents=20, width=.55, seed=('bs', seed), vib=(.002, .9)) + saws(np.full(n, g / 2), voices=1, seed=('bq', seed), pw=.42) * .8; x = ladder(x, 160 + (2600 * bright) * v * dec(t, .09) + 520 * bright, .62, 2.4)
    x = sat(x * 1.6, 3.2, .25); x = sat(hp(x, 90) * 1.1 + res(x, [(720, 2.2, .5), (1700, 2.5, .35)]), 1.7); return np.stack([s, s]) * v, hp(x, 95) * e * (.65 + .35 * dec(t, .12)) * v
def pad(notes, dur, atk, rel, fc, seed=0, v=1., cents=16):
    n = int((dur + rel) * HR); t = np.arange(n) / HR; o = np.zeros((2, n))
    for i, k in enumerate(notes): o += saws(F(k) * (1 + .0008 * lfnoise(n, .7, HR, 'pd', seed, i)), voices=7, cents=cents, width=1., seed=('pd', seed, i), vib=(.0008, .8)) / np.sqrt(len(notes))
    return svf(o, fc(t) if callable(fc) else fc, .7) * adsr(n, atk, 1, 1, rel) * v
def choir(f, dur, v=1., seed=0, atk=.5, rel=.8):
    n = int((dur + rel) * HR); t = np.arange(n) / HR; x = saws(f * (1 + .002 * lfnoise(n, 1.5, HR, 'ch', seed, f)), voices=9, cents=13, width=1., vib=(.0045, 5.1), seed=('ch', seed, round(f))); x += np.stack([white(n, 'cb', seed, c, f) for c in range(2)]) * .10; m = smooth(0, dur, t)
    y = np.stack([sum(svf(c, a + (b - a) * m, q, 'bp') * g for a, b, q, g in ((430, 720, 7, 1.), (860, 1180, 8, .55), (2650, 2750, 11, .22), (3400, 3500, 12, .12))) for c in x]); return y * adsr(n, atk, 1, 1, rel) * v * 1.8
def bell(f, v=1., seed=0, dur=4.):
    t = tm(dur); m = sine(f * 3.01, dur) * dec(t, .5) * 1.1 + sine(f * 1.003, dur) * dec(t, .25) * .5; x = np.sin(TAU * f * t + m) * dec(t, 1.1) + .35 * np.sin(TAU * f * 2.002 * t + .6 * sine(f * 7.1, dur) * dec(t, .06)) * dec(t, .6); return x * (1 - dec(t, .003)) * np.minimum(1, (dur - t) / .1) * v
# ---------------------------------------------------------------- added for the game score
def clap(v=1, seed=0, tail=.11):
    t = tm(.5); n = len(t); o = np.zeros((2, n))
    for c in range(2):
        w = bpf(white(n, 'cp', seed, c), 780, 4200) + .35 * hp(white(n, 'cp2', seed, c), 5000); e = sum(np.where(t > d, dec(t - d, .0055), 0) * g for d, g in ((0, .8), (.0105 + .001 * c, .7), (.021, .75))) + np.where(t > .030, dec(t - .030, tail) * .62, 0); o[c] = w * e
    return sat(o * 1.1, 1.3) * v * np.minimum(1, (.5 - t) / .05)
def ride(v=1, seed=0, bellv=.25):
    r = rng('rd', seed); t = tm(1.1); m = 90; f = 1900 * (7.5 ** np.sort(rng('rdf').random(m))); x = modes(1.1, f, rng('rda').uniform(.3, 1, m) * .06, .5 / (f / 2500) ** .4, seed=seed) + modes(1.1, [987, 1480, 2210, 3120], [bellv * .4, bellv * .5, bellv * .6, bellv * .5], [.12, .10, .09, .07], seed=seed) * .3
    return hp(x + hp(white(len(t), 'rd', seed), 6000) * (dec(t, .012) * .5 + dec(t, .25) * .10), 900) * np.minimum(1, (1.1 - t) / .4) * v * r.uniform(.94, 1.04)
def shaker(v=1, seed=0, d=.055): t = tm(.14); return bpf(white(len(t), 'shk', seed), 4200, 13000) * np.sin(np.pi * np.clip(t / (d * 1.4), 0, 1)) ** 1.5 * v
def rim(v=1, f=1720, seed=0): t = tm(.12); return (modes(.12, [f, f * 1.47, f * .42], [1, .5, .6], [.012, .008, .016], .05, .004, 0.) + hp(white(len(t), 'rim', seed), 3000) * dec(t, .002) * .5) * v
def conga(f=210, v=1, seed=0, slap=.3): t = tm(.45); return (modes(.45, np.array([1, 1.51, 2.02, 2.61]) * f, [1, .35, .2, .1], [.11, .06, .045, .03], .12, .012, 0.) + bpf(white(len(t), 'cg', seed), 900, 5000) * dec(t, .006) * slap) * v
def ssaw(f, dur, v=1., seed=0, fc=3000, atk=.006, rel=.12, voices=7, cents=17, width=1., env=0., etc=.15, k=.12):
    """super-saw note with a 12 dB low-pass; env adds a decaying filter kick"""
    n = int((dur + rel) * HR); t = np.arange(n) / HR; x = saws(f, n / HR, voices, cents, width, (.0008, .9), ('ss', seed, round(f * 10)))
    return hp(svf(np.tanh(x * 1.1), np.minimum(18000, fc + env * dec(t, etc)), .62 + k), max(60, f * .6)) * adsr(n, atk, .3, .9, rel) * v
def rhodes(f, dur, v=1., seed=0):
    """two-operator tine piano with soft key noise"""
    n = int((dur + .5) * HR); t = np.arange(n) / HR; a = dec(t, 1.9 * (220 / f) ** .35); i = (1.15 * v ** 1.4) * dec(t, .55 * (220 / f) ** .3) + .10
    x = np.sin(TAU * f * t + i * np.sin(TAU * f * t + .3)) * a + .16 * v * np.sin(TAU * f * 14.02 * t) * dec(t, .035) * (f < 700) + .13 * np.sin(TAU * 2.003 * f * t) * dec(t, .7)
    e = np.where(t > dur, dec(t - dur, .13), 1) * (1 - dec(t, .0025)); x = sat(x * e, 1.25, .12) * v; l = .16 * np.sin(TAU * 4.1 * t + rng('rh', seed).random() * .4); return np.stack([x * (1 + l), x * (1 - l)]) * .7
def kalimba(f, v=1., seed=0, dur=1.6):
    t = tm(dur); x = modes(dur, [f, f * 2.0, f * 2.99, f * 5.42, f * 8.9], [1, .22, .12, .16 * v, .07 * v], [.62 * (440 / f) ** .4, .30, .16, .05, .025], .01, .01, 0.); return (x + bpf(white(len(t), 'kl', seed), 1500, 6000) * dec(t, .003) * .22 * v) * (1 - dec(t, .0012)) * v * np.minimum(1, (dur - t) / .2)
@njit(cache=True)
def _ks(n, d, fr, x, damp, loss):
    b = np.zeros(d + 2); y = np.empty(n); lp = 0.; p = 0
    for i in range(n):
        r = b[(p - d) % (d + 2)] * (1 - fr) + b[(p - d - 1) % (d + 2)] * fr; lp += (r - lp) * damp; o = x[i] + lp * loss; b[p] = o; y[i] = o; p = (p + 1) % (d + 2)
    return y
def guitar(f, dur, v=1., seed=0, mute=.35):
    """plucked string (Karplus-Strong at 48 kHz) through a small body"""
    n = int((dur + .25) * SR); damp = .62 - .3 * mute; w = 2 * np.pi * f / SR; pd = np.arctan2((1 - damp) * np.sin(w), 1 - (1 - damp) * np.cos(w)) / w; D = SR / f - pd; d = int(D); x = np.zeros(n); m = int(SR / f); e = white(m, 'gt', seed, round(f)); e = lp(e, 2200 + 4200 * v, 1, SR); k = int(m * .21); e = e - .8 * np.roll(e, k); x[:m] = e / (np.abs(e).max() + 1e-9)
    y = _ks(n, d, D - d, x, damp, .9975 - .02 * mute * (1 + f / 600)); t = np.arange(n) / SR; y = eq(y, ('pk', 210, 3, 1.4), ('pk', 2600, 3, 1), ('hs', 7000, -5, .7), sr=SR); y *= np.where(t > dur, dec(t - dur, .05), 1) * np.minimum(1, (n / SR - t) / .02) * v; return sg.resample_poly(y, 2, 1) * .8
def subnote(f, dur, v=1., h2=.35, rel=.05): n = int((dur + rel) * HR); t = np.arange(n) / HR; e = (1 - dec(t, .006)) * np.where(t > dur, .5 + .5 * np.cos(np.pi * np.clip((t - dur) / rel, 0, 1)), 1); return sat((np.sin(TAU * f * t) + h2 * np.sin(TAU * 2 * f * t + .4) + .12 * np.sin(TAU * 3 * f * t)) * e * .8, 1.3) * v
def reese(f, dur, v=1., seed=0, f0=300, f1=1400, drive=2.2):
    n = int((dur + .05) * HR); t = np.arange(n) / HR; g = f * 2 if f < 60 else f; x = saws(g, n / HR, 5, 26, .5, (.003, .6), ('re', seed)) + .7 * saws(g / 2, n / HR, 2, 9, .2, seed=('re2', seed), pw=.45); u = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** .8
    x = ladder(x, f0 + (f1 - f0) * u, .45, drive); return hp(sat(x * 1.5, 2., .2), 95) * (1 - dec(t, .008)) * np.minimum(1, (n / HR - t) / .05) * v
def line(notes, n, glide=.03, voices=5, cents=11, width=.6, pw=0., vib=.0045, seed=0, rel=.09, atk=.008):
    """monophonic phrase with portamento. notes = [(start s, dur s, hz, vel)] sorted; returns raw oscillator (2,n), gate envelope, hz curve, velocity curve"""
    f = np.full(n, notes[0][2], float); e = np.zeros(n); vc = np.zeros(n); vi = np.zeros(n); last = notes[0][2]; end = -1.
    for t0, d, hz, v in notes:
        i = int(t0 * HR); m = min(n - i, int((d + 1.) * HR)); t = np.arange(m) / HR; leg = t0 - end < .02; f[i:] = hz; f[i:i + m] = hz * (last / hz) ** (dec(t, glide) if leg else dec(t, glide * .35) * .25)
        e0 = e[i]; e[i:] = 0; e[i:i + m] = np.where(t > d, dec(t - d, rel / 3), 1) * (1 - (1 - e0 * leg) * dec(t, atk if not leg else .004)) * np.minimum(1, (m / HR - t) / .05); vc[i:] = v; vi[i:] = 1; vi[i:i + m] = smooth(.16, .40, t); last = hz; end = t0 + d
    f *= 1 + vib * vi * np.sin(TAU * 5.4 * np.arange(n) / HR); return saws(f, voices=voices, cents=cents, width=width, seed=('ln', seed), pw=pw, vib=(.0006, 1.3)), e, f, vc

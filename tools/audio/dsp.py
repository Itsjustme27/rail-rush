"""DSP toolbox for the RAIL RUSH sound assets (grown from the rail-shift film toolbox). Everything is synthesised; every random stream is seeded.
Loops live on circular buses: tails, reverbs and compressors wrap around, so a loop is sample-exact by construction."""
import os
os.environ.setdefault('NUMBA_NUM_THREADS', '2'); os.environ.setdefault('OMP_NUM_THREADS', '2'); os.environ.setdefault('OPENBLAS_NUM_THREADS', '2')
import json, sys, math, zlib
import numpy as np, scipy.signal as sg
from scipy.ndimage import minimum_filter1d, maximum_filter1d
from numba import njit
SR, HR = 48000, 96000
SCR = os.environ.get('RR_AUDIO_TMP', '/tmp/rail-rush-audio')
TAU = 2 * np.pi
Q16 = 5121                                                       # one sixteenth = 5121 samples at 48 kHz exactly -> 140.597 BPM
S16 = Q16 / SR; BEAT = 4 * S16; BAR = 16 * S16; BPM = 60 / BEAT
def rng(*key): return np.random.default_rng(zlib.crc32(repr(key).encode()))
def db(x): return 10 ** (np.asarray(x, float) / 20)
def midi(n): return 440.0 * 2 ** ((n - 69) / 12)
_N = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def note(s):
    a = _N[s[0]]; i = 1
    while s[i] in '#b': a += 1 if s[i] == '#' else -1; i += 1
    return midi(12 * (int(s[i:]) + 1) + a)
def smooth(a, b, x): u = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return u * u * u * (u * (u * 6 - 15) + 10)
def keys(t, k): k = np.array(k, float); return np.interp(t, k[:, 0], k[:, 1])
def tm(d, sr=HR): return np.arange(int(round(d * sr))) / sr
def dec(t, tc): return np.exp(-np.maximum(t, 0) / tc)
def adsr(n, a, d, s, r, sr=HR, hold=None):
    """n = total samples incl. release; exponential-ish segments"""
    t = np.arange(n) / sr; e = np.minimum(1, t / max(a, 1e-5)); e = np.sin(e * np.pi / 2) ** 1.3
    e *= s + (1 - s) * np.exp(-np.maximum(0, t - a) / max(d, 1e-5)); tr = n / sr - r
    return e * np.where(t > tr, 0.5 + 0.5 * np.cos(np.pi * np.clip((t - tr) / r, 0, 1)), 1)

# ---------------- oscillators ----------------
@njit(cache=True, fastmath=True)
def _saws(f, sr, det, gl, gr, ph, vd, vr, vp, shape):
    n = len(f); V = len(det); oL = np.zeros(n); oR = np.zeros(n)
    for v in range(V):
        p = ph[v]; m = 1.0
        for i in range(n):
            if i % 32 == 0: m = det[v] * (1 + vd[v] * math.sin(6.2831853 * vr[v] * i / sr + vp[v]))
            dt = f[i] * m / sr; p += dt
            if p >= 1: p -= 1
            s = 2 * p - 1
            if p < dt: q = p / dt; s -= q + q - q * q - 1
            elif p > 1 - dt: q = (p - 1) / dt; s -= q * q + q + q + 1
            if shape > 0:  # pulse = difference of two saws
                p2 = p + shape
                if p2 >= 1: p2 -= 1
                s2 = 2 * p2 - 1
                if p2 < dt: q = p2 / dt; s2 -= q + q - q * q - 1
                elif p2 > 1 - dt: q = (p2 - 1) / dt; s2 -= q * q + q + q + 1
                s = (s - s2) * .7
            oL[i] += s * gl[v]; oR[i] += s * gr[v]
    return oL, oR
def saws(f, dur=None, voices=7, cents=14, width=.8, vib=(.0007, 5), seed=0, sr=HR, pw=0.):
    """unison band-limited (polyBLEP, oversampled) saw/pulse stack; f scalar or per-sample array. returns (2,n)"""
    if np.isscalar(f): f = np.full(int(round(dur * sr)), float(f))
    r = rng('saws', seed, voices); x = np.linspace(-1, 1, voices) if voices > 1 else np.zeros(1)
    det = 2 ** ((x * cents + r.normal(0, cents * .12, voices)) / 1200); pan = np.where(np.arange(voices) % 2 == 0, x, -x) * width
    g = 1 / np.sqrt(voices); a = (pan + 1) * np.pi / 4
    L, R = _saws(f.astype(np.float64), float(sr), det, np.cos(a) * g, np.sin(a) * g, r.random(voices), np.abs(r.normal(vib[0], vib[0] * .3, voices)) + 1e-9, r.normal(vib[1], vib[1] * .15, voices), r.random(voices) * TAU, float(pw))
    return np.stack([L, R])
def sine(f, dur=None, ph=0., sr=HR):
    if np.isscalar(f): return np.sin(TAU * f * tm(dur, sr) + ph)
    return np.sin(TAU * np.cumsum(f) / sr + ph)
def white(n, *key): return rng('w', *key).standard_normal(n)
def pink(n, *key):
    x = np.fft.rfft(rng('p', *key).standard_normal(n)); k = np.arange(len(x)); x *= 1 / np.sqrt(np.maximum(k, 8)); y = np.fft.irfft(x, n); return y / y.std()
def lfnoise(n, rate, sr, *key):
    """smooth random control signal, ~N(0,1), bandwidth `rate` Hz"""
    m = max(4, int(n / sr * rate * 2) + 6); r = rng('lf', *key).standard_normal(m)
    from scipy.interpolate import CubicSpline
    return CubicSpline(np.arange(m), r)(np.arange(n) / sr * rate * 2)

# ---------------- filters ----------------
@njit(cache=True, fastmath=True)
def _svf(x, fc, q, sr):
    n = len(x); lp = np.empty(n); bp = np.empty(n); hp = np.empty(n); a = 0.; b = 0.; lim = sr * .47; g = 0.; pf = -1.
    for i in range(n):
        f = fc[i]
        if f != pf: g = math.tan(math.pi * min(f, lim) / sr); pf = f
        k = 1 / q[i]; a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; v3 = x[i] - b; v1 = a1 * a + a2 * v3; v2 = b + a2 * a + a3 * v3; a = 2 * v1 - a; b = 2 * v2 - b
        lp[i] = v2; bp[i] = v1 * k; hp[i] = x[i] - k * v1 - v2
    return lp, bp, hp
def svf(x, fc, q=.707, mode='lp', sr=HR):
    x = np.asarray(x, float)
    if x.ndim == 2: return np.stack([svf(c, fc, q, mode, sr) for c in x])
    n = len(x); fc = np.maximum(20., np.broadcast_to(np.asarray(fc, float), n)); q = np.broadcast_to(np.asarray(q, float), n).copy()
    return _svf(x, fc, q, float(sr))[{'lp': 0, 'bp': 1, 'hp': 2}[mode]]
@njit(cache=True, fastmath=True)
def _ladder(x, fc, k, drive, sr):
    n = len(x); y = np.empty(n); s1 = s2 = s3 = s4 = 0.; lim = sr * .45; pf = -1.; g = G = 0.
    for i in range(n):
        if fc[i] != pf: pf = fc[i]; g = math.tan(math.pi * min(pf, lim) / sr); G = g / (1 + g)
        h = 1 / (1 + g); S = h * (G * G * G * s1 + G * G * s2 + G * s3 + s4)
        u = math.tanh(drive * (x[i] * (1 + .35 * k) - k * S) / (1 + k * G ** 4)) / drive
        v = (u - s1) * G; a = v + s1; s1 = a + v; v = (a - s2) * G; b = v + s2; s2 = b + v; v = (b - s3) * G; c = v + s3; s3 = c + v; v = (c - s4) * G; d = v + s4; s4 = d + v; y[i] = d
    return y
def ladder(x, fc, k=.5, drive=1., sr=HR):
    if x.ndim == 2: return np.stack([ladder(c, fc, k, drive, sr) for c in x])
    return _ladder(np.asarray(x, float), np.broadcast_to(np.asarray(fc, float), len(x)).copy(), float(k), float(drive), float(sr))
def but(x, f, kind='lowpass', order=2, sr=HR):
    return sg.sosfilt(sg.butter(order, f, kind, fs=sr, output='sos'), x)
def hp(x, f, o=2, sr=HR): return but(x, f, 'highpass', o, sr)
def lp(x, f, o=2, sr=HR): return but(x, f, 'lowpass', o, sr)
def bpf(x, a, b, o=2, sr=HR): return but(x, [a, b], 'bandpass', o, sr)
def _rbj(kind, f, gain, q, sr):
    A = 10 ** (gain / 40); w = TAU * f / sr; c = np.cos(w); al = np.sin(w) / (2 * q); s = 2 * np.sqrt(A) * al
    if kind == 'pk': b = [1 + al * A, -2 * c, 1 - al * A]; a = [1 + al / A, -2 * c, 1 - al / A]
    elif kind == 'ls': b = [A * ((A + 1) - (A - 1) * c + s), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - s)]; a = [(A + 1) + (A - 1) * c + s, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - s]
    else: b = [A * ((A + 1) + (A - 1) * c + s), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - s)]; a = [(A + 1) - (A - 1) * c + s, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - s]
    return np.array([[b[0] / a[0], b[1] / a[0], b[2] / a[0], 1, a[1] / a[0], a[2] / a[0]]])
def eq(x, *bands, sr=HR):
    """bands: ('pk'|'ls'|'hs', freq, dB, q)"""
    return sg.sosfilt(np.concatenate([_rbj(k, f, g, q, sr) for k, f, g, q in bands]), x)
def res(x, bands, sr=HR):
    """parallel resonant band-passes [(f,q,gain)]"""
    y = np.zeros_like(x)
    for f, q, g in bands: b, a = sg.iirpeak(f, q, fs=sr); y = y + g * sg.lfilter(b, a, x)
    return y
def sat(x, d=1., asym=0.): return (np.tanh(x * d + asym) - np.tanh(asym)) / np.tanh(d) if d > 0 else x

# ---------------- modal percussion ----------------
@njit(cache=True, fastmath=True)
def _modes(n, sr, f, a, tc, ph, glide, gt):
    y = np.zeros(n)
    for m in range(len(f)):
        L = min(n, int(tc[m] * 9 * sr) + 1); p = ph[m]; e = a[m]; de = math.exp(-1 / (tc[m] * sr)); gg = glide; dg = math.exp(-1 / (gt * sr)); w = 6.283185307 * f[m] / sr
        for i in range(L): p += w * (1 + gg); gg *= dg; y[i] += e * math.sin(p); e *= de
    return y
def modes(dur, f, a, tc, glide=0., gt=.05, ph=None, sr=HR, seed=0):
    f, a, tc = (np.asarray(v, float) for v in (f, a, tc)); k = f < sr * .45
    ph = rng('mph', seed).random(len(f)) * TAU if ph is None else np.broadcast_to(np.asarray(ph, float), len(f)).copy()
    y = _modes(int(round(dur * sr)), float(sr), f[k], a[k], np.maximum(tc[k], 1e-4), ph[k], float(glide), float(gt)); k = max(1, len(y) // 10); y[-k:] *= np.linspace(1, 0, k); return y
def metal(dur, f0, f1, n, t0, t1, tilt=.5, seed=0, sr=HR):
    """dense inharmonic plate: n modes f0..f1, decay t0 (low) -> t1 (high)"""
    r = rng('metal', seed); u = np.sort(r.random(n)); f = f0 * (f1 / f0) ** u; return modes(dur, f, (f / f0) ** -tilt * r.uniform(.3, 1, n), t0 * (t1 / t0) ** u * r.uniform(.6, 1.5, n), seed=seed, sr=sr)

# ---------------- bus helpers ----------------
def bus(dur, sr=HR): return np.zeros((2, int(round(sr * dur))))
def pan2(x, p):
    if x.ndim == 2:  # balance a stereo source
        return x * np.stack([np.sqrt(np.clip(1 - np.asarray(p), 0, 1)), np.sqrt(np.clip(1 + np.asarray(p), 0, 1))]) if np.ndim(p) else x * np.array([[np.sqrt(min(1, 1 - p))], [np.sqrt(min(1, 1 + p))]])
    a = (np.asarray(p) + 1) * np.pi / 4; return np.stack([x * np.cos(a), x * np.sin(a)]) * 1.2
def put(b, x, t, g=1., p=0., sr=HR):
    x = pan2(np.asarray(x), p) * g; i = int(round(t * sr)); j = 0
    if i < 0: j = -i; i = 0
    m = min(x.shape[1] - j, b.shape[1] - i)
    if m > 0: b[:, i:i + m] += x[:, j:j + m]
def down(x): return sg.resample_poly(x, 1, 2, axis=-1, window=('kaiser', 9.0))
def up(x): return sg.resample_poly(x, 2, 1, axis=-1, window=('kaiser', 9.0))
def rms(x): return float(np.sqrt(np.mean(np.square(x))))
def norm(x, p=1.): return x * (p / max(1e-12, np.abs(x).max()))

# ---------------- reverb ----------------
def ir(rt, dur, seed, pre=.0, atk=.004, er=(), corr=.25, diff=1., sr=SR):
    """stereo IR: seeded noise shaped by per-band exponential decay. rt = [(hz, rt60)...]; er = [(delay, gain, pan)]"""
    n = int(dur * sr); r = rng('ir', seed); a, b, c = r.standard_normal((3, n)); x = np.stack([a * (1 - corr) + c * corr, b * (1 - corr) + c * corr]); t = np.arange(n) / sr; y = np.zeros_like(x); f = np.fft.rfftfreq(n, 1 / sr); X = np.fft.rfft(x)
    ed = [0, 90, 180, 360, 720, 1440, 2880, 5760, 11520, 24001]
    for lo, hi in zip(ed[:-1], ed[1:]):
        fc = max(60, np.sqrt(max(lo, 40) * hi)); R = np.exp(np.interp(np.log(fc), np.log([q[0] for q in rt]), np.log([q[1] for q in rt])))
        up_ = np.ones_like(f) if lo == 0 else 1 / (1 + (lo / np.maximum(f, 1)) ** 8); dn = np.ones_like(f) if hi > 24000 else 1 / (1 + (f / hi) ** 8)
        y += np.fft.irfft(X * np.sqrt(up_ * dn), n) * np.exp(-6.9078 * t / R)
    y *= (1 - np.exp(-t / atk)); y *= diff / np.sqrt((y ** 2).sum(1).mean()); k = int(pre * sr)
    if k: y = np.pad(y, ((0, 0), (k, 0)))[:, :n]
    for d, g, p in er:
        i = int(d * sr); m = 40; h = np.hanning(m) / 8 * r.choice([-1, 1]); ang = (p + 1) * np.pi / 4
        if i + m < n: y[0, i:i + m] += h * g * np.cos(ang); y[1, i:i + m] += h * g * np.sin(ang)
    y[:, -480:] *= np.linspace(1, 0, 480); return y
def conv(x, h, n=None):
    y = np.stack([sg.oaconvolve(x[c], h[c]) for c in range(2)]); return y[:, :n or x.shape[1]]
_IR = {}
def space(name):
    if name not in _IR:
        r = rng('er', name)
        if name == 'hall': k = dict(rt=[(60, 2.6), (250, 2.7), (1000, 2.3), (4000, 1.5), (12000, .7)], dur=3.2, pre=.022, atk=.03, er=[(r.uniform(.012, .09), r.uniform(.2, .6), r.uniform(-1, 1)) for _ in range(14)])
        elif name == 'air': k = dict(rt=[(60, 2.0), (250, 3.6), (1000, 4.6), (4000, 3.4), (12000, 1.6)], dur=5.5, pre=.035, atk=.09, corr=.1)
        elif name == 'plate': k = dict(rt=[(60, .5), (250, .9), (1000, 1.25), (4000, 1.0), (12000, .5)], dur=1.6, pre=.004, atk=.002)
        elif name == 'room': k = dict(rt=[(60, .35), (1000, .42), (12000, .2)], dur=.6, pre=.002, atk=.001, er=[(r.uniform(.004, .035), r.uniform(.3, .8), r.uniform(-1, 1)) for _ in range(12)])
        elif name == 'tunnel': k = dict(rt=[(60, 2.4), (250, 2.8), (1000, 2.2), (3000, 1.2), (12000, .4)], dur=2.6, pre=.003, atk=.012, er=[(.0125 * i + r.uniform(0, .003), 1.1 * .74 ** i, (-1) ** i * .7) for i in range(1, 12)])
        elif name == 'valley': k = dict(rt=[(60, 4.6), (250, 4.2), (1000, 2.6), (3000, 1.3), (12000, .35)], dur=5.0, pre=.12, atk=.5, corr=.05, er=[(.31, .30, -.8), (.47, .22, .7), (.88, .5, .9), (.93, .28, .5), (1.31, .16, -.6), (1.68, .32, -.9), (1.75, .2, -.4), (2.6, .12, .6)])
        _IR[name] = ir(seed=name, **k)
    return _IR[name]
def verb(x, name, n=None): return conv(x, space(name), n)

# ---------------- dynamics ----------------
@njit(cache=True, fastmath=True)
def _follow(x, a, r):
    y = np.empty(len(x)); e = 0.
    for i in range(len(x)): v = x[i]; e += (v - e) * (a if v > e else r); y[i] = e
    return y
def follow(x, att, rel, sr=SR): return _follow(np.ascontiguousarray(x, float), 1 - math.exp(-1 / (att * sr)), 1 - math.exp(-1 / (rel * sr)))
def comp(x, thr=-18, ratio=3, att=.01, rel=.15, knee=6, sc=None, sr=SR, rmsw=.004, ret=False):
    s = x if sc is None else sc; p = np.maximum(*np.abs(s)) if s.ndim == 2 else np.abs(s); p = np.sqrt(follow(p ** 2, rmsw, rmsw, sr)); L = 20 * np.log10(p + 1e-9) - thr
    g = np.where(L < -knee / 2, 0, np.where(L > knee / 2, L, (L + knee / 2) ** 2 / (2 * knee))) * (1 / ratio - 1); g = -follow(-g, att, rel, sr); g = 10 ** (g / 20)
    return (x * g, g) if ret else x * g
def limit(x, ceil=-1.1, look=.0025, rel=.09, sr=SR):
    """look-ahead true-peak limiter (4x detector), smooth gain"""
    c = 10 ** (ceil / 20); n = x.shape[1]; u = np.abs(sg.resample_poly(x, 8, 1, axis=1)).max(0)[:n * 8].reshape(n, 8).max(1); u = np.maximum(u, np.roll(u, -1)); u = np.maximum(u, np.roll(u, 1))
    g = np.minimum(1, c / np.maximum(u, 1e-9)); k = int(look * sr); m = minimum_filter1d(g, 2 * k + 1); a = 1 - math.exp(-1 / (rel * sr)); m = 1 - _follow(1 - m, 1., a); w = np.hanning(2 * k + 3)[1:-1]; w /= w.sum()
    m = np.convolve(np.pad(m, k, mode='edge'), w, 'valid'); return x * m, m
def width_low(x, f=120, sr=SR):
    m = (x[0] + x[1]) / 2; s = (x[0] - x[1]) / 2; s = hp(s, f, 2, sr); return np.stack([m + s, m - s])

# ---------------- metering ----------------
_K = np.array([[1.53512485958697, -2.69169618940638, 1.19839281085285, 1, -1.69065929318241, .73248077421585], [1, -2, 1, 1, -1.99004745483398, .99007225036621]])
def lufs(x, a=0., b=None, gate=True):
    x = x[:, int(a * SR):int(b * SR) if b else None]; y = sg.sosfilt(_K, x); w, h = int(.4 * SR), int(.1 * SR); c = np.cumsum(np.pad((y ** 2).sum(0), (1, 0))); i = np.arange(0, max(1, y.shape[1] - w + 1), h); p = (c[np.minimum(i + w, len(c) - 1)] - c[i]) / w
    L = -.691 + 10 * np.log10(p + 1e-12)
    if not gate: return float(-.691 + 10 * np.log10(p.mean() + 1e-12))
    k = L > -70
    if not k.any(): return -99.
    th = -.691 + 10 * np.log10(p[k].mean()) - 10; k &= L > th; return float(-.691 + 10 * np.log10(p[k].mean()))
def tpeak(x): return float(20 * np.log10(np.abs(sg.resample_poly(x, 8, 1, axis=1)).max() + 1e-12))

# ---------------- circular (loop) versions ----------------
def cput(b, x, i, g=1., p=0.):
    """add x at sample i, wrapping around the end of the bus"""
    x = pan2(np.asarray(x), p) * g; n = b.shape[1]; i = int(i) % n; j = 0
    while j < x.shape[1]: m = min(n - i, x.shape[1] - j); b[:, i:i + m] += x[:, j:j + m]; j += m; i = 0
def circ(fn, x, pre=None):
    """run a causal processor in its periodic steady state: feed the loop's own tail first"""
    n = x.shape[-1]; pre = n if pre is None else int(pre)
    while pre > x.shape[-1]: x = np.concatenate([x, x], -1)      # short loops: several rounds
    y = fn(np.concatenate([x[..., -pre:], x[..., :n]], -1)); return y[..., pre:pre + n]
def cconv(x, h):
    n = x.shape[1]; k = h.shape[1]
    if k > n: h = np.pad(h, ((0, 0), (0, -k % n))).reshape(2, -1, n).sum(1)
    import scipy.fft as F; m = n
    if F.next_fast_len(n, True) != n:                             # awkward length: linear convolution, then fold the tail
        y = sg.oaconvolve(x, h, axes=1); t = y[:, n:]; y = y[:, :n].copy(); y[:, :t.shape[1]] += t; return y
    return F.irfft(F.rfft(x) * F.rfft(h, m), m)
def cverb(x, name): return cconv(x, space(name))
def cdown(x, q=2):
    """periodic band-limited decimation"""
    import scipy.fft as F; n = x.shape[-1] // q; X = F.rfft(x)[..., :n // 2 + 1].copy(); X[..., -1] = 0; return F.irfft(X, n) / q
def crs(x, n):
    """periodic resample to n samples"""
    X = np.fft.rfft(x); m = x.shape[-1]; Y = np.zeros(x.shape[:-1] + (n // 2 + 1,), complex); k = min(len(X[0]) if x.ndim > 1 else len(X), n // 2 + 1) - 1; Y[..., :k] = X[..., :k]; return np.fft.irfft(Y, n) * n / m
def cgain(x, fn, pre=SR): return circ(fn, x, pre)
def lufs_loop(x): return lufs(np.tile(x, max(1, int(math.ceil(3 * SR / x.shape[1])))), gate=False)

# ---------------- files ----------------
def save(name, x, **info):
    os.makedirs(SCR + '/r', exist_ok=True); x = np.atleast_2d(x); np.save(f'{SCR}/r/{name}.npy', x.astype(np.float32))
    print(f'{name:18s} {x.shape[0]}ch {x.shape[1]/SR:7.2f} s  peak {20*np.log10(np.abs(x).max()+1e-9):6.1f} dB  {lufs_loop(x if x.shape[0] == 2 else np.repeat(x, 2, 0)):6.1f} LUFS', flush=True)
def load(name): return np.load(f'{SCR}/r/{name}.npy').astype(np.float64)

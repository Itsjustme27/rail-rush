"""Checks the renders of bench.mjs (or any <car>__<condition>.f32). usage: bench_report.py <dir> [spectrogram.png]
clip: samples over -0.5 dBFS. click: strongest 1 ms burst above 9 kHz against its surroundings (dB). jump: largest level step between neighbouring 50 ms windows (dB). repeat: best self-similarity of the steady sound at lags 0.4-1.5 s, 1 = a loop."""
import sys, os, glob, numpy as np, scipy.signal as sg
SR = 48000; d = sys.argv[1]; CON = ['idle', 'low', 'mid', 'high', 'redline', 'accel', 'decel', 'lift', 'upshift', 'downshift', 'start']; F = {}; bad = 0
K = np.concatenate([sg.butter(2, 60, 'highpass', fs=SR, output='sos')]); hs = sg.butter(4, 9000, 'highpass', fs=SR, output='sos'); cars = sorted({os.path.basename(f).split('__')[0] for f in glob.glob(f'{d}/*__*.f32')}); edges = np.geomspace(40, 14000, 41)
print('car               condition    RMS dB   peak dB  click  jump  repeat  centroid  <200Hz 200-1k 1-4k >4k')
for c in cars:
    for k in CON:
        p = f'{d}/{c}__{k}.f32'
        if not os.path.exists(p): continue
        x = np.fromfile(p, '<f4').reshape(-1, 2).T.astype(float); pk = np.abs(x).max(); y = x[:, int(.4 * SR):].mean(0); r = np.sqrt((x[:, int(.4 * SR):] ** 2).mean()); w = 2400; e = np.sqrt((x[:, :x.shape[1] // w * w].reshape(2, -1, w) ** 2).mean((0, 2)))[6:] + 1e-6; jump = np.abs(20 * np.log10(e[1:] / e[:-1])).max()
        h = sg.sosfilt(hs, y); m = np.sqrt(np.convolve(h * h, np.ones(48) / 48, 'same')); med = sg.medfilt(m[::24], 401); click = 20 * np.log10((m[::24] / (med + 3e-5)).max()); rep = 0
        if k in ('idle', 'low', 'mid', 'high', 'redline'): n = len(y); Y = np.fft.rfft(y, 2 * n); a = np.fft.irfft(np.abs(Y) ** 2)[:n] / (np.arange(n, 0, -1)); rep = (a[int(.4 * SR):int(1.5 * SR)] / a[0]).max()
        f, P = sg.welch(y, SR, nperseg=8192); t = P.sum(); cen = (f * P).sum() / t; b = [10 * np.log10(P[(f >= lo) & (f < hi)].sum() / t + 1e-9) for lo, hi in ((0, 200), (200, 1000), (1000, 4000), (4000, 24000))]
        F[c, k] = np.array([10 * np.log10(P[(f >= lo) & (f < hi)].mean() + 1e-12) if ((f >= lo) & (f < hi)).any() else np.nan for lo, hi in zip(edges, edges[1:])]); flag = '  <-- CLIP' if pk > .944 else ''; bad += pk > .944 or not np.isfinite(x).all()
        print(f'{c:17} {k:10} {20*np.log10(r+1e-9):7.1f} {20*np.log10(pk+1e-9):8.1f} {click:7.1f} {jump:5.1f} {rep:6.2f} {cen:8.0f}   ', ' '.join('%6.1f' % v for v in b), flag)
print('\nspectral distance between cars, level removed (mean dB difference in third-octave bands): mid / high')
for a in cars: print(f'{a:17}', '  '.join('%4.1f/%4.1f' % tuple(np.nanmean(np.abs((lambda q: q - np.nanmean(q))(F[a, k] - F[b, k]))) for k in ('mid', 'high')) if (a, 'mid') in F and (b, 'mid') in F else '-' for b in cars))
print('problems:', bad)
if len(sys.argv) > 2:
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt; ks = ['start', 'accel', 'decel', 'upshift', 'downshift']; fig, ax = plt.subplots(len(cars), len(ks), figsize=(22, 3 * len(cars)), squeeze=False)
    for i, c in enumerate(cars):
        for j, k in enumerate(ks):
            x = np.fromfile(f'{d}/{c}__{k}.f32', '<f4').reshape(-1, 2).mean(1); f, t, S = sg.spectrogram(x, SR, nperseg=4096, noverlap=3300); ax[i][j].pcolormesh(t, f, 10 * np.log10(S + 1e-12), vmin=-105, vmax=-35, cmap='magma', rasterized=True); ax[i][j].set_yscale('symlog', linthresh=300); ax[i][j].set_ylim(30, 14000); ax[i][j].set_title(f'{c} {k}')
    plt.tight_layout(); plt.savefig(sys.argv[2], dpi=55)

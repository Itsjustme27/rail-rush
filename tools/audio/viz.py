"""Pictures for checking by eye (Pillow). usage: viz.py out.png name[:t0:t1] ...   log-frequency spectrograms, 30 Hz .. 18 kHz, lines at 100 / 1k / 10k"""
from dsp import *
from PIL import Image, ImageDraw
def show(x, title, W=1500, Hh=230, sr=SR, fmin=30, fmax=18000, nf=4096):
    m = x.mean(0) if x.ndim == 2 else x
    if len(m) < nf * 3: nf = 1024
    m = np.pad(m, nf // 2); hop = max(8, (len(m) - nf) / W); w = np.hanning(nf); P = np.stack([np.abs(np.fft.rfft(m[int(i * hop):int(i * hop) + nf] * w, 4 * nf)) for i in range(int((len(m) - nf) / hop))], 1); S = 20 * np.log10(P + 1e-7); f = np.fft.rfftfreq(4 * nf, 1 / sr); g = np.geomspace(fmin, fmax, Hh)[::-1]
    v = np.clip((S[np.searchsorted(f, g).clip(0, len(f) - 1)] - S.max() + 72) / 72, 0, 1); rgb = np.stack([np.clip(v * 2.2 - .25, 0, 1), np.clip(v * 2 - .9, 0, 1), np.clip(np.where(v < .5, v * 1.6, 1.4 - v * 1.2 + np.clip(v - .8, 0, 1) * 3), 0, 1)], -1); im = Image.fromarray((rgb * 255).astype(np.uint8)).resize((W, Hh)); d = ImageDraw.Draw(im)
    for q in (100, 1000, 10000): y = np.searchsorted(-g, -q); d.line([(0, y), (12, y)], fill=(0, 255, 120)); d.text((14, y - 5), str(q), fill=(0, 255, 120))
    d.text((60, 3), f'{title}  {len(m)/sr:.2f} s', fill=(255, 255, 255)); return im
if __name__ == '__main__':
    ims = []
    for n in sys.argv[2:]:
        p = n.split(':'); x = load(p[0]); x = x[:, int(float(p[1]) * SR):int(float(p[2]) * SR)] if len(p) > 2 else x; ims.append(show(x, n))
    o = Image.new('RGB', (ims[0].width, sum(i.height + 4 for i in ims))); y = 0
    for i in ims: o.paste(i, (0, y)); y += i.height + 4
    o.save(sys.argv[1])

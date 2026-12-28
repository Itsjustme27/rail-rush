"""Encodes every clip to Ogg Opus and packs them: assets/snd_fx.bin (engines, effects, stingers), snd_menu.bin, snd_race.bin (three synchronous stems) and snd_meta.json. usage: pack.py [fx] [menu] [race]
Loops are stored as pre-roll + loop + post-roll, both cut from the loop's own periodic continuation. Whatever a decoder trims or adds at the start, any window of n samples is still a perfect loop,
and the coder has settled long before loopStart. The player additionally cross-fades the last 5 ms into the pre-roll, which removes the coder's residual difference at the seam."""
import subprocess
from concurrent.futures import ThreadPoolExecutor
from dsp import *
AS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets'); PRE, POST = 4096, 2048
ENG = [f'e_{e}_{i}{l}' for e, k in (('v8', 6), ('f6', 6), ('v12', 6), ('ev1', 5), ('ev2', 5)) for i in range(k) for l in ('on', 'off')]
LOOPS = {'squeal': 72, 'wet': 80, 'gravel': 80, 'road': 64, 'deck': 80, 'wind': 72, 'rain': 80, 'scrape': 72, 'rewind': 72, 'train_far': 64, 'train_near': 88}
SHOTS = {**{f'pop{i}': 72 for i in range(4)}, **{f'shift_{e}': 72 for e in ('v8', 'f6', 'v12', 'ev1', 'ev2')}, **{f'{n}{i}': 72 for n in ('crate', 'cone', 'barrel', 'carhit', 'land') for i in range(2)}, **{f'wood{i}': 80 for i in range(3)}, 'splash': 72, 'whoosh': 64, 'horn': 56, 'boom': 96, 'collapse': 56, 'thunder': 48,
         **{n: 72 for n in ('ui_move', 'ui_select', 'ui_back', 'skill', 'bank', 'lost', 'checkpoint', 'beep', 'go')}, 'medal': 88}
MUS = {'menu': [('m_menu', 'menu', 104)], 'race': [('m_race_1', 'race_1', 104), ('m_race_2', 'race_2', 100), ('m_race_3', 'race_3', 96)]}
def enc(x, kb): r = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', '48000', '-ac', str(len(x)), '-i', '-', '-c:a', 'libopus', '-b:a', f'{kb}k', '-vbr', 'on', '-compression_level', '10', '-application', 'audio', '-frame_duration', '20', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-page_duration', '2000000', '-f', 'ogg', '-'], input=np.asarray(x, '<f4').T.tobytes(), capture_output=True); assert r.returncode == 0, r.stderr; return r.stdout
def dec_(b, ch): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-f', 'f32le', '-ac', str(ch), '-'], input=b, capture_output=True, check=True).stdout, '<f4').reshape(-1, ch).T.astype(float)
def ext(x): n = x.shape[1]; i = np.arange(-PRE, n + POST) % n; return x[:, i]
def job(a):
    src, name, kb, loop = a; x = load(src); b = enc(ext(x) if loop else x, kb); m = dict(n=x.shape[1], ch=x.shape[0]); loop and m.update(pre=PRE); return name, b, m
def pack(fn, items, clips):
    with ThreadPoolExecutor(3) as ex: res_ = list(ex.map(job, items))
    out = b''
    for name, b, m in res_: clips[name] = dict(f=fn, o=len(out), l=len(b), **m); out += b
    open(f'{AS}/{fn}', 'wb').write(out); print(f'{fn}: {len(items)} clips, {len(out)/1e6:.3f} MB')
if __name__ == '__main__':
    what = sys.argv[1:] or ['fx', 'menu', 'race']; mf = f'{AS}/snd_meta.json'; M = json.load(open(mf)) if os.path.exists(mf) else dict(clips={}); M.update(sr=SR, q16=Q16, bpm=round(BPM, 4)); C = M['clips']
    if 'fx' in what:
        C = {k: v for k, v in C.items() if v['f'] != 'snd_fx.bin'}; pack('snd_fx.bin', [(n, n, 72, 1) for n in ENG] + [(n, n, k, 1) for n, k in LOOPS.items()] + [(n, n, k, 0) for n, k in SHOTS.items()] + [('m_stinger_win', 'stinger_win', 112, 0), ('m_stinger_ok', 'stinger_ok', 96, 0)], C)
        M['engines'] = {e: dict(red=max(m['rpm'] / m['rel'] for m in j), rel=[m['rel'] for m in j if m['load']]) for e in ('v8', 'f6', 'v12', 'ev1', 'ev2') for j in [json.load(open(f'{SCR}/r/e_{e}.json'))]}
    for k in ('menu', 'race'):
        if k in what: C = {a: v for a, v in C.items() if v['f'] != f'snd_{k}.bin'}; pack(f'snd_{k}.bin', [(a, b, q, 1) for a, b, q in MUS[k]], C); M[k] = dict(bars=C[MUS[k][0][1]]['n'] // (16 * Q16))
    M['clips'] = C; json.dump(M, open(mf, 'w'), separators=(',', ':')); print('total %.3f MB' % (sum(os.path.getsize(f'{AS}/{f}') for f in os.listdir(AS) if f.startswith('snd_')) / 1e6))

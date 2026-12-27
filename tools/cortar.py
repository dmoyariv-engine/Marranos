"""Corta cada toma del doblaje en frases sueltas y comprueba lo que dicen.

Uso: python tools/cortar.py guion.json carpeta_tomas salida [personaje...]
Busca los huecos de silencio y usa un reconocedor (faster-whisper) para saber qué frase cae en cada uno.
"""
import difflib, json, os, re, subprocess, sys, unicodedata
import numpy as np
from faster_whisper import WhisperModel

SR = 16000
def pcm(path, sr=SR):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()
def norm(t):
    t = unicodedata.normalize('NFD', t.lower()); return re.sub(r'[^a-z0-9]', '', t)

def cut(model, lines, path, out, who):
    a = pcm(path); H = 160  # ventanas de 10 ms
    rms = np.sqrt(np.convolve(a[: len(a) // H * H].reshape(-1, H).astype(np.float64).__pow__(2).mean(1), np.ones(3) / 3, 'same'))
    thr = max(0.004, np.percentile(rms, 92) * 0.045); quiet = rms < thr
    gaps, i = [], 0
    while i < len(quiet):
        if quiet[i]:
            j = i
            while j < len(quiet) and quiet[j]: j += 1
            if j - i >= 5: gaps.append((i / 100, j / 100))
            i = j
        else: i += 1
    words = [w for s in model.transcribe(a, language='es', word_timestamps=True, condition_on_previous_text=False)[0] for w in s.words]
    heard, when = '', []
    for w in words:
        n = norm(w.word)
        for k in range(len(n)): when.append(w.start + (w.end - w.start) * (k + 0.5) / len(n))
        heard += n
    want = ''.join(map(norm, lines)); m = {}
    for b in difflib.SequenceMatcher(None, want, heard, autojunk=False).get_matching_blocks():
        for k in range(b.size): m[b.a + k] = when[b.b + k]
    keys = sorted(m); at = np.interp(range(len(want) + 1), keys, [m[k] for k in keys])
    # Programación dinámica: qué hueco separa cada par de frases. Premia los silencios largos y cercanos a lo reconocido.
    ends = np.cumsum([len(norm(l)) for l in lines])[:-1]; cand = [g for g in gaps if g[0] > 0.15 and g[1] < len(a) / SR - 0.05]
    # Donde el actor no respira, vale el punto más callado cerca del cambio de frase.
    for e in ends:
        t = (at[max(0, e - 1)] + at[min(e, len(want) - 1)]) / 2; lo, hi = max(0, int(t * 100) - 25), min(len(rms), int(t * 100) + 25)
        k = lo + int(np.argmin(rms[lo:hi])); g = (k / 100, (k + 1) / 100)
        if not any(c[0] - 0.02 <= g[0] <= c[1] + 0.02 for c in cand): cand.append(g)
    cand.sort()
    if len(cand) < len(ends): raise SystemExit(f'{who}: no hay sitio para tantos cortes')
    INF = 1e9; cost = np.full((len(ends) + 1, len(cand) + 1), INF); back = {}; cost[0][:] = 0
    for i, e in enumerate(ends, 1):
        t = (at[max(0, e - 1)] + at[min(e, len(want) - 1)]) / 2
        for j, g in enumerate(cand, 1):
            c = cost[i - 1][j - 1] + abs((g[0] + g[1]) / 2 - t) * 2 - min(1.2, g[1] - g[0])
            if c < cost[i][j - 1]: cost[i][j] = c; back[i, j] = True
            else: cost[i][j] = cost[i][j - 1]
    i, j, cuts = len(ends), len(cand), []
    while i > 0:
        if back.get((i, j)): cuts.append(cand[j - 1]); i -= 1
        j -= 1
    cuts = cuts[::-1]; dur = len(a) / SR
    starts = [0.0] + [c[1] for c in cuts]; stops = [c[0] for c in cuts] + [dur]; os.makedirs(f'{out}/{who}', exist_ok=True); rep = []
    if gaps and gaps[0][0] < 0.02: starts[0] = gaps[0][1]
    if gaps and gaps[-1][1] > dur - 0.03: stops[-1] = gaps[-1][0]
    for n, l in enumerate(lines):
        gap = lambda k: cuts[k][1] - cuts[k][0] if 0 <= k < len(cuts) else 0.3
        s, e = max(0, starts[n] - min(0.05, gap(n - 1) / 3)), min(dur, stops[n] + min(0.13, gap(n) * 0.6)); f = f'{out}/{who}/{n:02d}.wav'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{s:.3f}', '-t', f'{e - s:.3f}', '-i', path, '-ac', '1', '-ar', '48000', '-af', f'afade=t=in:d=0.02,afade=t=out:st={max(0, e - s - 0.06):.3f}:d=0.06', f], check=True)
        x = pcm(f); got = ' '.join(q.text.strip() for q in model.transcribe(np.pad(x, (4000, 8000)), language='es', condition_on_previous_text=False)[0])
        r = difflib.SequenceMatcher(None, norm(l), norm(got), autojunk=False).ratio(); rep.append(dict(n=n, line=l, heard=got, ratio=round(r, 2), dur=round(e - s, 2)))
    json.dump(rep, open(f'{out}/{who}.json', 'w'), ensure_ascii=False, indent=1)
    bad = [q for q in rep if q['ratio'] < 0.75]
    print(f"{who}: {len(lines)} frases, {dur:.1f} s, dudosas {len(bad)}", flush=True)
    for q in bad: print(f"   {q['n']:02d} {q['ratio']:.2f} {q['dur']} s | {q['line']} | {q['heard']}", flush=True)

if __name__ == '__main__':
    script, takes, out, *who = sys.argv[1:]; model = WhisperModel(os.environ.get('WHISPER', 'small'), device='cpu', compute_type='int8', cpu_threads=2)
    for b in json.load(open(script)):
        p = f"{takes}/{b['who']}.mp3"
        if (not who or b['who'] in who) and os.path.exists(p): cut(model, b['lines'], p, out, b['who'])

"""Mete en el juego las frases ya cortadas. Uso: python tools/empaquetar.py carpeta_frases personaje [números a descartar...]"""
import json, os, subprocess, sys
src, who, *drop = sys.argv[1:]; dst = 'src/audio/voces'; os.makedirs(f'{dst}/{who}', exist_ok=True)
rep = [r for r in json.load(open(f'{src}/{who}.json')) if str(r['n']) not in drop]
for f in os.listdir(f'{dst}/{who}'): os.remove(f'{dst}/{who}/{f}')
for r in rep: subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f"{src}/{who}/{r['n']:02d}.wav", '-ac', '1', '-ar', '32000', '-c:a', 'libmp3lame', '-b:a', '48k', '-map_metadata', '-1', f"{dst}/{who}/{r['n']:02d}.mp3"], check=True)
p = f'{dst}/indice.json'; idx = json.load(open(p)) if os.path.exists(p) else {}
idx[who] = {r['line']: f"{r['n']:02d}" for r in rep}
json.dump(idx, open(p, 'w'), ensure_ascii=False, indent=1); print(who, len(rep), 'frases')

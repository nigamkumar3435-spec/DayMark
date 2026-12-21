# Mix music + sfx + voiceover -> audio/mix.wav at -14 LUFS integrated, <= -1 dBTP, 48 kHz 24-bit.
# Side-chain ducks music cleanly under voiceover so every word stays crisp on phone speakers.
import json, os, shutil, subprocess

def find_ffmpeg():
    sys_ff = shutil.which('ffmpeg')
    if sys_ff: return sys_ff
    for p in ('node_modules/ffmpeg-static/ffmpeg.exe', 'node_modules/ffmpeg-static/ffmpeg'):
        cand = os.path.join(os.getcwd(), p)
        if os.path.exists(cand): return cand
    raise SystemExit('ffmpeg not found')

FFMPEG = find_ffmpeg()
TL = json.load(open('timeline.json'))
DUR = float(TL['duration'])
LV = {'music': -1.0, 'sfx': -5.0, 'vo': 2.5, 'duck': True, **(TL.get('mix') or {})}
have = {k: os.path.exists(f'audio/{k}.wav') for k in ('music', 'sfx', 'vo')}
if not have['music']: raise SystemExit('audio/music.wav missing')

def ff(args):
    r = subprocess.run([FFMPEG, '-hide_banner', '-y', *args], capture_output=True, text=True)
    if r.returncode: raise SystemExit(r.stderr[-2000:])
    return r.stderr

inputs, chains = [], []
def inp(name, gain, mono_to_stereo=False):
    inputs.extend(['-i', f'audio/{name}.wav'])
    i = len(inputs) // 2 - 1
    up = ',pan=stereo|c0=c0|c1=c0' if mono_to_stereo else ',aformat=channel_layouts=stereo'
    fade = f',afade=t=out:st={DUR - 0.35}:d=0.35' if name == 'music' else ''
    chains.append(f'[{i}:a]aresample=48000{up},apad,atrim=0:{DUR},volume={gain}dB{fade}[{name}]')

inp('music', LV['music'])
if have['sfx']: inp('sfx', LV['sfx'])
if have['vo']:
    inp('vo', LV['vo'], mono_to_stereo=True)
    if LV.get('duck', True):
        chains.append('[vo]asplit[vo_out][vo_key]')
        chains.append('[music][vo_key]sidechaincompress=threshold=0.025:ratio=6:attack=18:release=320:makeup=1[music_out]')

ducked = have['vo'] and LV.get('duck', True)
labels = (['[music_out]'] if ducked else ['[music]']) + (['[sfx]'] if have['sfx'] else []) + ((['[vo_out]'] if ducked else ['[vo]']) if have['vo'] else [])
graph = ';'.join(chains) + f";{''.join(labels)}amix=inputs={len(labels)}:normalize=0:duration=first,alimiter=limit=0.95:level=false[mix]"
ff([*inputs, '-filter_complex', graph, '-map', '[mix]', '-c:a', 'pcm_f32le', 'audio/mix_raw.wav'])

def measure(path):
    e = ff(['-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'])
    summ = e[e.rfind('Summary'):]
    get = lambda k: float(next(l.split()[1] for l in summ.splitlines() if l.strip().startswith(k)))
    return get('I:'), get('Peak:')

I0, _ = measure('audio/mix_raw.wav')
gain = -14.0 - I0
for _ in range(4):
    ff(['-i', 'audio/mix_raw.wav', '-af', f'volume={gain:.2f}dB,aresample=192000,alimiter=limit=0.841:attack=1:release=40:level=false,aresample=48000', '-ar', '48000', '-c:a', 'pcm_s24le', 'audio/mix.wav'])
    I, TP = measure('audio/mix.wav')
    if abs(I + 14.0) <= 0.15: break
    gain += -14.0 - I

print(f"audio/mix.wav  inputs={','.join(k for k, v in have.items() if v)}  duck={ducked}  I={I:.1f} LUFS  TP={TP:.1f} dBTP  gain={gain:+.1f} dB")
if abs(I + 14.0) > 0.5 or TP > -1.0:
    print('WARNING: off loudness target')

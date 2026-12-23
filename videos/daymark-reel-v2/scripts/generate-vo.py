import asyncio, os, shutil, subprocess
import edge_tts
import numpy as np, soundfile as sf

def find_ffmpeg():
    sys_ff = shutil.which('ffmpeg')
    if sys_ff: return sys_ff
    for p in (
        'node_modules/ffmpeg-static/ffmpeg.exe',
        '../daymark-reel/node_modules/ffmpeg-static/ffmpeg.exe',
        '../daymark-reel/node_modules/ffmpeg-static/ffmpeg',
    ):
        cand = os.path.abspath(os.path.join(os.getcwd(), p))
        if os.path.exists(cand): return cand
    raise SystemExit('ffmpeg not found')

FFMPEG = find_ffmpeg()
VOICE = 'en-US-EmmaMultilingualNeural'
RATE = '+8%'
SR = 48000
DUR = 46.0

# 124 BPM: 1 beat = 0.48387s
# chaos: 0..6.77s | shift: 6.77..13.55s | tour: 13.55..22.26s | embarko: 22.26..30.97s | wow: 30.97..39.68s | finale: 39.68..46.0s
LINES = [
    ('v1',  0.25,  6.15, "POV: your to-do app has forty-seven overdue tasks, twelve messy boards, and zero peace of mind."),
    ('v2',  7.05, 13.10, "So I ditched the noise and built Daymark — one calm screen designed around just three priorities a day."),
    ('v3', 13.85, 21.85, "No kanban jungles. Just top three focus, timezone-safe habit streaks, a quick inbox, and a sixty-second evening review."),
    ('v4', 22.60, 30.55, "Then I shipped it with Embarko. Zero Dockerfiles, zero signups. Paste one prompt into your AI, and it goes live permanently with over eleven hundred visits already."),
    ('v5', 31.35, 39.25, "The best part? It installs on Android and works completely offline. Flip on Airplane Mode, capture tasks, check habits, and watch it auto-sync the second you're back."),
    ('v6', 40.00, 44.85, "Try it free at daymark app dot embarko dot app. Hashtag Deploy With Embarko."),
]

os.makedirs('audio/vo', exist_ok=True)

async def synth_all():
    for name, _, _, text in LINES:
        mp3_path = f'audio/vo/{name}.mp3'
        comm = edge_tts.Communicate(text, VOICE, rate=RATE)
        await comm.save(mp3_path)
        print(f'synthesized {mp3_path}')

def ff(args):
    r = subprocess.run([FFMPEG, '-hide_banner', '-loglevel', 'error', '-y', *args], capture_output=True, text=True)
    if r.returncode: raise SystemExit(r.stderr[-1500:])

asyncio.run(synth_all())

canvas = np.zeros(int(SR * DUR), dtype=np.float32)

for name, t0, t_end, text in LINES:
    mp3_path = f'audio/vo/{name}.mp3'
    raw_wav = f'audio/vo/{name}_raw.wav'
    ff(['-i', mp3_path, '-ar', str(SR), '-ac', '1',
        '-af', 'silenceremove=start_periods=1:start_threshold=-42dB:stop_periods=-1:stop_duration=0.11:stop_threshold=-42dB',
        raw_wav])
    y, sr = sf.read(raw_wav, dtype='float32')
    if y.ndim > 1: y = y.mean(axis=1)
    dur_raw = len(y) / sr
    slot = max(0.5, t_end - t0)
    tempo = 1.0
    if dur_raw > slot:
        tempo = min(1.25, dur_raw / slot)
        fit_wav = f'audio/vo/{name}_fit.wav'
        ff(['-i', raw_wav, '-ar', str(SR), '-ac', '1', '-af', f'atempo={tempo:.3f}', fit_wav])
        y, sr = sf.read(fit_wav, dtype='float32')
        if y.ndim > 1: y = y.mean(axis=1)
    pk = float(np.abs(y).max())
    if pk > 1e-4:
        y = y / pk * 0.88
    fade = min(int(0.012 * SR), len(y) // 4)
    if fade > 0:
        y[:fade] *= np.linspace(0, 1, fade)
        y[-fade:] *= np.linspace(1, 0, fade)
    i0 = int(round(t0 * SR))
    i1 = min(len(canvas), i0 + len(y))
    canvas[i0:i1] += y[:i1 - i0]
    print(f'placed {name}: {t0:.2f}s -> {i1 / SR:.2f}s (slot {t_end:.2f}s, raw {dur_raw:.2f}s, tempo {tempo:.2f}x)')

vo_pre = 'audio/vo/vo_pre.wav'
sf.write(vo_pre, canvas, SR, subtype='FLOAT')
ff([
    '-i', vo_pre,
    '-ar', str(SR), '-ac', '1',
    '-af', 'highpass=f=90,lowpass=f=11500,equalizer=f=3400:width_type=o:width=1.4:g=2.4,equalizer=f=240:width_type=o:width=1.2:g=-1.4,acompressor=threshold=-20dB:ratio=3:attack=8:release=140:makeup=2.0',
    '-c:a', 'pcm_f32le',
    'audio/vo.wav',
])
print('wrote audio/vo.wav (Emma broadcast-processed)')

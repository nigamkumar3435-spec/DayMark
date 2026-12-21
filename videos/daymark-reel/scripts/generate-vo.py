import asyncio, json, os, shutil, subprocess
import edge_tts
import numpy as np, soundfile as sf

def find_ffmpeg():
    sys_ff = shutil.which('ffmpeg')
    if sys_ff: return sys_ff
    for p in ('node_modules/ffmpeg-static/ffmpeg.exe', 'node_modules/ffmpeg-static/ffmpeg'):
        cand = os.path.join(os.getcwd(), p)
        if os.path.exists(cand): return cand
    raise SystemExit('ffmpeg not found')

FFMPEG = find_ffmpeg()
VOICE = 'en-US-AndrewMultilingualNeural'
RATE = '+7%'
SR = 48000
DUR = 48.0
BEAT = 0.5  # 120 BPM

LINES = [
    ('v1',  0.2,  3.5, "I built Daymark, a calm daily command center for focused work."),
    ('v2',  3.7,  6.7, "One quiet screen for your whole day."),
    ('v3',  7.1, 10.7, "Pick your top three priorities and carry unfinished tasks forward,"),
    ('v4', 11.1, 13.7, "track timezone-safe seven-day streaks,"),
    ('v5', 14.1, 16.3, "capture quick notes to your inbox,"),
    ('v6', 16.6, 18.8, "and review thirty days of progress."),
    ('v7', 19.2, 25.6, "To ship it, I used Embarko. No Dockerfile, no signup, no API key. Just one prompt."),
    ('v8', 26.2, 33.4, "Paste it into your AI, it wires up SQLite automatically, and seconds later your app is live on its own link."),
    ('v9', 34.2, 41.6, "And the wow factor? Flip on Airplane Mode on Android. Daymark still works offline, and syncs when you reconnect."),
    ('v10', 42.3, 47.4, "Try it at daymark app dot embarko dot app. Hashtag Deploy With Embarko."),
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
        '-af', 'silenceremove=start_periods=1:start_threshold=-42dB:stop_periods=-1:stop_duration=0.12:stop_threshold=-42dB',
        raw_wav])
    y, sr = sf.read(raw_wav, dtype='float32')
    if y.ndim > 1: y = y.mean(axis=1)
    dur_raw = len(y) / sr
    slot = max(0.5, t_end - t0)
    tempo = 1.0
    if dur_raw > slot:
        tempo = min(1.22, dur_raw / slot)
        fit_wav = f'audio/vo/{name}_fit.wav'
        ff(['-i', raw_wav, '-ar', str(SR), '-ac', '1', '-af', f'atempo={tempo:.3f}', fit_wav])
        y, sr = sf.read(fit_wav, dtype='float32')
        if y.ndim > 1: y = y.mean(axis=1)
    # Peak normalize each line mildly for consistent speech presence
    pk = float(np.abs(y).max())
    if pk > 1e-4:
        y = y / pk * 0.88
    # Tiny 12ms fade in/out to prevent clicks
    fade = min(int(0.012 * SR), len(y) // 4)
    if fade > 0:
        y[:fade] *= np.linspace(0, 1, fade)
        y[-fade:] *= np.linspace(1, 0, fade)
    i0 = int(round(t0 * SR))
    i1 = min(len(canvas), i0 + len(y))
    canvas[i0:i1] += y[:i1 - i0]
    print(f'placed {name}: {t0:.2f}s -> {i1 / SR:.2f}s (slot {t_end:.2f}s, raw {dur_raw:.2f}s, tempo {tempo:.2f}x)')

# Save unprocessed VO canvas then run clean broadcast voice chain
vo_pre = 'audio/vo/vo_pre.wav'
sf.write(vo_pre, canvas, SR, subtype='FLOAT')
ff([
    '-i', vo_pre,
    '-ar', str(SR), '-ac', '1',
    '-af', 'highpass=f=85,lowpass=f=11000,equalizer=f=3200:width_type=o:width=1.4:g=2.2,equalizer=f=220:width_type=o:width=1.2:g=-1.2,acompressor=threshold=-20dB:ratio=3:attack=8:release=140:makeup=2.0',
    '-c:a', 'pcm_f32le',
    'audio/vo.wav',
])
print('wrote audio/vo.wav (48 kHz mono broadcast-processed)')

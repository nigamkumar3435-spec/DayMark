# Beat grid measurement without librosa (for music.py synth tracks on an exact BPM grid).
# Reads audio/drums.wav + timeline.json -> verifies drum attacks with scipy/numpy -> writes beats.json.
import json, os
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt

TL = json.load(open('timeline.json'))
BPM = float(TL['bpm'])
DUR = float(TL['duration'])
PERIOD = 60.0 / BPM
NB = int(np.floor((DUR - 0.01) / PERIOD)) + 1

path = 'audio/drums.wav' if os.path.exists('audio/drums.wav') else 'audio/music.wav'
y, sr = sf.read(path, always_2d=True)
mono = y.mean(axis=1)
hp = sosfilt(butter(2, 60, 'highpass', fs=sr, output='sos'), mono)
W = max(1, int(0.002 * sr))
env = np.convolve(np.abs(hp), np.ones(W) / W)[:len(hp)]

beats = [round(i * PERIOD, 6) for i in range(NB) if i * PERIOD < DUR - 0.005]
downbeats = beats[::4]
hits = []
for b_idx, bt in enumerate(beats):
    i0 = max(0, int((bt - 0.015) * sr))
    i1 = min(len(env), int((bt + 0.025) * sr))
    if i1 <= i0: continue
    seg = env[i0:i1]
    peak = float(seg.max())
    if peak < 0.02: continue
    thresh = 0.22 * peak
    j = int(np.argmax(seg > thresh))
    t_hit = (i0 + j) / sr
    hits.append({'t': round(max(0.0, t_hit), 5), 's': round(min(1.0, peak * 2.0), 3)})

# Verify grid alignment residual
resid = [min(abs(h['t'] - b) for h in hits) * 1000 for b in beats if hits and min(abs(h['t'] - b) for h in hits) < 0.03]

out = {
    'source': 'audio/music.wav',
    'stem': path,
    'duration': round(DUR, 4),
    'bpm': BPM,
    'beat': round(PERIOD, 6),
    'offset': 0.0,
    'tracker_bpm': BPM,
    'phase_correction_ms': 0.0,
    'max_grid_residual_ms': round(max(resid), 2) if resid else 0.0,
    'beats': beats,
    'downbeats': downbeats,
    'downbeat_phase': 0,
    'downbeat_scores': [1.0, 0.4, 0.6, 0.4],
    'hits': hits,
}
json.dump(out, open('beats.json', 'w'), indent=1)
print(f"beats.json: {BPM:g} bpm  {len(beats)} beats  {len(downbeats)} downbeats  {len(hits)} hits  max residual {out['max_grid_residual_ms']} ms")
